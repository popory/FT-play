// 강의 급류. 차지한 다리 곁을 사수하는 근접 병사가 다리 위의 적을 물에 빠뜨려 하류 건너편으로 떠내려 보낸다.
// 좁은 다리를 지키며 적의 무리를 갈라 놓을지, 건너가서 싸울지를 고르게 한다. 수치는 data/river.js에 있다.
(function () {
  const R = FT.RIVER, T = FT.TILE;

  // 물에 빠질 수 있는 적인가
  const falls = e => !e.dead && !e.adrift && !e.type.boss && e.ground === T.BRIDGE;

  // 교두보 중심이 다리 끝줄에 있기도 한다. 점령 원 밖이어도 같은 다리의 세 칸 너비와 이어진 줄은 모두 인정한다.
  function onBridge(m, p, u) {
    const c = Math.floor(p.x / m.tile), row = Math.floor(u.y / m.tile);
    if (Math.abs(Math.floor(u.x / m.tile) - c) > 1) return false;
    let r = Math.floor(p.y / m.tile);
    while (r !== row) {
      r += Math.sign(row - r);
      if (m.at(c, r) !== T.BRIDGE) return false;
    }
    return true;
  }

  const River = FT.River = {
    // 다리 아래로 흘러가는 길. 마지막 자리는 아군 진영의 반대쪽 물가다. 흘러갈 물이나 올라설 땅이 없으면 null이다.
    lane(b, p) {
      if (p.lane !== undefined) return p.lane;
      const m = b.map, t = m.tile, path = [];
      let c = Math.floor(p.x / t), r = Math.floor(p.y / t);
      while (m.at(c, r) === T.BRIDGE) r++;
      const side = p.x < b.camp.x ? -1 : 1, edges = [];
      for (; path.length < R.rows; r++) {
        const at = [c, c - 1, c + 1].find(k => m.at(k, r) === T.WATER);
        if (at === undefined) break;
        let left = at, right = at;
        while (m.at(left - 1, r) === T.WATER) left--;
        while (m.at(right + 1, r) === T.WATER) right++;
        path.push({ x: (left + right + 1) / 2 * t, y: (r + 0.5) * t });
        edges.push([side < 0 ? left : right, r]);
        c = Math.floor((left + right) / 2);
      }
      // 끝에서부터 올라설 수 있는 물가를 찾는다. 바로 옆이 나무나 바위로 막혔으면 한 줄 위를 본다.
      while (path.length) {
        const [edge, row] = edges.pop(), col = edge + side;
        if (!m.blocked(col, row) && m.at(col, row) !== T.BRIDGE) {
          path.push({ x: (col + 0.5) * t, y: (row + 0.5) * t });
          return p.lane = path;
        }
        path.pop();
      }
      return p.lane = null;
    },

    // 이 병사가 우리 다리 곁에서 명령받은 자리를 지키고 있는가. 직접 조작하거나 물러나는 병사는 해당하지 않는다.
    guarding(b, u) {
      if (!u.outpost || u.dead || u.team !== 'ally' || u === b.controlled || u.fleeing || u.type.ranged || u.type.support) return false;
      const order = b.orderOf(u), spot = order.name === 'hold' && order.spots.get(u);
      return !!spot && FT.dist(u, spot) < FT.BRACE.stay;
    },

    // 지금 적을 빠뜨릴 수 있는 다리인가
    ready: (b, p) => p.owner === 'ally' && b.time >= (p.sweepAt || 0) && !!River.lane(b, p),

    // 근접 공격이 닿는 순간에 부른다. 피해와 밀침은 그대로 들어간다.
    strike(b, u, target) {
      if (b.def.mapKind !== 'river' || !falls(target) || !River.guarding(b, u)) return;
      const p = b.points.find(q => FT.dist(q, u) < q.radius + 46 && River.ready(b, q) && onBridge(b.map, q, target));
      if (!p) return;
      p.sweepAt = b.time + R.every;
      const lane = River.lane(b, p), beside = b.units.filter(e => e !== target && e.team === target.team && !e.hidden && falls(e) && FT.dist(e, target) <= R.near && onBridge(b.map, p, e))
        .sort((a, c) => FT.dist(a, target) - FT.dist(c, target) || a.id - c.id);
      [target, ...beside.slice(0, R.crowd - 1)].forEach((e, i) => {
        // 여럿이 함께 빠지면 옆으로 조금씩 벌려 흘러간다. 물가에서는 같은 곳으로 올라선다.
        const off = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 20;
        e.adrift = { path: lane.map((q, k) => (k < lane.length - 1 ? { x: q.x + off, y: q.y } : q)), i: 0, from: b.time };
        e.swing = null;
        e.thrown = null;
        e.stun = Math.max(e.stun, R.stun);
        e.fatigue = Math.max(e.fatigue, R.tire);
        e.hp = Math.min(e.hp, Math.max(1, e.hp - R.loss));
      });
      b.emit({ type: 'shout', unit: target, text: '풍덩!' });
    },

    // 물에 빠진 동안의 이동. 스스로 움직이거나 다른 병사에게 밀리지 않는다.
    drift(u, dt) {
      const d = u.adrift;
      u.kx = u.ky = u.vx = u.vy = 0;
      u.stun = Math.max(u.stun, R.stun);
      let left = R.speed * dt;
      while (left > 0) {
        const to = d.path[d.i], gap = Math.hypot(to.x - u.x, to.y - u.y);
        if (gap > left) {
          u.x += (to.x - u.x) / gap * left;
          u.y += (to.y - u.y) / gap * left;
          return;
        }
        u.x = to.x; u.y = to.y;
        left -= gap;
        if (++d.i < d.path.length) continue;
        u.adrift = null;
        u.px = u.x; u.py = u.y; // 물가에서 바로 밀려도 물속으로 되돌아가지 않는다
        u.path = null;
        u.thinkT = u.pathT = 0;
        return;
      }
    },

    // 다리를 처음 차지했을 때 쓰는 법을 한 번 알려준다.
    tell(b) {
      if (b.riverTold) return;
      b.riverTold = true;
      b.emit({ type: 'notice', text: '다리 곁에서 사수하면 근접병이 다리 위의 적을 강물에 빠뜨립니다', within: FT.CONFIG.notice.news });
    }
  };
})();
