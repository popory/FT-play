// 영웅의 구르기와 회피.
(function () {
  const C = FT.CONFIG;
  const Combat = FT.Combat;

  // 방향을 누르지 않았으면 가까운 적의 반대쪽으로 물러난다. 휘두르던 공격은 그만둔다.
  Combat.startRoll = function (b, u, mx, my) {
    const R = u.type.roll;
    if (!R || u.dead || u.roll || u.rollCd > 0) return false;
    const angle = mx || my ? Math.atan2(my, mx) : u.near && !u.near.dead && u.nearD < C.fatigue.safeDist ? Math.atan2(u.y - u.near.y, u.x - u.near.x) : u.facing;
    // 나를 향해 이미 휘두르던 적이 있으면, 닿지 않는 곳으로 벗어나더라도 피한 것으로 친다.
    const aimed = b.units.some(e => e.team !== u.team && !e.dead && !e.type.ranged && e.swing && !e.swing.done && e.swing.target === u && FT.dist(e, u) <= Combat.reach(e, u) + 10);
    if (b.def.jobId === 'ninja' && u === b.hero) b.lastRoll = { x: u.x, y: u.y, time: b.time };
    u.roll = { t: 0, x: Math.cos(angle), y: Math.sin(angle), dodged: false };
    u.rollCd = R.cooldown;
    u.facing = angle;
    u.swing = null;
    u.cd = 0;
    b.stats.rolls++;
    Combat.addFatigue(u, R.fatigue);
    b.emit({ type: 'roll', unit: u, x: u.x, y: u.y });
    if (aimed) Combat.dodge(b, u);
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

  // 공격이 지나갔다. 잠깐 동안 되받아치기가 세진다.
  Combat.dodge = function (b, u) {
    if (u.roll.dodged) return;
    u.roll.dodged = true;
    b.stats.dodges++;
    if (b.path === 'blade') u.rollCd = Math.max(0, u.rollCd - 0.7);
    u.counterUntil = b.time + u.type.roll.window;
    b.emit({ type: 'dodge', unit: u, x: u.x, y: u.y });
    FT.Relics.onDodge(b, u);
  };
})();
