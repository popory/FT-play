// 구릉의 고지에서 달려 내려가는 돌격. 고지를 계속 지킬지, 적이 다가온 때를 골라 버리고 칠지를 고르게 한다.
// 수치는 data/downhill.js에 있다.
(function () {
  const D = FT.DOWNHILL;

  FT.Downhill = {
    // 돌격 강화가 걸릴 때 부른다. 우리 고지의 힘을 받고 있는 근접 병사만 준비한다. 조작 캐릭터는 명령으로 움직이지 않으므로 뺀다.
    start(b, members) {
      if (b.def.mapKind !== 'hills') return;
      for (const u of members) {
        if (!u.outpost || u === b.controlled || u.fleeing || u.type.ranged || u.type.support) continue;
        u.downhill = { x: u.x, y: u.y, until: b.time + D.time };
      }
    },

    // 근접 공격이 닿는 순간의 배율. 충분히 달려온 첫 타격이 아니면 null이다.
    strike(b, u, target) {
      const from = u.downhill;
      if (!from) return null;
      // 이미 맞붙어 있다면 첫 타격은 평타다. 나중에 멀리 이동해도 두 번째 적에게 힘이 실리지 않는다.
      u.downhill = null;
      if (u === b.controlled || u.fleeing || b.time > from.until || FT.dist(u, from) < D.run) return null;
      if (!target.type.boss && !target.roll) {
        target.stun = Math.max(target.stun, D.stun);
        target.swing = null;
        b.emit({ type: 'crash', x: target.x, y: target.y, unit: target });
      }
      return D;
    },

    // 고지를 처음 차지했을 때 쓰는 법을 한 번 알려준다.
    tell(b) {
      if (b.downhillTold) return;
      b.downhillTold = true;
      b.emit({ type: 'notice', text: '고지에서 돌격하면 충분히 달린 근접병이 첫 적을 넘어뜨립니다', within: FT.CONFIG.notice.news });
    }
  };
})();
