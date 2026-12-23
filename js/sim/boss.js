// 보스의 큰 기술. 항상 바닥에 붉은 예고를 띄운 뒤에 쓴다.
(function () {
  const Combat = FT.Combat;
  const Boss = FT.Boss = {};

  const foes = (b, u) => b.units.filter(e => !e.dead && e.team !== u.team);

  const MOVES = {
    // 직선 돌진. 장애물에 부딪히면 기절한다.
    charge: {
      ready(b, u, m) {
        const t = u.target;
        if (!t || t.dead) return false;
        const d = FT.dist(u, t);
        return d > m.min && d < m.max && b.map.lineClear(u.x, u.y, t.x, t.y, u.r - 2);
      },
      begin(b, u, m) {
        const angle = Math.atan2(u.target.y - u.y, u.target.x - u.x);
        u.facing = angle;
        b.telegraphs.push({ owner: u, kind: 'line', x: u.x, y: u.y, angle, len: m.len, width: m.width, t: 0, dur: m.windup });
        return { angle, left: m.len, hit: new Set() };
      },
      act(b, u, m, cast, dt) {
        const go = Math.min(cast.left, m.speed * dt);
        const x = u.x + Math.cos(cast.angle) * go, y = u.y + Math.sin(cast.angle) * go;
        if (!b.map.isClear(x, y, u.r - 1) || x < u.r || y < u.r || x > b.map.width - u.r || y > b.map.height - u.r) {
          u.stun = m.stun;
          b.emit({ type: 'crash', x, y, unit: u });
          return true;
        }
        u.x = x; u.y = y;
        cast.left -= go;
        for (const e of foes(b, u)) {
          if (cast.hit.has(e) || FT.dist(u, e) > m.width / 2 + e.r) continue;
          cast.hit.add(e);
          Combat.damage(b, u, e, u.type.atk * m.mult, u.x - Math.cos(cast.angle) * 10, u.y - Math.sin(cast.angle) * 10, m.knock);
        }
        return cast.left <= 0;
      }
    },

    // 제자리에서 주변을 크게 내려찍는다.
    slam: {
      ready: (b, u, m) => foes(b, u).filter(e => FT.dist(u, e) < m.radius * 0.8).length >= m.near,
      begin(b, u, m) {
        b.telegraphs.push({ owner: u, kind: 'circle', x: u.x, y: u.y, r: m.radius, t: 0, dur: m.windup });
        return {};
      },
      act(b, u, m) {
        b.emit({ type: 'slam', x: u.x, y: u.y, radius: m.radius });
        for (const e of foes(b, u)) {
          if (FT.dist(u, e) > m.radius + e.r * 0.5) continue;
          if (Combat.damage(b, u, e, u.type.atk * m.mult, u.x, u.y, m.knock) !== false) Combat.addFatigue(e, m.fatigue);
        }
        return true;
      }
    }
  };

  // 기절했거나 기술을 쓰는 중이면 true. 그동안 일반 AI는 쉰다.
  Boss.update = function (b, u, dt) {
    const type = u.type, hp = u.hp / type.hp;
    if (!u.bossReady) {
      u.bossReady = true;
      u.moveCd = {};
      for (const k in type.moves) u.moveCd[k] = type.moves[k].first;
      u.waves = 0; // 부하를 부른 횟수
    }
    const next = type.summons && type.summons[u.waves];
    if (next && hp <= next.at) {
      u.waves++;
      b.emit({ type: 'shout', unit: u, text: '모두 나와라!', roar: true });
      b.reinforce(next.units);
    }
    if (type.enrage && !u.enraged && hp <= type.enrage.at) {
      u.enraged = true;
      b.emit({ type: 'shout', unit: u, text: '크아아아!', roar: true });
    }

    if (u.stun > 0 || u.cast) u.wantX = u.wantY = 0;
    if (u.stun > 0) { u.stun -= dt; return true; }
    if (u.cast) {
      const c = u.cast;
      c.wait -= dt;
      if (c.wait <= 0 && MOVES[c.name].act(b, u, type.moves[c.name], c, dt)) u.cast = null;
      return true;
    }
    if (!b.groups[u.group].active) return false;
    for (const k in type.moves) {
      const m = type.moves[k];
      u.moveCd[k] -= dt;
      if (u.moveCd[k] > 0 || u.swing || !MOVES[k].ready(b, u, m)) continue;
      u.moveCd[k] = m.cooldown;
      u.cast = Object.assign({ name: k, wait: m.windup }, MOVES[k].begin(b, u, m));
      b.emit({ type: 'warn', x: u.x, y: u.y });
      u.wantX = u.wantY = 0;
      return true;
    }
    return false;
  };
})();
