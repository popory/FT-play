// 난전에서 무엇을 보여 주고 무엇을 덜어낼지 고른다. 전투 규칙에는 영향을 주지 않는다. 기준과 시간은 data/config.js의 cues에 있다.
// 설정의 "숫자와 막대 모두 보기"를 켜면(full) 덜어내지 않는다.
(function () {
  const { cues, fatigue } = FT.CONFIG;

  FT.extend(FT.Renderer, class {
    // 매의 표적이 되어 피해를 더 받는 동안인가
    marked(u) { return u.markUntil > this.b.time; }

    // 피해와 치유 숫자는 내가 주고받은 것과, 매의 표적이 받은 것만 띄운다.
    showsHit(e) { return this.full || e.mine || e.controlled || this.marked(e.unit); }
    showsHeal(e) { return this.full || e.unit === this.b.controlled; }

    // 머리 위 체력 막대의 짙기. 0이면 그리지 않는다. 병사의 체력과 피로는 아래의 부대 카드에서 언제나 볼 수 있다.
    barLevel(u) {
      const hurt = u.hp < u.type.hp, ally = u.team === 'ally';
      if (u === this.b.controlled || u.isHero || u.type.boss) return 1;
      if (this.full) return hurt || (ally && u.fatigue > 45) ? 1 : 0;
      if (ally) return u.hp <= u.type.hp * cues.wounded || u.fatigue >= fatigue.exhausted ? 1 : 0;
      if (!hurt) return 0;
      if (u.type.horn) return 1;           // 약탈대장은 잡을 때까지 지켜본다
      const left = (this.struck.get(u.id) ?? -Infinity) + cues.struck - this.b.time; // 방금 맞은 적
      return FT.clamp(left / 0.3, 0, 1);
    }

    // 적의 상태표는 칠 기회인 기절만 남긴다. 아군과 보스는 모두 보인다.
    showsState(u) { return this.full || u.team === 'ally' || !!u.type.boss; }
  });
})();
