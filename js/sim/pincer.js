// 협공. 사수하는 부대가 적의 눈을 붙들고, 돌격한 부대가 그 옆이나 뒤를 친다. 어느 쪽에서 돌격할지 고르게 한다.
// 수치는 data/pincer.js에 있다.
(function () {
  const P = FT.PINCER;
  const melee = u => !u.type.ranged && !u.type.support;

  // 명령받은 자리를 지키고 있는 병사인가. 활과 지팡이를 든 병사도 적을 붙들 수 있다
  const guarding = (b, u) => {
    if (u.team !== 'ally' || u.dead || u.spirit || u.fleeing || u === b.controlled) return false;
    const order = b.orders[u.squad], spot = order.name === 'hold' && order.spots.get(u);
    return !!spot && FT.dist(u, spot) < P.stay;
  };

  const Pincer = FT.Pincer = {
    // 사수 병사에게 붙들린 적이면 그 병사의 부대, 아니면 0이다. 보스와 숨은 적은 붙들리지 않는다.
    heldBy(b, e) {
      const u = e.target;
      if (e.team !== 'enemy' || e.dead || e.hidden || e.type.boss || !u || !guarding(b, u) || FT.dist(e, u) > P.hold) return 0;
      return u.squad;
    },

    // 돌격 강화가 걸릴 때 부른다. 사수를 나중에 명령해도 되도록 이때는 다른 부대를 따지지 않는다.
    start(b, members) {
      if (b.legacyPincer) return; // 이전 버전에서 이미 내린 돌격에는 협공을 소급하지 않는다
      for (const u of members) if (u !== b.controlled && !u.fleeing && melee(u)) u.pincer = b.time + P.time;
    },

    // 이 병사가 아직 협공할 힘을 지니고 있는가
    ready: (b, u) => !!u.pincer && b.time <= u.pincer && !u.dead && !u.fleeing && u !== b.controlled,

    // 근접 피해를 계산하기 직전에 부른다. 이미 기절한 적에게는 힘을 쓰지 않아 여럿이 서로 다른 적을 맡는다.
    strike(b, u, target, fromX, fromY) {
      if (!Pincer.ready(b, u) || target.stun > 0) return;
      const squad = Pincer.heldBy(b, target);
      if (!squad || squad === u.squad || !FT.Combat.isFlank(target, fromX, fromY)) return;
      u.pincer = 0;
      // 등을 찔린 적과 어깨를 맞대고 있던 적도 함께 무너진다. 먼저 모두 고른 뒤 기절시킨다.
      for (const e of b.units.filter(e => e === target || FT.dist(e, target) <= P.spread && Pincer.heldBy(b, e) === squad)) {
        e.stun = Math.max(e.stun, P.stun);
        e.swing = null;
      }
      if (target.horn || b.time < b.pincerShout) return; // 여럿이 한꺼번에 쳐도 한 명만 외친다
      b.pincerShout = b.time + P.stun;
      b.emit({ type: 'block', unit: target, broken: true });
      b.emit({ type: 'shout', unit: target, text: '협공!', avoidLead: true, pincer: true });
    },

    // 지금 이 부대로 돌격하면 칠 수 있는, 다른 부대가 붙든 적
    held: (b, squad) => b.units.filter(e => Pincer.heldBy(b, e) === 3 - squad),

    // 사수 부대가 적을 여럿 붙들었고 다른 부대가 돌격할 수 있을 때 쓰는 법을 한 번 알려준다.
    update(b) {
      if (b.pincerTold) return;
      for (const s of [1, 2]) {
        const other = 3 - s;
        if (b.orders[s].name !== 'hold' || ['hold', 'charge'].includes(b.orders[other].name) || b.time < b.marchReady[other]) continue;
        if (!b.allies.some(u => u.squad === other && !u.dead && !u.spirit && !u.fleeing && u !== b.controlled && melee(u))) continue;
        if (Pincer.held(b, other).length < P.tell) continue;
        b.pincerTold = true;
        b.emit({ type: 'notice', text: `${s}군이 붙든 적의 옆이나 뒤를 ${other}군 돌격으로 치면 기절합니다`, within: FT.CONFIG.notice.news });
        return;
      }
    }
  };
})();
