// 전장 기록을 기준으로 계산하므로 결과창 재방문이나 이어하기로 경험치를 중복 지급하지 않는다.
(function () {
  const { training, cap, levels, xp, titles, completion, marshalStay } = FT.GROWTH;
  const keys = Object.keys(training);
  const cost = spent => keys.reduce((n, key) => n + spent[key], 0);
  const levelAt = value => levels.filter(at => value >= at).length;
  FT.victoryXP = record => Object.hasOwn(xp, record.tier) ? xp[record.tier] : xp.normal;

  function progress(history) {
    return history.reduce((sum, r) => sum + (r.won ? FT.victoryXP(r) : 0), 0);
  }

  FT.heroTraining = function (raw, history = []) {
    const empty = { power: 0, vitality: 0, aid: 0 };
    if (!raw || !keys.every(k => Number.isInteger(raw[k]) && raw[k] >= 0 && raw[k] <= cap)) return empty;
    if (cost(raw) >= levelAt(progress(history))) return empty;
    return { power: raw.power, vitality: raw.vitality, aid: raw.aid };
  };

  FT.trainedType = function (type, base, spent) {
    if (!spent || !FT.isHero(type) || (!spent.power && !spent.vitality)) return base;
    return { ...base, hp: base.hp + spent.vitality * training.vitality.amount, atk: base.atk + spent.power * training.power.amount };
  };

  FT.mastered = (b, key) => b.def?.training?.[key] === cap;

  // 단련한 영웅 곁의 병사는 덜 다친다. 혼령과 영웅 자신은 제외한다.
  FT.coverMult = function (b, u) {
    const rank = b.def?.training?.vitality;
    if (!rank || u.team !== 'ally' || u.isHero || u.spirit || b.hero.dead) return 1;
    const { radius, cuts } = training.vitality.cover;
    return FT.dist(u, b.hero) < radius ? 1 - cuts[rank] : 1;
  };

  // 기존 보호막으로 막고 남은 피해가 위험 구간에 닿으면 그 타격부터 흡수한다.
  FT.guardHero = function (b, u, damage) {
    if (!u.isHero || !FT.mastered(b, 'vitality') || damage <= 0) return damage;
    const spec = FT.GROWTH.mastery.vitality;
    if (!u.guard && u.hp - damage <= u.type.hp * spec.threshold) {
      u.guard = { left: Math.round(u.type.hp * spec.shield), until: b.time + spec.time };
      b.emit({ type: 'shout', unit: u, text: '단련 · 보호막' });
    }
    if (!u.guard || b.time >= u.guard.until || !u.guard.left) return damage;
    const absorbed = Math.min(u.guard.left, damage);
    u.guard.left -= absorbed;
    b.emit({ type: 'block', unit: u, broken: !u.guard.left });
    return damage - absorbed;
  };

  FT.summonStay = (path, rank, spent) => FT.CONFIG.slot.summon.stay +
    (path === 'marshal' && rank >= 2 ? marshalStay : 0) + (spent?.aid || 0) * training.aid.amount;

  // 전투에서 처음 오는 지원병에 더 붙는 인원. 업그레이드가 먼저 나오면 다음 소환으로 미룬다.
  FT.firstWave = b => b.slot.landed ? 0 : (b.def.training?.aid || 0) * training.aid.first;

  FT.extend(FT.Run, class {
    get growth() {
      const value = progress(this.history), level = levelAt(value), last = this.history.at(-1);
      const gained = last?.won ? FT.victoryXP(last) : 0;
      return { xp: value, level, gained, before: levelAt(value - gained),
        floor: levels[level - 1], next: levels[level], points: level - 1 - cost(this.training), spent: { ...this.training } };
    }

    trainHero(key) {
      if (this.status !== 'active' || !Object.hasOwn(training, key) || this.training[key] >= cap || this.growth.points <= 0) return false;
      const m = this.party.find(u => FT.isHero(u.type));
      if (!m) return false;
      this.training[key]++;
      // 최대 체력이 늘어도 잃은 체력의 양은 같다.
      if (key === 'vitality') m.hp += training.vitality.amount;
      return true;
    }
  });

  FT.renown = function (stats = {}) {
    const count = key => Number.isSafeInteger(stats[key]) && stats[key] > 0 ? stats[key] : 0;
    const wins = Object.keys(FT.GOALS).reduce((n, key) => n + count(key), 0);
    const score = wins + completion * count('wins');
    const rank = titles.filter(t => score >= t.at).length - 1;
    return { score, title: titles[rank].name, next: titles[rank + 1] };
  };
})();
