// 전투 한 판의 상태와 진행. 화면이나 키보드를 전혀 모르며, input과 명령만 받는다.
(function () {
  const C = FT.CONFIG;
  const Combat = FT.Combat;

  FT.Battle = class {
    constructor(def, seed) {
      this.def = def;
      this.seed = seed;
      this.rng = FT.makeRng(seed);
      this.map = new FT.GameMap(def);
      this.grid = new FT.Grid(this.map.width, this.map.height, 48);
      this.time = 0;
      this.status = 'playing';
      this.units = [];
      this.projectiles = [];
      this.events = [];
      this.fallen = [];
      this.telegraphs = [];           // 보스 기술의 예고 범위
      this.goal = { ...def.goal };    // { kind, x, y }
      this.capture = 0;               // 방어전에서 적이 군기를 차지한 시간(초)
      this.stats = { damage: { ally: 0, enemy: 0 }, orders: 0, rolls: 0 };
      this.camp = { x: def.camp[0] * def.tile, y: def.camp[1] * def.tile };
      this.relics = new Set(def.relics);
      this.skills = def.skills || [];
      this.alone = false;               // 유물 '외로운 늑대'가 켜졌는가
      this.charmUsed = 0;
      this.drumReady = 0;
      this.hornReady = { 1: 0, 2: 0 };
      this.echoes = [];                 // 조금 뒤에 이어질 회전베기
      this.input = { mx: 0, my: 0, attack: false, skill: false, roll: false };
      this.idleTime = 0;
      this.formAngle = def.facing;
      this.orderTarget = 1; // 1, 2, 0(전체)
      this.nextId = 0;
      this.enemyTotal = 0;
      this.groups = [];

      this.allies = def.allies.map(a => this.makeUnit(a, 'ally', {
        squad: a.squad, personality: a.personality, isHero: a.type === 'hero', member: a.member, level: a.level || 1, hp: a.hp, fatigue: a.fatigue
      }));
      this.units.push(...this.allies);
      def.groups.forEach(g => this.addGroup(g));
      // 소환 슬롯. 얼굴은 이 전투에 데려온 병사들이고, charge는 부른 뒤로 쓰러뜨린 적의 수다.
      this.slot = { faces: this.allies.filter(u => !u.isHero).map(u => ({ type: u.typeId, level: u.level, personality: u.personality })), charge: 0, used: 0, spin: null };
      this.targets = this.units.filter(u => u.isTarget);
      this.hero = this.allies.find(u => u.isHero);
      this.controlled = this.hero;
      this.orders = { 1: { name: 'gather', spots: null }, 2: { name: 'gather', spots: null } };
      this.grid.rebuild(this.units);
    }

    makeUnit(spec, team, extra) {
      const type = team === 'ally' ? FT.typeOf(spec, this.skills) : FT.typeOf({ type: spec.type, level: this.def.level });
      const x = spec.at[0] * this.map.tile, y = spec.at[1] * this.map.tile;
      return Object.assign({
        id: this.nextId++, team, typeId: spec.type, type, name: spec.name || type.name,
        x, y, px: x, py: y, homeX: x, homeY: y, vx: 0, vy: 0, kx: 0, ky: 0, r: type.radius, ground: 0,
        facing: team === 'ally' ? this.def.facing : Math.PI - this.def.facing, wantX: 0, wantY: 0, walked: 0,
        hp: type.hp, fatigue: 0, cd: this.rng() * 0.3, skillCd: 0, swing: null, spin: 0, flash: 0, stun: 0,
        roll: null, rollCd: 0, counterUntil: -1,
        boost: { speed: 1, attack: 1, tire: 1 }, chill: 0, opening: false, lastCast: -99,
        lastCombat: -99, hitBy: null, dead: false, surrounded: false, attackers: 0,
        near: null, nearD: Infinity, senseT: 0,
        thinkT: this.rng() * 0.2, plan: { kind: 'goto', x, y, stop: 10 }, target: null, state: 'follow',
        fleeing: false, brashUntil: -1, spent: false, fresh: false, rallyUntil: -1, path: null, pathT: 0
      }, extra);
    }

    // advanceAt이 있으면 맵에서 기다리다 진군하고, arriveAt이 있으면 그때 맵에 나타난다.
    addGroup(g) {
      const group = this.groups.length, late = g.arriveAt !== undefined;
      const units = g.units.map(u => this.makeUnit(u, 'enemy', { group, isTarget: !!u.target }));
      this.enemyTotal += units.length;
      this.groups.push({ active: false, advanceAt: late ? g.arriveAt : g.advanceAt, waiting: late ? units : null });
      if (!late) this.units.push(...units);
    }

    // 보스가 부르는 부하. 아군과 떨어진 가장자리에서 나타난다.
    reinforce(counts) {
      const { cols, rows, tile } = this.map, spots = [];
      for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < cols - 1; c++) {
          if ((c > 2 && c < cols - 3 && r > 2 && r < rows - 3) || this.map.blocked(c, r)) continue;
          const x = (c + 0.5) * tile, y = (r + 0.5) * tile;
          if (this.livingAllies().every(a => Math.hypot(a.x - x, a.y - y) > 260)) spots.push([c + 0.5, r + 0.5]);
        }
      }
      const at = spots[Math.floor(this.rng() * spots.length)] || [this.map.cols / 2, this.map.rows / 2];
      spots.sort((a, b) => Math.hypot(a[0] - at[0], a[1] - at[1]) - Math.hypot(b[0] - at[0], b[1] - at[1]));
      const units = Object.entries(counts).flatMap(([type, n]) => Array(n).fill(type)).map((type, i) => ({ type, at: spots[i] || at }));
      this.addGroup({ arriveAt: this.time, units });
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

    // ── 플레이어가 내리는 지시 ──
    setOrder(name, target = this.orderTarget) {
      for (const s of target === 0 ? [1, 2] : [target]) this.assign(s, name);
      this.stats.orders++;
      this.emit({ type: 'order', name, target });
    }

    // spots를 넘기면 그 자리를 이어받아 지킨다. 근접은 근접의, 원거리는 원거리의 자리를 먼저 맡는다.
    assign(squad, name, spots) {
      const members = this.livingAllies().filter(u => u.squad === squad);
      const before = this.orders[squad], wasResting = before.name === 'retreat';
      const order = this.orders[squad] = { name, spots: null, haste: 1, hasteUntil: -1 };
      FT.Relics.onOrder(this, squad, before, order, members);
      if (name === 'hold') {
        const free = [...(spots || [])];
        const take = u => {
          const i = Math.max(0, free.findIndex(p => p.ranged === !!u.type.ranged));
          return free.length ? free.splice(i, 1)[0] : null;
        };
        order.spots = new Map(members.map(u => [u, Object.assign({ x: u.x, y: u.y }, take(u), { ranged: !!u.type.ranged })]));
      }
      for (const u of members) {
        u.thinkT = 0;
        u.brashUntil = -1;
        if (name === 'retreat') u.fresh = false;
        else if (wasResting && u.spent && u.fatigue <= C.rally.returnBelow) { u.spent = false; u.fresh = true; }
      }
    }

    // 조작 캐릭터를 뺀 부대의 평균 상태. 남은 병사가 없으면 null.
    squadStatus(squad) {
      const list = this.livingAllies().filter(u => u.squad === squad && u !== this.controlled && !u.summoned);
      if (!list.length) return null;
      const avg = f => list.reduce((n, u) => n + f(u), 0) / list.length;
      return { size: list.length, fatigue: avg(u => u.fatigue), hp: avg(u => u.hp / u.type.hp) };
    }

    // 교대: 싸우던 부대를 물리고, 쉬던 부대가 그 명령을 이어받는다.
    // 둘 다 싸우는 중이면 더 지친 쪽만 물린다.
    rotate() {
      const a = this.squadStatus(1), b = this.squadStatus(2);
      if (!a || !b) return null;
      const rest1 = this.orders[1].name === 'retreat', rest2 = this.orders[2].name === 'retreat';
      const out = rest1 !== rest2 ? (rest1 ? 2 : 1) : a.fatigue >= b.fatigue ? 1 : 2;
      const next = 3 - out, job = this.orders[out];
      const swapped = this.orders[next].name === 'retreat';
      if (swapped) this.assign(next, job.name === 'retreat' ? 'gather' : job.name, job.spots && [...job.spots.values()]);
      this.assign(out, 'retreat');
      FT.Relics.onRotate(this, next);
      this.stats.orders++;
      this.emit({ type: 'rotate', out, next, swapped });
      return { out, next, swapped };
    }

    // ── 소환 슬롯: 적을 쓰러뜨려 채우고, 내 부대의 얼굴 중에서 무작위로 지원병을 부른다 ──
    get summonCost() { return C.slot.summon.first + C.slot.summon.step * this.slot.used; }
    get canSummon() {
      const s = this.slot;
      return this.status === 'playing' && s.faces.length > 0 && (!s.spin || s.spin.done) && s.charge >= this.summonCost;
    }
    summon(target = this.orderTarget) {
      if (!this.canSummon) return false;
      const s = this.slot, size = n => this.livingAllies().filter(u => u.squad === n).length;
      s.charge -= this.summonCost;
      s.used++;
      s.spin = { ...FT.spinSlot(this.rng, s.faces), from: this.time, shown: 0, done: false, squad: target || (size(1) <= size(2) ? 1 : 2) };
      this.emit({ type: 'spinup' });
      return true;
    }

    updateSlot() {
      for (const u of this.allies) {
        if (!u.summoned || u.dead || this.time < u.leaveAt) continue;
        u.dead = u.left = true; // 쓰러진 것이 아니므로 전사로 다루지 않는다
        this.emit({ type: 'leave', unit: u });
      }
      const p = this.slot.spin;
      if (!p || p.done) return;
      while (p.shown < 3 && this.time >= p.from + p.stops[p.shown]) this.emit({ type: 'reel', i: p.shown++ });
      if (p.shown < 3) return;
      p.done = true;
      const { type, level, personality } = p.pick, jackpot = p.count === 3;
      const units = Array.from({ length: p.count }, (_, i) => {
        const at = this.besideMe(i, FT.UNIT_TYPES[type].radius), lv = Math.min(C.level.max, level + (jackpot ? C.slot.jackpotLevel : 0));
        return this.makeUnit({ type, level: lv, at: [at.x / this.map.tile, at.y / this.map.tile] }, 'ally', { squad: p.squad, personality, level: lv, summoned: true, leaveAt: this.time + C.slot.summon.stay });
      });
      this.allies.push(...units);
      this.units.push(...units);
      const { spots } = this.orders[p.squad];
      if (spots) for (const u of units) spots.set(u, { x: u.x, y: u.y, ranged: !!u.type.ranged });
      this.emit({ type: 'summon', units, count: p.count, unitType: type, level: units[0].level, squad: p.squad });
      if (jackpot) for (const u of units) FT.Relics.rally(this, u, C.rally.time);
    }

    // 조작 캐릭터의 등 뒤부터 살펴, 벽이나 강에 막히지 않은 자리를 찾는다.
    besideMe(i, r) {
      const c = this.controlled;
      for (let k = 0; k < 24; k++) {
        const n = k + i, a = this.formAngle + Math.PI + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.6, d = 44 + Math.floor(k / 8) * 20;
        const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
        if (this.map.isClear(x, y, r) && this.map.lineClear(c.x, c.y, x, y, r)) return { x, y };
      }
      return { x: c.x, y: c.y };
    }

    cycleOrderTarget() { this.orderTarget = this.orderTarget === 1 ? 2 : this.orderTarget === 2 ? 0 : 1; }

    control(u) {
      if (!u || u.dead || u === this.controlled) return;
      this.controlled.thinkT = 0;
      this.controlled = u;
      u.fleeing = false;
      u.target = null;
      u.path = null;
      this.idleTime = 0;
      this.emit({ type: 'control', unit: u });
    }

    cycleControl(dir) {
      const list = this.livingAllies().filter(u => !u.summoned); // 지원병은 명령만 따른다
      const i = list.indexOf(this.controlled);
      this.control(list[(i + dir + list.length) % list.length]);
    }

    activateGroup(i) {
      const g = this.groups[i];
      if (g.active) return;
      g.active = true;
      if (g.waiting) {
        this.units.push(...g.waiting);
        this.emit({ type: 'arrive', group: i, x: g.waiting[0].x, y: g.waiting[0].y });
        g.waiting = null;
      } else this.emit({ type: 'advance', group: i, boss: this.units.find(u => u.group === i && u.type.boss) });
    }

    // ── 집결 대형: 근접은 앞과 옆, 원거리는 뒤 ──
    slotFor(u) {
      let front = 0, back = 0, idx = 0;
      for (const a of this.allies) {
        if (a.dead || a === this.controlled || this.orders[a.squad].name !== this.orders[u.squad].name) continue;
        const i = a.type.ranged ? back++ : front++;
        if (a === u) { idx = i; break; }
      }
      const angles = u.type.ranged ? [160, -160, 130, -130] : [48, -48, 95, -95];
      const ring = Math.floor(idx / 4);
      const a = this.formAngle + angles[idx % 4] * Math.PI / 180;
      const r = 40 + ring * 28;
      const c = this.controlled;
      const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
      return this.map.isClear(x, y, u.r) ? { x, y } : { x: c.x - Math.cos(this.formAngle) * 24, y: c.y - Math.sin(this.formAngle) * 24 };
    }

    // ── 한 틱 진행 ──
    step(dt) {
      if (this.status !== 'playing') return;
      this.time += dt;
      this.grid.rebuild(this.units);
      this.updateGroups();
      this.updateSlot();
      this.updateAwareness(dt);
      FT.Relics.refresh(this);
      if (this.echoes.length) {
        for (const e of this.echoes) if (e.at <= this.time && !e.unit.dead) Combat.spin(this, e.unit, e.mult);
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
      this.updateRest(dt);
      this.cleanUp();
      this.judge(dt);
    }

    updateGroups() {
      this.groups.forEach((g, i) => {
        if (g.active) return;
        if (this.def.groupLull && i > 0 && !g.lullSet && !this.units.some(u => u.team === 'enemy' && u.group < i)) {
          g.lullSet = true;
          g.advanceAt = Math.min(g.advanceAt, this.time + this.def.groupLull);
        }
        if (this.time >= g.advanceAt || (!g.waiting && this.hearsFight(i))) this.activateGroup(i);
      });
    }

    // 가까이에서 싸움이 벌어지면 대기 중인 무리도 합류한다. 적진으로 뛰어들수록 위험해진다.
    hearsFight(i) {
      const home = this.units.find(u => u.group === i);
      return !!home && this.units.some(u => u.team === 'ally' && this.time - u.lastCombat < 0.5 && FT.dist(u, home) < C.ai.alarmRadius);
    }

    // 가까운 적, 포위 여부, 나를 노리는 적의 수
    updateAwareness(dt) {
      for (const u of this.units) { u.attackers = 0; u.ground = this.map.groundAt(u.x, u.y); }
      for (const u of this.units) if (u.target && !u.target.dead && u !== this.controlled && u.target.team !== u.team) u.target.attackers++;
      const sr = C.combat.surroundRadius;
      for (const u of this.units) {
        let close = 0;
        this.grid.near(u.x, u.y, sr + 4, e => {
          if (!e.dead && e.team !== u.team && FT.dist(u, e) < sr + Math.max(0, u.r - 9)) close++;
        });
        u.surrounded = close >= C.combat.surroundCount;

        u.senseT -= dt;
        if (u.senseT <= 0 || (u.near && u.near.dead)) {
          u.senseT = 0.1;
          u.near = null; u.nearD = Infinity;
          this.grid.near(u.x, u.y, 320, e => {
            if (e.dead || e.team === u.team) return;
            const d = FT.dist(u, e);
            if (d < u.nearD) { u.nearD = d; u.near = e; }
          });
        }
      }
      // 집결 대형은 다가오는 적을 향한다.
      const c = this.controlled;
      const want = c.nearD < 300 ? Math.atan2(c.near.y - c.y, c.near.x - c.x) : (this.input.mx || this.input.my) ? Math.atan2(this.input.my, this.input.mx) : this.formAngle;
      this.formAngle = FT.turnToward(this.formAngle, want, 2.5 * dt);
    }

    playerControl(u, dt) {
      const inp = this.input;
      const len = Math.hypot(inp.mx, inp.my);
      u.wantX = len ? inp.mx / Math.max(1, len) : 0;
      u.wantY = len ? inp.my / Math.max(1, len) : 0;
      u.state = 'engage';
      this.idleTime = len || inp.attack || inp.skill || inp.roll ? 0 : this.idleTime + dt;
      if (inp.roll && !u.roll && !(u.rollCd > 0 && u.rollCd <= u.type.roll.buffer)) {
        inp.roll = false;
        if (!u.type.roll) this.emit({ type: 'shout', unit: u, text: '구르기는 영웅만 할 수 있음' });
        else Combat.startRoll(this, u, u.wantX, u.wantY);
      }
      if (u.roll) return; // 구르는 동안 누른 스킬은 일어서면서 쓴다
      if (len && !u.swing) u.facing = FT.turnToward(u.facing, Math.atan2(inp.my, inp.mx), 14 * dt);

      if (inp.skill) {
        inp.skill = false;
        if (!u.type.skill) this.emit({ type: 'shout', unit: u, text: '고유 스킬 없음' });
        else Combat.useSkill(this, u);
      }
      const auto = this.idleTime > C.ai.autoCounterDelay;
      if ((inp.attack || auto) && Combat.canAttack(u)) {
        const t = Combat.findInFront(this, u, u.facing, 2);
        if (t) Combat.startAttack(this, u, t, Math.atan2(t.y - u.y, t.x - u.x));
        else if (inp.attack && !u.type.ranged) Combat.startAttack(this, u, null, u.facing);
      }
    }

    move(dt) {
      for (const u of this.units) {
        if (u.dead) continue;
        if (u.roll) { Combat.moveRoll(u, dt); continue; }
        const sp = Combat.moveSpeed(u) * (u.swing ? 0.4 : 1);
        const k = Math.min(1, dt * 14);
        u.vx += (u.wantX * sp - u.vx) * k;
        u.vy += (u.wantY * sp - u.vy) * k;
        u.x += (u.vx + u.kx) * dt;
        u.y += (u.vy + u.ky) * dt;
        const decay = Math.exp(-10 * dt);
        u.kx *= decay; u.ky *= decay;
      }
      this.grid.rebuild(this.units);
      for (let i = 0; i < 2; i++) this.separate();
      for (const u of this.units) {
        this.map.resolve(u);
        u.walked += Math.hypot(u.x - u.px, u.y - u.py);
      }
    }

    // 버티고 선 유닛은 무겁게 취급해 앞줄이 길을 막게 한다.
    separate() {
      const weight = u => u.type.mass * (u.wantX || u.wantY ? 1 : 4);
      for (const a of this.units) {
        if (a.dead || a.roll) continue; // 구르는 사람은 사이로 빠져나간다
        this.grid.near(a.x, a.y, a.r + 14, o => {
          if (o.id <= a.id || o.dead || o.roll) return;
          let dx = o.x - a.x, dy = o.y - a.y;
          let d = Math.hypot(dx, dy);
          const min = a.r + o.r;
          if (d >= min) return;
          if (d < 0.01) { dx = (a.id % 2 ? 1 : -1) * 0.1; dy = 0.1; d = 0.14; }
          const wa = weight(a), wo = weight(o), push = (min - d) / d;
          const ka = wo / (wa + wo);
          a.x -= dx * push * ka; a.y -= dy * push * ka;
          o.x += dx * push * (1 - ka); o.y += dy * push * (1 - ka);
        });
      }
    }

    // 적과 떨어지면 피로가 풀린다. 뒤로 물러나 쉬는 병사는 체력도 빨리 회복한다.
    updateRest(dt) {
      const F = C.fatigue;
      for (const u of this.units) {
        u.resting = false;
        if (u.fatigue >= C.rally.earnAt) u.spent = true;
        const rear = u.team === 'ally' && u !== this.controlled && u.state === 'rest';
        const rule = rear ? C.rest.rear : C.rest.field;
        if (u.dead || u.nearD <= F.safeDist || this.time - Math.max(u.lastCombat, u.lastCast) <= rule.calmTime) continue;
        const still = !u.wantX && !u.wantY;
        Combat.addFatigue(u, -(still ? rule.fatigue : C.rest.moving) * dt);
        u.resting = still;
        const cap = u.type.hp * rule.hpCap;
        if (still && u.team === 'ally' && u.hp < cap) u.hp = Math.min(cap, u.hp + u.type.hp * rule.hpPerSec * dt);
      }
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
