// 약탈 짐꾼. 싸우지 않고 빼앗은 짐을 진 채 전장을 가로질러 달아난다. 달아나기 전에 잡고 이기면 짐값을 금화로 받는다.
// 대형을 풀고 쫓을지, 자리를 지킬지 고르게 하는 적이다. 놓쳐도 잃는 것은 없다. 수치는 data/loot.js와 data/units.js에 있다.
(function () {
  const L = FT.LOOT;
  const Loot = FT.Loot = {
    is: u => !!u.type.loot && u.team === 'enemy',

    // 짐꾼이 들어올 가장자리와 나갈 가장자리. 곧장 이었을 때 진영에 너무 붙지도 멀지도 않은 두 칸을 고른다.
    route(rng, edges, camp) {
      let best = null, low = Infinity;
      for (let i = 0; i < 240; i++) {
        const a = edges[Math.floor(rng() * edges.length)], z = edges[Math.floor(rng() * edges.length)];
        const dx = z[0] - a[0], dy = z[1] - a[1], len = Math.hypot(dx, dy);
        const t = len ? FT.clamp(((camp[0] - a[0]) * dx + (camp[1] - a[1]) * dy) / (len * len), 0, 1) : 0;
        const gap = Math.hypot(a[0] + dx * t - camp[0], a[1] + dy * t - camp[1]);
        const miss = Math.max(0, L.apart - len) + Math.max(0, L.near - gap) * 3 + Math.max(0, gap - L.far);
        if (miss < low) { low = miss; best = [a, z]; }
        if (!miss) break;
      }
      return best;
    },

    // 판단하기 전에 부른다. 짐꾼은 적을 고르지 않고 나갈 곳만 보고 간다.
    update(b) {
      const way = b.def.loot;
      if (!way) return;
      for (const u of b.units) {
        if (!Loot.is(u) || u.dead) continue;
        const exit = { x: way.exit[0] * b.map.tile, y: way.exit[1] * b.map.tile };
        const left = FT.dist(u, exit);
        if (!u.carry) u.carry = { exit, from: Math.max(1, left), until: b.time + L.limit };
        u.target = null;
        u.swing = null;
        u.thinkT = 1;
        u.plan = { kind: 'goto', x: exit.x, y: exit.y, stop: 8 };
        if (!b.lootTold && !u.hidden) {
          b.lootTold = true;
          b.emit({ type: 'notice', text: `약탈 짐꾼! 달아나기 전에 잡고 이기면 금화 ${u.type.loot}`, within: L.notice });
        }
        if (left <= L.exit || b.time >= u.carry.until) Loot.escape(b, u);
      }
    },

    // 전멸전에서 싸울 적이 없으면 짐꾼을 기다리거나 뒤쫓을 필요가 없다.
    leaveIfLast(b) {
      if (!b.def.loot || b.enemiesLeft() !== 1) return;
      const porter = b.units.find(Loot.is);
      if (porter) return Loot.escape(b, porter);
      const group = b.groups.find(g => g.waiting?.some(Loot.is));
      if (!group) return;
      group.waiting = null;
      b.enemyTotal--;
    },

    // 달아난 짐꾼은 쓰러뜨린 적으로도 남은 적으로도 세지 않는다.
    escape(b, u) {
      u.dead = true; // 이 짐꾼을 노리던 병사가 다른 적을 고르게 한다
      b.units = b.units.filter(o => o !== u);
      b.enemyTotal--;
      if (b.lootTold) b.emit({ type: 'notice', text: '짐꾼이 짐을 지고 달아났습니다', within: L.notice });
    },

    // 누가 쓰러뜨렸든 짐은 남는다. 화약통에 휘말려도 된다.
    fell(b, u) {
      if (!Loot.is(u)) return;
      b.loot = (b.loot || 0) + u.type.loot;
      b.emit({ type: 'notice', text: `짐을 되찾았습니다! 이기면 금화 ${u.type.loot}`, within: L.notice });
    },

    // 나갈 때까지 남은 길의 비율. 가장자리 신호의 막대에 쓴다.
    left: u => (u.carry ? FT.clamp(FT.dist(u, u.carry.exit) / u.carry.from, 0, 1) : 1)
  };
})();
