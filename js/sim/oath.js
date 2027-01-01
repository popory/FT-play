// 맹세의 반지: 조작을 옮기면 성한 쪽이 새로 맡은 다친 대원에게 체력을 나눠 준다. 수치는 data/relics.js의 oath에 있다.
(function () {
  const R = FT.RELICS.oath;
  const Oath = FT.Oath = {
    ready: b => b.has('oath') && b.time >= (b.oathReady || 0),
    // from에서 to로 조작을 옮길 때 받는 쪽이 얻을 체력의 비율(최대 체력 기준). 주는 쪽은 그 cost배를 잃는다. 두 사람이 비슷해지는 데까지만 나누고, 주는 쪽은 keep을 남긴다.
    gift(from, to) {
      if (!from || from === to || from.dead || to.dead) return 0;
      const a = from.hp / from.type.hp, give = Math.min(R.share, (a - to.hp / to.type.hp) / (1 + R.cost), (a - R.keep) / R.cost);
      return give + Number.EPSILON >= R.least ? give : 0;
    },
    // 매 틱 조작 대상이 바뀌었는지 본다. Tab으로 거쳐 가는 대원에게 쓰지 않도록 잠시 맡은 뒤에 나눈다.
    // 맡던 대원이 쓰러져 조작이 저절로 넘어간 때는 나눌 사람이 없으므로 아무 일도 없다.
    update(b) {
      if (!b.has('oath')) return;
      const u = b.controlled, s = b.oath || (b.oath = { from: b.hero, to: b.hero, since: b.time }); // 전투는 영웅을 맡은 채 시작한다
      if (u !== s.to) { s.to = u; s.since = b.time; }
      if (s.to === s.from || b.time - s.since < R.settle) return;
      const from = s.from, give = Oath.ready(b) ? Oath.gift(from, u) : 0;
      s.from = u;
      if (!give) return;
      // 체력은 소수점까지 나누고 표시만 반올림한다. 최대 체력이 홀수여도 주는 쪽에 절반이 남는다.
      const lost = from.type.hp * give * R.cost, gained = u.type.hp * give;
      from.hp = Math.max(from.type.hp * R.keep, from.hp - lost);
      u.hp = Math.min(u.type.hp, u.hp + gained);
      b.oathReady = b.time + R.cooldown;
      b.emit({ type: 'oath', from, unit: u, lost: Math.round(lost), gained: Math.round(gained) });
    }
  };
})();
