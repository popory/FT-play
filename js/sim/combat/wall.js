// 벽치기: 회전베기를 맞은 적의 등 뒤 가까이에 바위, 나무, 물이 있으면 그곳까지 날아가 부딪히고, 다치며 기절한다. 기절한 동안에는 방어력이 0이다.
// 어디서 회전베기를 쓸지, 적을 어느 쪽에 몰아 둘지를 고르게 하는 규칙이다. 수치는 data/knockback.js에 있다.
(function () {
  const W = FT.WALL_HIT, Combat = FT.Combat;
  const FLY = 0.4; // 날아가는 동안으로 치는 시간(초). 그 안에 벽에 닿지 못하면 보통의 밀침으로 끝난다

  // angle 쪽으로 reach 안에 있는 벽까지의 거리. 없으면 null. 전장의 끝은 벽으로 치지 않는다.
  function wallBehind(map, u, angle, reach) {
    for (let d = 4; d <= reach; d += 4) {
      const x = u.x + Math.cos(angle) * d, y = u.y + Math.sin(angle) * d;
      if (x < u.r || y < u.r || x > map.width - u.r || y > map.height - u.r) return null;
      if (!map.isClear(x, y, u.r)) return d;
    }
    return null;
  }

  // 회전베기의 피해와 밀침이 끝난 뒤, 벽을 등진 적만 벽에 닿을 만큼 더 세게 날린다.
  Combat.throwToWall = function (b, u, targets) {
    for (const e of targets) {
      if (e.dead || e.type.boss) continue;
      const a = Math.atan2(e.y - u.y, e.x - u.x), d = wallBehind(b.map, e, a, W.reach / e.type.mass);
      if (d === null) continue;
      const v = 220 + d * 10; // 밀리는 속도는 1초에 10배꼴로 줄어든다(battle/movement.js)
      e.kx = Math.cos(a) * v; e.ky = Math.sin(a) * v;
      e.thrown = { by: u, until: b.time + FLY };
    }
  };

  // (dx, dy)는 지형이 e를 밀어낸 만큼이다.
  Combat.hitWall = function (b, e, dx, dy) {
    const t = e.thrown;
    if (!t || e.dead || e.kx * dx + e.ky * dy >= 0) return;
    e.thrown = null; // 한 번 날아갈 때 한 번만 부딪힌다
    if (b.time > t.until) return;
    e.kx = e.ky = 0;
    e.stun = Math.max(e.stun, W.stun);
    e.swing = null;
    b.emit({ type: 'crash', x: e.x, y: e.y, unit: e });
    if (!b.wallTold) {
      b.wallTold = true;
      b.emit({ type: 'notice', text: '벽에 부딪힌 적 기절! 방어력이 없는 지금 몰아치세요', within: W.stun });
    }
    Combat.hurt(b, t.by, e, W.damage);
  };
})();
