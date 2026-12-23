// 전투 중의 입력과 명령을 기록했다가, 같은 전투를 멈춘 시점까지 되살린다.
// 전투는 시드와 입력이 같으면 항상 똑같이 흘러가므로 병사의 상태를 통째로 저장하지 않아도 된다.
(function () {
  const MOVE = 0, SKILL = 1, ORDER = 2, ROTATE = 3, CONTROL = 4, SUMMON = 5, ROLL = 6;
  const ORDERS = Object.keys(FT.ORDERS);
  const moveCode = i => (Math.sign(i.mx) + 1) * 6 + (Math.sign(i.my) + 1) * 2 + (i.attack ? 1 : 0);

  FT.Journal = class {
    // saved를 넘기면 replay()로 그 시점까지 되살린 뒤 이어서 기록한다.
    constructor(b, saved = null) {
      this.b = b;
      this.tick = 0;
      this.log = saved ? [...saved.log] : [];  // 틱, 종류, 값을 차례로 이어 붙인 숫자 목록
      this.saved = saved;
      this.at = 0;
      this.move = moveCode(b.input);
      this.deaths = [];                        // 되살리는 동안 쓰러진 병사. 바닥에 다시 눕히는 데 쓴다
    }

    note(kind, value = 0) { this.log.push(this.tick, kind, value); }

    // ── 플레이어의 지시. 전투에 전하면서 기록한다 ──
    step(dt) {
      const m = moveCode(this.b.input);
      if (m !== this.move) { this.move = m; this.note(MOVE, m); }
      this.b.step(dt);
      this.tick++;
    }
    skill() { this.note(SKILL); this.b.input.skill = true; }
    roll() { this.note(ROLL); this.b.input.roll = true; }
    order(name) { this.note(ORDER, ORDERS.indexOf(name) * 3 + this.b.orderTarget); this.b.setOrder(name); }
    rotate() { this.note(ROTATE); return this.b.rotate(); }
    summon() { if (!this.b.canSummon) return false; this.note(SUMMON, this.b.orderTarget); return this.b.summon(); }
    control(u) { this.switch(() => this.b.control(u)); }
    cycleControl(dir) { this.switch(() => this.b.cycleControl(dir)); }
    switch(act) {
      const before = this.b.controlled;
      act();
      if (this.b.controlled !== before) this.note(CONTROL, this.b.controlled.id);
    }

    // ── 되살리기 ──
    apply(kind, v) {
      const b = this.b;
      if (kind === MOVE) { b.input.mx = Math.floor(v / 6) - 1; b.input.my = Math.floor(v % 6 / 2) - 1; b.input.attack = v % 2 === 1; this.move = v; }
      else if (kind === SKILL) b.input.skill = true;
      else if (kind === ROLL) b.input.roll = true;
      else if (kind === ORDER) b.setOrder(ORDERS[Math.floor(v / 3)], v % 3);
      else if (kind === ROTATE) b.rotate();
      else if (kind === SUMMON) b.summon(v);
      else if (kind === CONTROL) b.control(b.allies.find(u => u.id === v));
    }

    // more()가 참인 동안 진행한다. 저장한 시점에 이르면 true.
    replay(more = () => true) {
      const b = this.b, log = this.log, end = this.saved.tick;
      for (let n = 0; ; n++) {
        while (this.at < log.length && log[this.at] <= this.tick) { this.apply(log[this.at + 1], log[this.at + 2]); this.at += 3; }
        if (this.tick >= end) return true;
        if (n % 8 === 7 && !more()) return false;
        b.step(FT.CONFIG.step);
        this.tick++;
        for (const e of b.events) if (e.type === 'death') this.deaths.push(e);
        b.events.length = 0;
      }
    }
    get progress() { return this.saved && this.saved.tick ? this.tick / this.saved.tick : 1; }

    // 되살린 전투가 저장할 때와 같은가. 게임 수치가 바뀐 뒤에 불러오면 달라질 수 있다.
    get intact() { return this.digest() === this.saved.sum; }
    digest() {
      let h = this.tick;
      for (const u of this.b.units) h = FT.hash(h, u.id, Math.round(u.x * 16), Math.round(u.y * 16), Math.round(u.hp * 16));
      return h;
    }
    toSave() { return { tick: this.tick, log: this.log, sum: this.digest(), target: this.b.orderTarget }; }
  };
})();
