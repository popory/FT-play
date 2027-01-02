// 전투 중의 입력과 명령을 기록했다가, 같은 전투를 멈춘 시점까지 되살린다.
// 전투는 시드와 입력이 같으면 항상 똑같이 흘러가므로 병사의 상태를 통째로 저장하지 않아도 된다.
(function () {
  const MOVE = 0, SKILL = 1, ORDER = 2, ROTATE = 3, CONTROL = 4, SUMMON = 5, ROLL = 6;
  const ORDERS = Object.keys(FT.ORDERS);
  const CANCEL_ACTIONS = 8, GUIDE = 9, WALK = 10, CHASE = 11, JOB = 12, SPECIAL = 13;
  const WIDE = 8192; // 누른 곳은 y * WIDE + x로 남긴다. 전장의 폭보다 넉넉해야 한다
  const moveCode = i => (Math.sign(i.mx) + 1) * 6 + (Math.sign(i.my) + 1) * 2 + (i.attack ? 1 : 0);

  FT.Journal = class {
    // saved를 넘기면 replay()로 그 시점까지 되살린 뒤 이어서 기록한다.
    constructor(b, saved = null) {
      this.b = b;
      this.tick = 0;
      this.log = saved ? [...saved.log] : [];  // 틱, 종류, 값을 차례로 이어 붙인 숫자 목록
      this.saved = saved;
      // 예전 전투에서는 용병 E와 전직 효과가 없었다. 이어서 플레이한 틱부터만 새 규칙을 적용한다.
      this.skillFrom = saved ? saved.skillFrom ?? saved.tick : 0;
      // 비단 걸음은 펼친 시점의 반경이 사라질 때까지 유지된다.
      this.silkFrom = saved ? saved.silkFrom ?? saved.tick : 0;
      // 이어 하기 전에 펼친 모래시계는 사라질 때까지 예전 규칙을 쓴다.
      this.hourglassFrom = saved ? saved.hourglassFrom ?? saved.tick : 0;
      // 예전 터치 조작은 용병의 E를 스스로 쓰지 않았다. 저장한 시점까지는 그대로 재생한다.
      this.unitSelfFrom = saved ? saved.unitSelfFrom ?? saved.tick : 0;
      // 이미 일어난 완벽 회피의 기절 거리와 남은 시간을 바꾸지 않는다.
      this.cloakFrom = saved ? saved.cloakFrom ?? saved.tick : 0;
      // 예전 서리 화살은 더 긴 둔화를 2초로 줄였다. 저장한 시점까지는 그대로 재생한다.
      this.frostFrom = saved ? saved.frostFrom ?? saved.tick : 0;
      // 이전 전투는 저장할 때까지 원래 지정한 병사에게만 치유를 시도한다.
      this.healFrom = saved ? saved.healFrom ?? saved.tick : 0;
      // 예전 수호사는 방금 보호막을 얻은 아군에게도 덧씌웠다. 저장한 시점까지는 그대로 재생한다.
      this.wardFrom = saved ? saved.wardFrom ?? saved.tick : 0;
      // 예전 매는 창공낙인의 긴 표적을 제 표적 시간으로 줄였다. 저장한 시점까지는 그대로 재생한다.
      this.markFrom = saved ? saved.markFrom ?? saved.tick : 0;
      // 예전에는 맡겨 둔 녹스가 후퇴 중에도 먼 적에게 뛰어들었다. 저장한 시점까지는 그대로 재생한다.
      this.leapFrom = saved ? saved.leapFrom ?? saved.tick : 0;
      // 예전에는 첫 공격의 기세와 음양사의 보호막이 더 길게 남은 시간을 줄였다. 저장한 시점까지는 그대로 재생한다.
      this.keepFrom = saved ? saved.keepFrom ?? saved.tick : 0;
      // 이전 기록은 저장 시점까지 영웅이 서던 자리를 그대로 재현한다.
      this.homeFrom = saved ? saved.homeFrom ?? saved.tick : 0;
      // 멈춘 동안 같은 틱에 명령을 더 내릴 수 있어 협공은 틱 대신 입력 배열의 위치로 구분한다.
      this.pincerFrom = saved ? saved.pincerFrom ?? saved.log.length : 0;
      // 쇠뇌가 없던 보스전은 끝날 때까지 당시의 거점으로 진행한다. 다시 저장해도 이 선택을 유지한다.
      this.ballista = !saved || saved.ballista === true;
      if (!this.ballista && b.def.mapKind === 'arena') b.points = b.points.filter(p => p.load === undefined);
      this.at = 0;
      this.move = moveCode(b.input);
      this.deaths = [];                        // 되살리는 동안 쓰러진 병사. 바닥에 다시 눕히는 데 쓴다
    }

    // 전투 기록만 손상된 경우에도 원정과 출전 부대는 그대로 살린다.
    static valid(saved) {
      const { tick, log, target, sum } = saved;
      const natural = n => Number.isSafeInteger(n) && n >= 0;
      if (saved.skillFrom != null && (!natural(saved.skillFrom) || saved.skillFrom > tick)) return false;
      if (saved.silkFrom != null && (!natural(saved.silkFrom) || saved.silkFrom > tick)) return false;
      if (saved.hourglassFrom != null && (!natural(saved.hourglassFrom) || saved.hourglassFrom > tick)) return false;
      if (saved.unitSelfFrom != null && (!natural(saved.unitSelfFrom) || saved.unitSelfFrom > tick)) return false;
      if (saved.cloakFrom != null && (!natural(saved.cloakFrom) || saved.cloakFrom > tick)) return false;
      if (saved.frostFrom != null && (!natural(saved.frostFrom) || saved.frostFrom > tick)) return false;
      if (saved.healFrom != null && (!natural(saved.healFrom) || saved.healFrom > tick)) return false;
      if (saved.wardFrom != null && (!natural(saved.wardFrom) || saved.wardFrom > tick)) return false;
      if (saved.markFrom != null && (!natural(saved.markFrom) || saved.markFrom > tick)) return false;
      if (saved.leapFrom != null && (!natural(saved.leapFrom) || saved.leapFrom > tick)) return false;
      if (saved.keepFrom != null && (!natural(saved.keepFrom) || saved.keepFrom > tick)) return false;
      if (saved.homeFrom != null && (!natural(saved.homeFrom) || saved.homeFrom > tick)) return false;
      if (!natural(tick) || !natural(sum) || !natural(target) || target > 2) return false;
      if (!Array.isArray(log) || log.length % 3) return false;
      if (saved.pincerFrom != null && (!natural(saved.pincerFrom) || saved.pincerFrom % 3 || saved.pincerFrom > log.length)) return false;
      if (saved.ballista != null && typeof saved.ballista !== 'boolean') return false;
      const limits = {
        [CANCEL_ACTIONS]: 0, [JOB]: 0, [SPECIAL]: 0,
        [MOVE]: 17, [SKILL]: 0, [ORDER]: ORDERS.length * 3 - 1, [ROTATE]: 0,
        [CONTROL]: Number.MAX_SAFE_INTEGER, [SUMMON]: 2, [ROLL]: 0,
        [GUIDE]: 1, [WALK]: WIDE * WIDE, [CHASE]: Number.MAX_SAFE_INTEGER,
      };
      let previous = 0;
      for (let i = 0; i < log.length; i += 3) {
        const time = log[i], kind = log[i + 1], value = log[i + 2];
        if (!natural(time) || time < previous || time > tick) return false;
        if (!natural(kind) || !Object.hasOwn(limits, kind) || !natural(value) || value > limits[kind]) return false;
        previous = time;
      }
      return true;
    }

    note(kind, value = 0) { this.log.push(this.tick, kind, value); }

    // ── 플레이어의 지시. 전투에 전하면서 기록한다 ──
    step(dt) {
      const { input, controlled } = this.b;
      // 대기 중에는 걷지 않고, 실제 구르기를 시작하는 한 틱에만 예약 방향을 쓴다.
      const aim = this.rollAim;
      const ready = aim && controlled === aim.unit && !controlled.roll &&
        controlled.stun <= dt && controlled.rollCd <= dt;
      // 전투에서 대기 시간을 한 틱 줄인 뒤 예약 가능 여부를 본다.
      // 병사이거나 예약하기 이른 경우에는 C를 함께 눌러도 짧은 이동을 살린다.
      const roll = controlled.type.roll;
      const pending = input.roll && roll && (controlled.roll || controlled.rollCd - dt <= roll.buffer);
      const tap = pending ? (ready ? aim : null) : this.moveTap;
      this.moveTap = null;
      const useTap = tap && !input.mx && !input.my;
      if (useTap) { input.mx = tap.mx; input.my = tap.my; }
      // 한 화면에서 여러 틱을 진행해도 눌렀다 뗀 공격은 첫 틱에만 적용한다.
      const attackTap = this.attackTap && !input.attack;
      this.attackTap = false;
      if (attackTap) input.attack = true;
      const m = moveCode(input);
      if (m !== this.move) { this.move = m; this.note(MOVE, m); }
      this.b.step(dt);
      if (attackTap) input.attack = false;
      if (useTap) { input.mx = 0; input.my = 0; }
      if (!input.roll) this.rollAim = null;
      this.tick++;
      // 조작 병사가 전사해 영웅으로 돌아오는 경우도 수동 전환과 같다.
      if (controlled !== this.b.controlled) this.cancelActions();
    }

    // 새 조작자에게 이전 병사의 미사용 입력을 넘기지 않는다.
    // 취소가 기록되지 않은 예전 전투는 당시 입력 순서 그대로 복원한다.
    cancelActions() {
      this.attackTap = false;
      this.moveTap = null;
      this.rollAim = null;
      const input = this.b.input;
      if (!input.skill && !input.roll && !input.job && !input.special) return;
      this.note(CANCEL_ACTIONS);
      this.apply(CANCEL_ACTIONS);
    }
    job() { this.note(JOB); this.b.input.job = true; }
    special() { this.note(SPECIAL); this.b.input.special = true; }
    skill() { this.note(SKILL); this.b.input.skill = true; }
    roll() { this.note(ROLL); this.b.input.roll = true; }
    order(name) { this.note(ORDER, ORDERS.indexOf(name) * 3 + this.b.orderTarget); this.b.setOrder(name); }
    rotate() {
      const result = this.b.rotate();
      // 실패한 교대는 전투를 바꾸지 않는다. 이전 저장의 교대 기록은 그대로 재생한다.
      if (result) this.note(ROTATE);
      return result;
    }
    summon() { if (!this.b.canSummon) return false; this.note(SUMMON, this.b.orderTarget); return this.b.summon(); }
    control(u) { this.switch(() => this.b.control(u)); }
    // 터치 조작을 켜고 끄기, 누른 곳으로 가기, 누른 적과 싸우기
    guide(on) { if (this.b.guided !== on) { this.note(GUIDE, on ? 1 : 0); this.b.setGuided(on); } }
    walk(x, y) {
      const { map } = this.b, v = Math.round(FT.clamp(y, 0, map.height)) * WIDE + Math.round(FT.clamp(x, 0, map.width));
      // 먼저 눌렀다 뗀 방향으로 새 목적지를 취소하지 않는다. 계속 누른 키는 그대로 우선한다.
      this.moveTap = null;
      this.note(WALK, v);
      this.apply(WALK, v); // 되살릴 때와 똑같이 반올림한 자리로 보낸다
    }
    chase(u) {
      this.moveTap = null;
      this.note(CHASE, u.id);
      this.b.chase(u);
    }
    cycleControl(dir) { this.switch(() => this.b.cycleControl(dir)); }
    switch(act) {
      const before = this.b.controlled;
      act();
      if (this.b.controlled === before) return;
      this.note(CONTROL, this.b.controlled.id);
      this.cancelActions();
    }

    // ── 되살리기 ──
    apply(kind, v) {
      const b = this.b;
      if (kind === MOVE) { b.input.mx = Math.floor(v / 6) - 1; b.input.my = Math.floor(v % 6 / 2) - 1; b.input.attack = v % 2 === 1; this.move = v; }
      else if (kind === JOB) b.input.job = true;
      else if (kind === SPECIAL) b.input.special = true;
      else if (kind === SKILL) b.input.skill = true;
      else if (kind === ROLL) b.input.roll = true;
      else if (kind === CANCEL_ACTIONS) b.input.special = b.input.job = b.input.skill = b.input.roll = false;
      else if (kind === ORDER) b.setOrder(ORDERS[Math.floor(v / 3)], v % 3);
      else if (kind === ROTATE) b.rotate();
      else if (kind === SUMMON) b.summon(v);
      else if (kind === CONTROL) b.control(b.allies.find(u => u.id === v));
      else if (kind === GUIDE) b.setGuided(v === 1);
      else if (kind === WALK) b.walkTo(v % WIDE, Math.floor(v / WIDE));
      else if (kind === CHASE) b.chase(b.units.find(u => u.id === v));
    }

    // more()가 참인 동안 진행한다. 저장한 시점에 이르면 true.
    replay(more = () => true) {
      const b = this.b, log = this.log, end = this.saved.tick;
      for (let n = 0; ; n++) {
        while (this.at < log.length && log[this.at] <= this.tick) {
          b.legacyPincer = this.at < this.pincerFrom;
          this.apply(log[this.at + 1], log[this.at + 2]);
          b.legacyPincer = false;
          this.at += 3;
        }
        if (this.tick >= end || b.status !== 'playing') return true;
        if (n % 8 === 7 && !more()) return false;
        b.legacySkill = this.tick < this.skillFrom;
        b.legacySilk = this.tick < this.silkFrom;
        b.legacyHourglass = this.tick < this.hourglassFrom;
        b.legacyUnitSelf = this.tick < this.unitSelfFrom;
        b.legacyCloak = this.tick < this.cloakFrom;
        b.legacyFrost = this.tick < this.frostFrom;
        b.legacyHeal = this.tick < this.healFrom;
        b.legacyWard = this.tick < this.wardFrom;
        b.legacyMark = this.tick < this.markFrom;
        b.legacyLeap = this.tick < this.leapFrom;
        b.legacyKeep = this.tick < this.keepFrom;
        b.legacyHome = this.tick < this.homeFrom;
        b.step(FT.CONFIG.step);
        b.legacySkill = false;
        b.legacySilk = false;
        b.legacyHourglass = false;
        b.legacyUnitSelf = false;
        b.legacyCloak = false;
        b.legacyFrost = false;
        b.legacyHeal = false;
        b.legacyWard = false;
        b.legacyMark = false;
        b.legacyLeap = false;
        b.legacyKeep = false;
        b.legacyHome = false;
        this.tick++;
        for (const e of b.events) if (e.type === 'death') this.deaths.push(e);
        b.events.length = 0;
      }
    }
    get progress() { return this.saved && this.saved.tick ? this.tick / this.saved.tick : 1; }

    // 되살린 전투가 저장할 때와 같은가. 게임 수치가 바뀐 뒤에 불러오면 달라질 수 있다.
    get intact() { return this.tick === this.saved.tick && this.digest() === this.saved.sum; }
    digest() {
      let h = this.tick;
      for (const u of this.b.units) h = FT.hash(h, u.id, Math.round(u.x * 16), Math.round(u.y * 16), Math.round(u.hp * 16));
      return h;
    }
    toSave() { return { armed: !!this.b.def.armed, skillFrom: this.skillFrom, silkFrom: this.silkFrom, hourglassFrom: this.hourglassFrom, unitSelfFrom: this.unitSelfFrom, cloakFrom: this.cloakFrom, frostFrom: this.frostFrom, healFrom: this.healFrom, wardFrom: this.wardFrom, markFrom: this.markFrom, leapFrom: this.leapFrom, keepFrom: this.keepFrom, homeFrom: this.homeFrom, pincerFrom: this.pincerFrom, ballista: this.ballista, tick: this.tick, log: this.log, sum: this.digest(), target: this.b.orderTarget }; }
  };
})();
