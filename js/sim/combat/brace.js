// 창벽. 사수 중인 창병은 달려드는 적을 더 세게 찔러 멀리 밀쳐 낸다. 멈춰 서서 싸우거나 쏘는 적에게는 통하지 않는다.
(function () {
  const Combat = FT.Combat, B = FT.BRACE;

  // 창병이 명령받은 자리를 지키고 있는가. 직접 조작하거나 물러나는 병사는 해당하지 않는다.
  Combat.bracing = function (b, u) {
    if (u.team !== 'ally' || u.typeId !== 'spear' || u === b.controlled || u.fleeing) return false;
    const order = b.orders[u.squad], spot = order.name === 'hold' && order.spots.get(u);
    return !!spot && FT.dist(u, spot) < B.stay;
  };

  // 적이 창병 쪽으로 다가오는 속도(px/초). 밀려나는 속도는 세지 않는다.
  const closing = (u, e) => (e.vx * (u.x - e.x) + e.vy * (u.y - e.y)) / (FT.dist(u, e) || 1);

  // 근접 공격이 닿는 순간의 배율. 창벽도, 고지에서 달려온 첫 타격(sim/downhill.js)도 아니면 null이다.
  Combat.brace = function (b, u, target) {
    FT.River.strike(b, u, target); // 다리를 지키던 병사면 물에 빠뜨린다(sim/river.js). 배율에는 영향이 없다
    if (!Combat.bracing(b, u)) return FT.Downhill.strike(b, u, target);
    if (closing(u, target) < B.closing) return null;
    if (!b.braced) {
      b.braced = true;
      b.emit({ type: 'notice', text: '창벽! 사수 중인 창병이 달려드는 적을 밀쳐 냅니다' });
    }
    if (!(b.time < u.braceShout)) {
      u.braceShout = b.time + B.shout;
      b.emit({ type: 'shout', unit: u, text: '창벽!' });
    }
    return B;
  };
})();
