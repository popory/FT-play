// 공격, 피해, 피로, 투사체, 스킬.
(function () {
  const C = FT.CONFIG;
  const DEG = Math.PI / 180;
  const Combat = FT.Combat = {};

  // 분노한 보스는 빨라지고, 서리 화살에 맞으면 느려진다.
  const rage = u => (u.enraged ? u.type.enrage.mult : 1) * (u.chill > 0 ? 1 - FT.RELICS.frost.slow : 1);

  Combat.attackSpeedMult = u => rage(u) * (
    u.fatigue >= C.fatigue.exhausted ? C.fatigue.exhaustedMult :
    u.fatigue >= C.fatigue.tired ? C.fatigue.tiredAttackMult : 1);

  Combat.moveSpeed = u => rage(u) * u.boost.speed *
    u.type.speed * (u.fatigue >= C.fatigue.exhausted ? C.fatigue.exhaustedMult : 1) *
    (u.ground === FT.TILE.FOREST ? C.terrain.forestSpeed : 1);

  Combat.rallied = (b, u) => b.time < u.rallyUntil;

  Combat.addFatigue = (u, v) => { u.fatigue = FT.clamp(u.fatigue + (v > 0 ? v * (u.type.stamina || 1) * u.boost.tire : v), 0, 100); };

  Combat.heal = function (b, u, amount) {
    const got = Math.min(Math.round(amount), u.type.hp - u.hp);
    if (got <= 0) return;
    u.hp += got;
    b.emit({ type: 'heal', x: u.x, y: u.y, amount: Math.round(got) });
  };

  // 언덕에 선 원거리 병사는 더 멀리 쏜다.
  Combat.rangeOf = u => u.type.range * (u.type.ranged && u.ground === FT.TILE.HILL ? C.terrain.hillRange : 1);

  // 큰 적은 몸집만큼 멀리서도 닿는다.
  Combat.reach = (u, target) => Combat.rangeOf(u) + Math.max(0, target.r - 9);

  Combat.canAttack = u => u.cd <= 0 && !u.swing;

  Combat.startAttack = function (b, u, target, angle) {
    if (u.fresh && target) {
      u.fresh = false;
      u.rallyUntil = b.time + C.rally.time;
      b.emit({ type: 'rally', unit: u });
    }
    const speed = Combat.attackSpeedMult(u) * (Combat.rallied(b, u) ? C.rally.speedMult : 1);
    const interval = u.type.interval / speed;
    const windup = Math.min(0.2, interval * 0.3);
    u.cd = interval;
    u.facing = angle;
    u.swing = { t: 0, windup, dur: windup + 0.16, angle, target, done: false };
  };

  Combat.updateSwing = function (b, u, dt) {
    const s = u.swing;
    if (!s) return;
    s.t += dt;
    if (!s.done && s.t >= s.windup) {
      s.done = true;
      if (u.type.heal) mend(b, u, s); else if (u.type.ranged) shoot(b, u, s); else strike(b, u, s);
    }
    if (s.t >= s.dur) u.swing = null;
  };

  function strike(b, u, s) {
    let target = s.target;
    if (!target || target.dead) target = Combat.findInFront(b, u, s.angle, 8);
    b.emit({ type: 'slash', x: u.x, y: u.y, angle: s.angle, range: u.type.range, team: u.team, thrust: u.type.weapon === 'spear', wide: u.type.cleave && u.type.cleave.arc * DEG });
    if (!target || FT.dist(u, target) > Combat.reach(u, target) + 10) {
      Combat.addFatigue(u, 1);
      return;
    }
    Combat.addFatigue(u, C.fatigue.perAttack);
    const counter = b.time < u.counterUntil, atk = u.type.atk * (counter ? u.type.roll.counter : 1), also = beside(b, u, target, s.angle);
    if (counter) {
      u.counterUntil = -1;
      b.emit({ type: 'counter', x: target.x, y: target.y });
    }
    Combat.damage(b, u, target, atk, u.x, u.y, C.combat.knockback, true);
    for (const e of also) Combat.damage(b, u, e, atk * u.type.cleave.share, u.x, u.y, C.combat.knockback, true);
  }

  // 한 번 휘둘러 함께 베이는 적. 가까운 순서로 고른다.
  function beside(b, u, target, angle) {
    const w = u.type.cleave, list = [];
    if (!w) return list;
    b.grid.near(u.x, u.y, Combat.rangeOf(u) + 20, e => {
      if (e === target || e.dead || e.team === u.team || FT.dist(u, e) > Combat.reach(u, e) + 10) return;
      if (Math.abs(FT.angleDiff(Math.atan2(e.y - u.y, e.x - u.x), angle)) <= w.arc / 2 * DEG) list.push(e);
    });
    return list.sort((p, q) => FT.dist(u, p) - FT.dist(u, q) || p.id - q.id).slice(0, w.max - 1);
  }

  // ── 구르기 ──
  // 방향을 누르지 않았으면 가까운 적의 반대쪽으로 물러난다. 휘두르던 공격은 그만둔다.
  Combat.startRoll = function (b, u, mx, my) {
    const R = u.type.roll;
    if (!R || u.dead || u.roll || u.rollCd > 0) return false;
    const angle = mx || my ? Math.atan2(my, mx) : u.near && !u.near.dead && u.nearD < C.fatigue.safeDist ? Math.atan2(u.y - u.near.y, u.x - u.near.x) : u.facing;
    // 나를 향해 이미 휘두르던 적이 있으면, 닿지 않는 곳으로 벗어나더라도 피한 것으로 친다.
    const aimed = b.units.some(e => e.team !== u.team && !e.dead && !e.type.ranged && e.swing && !e.swing.done && e.swing.target === u && FT.dist(e, u) <= Combat.reach(e, u) + 10);
    u.roll = { t: 0, x: Math.cos(angle), y: Math.sin(angle), dodged: false };
    u.rollCd = R.cooldown;
    u.facing = angle;
    u.swing = null;
    u.cd = 0;
    b.stats.rolls++;
    Combat.addFatigue(u, R.fatigue);
    b.emit({ type: 'roll', unit: u, x: u.x, y: u.y });
    if (aimed) dodge(b, u);
    return true;
  };

  // 구르면서 한 걸음 나아간다. 굴러가는 거리는 피로나 수풀에 영향받지 않는다.
  Combat.moveRoll = function (u, dt) {
    const R = u.type.roll, p = u.roll, v = R.dist / R.time;
    p.t += dt;
    u.vx = p.x * v; u.vy = p.y * v;
    u.kx = u.ky = 0;
    u.x += u.vx * dt; u.y += u.vy * dt;
    if (p.t < R.time) return;
    u.roll = null;
    u.vx *= 0.25; u.vy *= 0.25;
  };

  function dodge(b, u) {
    if (u.roll.dodged) return;
    u.roll.dodged = true;
    u.counterUntil = b.time + u.type.roll.window;
    b.emit({ type: 'dodge', unit: u, x: u.x, y: u.y });
  }

  // 성직자의 치료
  function mend(b, u, s) {
    const t = s.target;
    if (!t || t.dead || FT.dist(u, t) > Combat.rangeOf(u) + 20) return;
    Combat.addFatigue(u, C.fatigue.perAttack);
    u.lastCast = b.time;
    Combat.heal(b, t, u.type.atk);
  }

  function shoot(b, u, s) {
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
    b.emit({ type: 'shoot', x: u.x, y: u.y, fire: !!u.type.blast });
    b.projectiles.push({
      x: u.x + Math.cos(angle) * 10, y: u.y + Math.sin(angle) * 10,
      px: u.x, py: u.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      angle, team: u.team, owner: u, atk: u.type.atk, left: Combat.rangeOf(u) * 1.25, blast: u.type.blast,
      hits: arrow && b.has('pierce') ? FT.RELICS.pierce.hits : 1, seen: [], frost: arrow && b.has('frost')
    });
  }

  // 마법사의 불덩이. 떨어진 곳 주변의 적이 모두 맞는다.
  function explode(b, p) {
    b.emit({ type: 'blast', x: p.x, y: p.y, radius: p.blast });
    const targets = [];
    b.grid.near(p.x, p.y, p.blast + 16, e => { if (!e.dead && e.team !== p.team && FT.dist(e, p) < p.blast + e.r) targets.push(e); });
    for (const e of targets) Combat.damage(b, p.owner, e, p.atk, p.x - p.vx * 0.1, p.y - p.vy * 0.1, C.combat.knockback);
  }

  Combat.updateProjectiles = function (b, dt) {
    for (const p of b.projectiles) {
      p.px = p.x; p.py = p.y;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.left -= Math.hypot(p.vx, p.vy) * dt;
      let hit = null, best = Infinity;
      b.grid.near(p.x, p.y, 20, u => {
        if (u.dead || u.team === p.team || p.seen.includes(u)) return;
        const d = Math.hypot(u.x - p.x, u.y - p.y);
        if (d >= u.r + 3) return;
        if (u.roll) dodge(b, u); // 구르는 사람 위로 지나간다
        else if (d < best) { best = d; hit = u; }
      });
      if (p.blast) {
        if (hit || p.left <= 0) { explode(b, p); p.left = 0; }
      } else if (hit) {
        if (p.frost) hit.chill = FT.RELICS.frost.time;
        Combat.damage(b, p.owner, hit, p.atk, p.x - p.vx * 0.1, p.y - p.vy * 0.1, C.combat.knockback * 0.5);
        p.seen.push(hit);
        if (p.seen.length >= p.hits) p.left = 0;
      }
    }
    b.projectiles = b.projectiles.filter(p => p.left > 0);
  };

  // (fromX, fromY)에서 들어온 공격이 측면이나 후면인가
  Combat.isFlank = (target, fromX, fromY) =>
    Math.abs(FT.angleDiff(Math.atan2(fromY - target.y, fromX - target.x), target.facing)) > C.combat.frontArc * DEG;

  // 굴러서 피했으면 false를 돌려준다.
  Combat.damage = function (b, attacker, target, atk, fromX, fromY, knock, melee) {
    if (target.dead) return;
    if (target.roll) { dodge(b, target); return false; }
    atk *= attacker.boost.attack;
    if (Combat.rallied(b, attacker)) atk *= C.rally.attackMult;
    const armor = target.stun > 0 ? 0 : target.type.armor * (target.surrounded ? C.combat.surroundArmorMult : 1);
    const flank = Combat.isFlank(target, fromX, fromY);
    let dmg = Math.max(1, atk - armor / 2) * FT.Relics.hitMult(b, attacker, target, flank);
    dmg *= 1 - C.combat.variance + b.rng() * C.combat.variance * 2;
    const a = Math.atan2(target.y - fromY, target.x - fromX);
    target.kx += Math.cos(a) * knock / target.type.mass;
    target.ky += Math.sin(a) * knock / target.type.mass;
    Combat.addFatigue(target, C.fatigue.perHit);
    Combat.hurt(b, attacker, target, dmg, flank);
    FT.Relics.afterHit(b, attacker, target, melee);
  };

  // 방어와 방향을 따지지 않고 체력을 깎는다. 유물의 폭발과 가시도 이 길로 들어온다.
  Combat.hurt = function (b, attacker, target, amount, flank = false) {
    if (target.dead) return;
    const dmg = Math.max(1, Math.round(amount));
    target.hp -= dmg;
    target.flash = 0.1;
    target.lastCombat = b.time;
    attacker.lastCombat = b.time;
    target.hitBy = attacker;
    b.stats.damage[attacker.team] += dmg;
    const mine = attacker === b.controlled;
    b.emit({ type: 'hit', x: target.x, y: target.y, amount: dmg, flank, team: target.team, controlled: target === b.controlled, mine, metal: target.type.armor >= 9 });
    if (target.hp > 0 || FT.Relics.saves(b, target)) return;
    target.hp = 0;
    target.dead = true;
    b.emit({ type: 'death', unit: target, x: target.x, y: target.y, mine });
    if (target.team === 'enemy' && attacker.type.skill) attacker.skillCd = Math.max(0, attacker.skillCd - attacker.type.skill.refund);
    FT.Relics.onDeath(b, attacker, target);
  };

  // 치료할 아군. 많이 다친 병사가 먼저다.
  Combat.findWounded = function (b, u, radius, ok) {
    let best = null, low = 0.95;
    for (const a of b.livingAllies()) {
      if (a === u || FT.dist(a, u) > radius || (ok && !ok(a))) continue;
      const hp = a.hp / a.type.hp - (a.isHero ? 0.1 : 0) - (u.target === a ? 0.05 : 0);
      if (hp < low) { low = hp; best = a; }
    }
    return best;
  };

  // 바라보는 방향의 적을 우선하되, 사거리 안이면 옆의 적도 고른다.
  Combat.findInFront = function (b, u, angle, slack) {
    if (u.type.heal) return Combat.findWounded(b, u, Combat.rangeOf(u));
    let best = null, bestScore = Infinity;
    b.grid.near(u.x, u.y, Combat.rangeOf(u) + 20, e => {
      if (e.dead || e.team === u.team) return;
      const d = FT.dist(u, e);
      if (d > Combat.reach(u, e) + slack) return;
      const off = Math.abs(FT.angleDiff(Math.atan2(e.y - u.y, e.x - u.x), angle));
      const score = d + off * (u.type.ranged ? 160 : 22);
      if (score < bestScore) { bestScore = score; best = e; }
    });
    return best;
  };

  Combat.useSkill = function (b, u) {
    const sk = u.type.skill;
    if (!sk || u.skillCd > 0 || u.dead) return false;
    u.skillCd = sk.cooldown;
    Combat.addFatigue(u, sk.fatigue);
    if (sk.cheer) {
      for (const a of b.livingAllies()) {
        if (FT.dist(a, u) > sk.cheer.radius) continue;
        a.fatigue = Math.max(0, a.fatigue - sk.cheer.fatigue);
        FT.Relics.rally(b, a, sk.cheer.time);
      }
    }
    spin(b, u, sk.mult);
    if (sk.twice) b.echoes.push({ at: b.time + 0.35, unit: u, mult: sk.mult * sk.twice });
    return true;
  };

  const spin = Combat.spin = function (b, u, mult) {
    const sk = u.type.skill, targets = [];
    u.spin = 0.35;
    b.emit({ type: 'spin', x: u.x, y: u.y, radius: sk.radius });
    b.grid.near(u.x, u.y, sk.radius + 16, e => {
      if (!e.dead && e.team !== u.team && FT.dist(u, e) <= sk.radius + e.r) targets.push(e);
    });
    if (sk.leech) Combat.heal(b, u, u.type.hp * sk.leech * targets.length);
    for (const e of targets) {
      if (!e.type.boss) e.swing = null; // 맞은 적은 휘두르던 공격이 끊긴다
      // 큰 기술을 준비하던 보스는 멈추지 않는다.
      if (sk.stun && !e.cast) { e.stun = Math.max(e.stun, e.type.boss ? sk.bossStun : sk.stun); e.swing = null; }
      Combat.damage(b, u, e, u.type.atk * mult, u.x, u.y, sk.knockback);
    }
  };
})();
