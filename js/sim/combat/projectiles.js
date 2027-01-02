// 날아가는 화살과 불덩이.
(function () {
  const C = FT.CONFIG;
  const DEG = Math.PI / 180;
  const Combat = FT.Combat;

  Combat.shoot = function (b, u, s) {
    const speed = u.type.shotSpeed || 330;
    const arrow = u.type.weapon === 'bow' && u.team === 'ally';
    let angle = s.angle;
    const t = s.target;
    if (t && !t.dead) {
      const lead = FT.dist(u, t) / speed;
      angle = Math.atan2(t.y + t.vy * lead - u.y, t.x + t.vx * lead - u.x);
      angle += (b.rng() - 0.5) * 7 * DEG;
    }
    Combat.addFatigue(u, C.fatigue.perAttack);
    b.emit({ type: 'shoot', x: u.x, y: u.y, fire: !!u.type.blast || !!u.type.shot || u.type.attackProfile?.shot === 'fire', mine: u === b.controlled });
    b.projectiles.push({
      x: u.x + Math.cos(angle) * 10, y: u.y + Math.sin(angle) * 10,
      px: u.x, py: u.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      angle, team: u.team, owner: u, shot: u.type.shot || u.type.attackProfile?.shot, atk: u.type.atk * Combat.riposte(b, u, u), left: Combat.rangeOf(u) * 1.25, blast: u.type.blast,
      hits: Math.max(u.type.pierce || 1, arrow && b.has('pierce') ? FT.RELICS.pierce.hits : 1), seen: [], frost: arrow && b.has('frost')
    });
  };

  // 마법사의 불덩이. 떨어진 곳 주변의 적이 모두 맞는다.
  function explode(b, p) {
    b.emit({ type: 'blast', x: p.x, y: p.y, radius: p.blast });
    const targets = [];
    b.grid.near(p.x, p.y, p.blast + 16, e => { if (!e.dead && e.team !== p.team && FT.dist(e, p) < p.blast + e.r) targets.push(e); });
    for (const e of targets) {
      if (p.owner.type.chill) e.chill = Math.max(e.chill, p.owner.type.chill);
      Combat.damage(b, p.owner, e, p.atk, p.x - p.vx * 0.1, p.y - p.vy * 0.1, C.combat.knockback);
    }
  }

  Combat.updateProjectiles = function (b, dt) {
    for (const p of b.projectiles) {
      p.px = p.x; p.py = p.y;
      const f = p.team === 'enemy' && b.jobField;
      if (f?.id === 'knight' && !p.blast && FT.dist(p, b.hero) <= FT.JOBS.knight.radius &&
        (p.x - b.hero.x) * p.vx + (p.y - b.hero.y) * p.vy < 0) {
        b.emit({ type: 'jobArt', id: 'knight', x: p.x, y: p.y, angle: Math.atan2(-p.vy, -p.vx) });
        p.left = 0; continue;
      }
      const step = f?.id === 'time' && FT.dist(p, f.center) <= FT.JOBS.time.radius ? dt * (f.legacyHourglass ? FT.JOBS.time.legacySpeed : FT.JOBS.time.speed) : dt;
      p.x += p.vx * step; p.y += p.vy * step;
      p.left -= Math.hypot(p.vx, p.vy) * step;
      let hit = null, best = Infinity;
      b.grid.near(p.x, p.y, 20, u => {
        if (u.dead || u.team === p.team || p.seen.includes(u)) return;
        const d = Math.hypot(u.x - p.x, u.y - p.y);
        if (d >= u.r + 3) return;
        if (u.roll) Combat.dodge(b, u); // 구르는 사람 위로 지나간다
        else if (d < best) { best = d; hit = u; }
      });
      if (p.blast) {
        if (hit || p.left <= 0) { explode(b, p); p.left = 0; }
      } else if (hit) {
        if (p.reboundReady && FT.Rebound.turn(b, hit, p)) continue;
        // 스킬로 더 오래 느려진 적은 남은 시간을 줄이지 않는다.
        if (p.frost) hit.chill = Math.max(b.legacyFrost ? 0 : hit.chill, FT.RELICS.frost.time);
        Combat.damage(b, p.owner, hit, p.atk, p.x - p.vx * 0.1, p.y - p.vy * 0.1, C.combat.knockback * 0.5);
        p.seen.push(hit);
        if (p.seen.length >= p.hits) p.left = 0;
      }
    }
    b.projectiles = b.projectiles.filter(p => p.left > 0);
  };
})();
