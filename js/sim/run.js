// 1~10스테이지로 이어지는 한 판(런).
// 전투 → finish → 보상 고르기(take) → 정비(move, hire, pull, leaveCamp) → 다음 스테이지 고르기(choose) → 전투
(function () {
  const C = FT.CONFIG.run, S = FT.CONFIG.slot;
  const PERSONALITIES = ['brave', 'cautious', 'loyal'];

  // 해금한 목록(id 배열)으로 고를 수 있는 것을 정한다. 아무것도 해금하지 않았으면 기본만 나온다.
  FT.makePool = function (done = []) {
    const locked = kind => FT.UNLOCKS.filter(u => u.kind === kind && !done.includes(u.id)).map(u => u.ref);
    const open = (table, kind) => Object.keys(table).filter(k => !locked(kind).includes(k));
    return {
      units: open(FT.UNIT_TYPES, 'unit').filter(t => FT.UNIT_TYPES[t].cost),
      relics: open(FT.RELICS, 'relic'),
      parties: open(FT.PARTIES, 'party'),
      perils: Object.keys(FT.PERILS),
      foes: FT.EXTRA_FOES
    };
  };

  FT.Run = class {
    // stage를 넘기면 그 앞까지 손실 없이 깬 것으로 치고 시작한다(확인용).
    constructor(seed, { party = 'militia', hero = 'hero', pool = FT.makePool(), stage = 1 } = {}) {
      this.jobs = FT.jobProfile();
      this.training = FT.heroTraining();
      this.seed = seed;
      this.partyId = party;
      this.heroId = hero; // 이끄는 영웅(data/heroes.js)
      this.path = 'fury';
      this.pool = pool;
      this.stage = 1;
      this.status = 'active'; // active | won | lost
      this.phase = 'battle';  // battle | reward | camp | choose | over
      this.relics = [];
      this.skills = [];
      this.upgrades = {}; // 병과별 업그레이드 단계(upgrades.js)
      this.gold = C.startGold;
      this.history = [];
      this.party = FT.PARTIES[party].members.map(m => this.recruit(FT.isHero(m.type) ? { ...m, type: hero, name: FT.HEROES[hero].name } : m));
      this.setOptions();
      while (this.stage < Math.min(stage, FT.LAST_STAGE)) this.skipStage();
      this.phase = 'battle';
    }

    // 저장할 내용. 스테이지 후보와 전장은 시드로 다시 만들 수 있으므로 고른 번호만 남긴다.
    toSave() {
      const { seed, partyId, pool, stage, phase, relics, skills, upgrades, gold, history, party, reward, camp } = this;
      return { planning: this.planning, jobs: this.jobs, training: { ...this.training }, path: this.path, heroId: this.heroId, seed, partyId, pool, stage, phase, relics, skills, upgrades, gold, history, party, reward, camp, option: this.option.index };
    }
    static restore({ option, ...fields }) {
      const run = Object.assign(Object.create(FT.Run.prototype), fields, { status: 'active' });
      run.jobs = FT.jobProfile(run.jobs);
      run.training = FT.heroTraining(run.training, run.history);
      if (run.camp && run.camp.pulls === undefined) Object.assign(run.camp, { pulls: 0, last: null }); // 뽑기가 없던 때의 저장
      if (!FT.isHero(run.heroId)) run.heroId = run.party.find(m => FT.isHero(m.type)).type; // 영웅이 로웬뿐이던 때의 저장
      if (!run.upgrades) run.upgrades = {};                                     // 업그레이드가 없던 때의 저장
      run.restoreGear();
      if (run.camp && run.camp.last && !run.camp.last.cells) run.camp.last = null; // 릴이 세 칸이던 때의 결과
      if (!Object.hasOwn(FT.PATHS, run.path)) run.path = 'fury';
      // 손상된 훈련 내역을 버리면 체력도 복원된 최대치까지만 인정한다.
      const hero = run.party.find(m => FT.isHero(m.type));
      if (hero) hero.hp = Math.min(hero.hp, run.typeOf(hero).hp);
      run.setOptions();
      run.option = run.options[option] || run.options[0];
      return run;
    }

    rng(salt) { return FT.makeRng(FT.hash(this.seed, this.stage, salt)); }
    typeOf(m, ranks = this.upgrades) { return FT.trainedType(m.type, FT.typeOf(m, this.skills, ranks), this.training); }
    recruit(m) { return { level: 1, ...m, hp: this.typeOf({ level: 1, ...m }).hp, fatigue: 0 }; }
    get room() { return C.maxParty - this.party.length; }
    get used() { return new Set([...this.party.map(m => m.name), ...this.history.flatMap(h => h.fallen)]); }

    setOptions() {
      this.options = FT.stageOptions(this.seed, this.stage, this.pool.perils || FT.FIRST_PERILS, this.pool.foes || []);
      this.option = this.options[0];
    }
    choose(i) { this.option = this.options[i]; }
    peril(id) { return this.option.perils.includes(id); }

    newBattle(armed = this.jobs.armed) {
      const def = FT.makeStage(this.seed, this.option, this.party);
      return new FT.Battle({ ...def, jobMaster: this.jobs.levels[this.jobs.id] === FT.JOB_MAX, armed, ...this.outfit, heroLevel: this.growth.level, training: { ...this.training }, path: this.path, relics: this.relics, skills: this.skills, upgrades: this.upgrades }, FT.hash(this.seed, this.stage, 3, this.option.index));
    }

    // 끝난 전투를 반영하고, 결과 화면에 보여줄 내용을 돌려준다.
    finish(b) {
      const won = b.status === 'won', o = this.option;
      const record = {
        stage: this.stage, goal: o.goal, tier: o.tier, boss: o.boss, won, time: b.time, gold: won ? o.gold : 0,
        fallen: b.fallen.filter(u => !u.isHero).map(u => u.name), kills: b.enemyTotal - b.enemiesLeft(), called: b.allies.filter(u => u.summoned && !u.spirit).length
      };
      if (won && o.goal === 'breakthrough') {
        const bounty = FT.GOALS.breakthrough.bounty(b.initialEnemies, record.kills);
        if (bounty.met) { record.bounty = bounty.gold; record.gold += bounty.gold; }
      }
      if (b.stats.firstHit != null) record.firstHit = b.stats.firstHit;
      if (b.stats.firstRotate != null) record.firstRotate = b.stats.firstRotate;
      if (this.planning != null) record.planning = Math.round(this.planning);
      this.planning = undefined;
      const refund = won ? b.allies.reduce((sum, u) => sum + (u.dead && !u.summoned ? FT.salvage(u.member) : 0), 0) : 0;
      if (refund) { record.salvage = refund; record.gold += refund; }
      if (won && b.loot) { record.loot = b.loot; record.gold += b.loot; } // 잡은 짐꾼의 짐값(loot.js)
      if (won) record.job = this.trainJob(record);
      record.honors = FT.Honors.record(b, won);
      this.history.push(record);
      this.gold += record.gold;
      this.party = b.livingAllies().filter(u => !u.summoned).map(u => {
        const card = record.honors.roster.find(m => m.name === u.name);
        return { ...u.member, hp: Math.min(u.hp, this.typeOf(u.member).hp), fatigue: u.fatigue, battles: card.battles, kills: card.total };
      }); // 지원병은 돌아간다
      if (!won) this.status = 'lost';
      else if (this.stage === FT.LAST_STAGE) this.status = 'won';
      else {
        if (!this.peril('wounds')) for (const m of this.party) this.rest(m, C.heal, C.rest);
        this.reward = this.makeReward();
        this.phase = 'reward';
        return record;
      }
      this.phase = 'over';
      return record;
    }

    rest(m, heal, fatigue) {
      const max = this.typeOf(m).hp;
      m.hp = Math.min(max, m.hp + max * heal);
      m.fatigue = Math.max(0, m.fatigue - fatigue);
    }

    // ── 보상 ──
    // 세 장 중 두 장은 스테이지를 고를 때 약속한 종류, 한 장은 다른 종류다.
    makeReward() {
      const rng = this.rng(4), tier = FT.TIERS[this.option.tier], main = this.option.reward;
      const other = FT.shuffle(rng, Object.keys(FT.REWARD_KINDS).filter(k => k !== main))[0];
      // 나중에 더한 유물이 없던 원정에서는 예전 목록을 섞어야 뒤이어 뽑는 스킬과 신병도 같은 순서로 나온다.
      const ids = Object.keys(FT.RELICS).filter(id => !FT.RELICS[id].late || this.pool.relics.includes(id));
      const relics = FT.shuffle(rng, ids).filter(id =>
        this.pool.relics.includes(id) && !this.relics.includes(id) && this.stage <= (FT.RELICS[id].last || FT.LAST_STAGE) && (!FT.RELICS[id].needs || this.party.some(m => m.type === FT.RELICS[id].needs)));
      const skills = FT.shuffle(rng, Object.keys(FT.SKILLS)).filter(id => !this.skills.includes(id));
      const names = this.freeNames(rng);
      const cards = [main, main, other].map(kind => {
        if (kind === 'relic' && relics.length) return { kind, id: relics.shift() };
        if (kind === 'skill' && skills.length) return { kind, id: skills.shift() };
        // 고를 유물이나 강화가 떨어져도 신병이 온다. 첫 신병은 한 레벨 높고, 어려운 곳에서는 한 명이 더 온다.
        const level = this.stage >= 6 ? 2 : 1;
        return { kind: 'recruit', members: [level + 1, level].slice(0, tier.recruits).map(lv => this.newcomer(rng, names, lv)) };
      });
      return { cards, picks: Math.min(tier.picks, cards.length) };
    }

    // 지금 새로 올 수 있는 병과. 돕는 병과가 이미 많으면 싸우는 병과만 온다.
    get hirable() {
      const helpers = this.party.filter(m => FT.UNIT_TYPES[m.type].support).length;
      return helpers >= this.party.length * FT.CONFIG.support.share ? this.pool.units.filter(t => !FT.UNIT_TYPES[t].support) : this.pool.units;
    }

    // 이름이 떨어지면 먼저 간 병사의 이름을 이어받은 2세가 온다.
    freeNames(rng) {
      const used = this.used, names = FT.shuffle(rng, FT.RECRUIT_NAMES);
      if (this.camp) for (const o of this.camp.market) used.add(o.member.name);
      return [...names, ...names.map(n => n + ' 2세')].filter(n => !used.has(n));
    }
    newcomer(rng, names, level, type = this.hirable[Math.floor(rng() * this.hirable.length)]) {
      return this.recruit({ type, level, name: names.shift(), personality: PERSONALITIES[Math.floor(rng() * 3)] });
    }

    // 인원이 적은 부대에 넣는다. 자리가 없으면 금화로 바꾼다.
    join(m) {
      if (this.room <= 0) { this.gold += C.noRoomGold; return false; }
      const count = s => this.party.filter(p => p.squad === s).length;
      this.party.push({ ...m, squad: count(1) < count(2) ? 1 : 2 });
      return true;
    }

    take(picked) {
      for (const i of picked.slice(0, this.reward.picks)) {
        const card = this.reward.cards[i];
        if (card.kind === 'relic') this.relics.push(card.id);
        else if (card.kind === 'skill') this.skills.push(card.id);
        else card.members.forEach(m => this.join(m));
      }
      this.reward = null;
      this.openCamp();
    }

    // ── 정비 ──
    openCamp() {
      const rng = this.rng(7), names = this.freeNames(rng), closed = this.peril('barren'); // 폐허에는 용병이 없다
      const offered = [];
      const market = Array.from({ length: closed ? 0 : 3 }, (_, i) => {
        const level = this.hiredLevel(rng);
        const choices = i === 2 && offered[0] === offered[1] ? this.hirable.filter(t => t !== offered[0]) : this.hirable;
        const type = choices.length ? choices[Math.floor(rng() * choices.length)] : undefined;
        const m = this.newcomer(rng, names, level, type);
        offered.push(m.type);
        return { member: m, cost: Math.round(FT.UNIT_TYPES[m.type].cost * C.priceByLevel[level - 1] / 5) * 5, sold: false };
      });
      this.camp = { market, pulls: 0, last: null, closed, rough: this.peril('wounds') };
      this.phase = 'camp';
    }
    hiredLevel(rng) { return 1 + (rng() < (this.stage >= 5 ? 0.6 : 0.15) ? 1 : 0); }

    // 용병 뽑기. 무엇이 나오는지는 시드와 몇 번째 뽑기인지로 정해지므로, 새로고침해도 결과가 바뀌지 않는다.
    // 부대가 가득 차면 업그레이드만 나온다.
    get pullCost() { return S.pull.cost + S.pull.perStage * this.stage + S.pull.step * this.camp.pulls; }
    get pullable() { return !this.camp.closed && (this.room > 0 || this.upgradable.length > 0); }
    canPull() { return this.pullable && this.gold >= this.pullCost; }
    pull() {
      if (!this.canPull()) return null;
      const rng = this.rng(100 + this.camp.pulls), names = this.freeNames(rng), before = this.gold - this.pullCost;
      this.gold = before;
      this.camp.pulls++;
      const { pick, ...spin } = FT.spinSlot(rng, this.room > 0 ? this.hirable.map(type => ({ type })) : [], this.upgradable);
      const result = { ...spin, type: pick.type, level: 1, joined: [], gained: 0 };
      if (spin.upgrade) {
        result.gained = this.raise(pick.type, spin.count);
        this.gold += (spin.count - result.gained) * C.noRoomGold; // 끝까지 오르고 남은 단계는 금화로 받는다
      } else {
        result.level = Math.min(FT.CONFIG.level.max, this.hiredLevel(rng) + (spin.jackpot ? S.jackpotLevel : 0));
        const members = Array.from({ length: spin.count }, () => this.newcomer(rng, names, result.level, pick.type));
        result.joined = members.filter(m => this.join(m)).map(m => m.name);
      }
      return (this.camp.last = { ...result, refund: this.gold - before });
    }

    move(m) { m.squad = 3 - m.squad; }
    canHire(i) { const o = this.camp.market[i]; return !!o && !o.sold && this.gold >= o.cost && this.room > 0; }
    hire(i) {
      if (!this.canHire(i)) return false;
      const o = this.camp.market[i];
      this.gold -= o.cost;
      o.sold = true;
      return this.join(o.member);
    }
    // 정비에서 휴식을 고르면 회복하는 체력 비율과 피로
    get night() { const k = this.camp.rough ? FT.PERILS.wounds.night : 1; return { heal: C.campHeal * k, rest: 100 * k }; }
    canTrain(m) { return !FT.isHero(m.type) && m.level < FT.CONFIG.level.max; }

    // trainee가 있으면 그 병사를 훈련하고, 없으면 모두 쉰다.
    leaveCamp(trainee = null) {
      if (trainee) {
        const before = this.typeOf(trainee).hp;
        trainee.level++;
        trainee.hp += this.typeOf(trainee).hp - before;
      } else for (const m of this.party) this.rest(m, this.night.heal, this.night.rest);
      this.camp = null;
      this.stage++;
      this.setOptions();
      this.phase = 'choose';
    }

    // 확인용: 첫 후보를 손실 없이 깨고 앞에서부터 고른 것으로 친다.
    skipStage() {
      this.gold += this.option.gold;
      this.reward = this.makeReward();
      this.take([0, 1]);
      for (let i = 0; i < 3; i++) this.hire(i);
      this.leaveCamp(this.party.find(m => this.canTrain(m)));
    }
  };
})();
