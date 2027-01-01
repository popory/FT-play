// 전투 한 판의 상태와 한 틱의 순서. 화면이나 키보드를 전혀 모르며, input과 명령만 받는다.
// 명령, 소환, 이동처럼 기능별 코드는 battle 폴더에 있다.
(function () {
  const Combat = FT.Combat;

  FT.Battle = class {
    constructor(def, seed) {
      this.def = def;
      this.seed = seed;
      this.rng = FT.makeRng(seed);
      this.map = new FT.GameMap(def.mapKind === 'canyon' ? { ...def, cells: def.cells.slice() } : def);
      FT.Field.setup(this);
      this.path = def.path;
      this.rank = FT.pathRank(def.n);
      this.lastKill = -Infinity;
      this.chain = 0;
      this.marchReady = [0, 0, 0];
      this.commandReady = 0;
      this.grid = new FT.Grid(this.map.width, this.map.height, 48);
      this.time = 0;
      this.specialReady = 0;
      this.jobReady = 0;
      this.jobField = null;
      this.status = 'playing';
      this.units = [];
      this.projectiles = [];
      this.birds = [];                // 날아다니는 매, 깔아 둔 덫, 갓 쓰러진 적의 자리(combat/tactics.js)
      this.traps = [];
      this.graves = [];
      this.kegs = [];                 // 불이 붙은 화약통(keg.js)
      this.events = [];
      this.fallen = [];
      this.telegraphs = [];           // 보스 기술의 예고 범위
      this.goal = { ...def.goal };    // { kind, x, y }
      this.capture = 0;               // 방어전에서 적이 군기를 차지한 시간(초)
      this.stats = { damage: { ally: 0, enemy: 0 }, orders: 0, rolls: 0, dodges: 0, counters: 0, rotations: 0, bestChain: 0 };
      this.camp = { x: def.camp[0] * def.tile, y: def.camp[1] * def.tile };
      this.relics = new Set(def.relics);
      this.skills = def.skills || [];
      this.upgrades = { ...def.upgrades }; // 병과별 업그레이드 단계. 이 전투에서만 오른 것도 들어간다
      this.alone = false;               // 유물 '외로운 늑대'가 켜졌는가
      this.charmUsed = 0;
      this.drumReady = 0;
      this.hornReady = { 1: 0, 2: 0 };
      this.echoes = [];                 // 조금 뒤에 한 번 더 이어질 스킬
      this.input = { mx: 0, my: 0, attack: false, skill: false, roll: false };
      this.idleTime = 0;
      this.guided = false;              // 터치로 조작하는가(battle/walk.js)
      this.walk = null;                 // 누른 곳으로 걸어가는 중이면 그 자리와 누른 적
      this.formAngle = def.facing;
      this.orderTarget = 1; // 1, 2, 0(전체)
      this.nextId = 0;
      this.enemyTotal = 0;
      this.groups = [];

      this.allies = def.allies.map(a => this.makeUnit(a, 'ally', {
        squad: a.squad, personality: a.personality, isHero: FT.isHero(a.type), member: a.member, level: a.level || 1, hp: a.hp, fatigue: a.fatigue
      }));
      this.units.push(...this.allies);
      def.groups.forEach(g => this.addGroup(g));
      this.initialEnemies = this.enemyTotal; // 짐꾼이 달아나도 돌파 보너스의 기준은 출전 당시와 같다.
      // 소환 슬롯. 얼굴은 이 전투에 데려온 병사들이고, charge는 부른 뒤로 쓰러뜨린 적의 수다. 고립된 전장에서는 비어 있다.
      this.slot = { faces: this.allies.filter(u => !u.isHero && !def.cutoff).map(u => ({ type: u.typeId, level: u.level, personality: u.personality })), charge: 0, used: 0, spin: null };
      this.targets = this.units.filter(u => u.isTarget);
      this.hero = this.allies.find(u => u.isHero);
      this.controlled = this.hero;
      this.orders = { 1: { name: 'gather', spots: null }, 2: { name: 'gather', spots: null } };
      this.grid.rebuild(this.units);
    }

    // 아군의 지금 수치. u는 { typeId, level, member }다.
    typeFor(u) {
      const base = FT.veteranType(FT.typeOf({ type: u.typeId, level: u.level, gear: u.member?.gear }, this.skills, this.upgrades), u.member);
      if (u.summoned && !u.spirit && !u.stone && FT.mastered(this, 'aid')) {
        const bonus = FT.GROWTH.mastery.aid;
        return FT.perilType({ ...base, atk: base.atk + bonus.attack, armor: base.armor + bonus.armor }, this.def.perils);
      }
      const t = FT.trainedType(u.typeId, base, this.def.training);
      const a = this.def.armed && FT.isHero(u.typeId) && FT.JOB_ATTACKS[this.def.jobId];
      if (!a) return FT.perilType(t, this.def.perils);
      // 공용 병종과 영웅의 고유 기술은 유지하고 호환되는 무기에만 기본 공격 특성을 물려준다.
      return FT.perilType({ ...t, attackProfile: a, weapon: a.weapon, range: a.range, ranged: !!a.shot,
        cleave: a.sweep ? t.cleave : undefined, blast: a.shot === 'fire' ? t.blast : undefined,
        pierce: a.shot === 'arrow' ? t.pierce : undefined, shotSpeed: a.shot === 'fire' ? t.shotSpeed : undefined }, this.def.perils);
    }
    makeUnit(spec, team, extra) {
      const type = team === 'ally' ? this.typeFor({ typeId: spec.type, level: spec.level, member: spec.member, summoned: extra?.summoned, spirit: extra?.spirit, stone: extra?.stone }) : FT.typeOf({ type: spec.type, level: this.def.level });
      const x = spec.at[0] * this.map.tile, y = spec.at[1] * this.map.tile;
      return Object.assign({
        id: this.nextId++, team, typeId: spec.type, type, name: spec.name || type.name,
        x, y, px: x, py: y, homeX: x, homeY: y, vx: 0, vy: 0, kx: 0, ky: 0, r: type.radius, ground: 0,
        facing: team === 'ally' ? this.def.facing : Math.PI - this.def.facing, wantX: 0, wantY: 0, walked: 0,
        hp: type.hp, fatigue: 0, cd: this.rng() * 0.3, skillCd: 0, swing: null, spin: 0, flash: 0, stun: 0,
        roll: null, rollCd: 0, counterUntil: -1,
        kills: 0, damage: 0, healed: 0, lastKill: -Infinity,
        boost: { speed: 1, attack: 1, tire: 1, tempo: 1 }, chill: 0, ward: null, songUntil: -1, songPower: 0, songTempo: 1, songBy: null, markUntil: -1, exposed: 1, markBy: null, opening: false, lastCast: -99,
        lastCombat: -99, hitBy: null, dead: false, surrounded: false, attackers: 0,
        near: null, nearD: Infinity, senseT: 0,
        thinkT: this.rng() * 0.2, plan: { kind: 'goto', x, y, stop: 10 }, target: null, state: 'follow',
        fleeing: false, brashUntil: -1, spent: false, fresh: false, rallyUntil: -1, path: null, pathT: 0
      }, extra);
    }

    has(relic) { return this.relics.has(relic); }
    emit(e) { this.events.push(e); }
    enemiesLeft() {
      let n = 0;
      for (const u of this.units) if (u.team === 'enemy') n++;
      for (const g of this.groups) if (g.waiting) n += g.waiting.length;
      return n;
    }
    livingAllies() { return this.allies.filter(u => !u.dead); }

    // ── 한 틱 진행 ──
    step(dt) {
      if (this.status !== 'playing') return;
      this.time += dt;
      this.grid.rebuild(this.units);
      if (this.input.job) { this.input.job = false; this.castJob(); }
      if (this.jobField) this.updateJob();
      this.updateGroups();
      this.updateSlot();
      this.updateAwareness(dt);
      FT.Field.update(this, dt);
      FT.Relics.refresh(this);
      FT.Pincer.update(this);
      if (this.input.special) { this.input.special = false; this.castSpecial(); }
      if (this.followUp && this.followUp.at <= this.time) {
        const h = this.hero, target = Combat.findInFront(this, h, h.facing, 14);
        if (target && !h.dead && !h.roll && h.stun <= 0 && h.type.ranged) Combat.shoot(this, h, { angle: Math.atan2(target.y - h.y, target.x - h.x), target });
        else if (target && !h.dead && !h.roll && h.stun <= 0) {
          this.emit({ type: 'slash', x: h.x, y: h.y, angle: Math.atan2(target.y - h.y, target.x - h.x), range: 39, team: h.team, wide: 2, weapon: h.type.weapon, mine: h === this.controlled });
          Combat.damage(this, h, target, h.type.atk, h.x, h.y, 80, true);
        }
        this.followUp = null;
      }
      if (this.echoes.length) {
        for (const e of this.echoes) if (e.at <= this.time && !e.unit.dead) Combat.spin(this, e.unit, e.mult, e.spot || e.unit, e.aftershock);
        this.echoes = this.echoes.filter(e => e.at > this.time && !e.unit.dead);
      }

      for (const u of this.units) {
        u.px = u.x; u.py = u.y;
        u.cd -= dt;
        u.skillCd = Math.max(0, u.skillCd - dt);
        u.rollCd = Math.max(0, u.rollCd - dt);
        u.flash = Math.max(0, u.flash - dt);
        u.spin = Math.max(0, u.spin - dt);
        u.chill = Math.max(0, u.chill - dt);
        if (u.dead) continue;
        if (u.stun > 0 && !u.type.boss) { u.stun -= dt; u.wantX = u.wantY = 0; continue; }
        if (u === this.controlled) this.playerControl(u, dt);
        else if (!u.type.boss || !FT.Boss.update(this, u, dt)) FT.AI.update(this, u, dt);
        Combat.updateSwing(this, u, dt);
      }
      for (const t of this.telegraphs) t.t += dt;
      this.telegraphs = this.telegraphs.filter(t => t.t < t.dur && !t.owner.dead);
      this.move(dt);
      Combat.updateProjectiles(this, dt);
      Combat.updateTactics(this, dt);
      FT.Keg.update(this);
      this.updateRest(dt);
      this.cleanUp();
      this.judge(dt);
    }

    cleanUp() {
      if (!this.units.some(u => u.dead)) return;
      for (const u of this.units) {
        if (!u.dead) continue;
        if (u.team === 'enemy') this.slot.charge++;
        else if (!u.summoned) this.fallen.push(u);
      }
      this.units = this.units.filter(u => !u.dead);
      if (this.controlled.dead && !this.hero.dead) {
        this.emit({ type: 'shout', unit: this.hero, text: '내가 이어서 지휘한다!' });
        this.control(this.hero);
      }
    }

    judge(dt) {
      const goal = FT.GOALS[this.goal.kind];
      if (goal.update) goal.update(this, dt);
      const result = this.hero.dead ? 'lost' : goal.check(this);
      if (!result) return;
      this.status = result;
      this.emit({ type: 'end', status: result });
    }
  };
})();
