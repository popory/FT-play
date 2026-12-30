// 개인 장비는 정규 대원에게만 귀속한다. 같은 병과의 동료나 임시 지원병에게는 복사하지 않는다.
(function () {
  const { prices, weapon, armor, skill } = FT.GEAR;
  const empty = { weapon: 0, armor: 0, skill: 0 };
  const rates = m => FT.isHero(m.type) ? prices.hero : prices.mercenary;
  const investment = (m, costs) => Object.keys(empty).reduce((sum, key) =>
    sum + costs.slice(0, m.gear?.[key] || 0).reduce((a, b) => a + b, 0), 0);
  FT.salvage = m => !m?.gear || FT.isHero(m.type) ? 0 :
    Math.floor((m.gearPaid ?? investment(m, prices.mercenary)) * FT.GEAR.salvage);
  FT.canEquip = (run, m) => Object.keys(empty).some(key => {
    const cost = run.gearCost(m, key);
    return cost !== null && cost <= run.gold;
  });

  FT.gearCooldown = (seconds, gear) => !gear?.skill ? seconds :
    Math.round(seconds * (1 - skill.reduction * gear.skill) * 1000) / 1000;

  // 병과별로 공유하는 능력치와 고유 스킬은 건드리지 않는다.
  FT.gearedType = function (base, gear) {
    if (!gear) return base;
    const t = { ...base, atk: base.atk + weapon.atk * gear.weapon,
      hp: base.hp + armor.hp * gear.armor, armor: base.armor + armor.defense * gear.armor };
    if (gear.skill) {
      if (base.skill) {
        const s = base.skill;
        t.skill = { ...s, cooldown: FT.gearCooldown(s.cooldown, gear), mult: s.mult * skill.damage,
          radius: s.radius + (gear.skill >= 2 ? skill.radius : 0),
          knockback: s.knockback * (gear.skill >= 2 ? skill.knock : 1), gearRank: gear.skill };
      }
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
          if (!FT.isHero(m.type)) {
            const old = investment(m, FT.GEAR.legacy), current = investment(m, prices.mercenary);
            // 이전 저장에는 결제액이 없어 당시 가격으로 한 번 계산한다.
            m.gearPaid = m.gearPaid === undefined ? old :
              Number.isInteger(m.gearPaid) && m.gearPaid >= current && m.gearPaid <= old ? m.gearPaid : current;
          }
        } else { delete m.gear; delete m.gearPaid; }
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
      if (!FT.isHero(m.type)) m.gearPaid = (m.gearPaid ?? investment(m, prices.mercenary)) + cost;
      m.gear = this.nextGear(m, part);
      m.hp += this.typeOf(m).hp - before;
      this.gold -= cost;
      return true;
    }
  });
})();
