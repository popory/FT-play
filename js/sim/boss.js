// 보스의 큰 기술. 항상 바닥에 붉은 예고를 띄운 뒤에 쓴다.
(function () {
  const Combat = FT.Combat;
  const Boss = FT.Boss = {};

  const foes = (b, u) => b.units.filter(e => !e.dead && e.team !== u.team);

  // 큰 기술은 앞을 막은 부하도 가리지 않는다. hits(e)가 참인 부하가 다치고 밀려나 기절한다.
  // 보스를 부하 쪽으로 꾀어낼 이유를 만든다. 유물과 방향 보너스는 아군의 공격에만 있으므로 체력을 바로 깎는다.
  function sweep(b, u, m, fromX, fromY, hits) {
    const S = FT.SWEEP;
    let count = 0;
    for (const e of b.units) {
      if (e.dead || e === u || e.team !== u.team || !hits(e)) continue;
      const a = Math.atan2(e.y - fromY, e.x - fromX);
      e.kx += Math.cos(a) * m.knock / e.type.mass;
      e.ky += Math.sin(a) * m.knock / e.type.mass;
      e.swing = null;
      e.stun = Math.max(e.stun, S.stun);
      Combat.hurt(b, u, e, u.type.atk * m.mult * S.share);
      count++;
    }
    if (!count || b.sweepTold) return;
    b.sweepTold = true;
    b.emit({ type: 'notice', text: '보스의 기술에 부하도 휘말립니다! 부하 쪽으로 꾀어내세요', priority: S.tell });
  }

  // 예고와 판정은 같은 좌표를 공유한다. 겹친 경고에 서 있어도 한 기술에는 한 번만 맞는다.
  const pattern = {
    ready(b, u, m) {
      return u.target && !u.target.dead && u.hp / u.type.hp <= m.hp && FT.dist(u, u.target) < 280;
    },
    begin(b, u, m) {
      const aim = u.target, angle = Math.atan2(aim.y - u.y, aim.x - u.x);
      const zones = [];
      const line = (a, side) => zones.push({ kind: 'line', angle: a, len: 235, width: 40,
        x: u.x - Math.sin(a) * side, y: u.y + Math.cos(a) * side });
      const circle = (x, y) => zones.push({ kind: 'circle', x, y, r: m.radius });
      if (m.shape === 'lanes') { line(angle, -50); line(angle, 50); }
      if (m.shape === 'cross') for (let i = 0; i < 4; i++) line(angle + i * Math.PI / 2, 0);
      if (m.shape === 'hammer') circle(aim.x, aim.y);
      if (m.shape === 'barrage') {
        circle(aim.x, aim.y);
        for (const a of foes(b, u).sort((a, c) => FT.dist(c, u) - FT.dist(a, u))) {
          if (zones.length >= 3) break;
          if (FT.dist(a, u) < 370 && zones.every(z => FT.dist(a, z) > 85)) circle(a.x, a.y);
        }
      }
      for (const z of zones) b.telegraphs.push({ ...z, owner: u, t: 0, dur: m.windup });
      b.emit({ type: 'notice', text: m.hint, priority: m.windup });
      return { zones };
    },
    act(b, u, m, cast) {
      for (const z of cast.zones) {
        if (z.kind === 'circle') b.emit({ type: 'slam', x: z.x, y: z.y, radius: z.r });
        else b.emit({ type: 'shock', ...z });
      }
      const zoneAt = e => cast.zones.find(a => {
        if (a.kind === 'circle') return FT.dist(a, e) <= a.r;
        const x = e.x - a.x, y = e.y - a.y, c = Math.cos(a.angle), s = Math.sin(a.angle);
        const along = x * c + y * s;
        return along >= 0 && along <= a.len && Math.abs(y * c - x * s) <= a.width / 2;
      });
      for (const e of foes(b, u)) if (zoneAt(e)) Combat.damage(b, u, e, u.type.atk * m.mult, u.x, u.y, m.knock);
      sweep(b, u, m, u.x, u.y, zoneAt);
      return true;
    }
  };

  const MOVES = {
    hammer: pattern, lanes: pattern, cross: pattern, barrage: pattern,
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
        sweep(b, u, m, u.x - Math.cos(cast.angle) * 10, u.y - Math.sin(cast.angle) * 10, e => {
          if (cast.hit.has(e) || FT.dist(u, e) > m.width / 2 + e.r) return false;
          cast.hit.add(e);
          return true;
        });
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
        sweep(b, u, m, u.x, u.y, e => FT.dist(u, e) <= m.radius + e.r * 0.5);
        return true;
      }
    }
  };

  // 고비: 체력이 at 아래로 내려가면 새 기술(moves)을 꺼내거나 부하(foes명)를 부르거나 빨라진다(rage배). 먼저 오는 것부터 돌려준다.
  // 같은 보스 정보를 매 프레임 다시 모으지 않는다.
  const byType = new WeakMap();
  Boss.turns = function (type) {
    if (byType.has(type)) return byType.get(type);
    const turns = new Map();
    const at = hp => { if (!turns.has(hp)) turns.set(hp, { at: hp, foes: 0, moves: [], rage: 0 }); return turns.get(hp); };
    for (const m of Object.values(type.moves)) if (m.hp) at(m.hp).moves.push(m.hint.split(' · ')[0]);
    for (const s of type.summons || []) at(s.at).foes += Object.values(s.units).reduce((n, c) => n + c, 0);
    if (type.enrage) at(type.enrage.at).rage = type.enrage.mult;
    const sorted = [...turns.values()].sort((a, b) => b.at - a.at);
    byType.set(type, sorted);
    return sorted;
  };
  Boss.turnText = t => [t.foes && `부하 ${t.foes}명 합류`, ...t.moves.map(name => `새 기술 ${name}`), t.rage && `속도 ${t.rage}배`].filter(Boolean).join(', ');

  // 곧 닥칠 고비. 아직 멀었거나 모두 지났으면 null
  Boss.nextTurn = function (u) {
    const hp = u.hp / u.type.hp, next = Boss.turns(u.type).find(t => t.at < hp);
    return !u.dead && next && hp - next.at <= FT.TURNS.near + Number.EPSILON ? next : null;
  };

  // 부하가 오기 전에 쉬던 부대를 부를 시간을 준다. 고비마다 한 번만 알린다.
  function foretell(b, u) {
    const next = Boss.nextTurn(u);
    if (!next || !next.foes || u.foretold === next.at) return;
    u.foretold = next.at;
    b.emit({ type: 'notice', text: `곧 부하 ${next.foes}명이 옵니다! 쉬는 부대를 준비하세요`, within: FT.TURNS.tell });
  }

  // 기절했거나 기술을 쓰는 중이면 true. 그동안 일반 AI는 쉰다.
  Boss.update = function (b, u, dt) {
    const type = u.type, hp = u.hp / type.hp;
    if (!u.bossReady) {
      u.bossReady = true;
      u.moveCd = {};
      for (const k in type.moves) u.moveCd[k] = type.moves[k].first;
      u.waves = 0; // 부하를 부른 횟수
    }
    const phase = type.summons ? (hp <= 0.35 ? 3 : hp <= 0.7 ? 2 : 1) : (hp <= 0.35 ? 3 : hp <= 0.65 ? 2 : 1);
    if (phase !== (u.phase || 1)) {
      u.phase = phase;
      b.emit({ type: 'shout', unit: u, text: phase + '단계', roar: true });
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

    foretell(b, u);

    if (u.stun > 0 || u.cast) u.wantX = u.wantY = 0;
    if (u.stun > 0) { u.stun -= dt; return true; }
    if (u.cast) {
      const c = u.cast;
      c.wait -= dt;
      if (c.wait <= 0) {
        // 끝난 기술은 바로 사라지므로 실제로 영웅이 쓰러진 순간에만 결과 화면용 이름을 남긴다.
        const alive = !b.hero.dead;
        const done = MOVES[c.name].act(b, u, type.moves[c.name], c, dt);
        if (alive && b.hero.dead && b.hero.hitBy === u) b.fatalBossMove = c.name;
        if (done) u.cast = null;
      }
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
