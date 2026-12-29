// 병과 업그레이드. 정비에서 얻은 단계는 원정 내내, 전투 슬롯에서 나온 단계는 그 전투 동안만 간다.
(function () {
  const U = FT.UPGRADES, C = FT.CONFIG.upgrade;
  const tidy = v => Math.round(v * 100) / 100;

  // 병과 수치 t에 업그레이드를 더한다. relics.js의 FT.typeOf가 부른다.
  FT.applyUpgrade = function (t, type, rank) {
    const base = FT.UNIT_TYPES[type], { mult = {}, add = {}, top } = U[type];
    for (const [k, v] of Object.entries(mult)) t[k] = tidy(t[k] + (k === 'interval' ? base[k] : t[k]) * v * rank);
    for (const [k, v] of Object.entries(add)) t[k] = tidy(t[k] + v * rank);
    if (mult.hp) t.hp = Math.round(t.hp);
    if (rank >= C.max) Object.assign(t, top);
  };
  const rankOf = (ranks, type) => ranks[type] || 0;
  const open = (ranks, types) => types.filter(t => U[t] && rankOf(ranks, t) < C.max);

  FT.extend(FT.Run, class {
    rankOf(type) { return rankOf(this.upgrades, type); }
    // 지금 부대에 있고 아직 끝까지 오르지 않은 병과. 병사 수만큼 되풀이되어, 많이 데리고 있는 병과의 업그레이드가 슬롯에 더 자주 나온다.
    get upgradable() { return open(this.upgrades, this.party.map(m => m.type)); }

    // 단계를 올리고 실제로 오른 만큼을 돌려준다. 늘어난 최대 체력만큼 지금 체력도 는다.
    raise(type, by = 1) {
      const gained = Math.min(by, C.max - this.rankOf(type)), old = new Map(this.party.map(m => [m, this.typeOf(m).hp]));
      if (gained <= 0) return 0;
      this.upgrades[type] = this.rankOf(type) + gained;
      for (const m of this.party) m.hp += this.typeOf(m).hp - old.get(m);
      return gained;
    }
    upgradeCost(type) { return C.cost[this.rankOf(type)]; }
    canUpgrade(type) { return this.upgradable.includes(type) && this.gold >= this.upgradeCost(type); }
    upgrade(type) {
      if (!this.canUpgrade(type)) return false;
      this.gold -= this.upgradeCost(type);
      this.raise(type);
      return true;
    }
  });

  FT.extend(FT.Battle, class {
    // 이 전투 동안 단계를 올리고 { rank, gained, units }를 돌려준다.
    get upgradable() { return open(this.upgrades, this.livingAllies().filter(u => !u.summoned).map(u => u.typeId)); }
    raise(type, by = 1) {
      const gained = Math.min(by, C.max - rankOf(this.upgrades, type)), units = this.livingAllies().filter(u => !u.stone && u.typeId === type);
      this.upgrades[type] = rankOf(this.upgrades, type) + gained;
      for (const u of units) {
        const before = u.type.hp;
        u.type = this.typeFor(u);
        u.hp += u.type.hp - before;
      }
      return { rank: this.upgrades[type], gained, units };
    }
  });
})();
