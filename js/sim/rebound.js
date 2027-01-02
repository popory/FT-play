// 메아리 방패: 사수 자리를 지키는 병사가 정면으로 날아온 화살을 쏜 적에게 되돌려 보낸다. 수치는 data/relics.js의 rebound에 있다.
(function () {
  const R = FT.RELICS.rebound, { dist } = FT;
  FT.Rebound = {
    // 이번 틱이 시작될 때 날아오고 있던 화살만 준비한다. 발사하자마자 맞는 화살은 막을 틈이 없다.
    update(b) {
      if (!b.has('rebound')) return;
      for (const p of b.projectiles) if (p.team === 'enemy' && !p.blast) p.reboundReady = true;
    },
    // 방패 회랑과 모래시계, 병사의 이동을 모두 적용한 뒤 실제로 맞을 병사에게만 판정한다.
    turn(b, u, p) {
      if (p.team !== 'enemy' || u === b.controlled || u.fleeing || u.stun > 0 || b.time < (u.reboundAt || 0)) return false;
      const order = b.orderOf(u), spot = order.name === 'hold' && order.spots?.get(u);
      if (!spot || dist(u, spot) >= R.stand || FT.Combat.isFlank(u, p.x - p.vx * 0.1, p.y - p.vy * 0.1)) return false;
      reflect(b, u, p);
      return true;
    }
  };

  // 쏜 적이 쓰러졌거나 보이지 않으면 온 길로 돌아간다. 쓰러뜨린 공은 되돌린 병사의 몫이다.
  function reflect(b, u, p) {
    const foe = p.owner, seen = foe && !foe.dead && !foe.hidden, speed = Math.hypot(p.vx, p.vy);
    const angle = seen ? Math.atan2(foe.y - p.y, foe.x - p.x) : Math.atan2(-p.vy, -p.vx);
    Object.assign(p, { team: 'ally', owner: u, reboundReady: false, angle, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      atk: p.atk * R.power, left: (seen ? dist(foe, p) : 0) + R.extra, seen: [], hits: 1 });
    u.reboundAt = b.time + R.cooldown;
    u.lastCombat = b.time;
    b.emit({ type: 'rebound', unit: u, x: p.x, y: p.y, angle, shot: p });
  }
})();
