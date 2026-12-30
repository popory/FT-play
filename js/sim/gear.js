// 개인 장비는 정규 대원에게만 귀속한다. 같은 병과의 동료나 임시 지원병에게는 복사하지 않는다.
(function () {
  const { prices, weapon, armor, skill } = FT.GEAR;
  const empty = { weapon: 0, armor: 0, skill: 0 };
  const rates = m => FT.isHero(m.type) ? prices.hero : prices.mercenary;
  FT.gearCooldown = (seconds, gear) => !gear?.skill ? seconds :
    Math.round(seconds * (1 - skill.reduction * gear.skill) * 1000) / 1000;

  // 병과별로 공유하는 능력치와 고유 스킬은 건드리지 않는다.
  FT.gearedType = function (base, gear) {
    if (!gear) return base;
    const t = { ...base, atk: base.atk + weapon.atk * gear.weapon,
      hp: base.hp + armor.hp * gear.armor, armor: base.armor + armor.defense * gear.armor };
    if (gear.skill) {
      if (base.skill) t.skill = { ...base.skill, cooldown: FT.gearCooldown(base.skill.cooldown, gear) };
      else t.interval = FT.gearCooldown(base.interval, gear);
    }
    return t;
  };

  FT.extend(FT.Run, class {
    restoreGear() {
      for (const m of this.party) {
        if (!Object.hasOwn(m, 'gear')) continue;
        const g = m.gear;
        if (g && Object.keys(empty).every(k => Number.isInteger(g[k]) && g[k] >= 0 && g[k] <= rates(m).length)) {
          m.gear = { weapon: g.weapon, armor: g.armor, skill: g.skill };
        } else delete m.gear;
        m.hp = Math.min(m.hp, this.typeOf(m).hp);
      }
    }

    gearCost(m, part) {
      if (!this.party.includes(m) || !Object.hasOwn(empty, part)) return null;
      return rates(m)[(m.gear || empty)[part]] ?? null;
    }

    // 미리보기와 실제 결제에 같은 다음 단계를 쓴다.
    nextGear(m, part) {
      if (this.gearCost(m, part) === null) return null;
      const gear = { ...empty, ...m.gear };
      gear[part]++;
      return gear;
    }

    improveGear(m, part) {
      if (this.status !== 'active' || this.phase !== 'camp' || !this.camp) return false;
      const cost = this.gearCost(m, part);
      if (cost === null || !(this.gold >= cost)) return false;
      const before = this.typeOf(m).hp;
      m.gear = this.nextGear(m, part);
      m.hp += this.typeOf(m).hp - before;
      this.gold -= cost;
      return true;
    }
  });
})();
