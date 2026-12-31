// 개인 장비는 정규 대원에게만 귀속한다. 같은 병과의 동료나 임시 지원병에게는 복사하지 않는다.
(function () {
  const { max, prices, hero, mercenary, skill } = FT.GEAR;
  const empty = { weapon: 0, armor: 0, skill: 0 };
  const investment = (m, costs) => Object.keys(empty).reduce((sum, key) =>
    sum + costs.slice(0, m.gear?.[key] || 0).reduce((a, b) => a + b, 0), 0);
  FT.salvage = m => !m?.gear || FT.isHero(m.type) ? 0 :
    Math.floor((m.gearPaid ?? investment(m, prices)) * FT.GEAR.salvage);
  FT.gearTotal = m => Object.keys(empty).reduce((sum, key) => sum + (m.gear?.[key] || 0), 0);
  FT.canEquip = (run, m) => Object.keys(empty).some(key => {
    const cost = run.gearCost(m, key);
    return cost !== null && cost <= run.gold && run.gearOpen(m);
  });

  FT.gearCooldown = (seconds, gear) => !gear?.skill ? seconds :
    Math.round(seconds * (1 - skill.reduction * gear.skill) * 1000) / 1000;

  // 병과별로 공유하는 능력치와 고유 스킬은 건드리지 않는다.
  FT.gearedType = function (base, gear) {
    if (!gear) return base;
    const gain = base.skill ? hero : mercenary; // 고유 스킬은 영웅에게만 있다
    const t = { ...base, atk: base.atk + gain.atk * gear.weapon,
      hp: base.hp + gain.hp * gear.armor, armor: base.armor + gain.defense * gear.armor };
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
        if (g && Object.keys(empty).every(k => Number.isInteger(g[k]) && g[k] >= 0 && g[k] <= max)) {
          m.gear = { weapon: g.weapon, armor: g.armor, skill: g.skill };
          if (!FT.isHero(m.type)) {
            const old = investment(m, FT.GEAR.legacy), current = investment(m, prices);
            // 이전 저장에는 결제액이 없어 당시 가격으로 한 번 계산한다.
            m.gearPaid = m.gearPaid === undefined ? old :
              Number.isInteger(m.gearPaid) && m.gearPaid >= current && m.gearPaid <= old ? m.gearPaid : current;
          }
        } else { delete m.gear; delete m.gearPaid; }
        m.hp = Math.min(m.hp, this.typeOf(m).hp);
      }
    }

    // 레벨이 오른 횟수에서 이미 올린 단계를 뺀다. 금화로 샀던 저장의 장비는 그대로 두고, 레벨이 그만큼 오른 뒤부터 다시 올린다.
    get heroSteps() {
      const m = this.party.find(u => FT.isHero(u.type));
      return m ? Math.max(0, this.growth.level - 1 - FT.gearTotal(m)) : 0;
    }

    // 한 번 연 대장간은 병사를 잃어도 닫히지 않는다. 전투마다 남긴 출전 명부로 확인하므로 따로 저장하지 않는다.
    get armoryOpen() {
      return [this.party.length, ...this.history.map(r => r.honors?.roster.length || 0)].some(n => n >= FT.GEAR.open);
    }
    gearOpen(m) { return FT.isHero(m.type) ? this.heroSteps > 0 : this.armoryOpen; }

    // 이번 단계에 드는 금화. 영웅은 0이고, 더 올릴 단계가 없으면 null이다.
    gearCost(m, part) {
      if (!this.party.includes(m) || !Object.hasOwn(empty, part)) return null;
      const rank = (m.gear || empty)[part];
      return rank >= max ? null : FT.isHero(m.type) ? 0 : prices[rank];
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
      if (cost === null || !(this.gold >= cost) || !this.gearOpen(m)) return false;
      const before = this.typeOf(m).hp;
      if (!FT.isHero(m.type)) m.gearPaid = (m.gearPaid ?? investment(m, prices)) + cost;
      m.gear = this.nextGear(m, part);
      m.hp += this.typeOf(m).hp - before;
      this.gold -= cost;
      return true;
    }
  });
})();
