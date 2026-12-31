// 장면의 무대: 배경 앞에 사람을 세우고 걷게 하고, 말하는 사람 쪽을 비춘다. 전투와 따로 그리며 전투 상태는 바꾸지 않는다.
// 좌표는 배경 그림의 픽셀이다. 화면에는 정수배로 키우므로 도트가 뭉개지지 않는다.
(function () {
  const { canvas } = FT.Sprites, P = FT.SceneProps;
  const HEIGHT = 229;           // 배경 그림의 높이
  const FLOOR = 207;            // 사람들이 서는 바닥
  const CELL = 48, FOOT = 43;   // 캐릭터 그림 한 칸의 크기와 그 안의 발밑
  const PACE = 78;              // 걷는 빠르기(1초에 가는 픽셀)
  // 가운데에서 떨어진 거리와 앞뒤로 어긋난 정도. 먼저 온 사람이 안쪽에 선다. 앞줄 네 자리 다음은 그 사이사이의 뒷줄이다.
  const SPOTS = [[44, 0], [80, 7], [112, -4], [144, 5], [98, -16], [130, -14], [62, -15]], FRONT = 4;
  const SLED = [[14, 0], [-20, 5]]; // 종을 실은 썰매가 있으면 그 앞에 선다
  const GATE = { left: 238, mid: 334, right: 430, sill: 190 };
  // assets/characters/folk.png의 줄 순서. 한 줄에 서기, 걷기 둘, 숨쉬기가 있고 모두 오른쪽을 본다.
  const LOOKS = ['osval', 'severin', 'scribe', 'ringer', 'child', 'runner', 'blade', 'elder', 'folk1', 'folk2', 'folk3', 'folk4', 'sigur'];

  // x는 사람들이 모이는 가운데다. own은 그림이 이미 담고 있는 시각이라, 같은 시각이면 색을 입히지 않는다.
  const PLACES = {
    강: { file: 'landscapes', row: 0, x: 930, own: '낮' },
    숲: { file: 'landscapes', row: 1, x: 570, own: '낮' },
    협곡: { file: 'landscapes', row: 2, x: 600, own: '낮' },
    구릉: { file: 'landscapes', row: 3, x: 560, own: '낮' },
    창고: { file: 'landscapes', row: 4, x: 600, own: '저녁' },
    야영지: { file: 'landscapes', row: 5, x: 597, own: '밤', fire: [597, 168] },
    관문: { file: 'gate', row: 0, x: GATE.mid, own: '낮', gate: true },
    골짜기: { file: 'terrace', row: 0, x: 230, own: '낮' },
    진영: { camp: true, x: 512, own: '낮' },
    책: { desk: true, x: 0 }
  };
  // tint는 배경에 곱하는 색, body는 사람에게 얹는 색과 짙기다.
  const LIGHT = {
    새벽: { tint: '#a9b8e2', body: ['#3c4c88', 0.2] },
    낮: { tint: '#dfeaf6', body: null },
    저녁: { tint: '#ffb58c', snow: '#b7a6cf', body: ['#b4502a', 0.12] }, // 눈밭은 노을빛을 곱하면 모래처럼 보인다
    밤: { tint: '#6072b0', body: ['#1b2558', 0.3] }
  };
  const VEIL = { 비: '#8f9ab8', 안개: '#ccd4e4', 눈: '#d5dff0' };

  const files = {
    landscapes: 'assets/backgrounds/landscapes.png', gate: 'assets/backgrounds/gate.png', terrace: 'assets/backgrounds/terrace.png',
    folk: 'assets/characters/folk.png'
  };
  const images = {};
  // 장면 그림은 게임이 열린 뒤에 받는다. 아직 오지 않았으면 어두운 바탕만 보이고, 오는 대로 나타난다.
  function image(name) {
    if (!images[name]) { images[name] = new Image(); images[name].src = files[name]; }
    return images[name].complete && images[name].naturalWidth ? images[name] : null;
  }

  const bodies = new Map();
  function body(who, frame, light) {
    const job = who.look ? -1 : FT.Sprites.outfit(who.unit, who.def), id = who.look || (job < 0 ? who.unit : 'job-' + job);
    const key = [id, frame, light ? light.join() : ''].join('/');
    if (bodies.has(key)) return bodies.get(key);
    const out = canvas(CELL, CELL), g = out.getContext('2d');
    if (who.look) {
      const sheet = image('folk');
      if (!sheet) return null;
      const x = frame * CELL, y = LOOKS.indexOf(who.look) * CELL;
      if (who.look === 'child') { // 아이는 머리 크기는 그대로 두고 몸통을 줄여 어른보다 작게 세운다
        g.drawImage(sheet, x, y, CELL, 27, 0, 7, CELL, 27);
        g.drawImage(sheet, x, y + 34, CELL, 14, 0, 34, CELL, 14);
      } else g.drawImage(sheet, x, y, CELL, CELL, 0, 0, CELL, CELL);
    } else g.drawImage(FT.Sprites.get(id, 'right', frame), 0, 0);
    if (light) {
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = light[1];
      g.fillStyle = light[0];
      g.fillRect(0, 0, CELL, CELL);
    }
    bodies.set(key, out);
    return out;
  }

  FT.SceneStage = class {
    constructor(el) {
      this.canvas = el;
      this.g = el.getContext('2d');
      this.clock = 0;
      this.place(['책'], {});
      this.resize();
    }
    static preload() { for (const name in files) image(name); }

    // 화면을 채우는 정수 배율을 고른다. 세로로 긴 화면에서는 두 사람이 함께 보이는 폭을 먼저 지킨다.
    resize() {
      const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
      if (!w || !h) return;
      const k = Math.max(1, Math.ceil(h / HEIGHT), Math.min(Math.round(h / 184), Math.floor(w / 160)));
      this.k = k;
      this.w = this.canvas.width = Math.ceil(w / k);
      this.h = this.canvas.height = Math.ceil(h / k);
      this.canvas.style.width = this.w * k + 'px';
      this.canvas.style.height = this.h * k + 'px';
      this.table = null;
      this.look(this.talker?.who.key, true);
    }

    // words는 '@장소' 뒤의 말, team은 처음부터 왼쪽에 서 있을 사람들이다.
    place(words, { team = [] }) {
      const name = words[0], has = word => words.includes(word);
      this.name = name;
      this.at = PLACES[name];
      this.hour = Object.keys(LIGHT).find(has) || this.at.own || '밤';
      this.sky = Object.keys(VEIL).find(has) || '';
      this.actors = [];
      this.crowd = [];
      this.mounds = [];
      this.waves = [];
      this.swing = 0;
      this.prop = has('종') ? 'frame' : has('썰매') ? 'sled' : '';
      this.graves = has('무덤');
      this.stakes = has('말뚝');
      this.open = this.opening = 0;
      this.talker = null;
      this.back = null;
      if (!has('빈')) for (const who of team) this.enter(who, -1, true);
      this.look(null, true);
    }

    // ── 사람 ──
    find(key) { return this.actors.find(a => a.who.key === key && !a.leaving); }

    // side는 -1이 왼쪽, 1이 오른쪽이다. ready면 처음부터 서 있고, 아니면 화면 밖에서 걸어 들어온다.
    enter(who, side, ready = false) {
      const old = this.find(who.key);
      if (old) return old;
      const near = this.actors.filter(a => a.side === side && !a.leaving);
      let spot = 0;
      while (near.some(a => a.spot === spot) && spot < SPOTS.length - 1) spot++;
      const a = { who, side, face: -side, walked: 0, sit: false, alpha: 1, seed: P.noise(this.actors.length, spot) * 1.8 };
      // 앞줄이 차 있으면 병사가 뒷줄로 물러나 이름 있는 사람에게 자리를 내준다.
      const yields = ready && spot >= FRONT && !who.crew && near.find(o => o.who.crew && o.spot < FRONT);
      if (yields) { const front = yields.spot; this.stand(yields, spot); spot = front; }
      this.stand(a, spot);
      if (!ready) a.x = this.at.camp ? a.goal + side * 42 : this.at.x + side * (Math.max(this.w || 0, 200) / 2 + 40);
      this.actors.push(a);
      return a;
    }
    stand(a, spot) {
      const [away, front] = this.prop === 'sled' && a.side < 0 && SLED[spot] || SPOTS[spot];
      a.spot = spot;
      a.x = a.goal = this.at.x + a.side * (this.prop === 'frame' && !spot ? 26 : away);
      a.y = FLOOR + front;
    }
    leave(key) {
      const a = this.find(key);
      if (!a) return;
      a.leaving = true;
      a.sit = false;
      a.goal = this.at.x + a.side * (this.w / 2 + 60);
      if (this.talker === a) this.talker = null;
    }
    sit(key, on) { const a = this.find(key); if (a) a.sit = on; }

    // 말하는 사람을 모두가 바라본다. 말하는 사람은 앞서 말한 사람이나 가운데를 본다.
    speak(key) {
      const a = this.find(key), last = this.talker;
      if (!a) { this.talker = null; return; }
      for (const o of this.actors) if (o !== a && !o.leaving && o.x === o.goal) o.face = a.x > o.x ? 1 : -1;
      const to = last && last !== a && !last.leaving ? last.x : this.at.x;
      if (a.x === a.goal) a.face = to >= a.x ? 1 : -1;
      this.talker = a;
      a.hop = 0.16;
      this.look(key);
    }
    look(key, now = false) {
      const a = key && this.find(key);
      this.turn(a ? a.goal - this.at.x : 0);
      if (now) this.cam = this.aim;
    }
    // 가운데에서 off만큼 떨어진 곳 쪽으로 카메라를 조금 기울인다. 좁은 화면에서는 거기까지 다 보일 만큼 옮긴다.
    turn(off) { this.aim = this.at.x + Math.sign(off) * Math.max(Math.abs(off) * 0.18, Math.abs(off) + 28 - this.w / 2); }
    // 그 사람의 머리가 화면의 어디에 있는지(px). 대화 상자의 꼬리가 가리킨다.
    headOf(key) {
      const a = this.find(key);
      return a && { x: (a.x - this.left()) * this.k, y: (a.y - 40 - this.top()) * this.k };
    }

    // ── 산사람 무리 ──
    // 수가 줄면 뒤에 온 사람부터 사라지고, 그 자리에는 눈이 덮인다.
    gather(n) {
      while (this.crowd.length > n) {
        const c = this.crowd.pop();
        this.mounds.push({ x: Math.round(c.x), y: c.y, t: 0 });
      }
      const wide = !!this.prop;
      while (this.crowd.length < n) {
        const i = this.crowd.length, row = i % 3, seat = Math.floor(i / 3);
        this.crowd.push({
          who: { look: i % 7 === 4 ? 'child' : LOOKS[8 + i % 4] },
          x: this.at.x - (wide ? 118 : 52) - seat * 25 - row * 9 + P.noise(i, 11) * 8, y: FLOOR - 9 + row * 8 + Math.round(P.noise(i, 12) * 2),
          face: 1, walked: 0, wait: 0, alpha: 1, seed: P.noise(i, 13) * 1.8
        });
      }
      const near = this.crowd.slice(0, 6);
      if (near.length) this.turn(near.reduce((sum, c) => sum + c.x, 0) / near.length - this.at.x);
    }
    // 한 사람씩 열린 문으로 들어간다.
    goIn() { this.crowd.slice().sort((a, b) => b.x - a.x).forEach((c, i) => { c.goal = GATE.mid - 6 + i % 3 * 6; c.wait = 0.4 + i * 1.1; c.into = true; }); }
    gate(open, now) { this.opening = open ? 1 : 0; if (now) this.open = this.opening; }
    // 걸어 들어오는 사람이 자리에 설 때까지 남은 시간
    get arriving() { return Math.max(0, ...this.actors.filter(a => !a.leaving).map(a => Math.abs(a.goal - a.x) / PACE)); }
    toll() {
      this.swing = 1;
      this.tolled = this.clock;
      this.waves.push({ t: 0 });
    }

    // ── 매 프레임 ──
    left() { return this.at.desk ? 0 : FT.clamp(Math.round(this.cam - this.w / 2), 0, Math.max(0, this.width() - this.w)); }
    top() { return this.at.camp ? FLOOR - Math.round(this.h * (this.w < this.h ? .6 : .72)) : HEIGHT - this.h; }
    width() { const img = this.at.file && image(this.at.file); return img ? img.naturalWidth : 1e4; }

    step(a, dt) {
      if (a.wait > 0) { a.wait -= dt; return; }
      const d = (a.goal ?? a.x) - a.x;
      if (!d) return;
      const go = Math.min(Math.abs(d), PACE * dt);
      a.x += Math.sign(d) * go;
      a.walked += go;
      a.face = Math.sign(d);
      if (a.into) { // 문턱을 넘으면서 안쪽으로 멀어진다
        a.y += (GATE.sill + 3 - a.y) * Math.min(1, dt * 1.6);
        a.alpha = FT.clamp(Math.abs(a.goal - a.x) / 16, 0, 1);
      } else if (a.x === a.goal && !a.leaving) a.face = -a.side;
    }

    tick(dt) {
      this.clock += dt;
      this.cam += (this.aim - this.cam) * (1 - Math.exp(-4 * dt));
      for (const a of this.actors) { this.step(a, dt); a.hop = Math.max(0, (a.hop || 0) - dt); }
      for (const c of this.crowd) this.step(c, dt);
      this.actors = this.actors.filter(a => !a.leaving || a.x !== a.goal);
      this.open += FT.clamp(this.opening - this.open, -dt / 1.5, dt / 1.5);
      this.swing *= Math.exp(-0.9 * dt);
      for (const m of this.mounds) m.t += dt;
      for (const w of this.waves) w.t += dt / 1.6;
      this.waves = this.waves.filter(w => w.t < 1);
      this.draw();
    }

    // 배경에 시각과 날씨의 색을 입혀 한 장으로 만들어 둔다.
    backdrop() {
      if (this.back) return this.back;
      const { file, row, own, gate } = this.at, img = image(file);
      if (!img) return null;
      const w = img.naturalWidth, snowy = this.sky === '눈';
      const paint = (rows, mask) => {
        const c = canvas(w, HEIGHT), g = c.getContext('2d');
        for (const r of rows) g.drawImage(img, 0, r * HEIGHT, w, HEIGHT, 0, 0, w, HEIGHT);
        if (this.graves && !mask) P.graves(g, w, snowy, this.stakes);
        if (snowy && !gate) { // 땅과 나무에 눈빛을 얹는다
          g.globalCompositeOperation = 'soft-light';
          g.fillStyle = '#ffffff';
          g.fillRect(0, 0, w, HEIGHT);
          g.globalCompositeOperation = 'source-over';
          const cover = g.createLinearGradient(0, 120, 0, HEIGHT);
          cover.addColorStop(0, 'rgba(232, 240, 250, 0)');
          cover.addColorStop(0.55, 'rgba(232, 240, 250, .62)');
          cover.addColorStop(1, 'rgba(232, 240, 250, .8)');
          g.fillStyle = cover;
          g.fillRect(0, 120, w, HEIGHT - 120);
        }
        g.globalCompositeOperation = 'multiply';
        const lit = LIGHT[this.hour];
        for (const color of [this.hour !== own && (snowy && lit.snow || lit.tint), VEIL[this.sky]]) if (color) { g.fillStyle = color; g.fillRect(0, 0, w, HEIGHT); }
        if (mask) { // 문짝은 곱한 색이 바탕까지 번지지 않게 원래 모양으로 자른다
          g.globalCompositeOperation = 'destination-in';
          g.drawImage(img, 0, rows[0] * HEIGHT, w, HEIGHT, 0, 0, w, HEIGHT);
        }
        return c;
      };
      this.back = { scene: paint(snowy && gate ? [0, 1] : [row]), doors: gate && paint([2], true), leaf: gate && canvas(w, HEIGHT) };
      return this.back;
    }

    // 두 문짝을 경첩 쪽으로 접는다. 벽 밖으로 나가지 않게 문틀 모양으로 자른다.
    drawGate(g, x0) {
      const { doors, leaf } = this.back, { left, mid, right } = GATE;
      if (this.open >= 1) return;
      const l = leaf.getContext('2d'), wide = Math.max(3, Math.round((mid - left) * (1 - 0.94 * this.open)));
      l.globalCompositeOperation = 'source-over';
      l.clearRect(0, 0, leaf.width, HEIGHT);
      l.drawImage(doors, left, 0, mid - left, HEIGHT, left, 0, wide, HEIGHT);
      l.drawImage(doors, mid, 0, right - mid, HEIGHT, right - wide, 0, wide, HEIGHT);
      l.globalCompositeOperation = 'source-atop';
      l.fillStyle = `rgba(10, 6, 20, ${this.open * 0.45})`;
      l.fillRect(0, 0, leaf.width, HEIGHT);
      l.globalCompositeOperation = 'destination-in';
      l.drawImage(doors, 0, 0);
      g.drawImage(leaf, -x0, 0);
    }

    drawBody(g, a, x0, light) {
      const moving = a.goal !== undefined && a.x !== a.goal && !(a.wait > 0);
      const breath = (this.clock + a.seed) % 1.8 < 0.7 ? 3 : 0;
      const img = body(a.who, moving ? [0, 1, 0, 2][Math.floor(a.walked / 9) % 4] : breath, light);
      const x = Math.round(a.x - x0), y = Math.round(a.y);
      g.globalAlpha = a.alpha * 0.4;
      g.fillStyle = '#0a0a1e';
      g.beginPath(); g.ellipse(x, y, 12, 3.5, 0, 0, 7); g.fill();
      if (!img) { g.globalAlpha = 1; return; }
      g.globalAlpha = a.alpha;
      g.save();
      g.translate(x, y - (a.hop > 0 ? 2 : 0));
      if (a.face < 0) g.scale(-1, 1);
      // 앉은 사람은 다리를 접은 만큼 낮게 그린다.
      if (a.sit) g.drawImage(img, 0, 0, CELL, FOOT - 9, -CELL / 2, -FOOT + 10, CELL, FOOT - 9); else g.drawImage(img, -CELL / 2, -FOOT);
      g.restore();
      g.globalAlpha = 1;
    }

    // 종도 사람처럼 그 시각의 색을 띤다.
    drawProp(g, x, y, swing, light) {
      const wide = 100, tall = 90, c = this.propCanvas = this.propCanvas || canvas(wide, tall), p = c.getContext('2d');
      p.globalCompositeOperation = 'source-over';
      p.globalAlpha = 1;
      p.clearRect(0, 0, wide, tall);
      P[this.prop](p, wide / 2, tall - 6, swing);
      if (light) {
        p.globalCompositeOperation = 'source-atop';
        p.globalAlpha = light[1];
        p.fillStyle = light[0];
        p.fillRect(0, 0, wide, tall);
      }
      g.drawImage(c, Math.round(x) - wide / 2, y - tall + 6);
    }

    draw() {
      const { g, w, h, at, clock } = this;
      if (!w) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.imageSmoothingEnabled = false;
      if (at.desk) {
        this.table = this.table || P.desk(w, h);
        g.drawImage(this.table, 0, 0);
        P.candle(g, w - Math.max(24, Math.round(w * 0.11)), h - 16, clock);
        return;
      }
      g.fillStyle = '#10152a';
      g.fillRect(0, 0, w, h);
      const x0 = this.left(), night = this.hour === '밤', light = LIGHT[this.hour].body;
      g.translate(0, -this.top());
      if (at.camp) this.drawCamp(g, x0);
      const back = at.camp ? null : this.backdrop();
      if (back) {
        g.drawImage(back.scene, -x0, 0);
        if (at.gate) {
          if (night) P.glow(g, GATE.mid - x0, 150, 120, '#ff9e4a', 0.75 * this.open);
          this.drawGate(g, x0);
        }
      }
      if (at.fire) P.glow(g, at.fire[0] - x0, at.fire[1], 96 + Math.sin(clock * 8) * 5 + Math.sin(clock * 5) * 4, '#ff8a3a', 0.42);

      for (const m of this.mounds) P.mound(g, m.x - Math.round(x0), m.y + 1, FT.clamp(m.t, 0, 1));
      const swing = Math.sin((clock - (this.tolled || 0)) * 5.2) * 0.34 * this.swing;
      const hung = { sled: at.x - 68, frame: at.x }[this.prop];
      const things = [...this.crowd, ...this.actors];
      if (this.prop) things.push({ y: FLOOR - 6, prop: true });
      things.sort((a, b) => a.y - b.y);
      for (const o of things) if (o.prop) this.drawProp(g, hung - x0, FLOOR - 6, swing, light); else this.drawBody(g, o, x0, light);
      if (at.gate && night && this.open) P.glow(g, GATE.mid - x0, 196, 90, '#ffb45e', 0.3 * this.open);
      for (const o of this.waves) P.wave(g, (hung ?? at.x) - x0, FLOOR - 45, o.t);

      g.setTransform(1, 0, 0, 1, 0, 0);
      if (this.sky) P[{ 눈: 'snow', 비: 'rain', 안개: 'fog' }[this.sky]](g, w, h, clock, x0);
    }
  };

  // 전투의 지형과 소품을 그대로 비춘다. 배우만 따로 움직여 원정의 위치·시간·난수는 건드리지 않는다.
  FT.extend(FT.SceneStage, class {
    drawCamp(g, x0) {
      const { renderer, battle } = FT.Game, { ground, props } = renderer.terrain;
      // 길이 시작하는 곳에 한 사람이 서고, 반대편 사람이 길 안쪽에 서도록 비춘다.
      const middle = battle.camp.x + Math.cos(battle.def.facing) * SPOTS[0][0];
      const left = Math.round(FT.clamp(middle - this.at.x + x0, 0, ground.width - this.w));
      const top = Math.round(FT.clamp(battle.camp.y - (FLOOR - this.top()), 0, ground.height - this.h));
      g.save();
      g.translate(-left, this.top() - top);
      g.drawImage(ground, 0, 0);
      for (const p of props) {
        if (p.x < left - 96 || p.x > left + this.w + 96 || p.y < top || p.y > top + this.h + 128) continue;
        // 바닥 그림자가 따로 남지 않게 동선과 겹치는 수풀과 나무만 옅게 그린다.
        const near = Math.abs(p.x - middle) < 104 && Math.abs(p.y - battle.camp.y) < 36;
        g.globalAlpha = near && (p.kind === 'tree' || p.kind === 'bush') ? .55 : 1;
        renderer.drawProp(g, p);
      }
      g.restore();
    }

    approach(key) {
      const a = this.find(key);
      if (a) a.goal = this.at.x + a.side * 24;
    }
  });
})();
