// 칼과 화살 대신 제 방법으로 싸우는 병과: 매, 덫, 사슬, 혼령. 새 방법은 TACTICS에 항목을 더하고 units.js의 tactic에 그 이름을 적는다.
(function () {
  const C = FT.CONFIG;
  const Combat = FT.Combat;
  const REST = 30;       // 한 번에 기억해 두는 쓰러진 적의 수
  const SPACING = 26;    // 덫끼리 떨어뜨려 놓는 거리(px)
  const HOP = 90;        // 매가 다음 적으로 건너가는 거리(px)

  // 한 전투에서 처음 보여 준 방법만 한 번 설명한다.
  function tell(b, kind, text) {
    b.toldTactics ||= new Set();
    if (b.toldTactics.has(kind)) return;
    b.toldTactics.add(kind);
    b.emit({ type: 'notice', text });
  }

  const foesNear = (b, at, radius, team) => {
    const list = [];
    b.grid.near(at.x, at.y, radius + 24, e => { if (!e.dead && e.team !== team && FT.dist(e, at) <= radius + e.r) list.push(e); });
    return list.sort((p, q) => FT.dist(p, at) - FT.dist(q, at) || p.id - q.id);
  };
  const marked = (b, e) => b.time < e.markUntil;
  const tire = u => Combat.addFatigue(u, C.fatigue.perAttack);

  // 큰 기술을 멈출 수 없는 보스는 다치기만 한다.
  function hold(e, time) {
    if (e.dead || e.type.boss) return;
    e.stun = Math.max(e.stun, time);
    e.swing = null;
  }

  // prefer(b, u, e, d): 싸울 상대를 고를 때 거리에 더하는 값. 낮을수록 먼저 노린다. use(b, u, target, angle): 제 방법을 쓴다.
  const TACTICS = Combat.TACTICS = {
    // 뒷줄에서 쏘는 적과 아직 표적이 아닌 적을 먼저 노린다. 앞줄은 매를 막지 못한다.
    falcon: {
      prefer: (b, u, e) => (e.type.ranged ? -130 : 0) + (e.markUntil - b.time > 1 ? 90 : 0),
      use(b, u, t) {
        if (!t) return;
        tire(u);
        b.birds.push({ owner: u, target: t, x: u.x, y: u.y, px: u.x, py: u.y, angle: Math.atan2(t.y - u.y, t.x - u.x), left: u.type.strikes || 1, seen: [], back: false });
        b.emit({ type: 'falcon', x: u.x, y: u.y, unit: u, mine: u === b.controlled });
        tell(b, 'falcon', `매사냥! 표적이 된 적은 피해를 ${Math.round((u.type.expose - 1) * 100)}% 더 받습니다`);
      }
    },

    // 다가오는 적의 발 앞에 놓는다. 노릴 적이 없으면 바라보는 쪽에 미리 깐다.
    trap: {
      prefer: (b, u, e) => (e.stun > 0 ? 90 : 0) + (e.type.boss ? 60 : 0),
      use(b, u, t, angle) {
        tire(u);
        const at = trapSpot(b, u, t, angle), mine = b.traps.filter(p => p.owner === u);
        if (mine.length >= u.type.traps) b.traps.splice(b.traps.indexOf(mine[0]), 1);
        b.traps.push({ ...at, px: u.x, py: u.y, owner: u, from: b.time, ready: b.time + u.type.arm, until: b.time + u.type.trapTime });
        b.emit({ type: 'trap', x: u.x, y: u.y, unit: u, mine: u === b.controlled });
        tell(b, 'trap', `덫! 밟은 적은 ${u.type.hold}초 동안 묶여 방어력이 사라집니다`);
      }
    },

    // 떨어져서 쏘는 적을 먼저 아군 앞으로 끌어낸다. 사이가 막혔거나 이미 붙은 적은 나중이다.
    hook: {
      prefer: (b, u, e, d) => (e.type.boss ? 60 : d < 60 ? 50 : e.type.ranged ? -90 : -20) + (b.map.lineClear(u.x, u.y, e.x, e.y, 4) ? 0 : 200),
      use(b, u, t) {
        if (!t) return;
        tire(u);
        const also = foesNear(b, t, 60, u.team).filter(e => e !== t && FT.dist(u, e) <= Combat.reach(u, e) + 20);
        for (const e of [t, ...also].slice(0, u.type.links || 1)) drag(b, u, e);
        tell(b, 'hook', '사슬! 끌려온 적은 잠시 비틀거려 방어력이 사라집니다');
      }
    },

    // 곁에 갓 쓰러진 적이 있으면 혼을 부르고, 없으면 혼불을 쏜다.
    raise: {
      prefer: () => 0,
      use(b, u, t, angle) {
        const mine = b.livingAllies().filter(a => a.master === u).length;
        const g = mine < u.type.spirits && b.graves.filter(p => b.time - p.at <= u.type.graveTime && FT.dist(p, u) <= Combat.rangeOf(u) + 20)
          .sort((p, q) => FT.dist(p, u) - FT.dist(q, u) || p.at - q.at)[0];
        if (g) rise(b, u, g); else if (t) Combat.shoot(b, u, { target: t, angle });
      }
    }
  };

  // 공격 준비가 끝나는 순간(attack.js). 고른 적이 그사이 쓰러졌거나 벗어났으면 다른 적을 찾는다.
  Combat.perform = function (b, u, s) {
    let t = s.target;
    if (t && (t.dead || FT.dist(u, t) > Combat.reach(u, t) + 20)) t = Combat.findInFront(b, u, s.angle, 8);
    if (!t && u.type.tactic !== 'trap') return;
    TACTICS[u.type.tactic].use(b, u, t, s.angle);
  };

  Combat.updateTactics = function (b, dt) {
    if (b.birds.length) b.birds = b.birds.filter(p => fly(b, p, dt));
    if (b.traps.length) b.traps = b.traps.filter(p => wait(b, p));
  };

  // ── 매 ──
  // 고른 적에게 곧장 날아가 할퀸 뒤 주인에게 돌아온다. 돌아왔으면 false를 돌려준다.
  function fly(b, p, dt) {
    const u = p.owner, step = u.type.shotSpeed * dt;
    p.px = p.x; p.py = p.y;
    if (!p.back && p.target.dead) next(b, p);
    const to = p.back ? u : p.target, d = Math.hypot(to.x - p.x, to.y - p.y);
    p.angle = Math.atan2(to.y - p.y, to.x - p.x);
    if (d > step + (p.back ? 6 : to.r)) {
      p.x += Math.cos(p.angle) * step; p.y += Math.sin(p.angle) * step;
      return true;
    }
    if (p.back) return false;
    p.x = to.x; p.y = to.y;
    Combat.damage(b, u, to, u.type.atk, u.x, u.y, 0);
    if (!to.dead) {
      const until = b.time + u.type.markTime;
      // 창공낙인처럼 더 오래 남고 약하지 않은 표적은 줄이지 않고, 더 들어간 피해의 지원 실적도 먼저 건 대원에게 둔다.
      if (b.legacyMark || to.markUntil <= until || to.exposed < u.type.expose) Object.assign(to, { markUntil: until, exposed: u.type.expose, markBy: u });
      b.emit({ type: 'mark', unit: to });
    }
    p.seen.push(to);
    p.left--;
    next(b, p);
    return true;
  }

  function next(b, p) {
    p.target = p.left > 0 && foesNear(b, p, HOP, p.owner.team).find(e => !e.hidden && !p.seen.includes(e));
    p.back = !p.target;
  }

  // 표적이 된 적이 더 받은 피해는 매사냥꾼의 지원량으로 센다.
  Combat.creditMark = function (b, target, attacker, dmg) {
    if (!marked(b, target) || attacker.team === target.team) return dmg;
    const more = dmg * (target.exposed - 1);
    target.markBy.healed += more;
    return dmg + more;
  };

  // ── 덫 ──
  function trapSpot(b, u, t, angle) {
    const range = Combat.rangeOf(u);
    let x, y;
    if (t) { // 덫이 벌어질 때쯤 지나갈 자리
      const v = Math.hypot(t.vx, t.vy), ahead = v > 20 ? v * (u.type.arm + 0.1) + t.r : 0;
      x = t.x + (v > 20 ? t.vx / v * ahead : 0); y = t.y + (v > 20 ? t.vy / v * ahead : 0);
    } else { x = u.x + Math.cos(angle) * 64; y = u.y + Math.sin(angle) * 64; }
    const free = q => b.map.isClear(q.x, q.y, 6) && FT.dist(q, u) <= range + 20;
    const open = q => free(q) && !b.traps.some(p => FT.dist(p, q) < SPACING);
    const around = [0, 1, 2, 3, 4, 5].map(i => ({ x: x + Math.cos(angle + i * Math.PI / 3) * SPACING, y: y + Math.sin(angle + i * Math.PI / 3) * SPACING }));
    return [{ x, y }, ...around].find(open) || [{ x, y }, t && { x: t.x, y: t.y }].find(q => q && free(q)) || { x: u.x, y: u.y };
  }

  function wait(b, p) {
    if (b.time >= p.until) return false;
    if (b.time < p.ready) return true;
    const u = p.owner, [hit] = foesNear(b, p, 5, u.team).filter(e => !e.roll);
    if (!hit) return true;
    const caught = u.type.snare ? foesNear(b, p, u.type.snare, u.team).filter(e => !e.roll) : [hit];
    b.emit({ type: 'snap', x: p.x, y: p.y, radius: u.type.snare || 0, units: caught, hold: u.type.hold, mine: u === b.controlled });
    for (const e of caught) {
      if (p.site) { FT.Snares.bite(e); hold(e, u.type.hold); continue; } // 숲의 사냥터가 깐 덫(sim/snares.js)
      // 덫은 발밑에서 닫히므로 측면을 노린 공격으로 치지 않는다.
      Combat.damage(b, u, e, u.type.atk, e.x + Math.cos(e.facing), e.y + Math.sin(e.facing), 0);
      hold(e, u.type.hold);
    }
    return false;
  }

  // ── 사슬 ──
  function drag(b, u, e) {
    b.emit({ type: 'hook', x: u.x, y: u.y, from: u, unit: e, tx: e.x, ty: e.y, hold: e.type.boss ? 0 : u.type.stagger, mine: u === b.controlled });
    Combat.damage(b, u, e, u.type.atk, u.x, u.y, 0);
    if (e.dead || e.type.boss) return;
    const gap = FT.dist(u, e) - u.r - e.r - 8, d = Math.min(u.type.pull / e.type.mass, gap);
    if (d > 0) { // 밀리는 속도가 줄어드는 만큼(battle/movement.js)을 미리 더해 d만큼 끌려오게 한다
      const a = Math.atan2(u.y - e.y, u.x - e.x);
      e.kx = Math.cos(a) * d * 9.2; e.ky = Math.sin(a) * d * 9.2;
    }
    hold(e, u.type.stagger);
  }

  // ── 혼령 ──
  // 쓰러진 자리를 기억해 둔다. 대장과 보스, 통째로 날아갈 화약꾼, 싸울 줄 모르는 짐꾼의 혼은 부르지 못한다.
  Combat.bury = function (b, e) {
    if (e.type.boss || e.type.horn || e.type.keg || e.type.loot) return;
    // 급류 한가운데 쓰러진 적의 혼령은 물속에 갇히지 않도록 떠내려가던 물가에서 부른다.
    const spot = e.adrift && FT.tileBlocked(b.map.groundAt(e.x, e.y)) ? e.adrift.path.at(-1) : e;
    b.graves.push({ x: spot.x, y: spot.y, type: e.typeId, at: b.time });
    if (b.graves.length > REST) b.graves.shift();
  };

  function rise(b, u, g) {
    tire(u);
    b.graves.splice(b.graves.indexOf(g), 1);
    const s = b.makeUnit({ type: g.type, level: u.level, name: '혼령', at: [g.x / b.map.tile, g.y / b.map.tile] }, 'ally', {
      squad: u.squad, personality: 'brave', level: u.level, summoned: true, spirit: true, master: u, calledAt: b.time, leaveAt: b.time + u.type.spiritTime
    });
    s.type = { ...s.type, hp: Math.round(s.type.hp * u.type.spiritHp) };
    s.hp = s.type.hp;
    b.allies.push(s);
    b.units.push(s);
    b.emit({ type: 'raise', unit: s, from: u, x: g.x, y: g.y });
    tell(b, 'raise', `강령! 쓰러진 적의 혼이 ${u.type.spiritTime}초 동안 함께 싸웁니다`);
  }
})();
