// 유인. 한 부대가 물러나 적을 끌어내고, 자리를 지키던 다른 부대가 받아친다. 지형과 상관없이 두 부대를 나눠 쓸 이유를 만든다.
// 수치는 data/bait.js에 있다.
(function () {
  const B = FT.BAIT;

  // 명령을 듣는 병사가 이 부대에 남아 있는가. 조작 캐릭터와 혼령은 명령을 따르지 않는다.
  const manned = (b, squad) => b.allies.some(u => u.squad === squad && !u.dead && !u.spirit && !u.fleeing && u !== b.controlled);

  // 명령받은 자리를 지키고 있는 병사인가
  const waiting = (b, u) => {
    if (u.team !== 'ally' || u.dead || u.spirit || u.fleeing || u === b.controlled) return false;
    const order = b.orders[u.squad], spot = order?.name === 'hold' && order.spots.get(u);
    return !!spot && FT.dist(u, spot) < B.stay;
  };

  FT.Bait = {
    // 후퇴 엄호가 걸릴 때 부른다. 다른 부대가 사수 중이면 물러나는 병사를 노리던 적이 미끼를 문다.
    start(b, squad, members) {
      const guard = 3 - squad;
      if (b.orders[guard].name !== 'hold' || !manned(b, guard)) return;
      for (const e of b.units) {
        if (e.team !== 'enemy' || e.dead || e.hidden || e.type.boss || e.target === b.controlled || !members.includes(e.target)) continue;
        e.baited = { guard, x: e.x, y: e.y, until: b.time + B.time };
        b.orders[squad].luring = true;
      }
    },

    // 사수를 거뒀다면 곧바로 다시 사수해도 이전 유인이 되살아나지 않는다.
    release(b, squad) {
      for (const e of b.units) if (e.baited?.guard === squad) e.baited = null;
    },

    // 피해를 계산하기 직전에 부른다. 끌려 나온 적이 지키던 병사에게 처음 맞으면 기절한다.
    strike(b, u, target) {
      const from = target.baited;
      if (!from || from.guard !== u.squad || target.hidden || !waiting(b, u)) return;
      if (b.time > from.until) { target.baited = null; return; }
      if (FT.dist(target, from) < B.run) return;
      target.baited = null;
      target.stun = Math.max(target.stun, B.stun);
      target.swing = null;
      if (target.horn || b.time < b.baitShout) return; // 여럿이 한꺼번에 걸려도 한 명만 외친다
      b.baitShout = b.time + B.time;
      b.emit({ type: 'block', unit: target, broken: true });
      b.emit({ type: 'shout', unit: target, text: '함정이다!', avoidLead: true });
    },

    // 한 부대에만 처음 사수를 맡겼을 때 쓰는 법을 한 번 알려준다.
    tell(b, squad) {
      if (b.baitTold || !squad || !manned(b, squad) || !manned(b, 3 - squad) || ['hold', 'retreat'].includes(b.orders[3 - squad].name)) return;
      b.baitTold = true;
      b.emit({ type: 'notice', text: `${3 - squad}군을 후퇴시키면 쫓아온 적을 사수 중인 ${squad}군이 기절시킵니다`, within: FT.CONFIG.notice.news });
    }
  };
})();
