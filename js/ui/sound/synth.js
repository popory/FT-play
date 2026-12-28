// data/sounds.js에 적힌 층을 겹쳐 소리 하나를 계산한다. 소리 장치 없이도 계산할 수 있어 검사에도 쓴다.
//
// 기계음처럼 들리지 않게 지키는 것:
// - 맞는 소리는 순음으로 만들지 않는다. 여러 번 닿는 거친 충격으로 수십 개의 떨림을 울린다(strike).
// - 바람은 띠 하나를 매끄럽게 움직이지 않고, 저마다 일렁이는 여러 띠를 겹친다(air).
// - 부는 악기는 사람마다 시작, 높이, 세기가 조금씩 다르다(brass). 규칙적인 떨림(LFO)은 쓰지 않는다.
(function () {
  const TAU = Math.PI * 2;
  const BLOCK = 32; // 높이, 밝기, 크기는 이 표본 수마다 새로 정한다

  // 여러 값을 고르게 나눠 잇는다. 높이와 밝기는 비율로 변해야 귀에 고르게 들린다.
  function along(v, p) {
    if (typeof v === 'number') return v;
    const x = FT.clamp(p, 0, 0.9999) * (v.length - 1), i = Math.floor(x);
    return v[i] * Math.pow(v[i + 1] / v[i], x - i);
  }
  // 천천히 떠도는 값. 사람의 손과 숨, 공기의 흐름처럼 같은 모양이 되풀이되지 않는다. rate번/초로 불린다.
  function drift(rng, speed, rate) {
    const c = 1 - Math.exp(-TAU * speed / rate), up = Math.sqrt(3 / c);
    let a = 0, b = 0;
    return () => { a += ((rng() * 2 - 1) * up - a) * c; b += (a - b) * Math.min(1, c * 2); return b; };
  }

  // 밝기를 정하는 필터. 움직이는 동안에도 튀지 않는다(TPT 상태 변수 필터).
  class Filter {
    constructor(kind, q) { this.kind = kind; this.k = 1 / q; this.s1 = this.s2 = 0; }
    tune(f, rate) {
      const g = Math.tan(Math.PI * Math.min(f, rate * 0.45) / rate);
      this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
      return this;
    }
    run(x) {
      const v3 = x - this.s2, v1 = this.a1 * this.s1 + this.a2 * v3, v2 = this.s2 + this.a2 * this.s1 + this.a3 * v3;
      this.s1 = 2 * v1 - this.s1; this.s2 = 2 * v2 - this.s2;
      return this.kind === 'lp' ? v2 : this.kind === 'bp' ? v1 * this.k : x - this.k * v1 - v2;
    }
  }

  // 크기의 흐름. a초 동안 커지고, h초 머문 뒤, d가 클수록 빨리 줄어 t초에 0이 된다.
  function envelope(l, sec) {
    const a = l.a || 0.001, h = l.h || 0;
    if (sec < a) return Math.pow(Math.sin(sec / a * Math.PI / 2), 2);
    if (sec < a + h) return 1;
    const p = (sec - a - h) / (l.t - a - h);
    return p >= 1 ? 0 : (1 - p) * Math.exp(-(l.d || 0) * p);
  }
  const span = (l, out, rate, from) => Math.min(Math.floor(l.t * rate), out.length - from);

  // 거친 소음. rough가 클수록 순간순간 세기가 달라 매끈한 '쉬' 소리가 되지 않고(grain은 그 빠르기), grit을 주면 드문드문 튀는 알갱이가 된다(초당 개수).
  function noise(out, l, rate, rng, from, pitch, gain) {
    const n = span(l, out, rate, from), rough = l.rough === undefined ? 0.6 : l.rough;
    const filters = ['lp', 'bp', 'hp'].filter(k => l[k]).map(k => ({ cut: l[k], run: new Filter(k, l.q || (k === 'bp' ? 0.9 : 0.7)) }));
    const sway = drift(rng, 9, rate / BLOCK), gust = drift(rng, l.grain || 140, rate / BLOCK);
    let was = 0;
    for (let i = 0; i < n; i += BLOCK) {
      const p = i / n, m = Math.min(BLOCK, n - i), bend = pitch * (1 + sway() * 0.12);
      for (const x of filters) x.run.tune(Math.max(20, along(x.cut, p) * bend), rate);
      const to = envelope(l, (i + m) / rate) * gain * Math.min(4, Math.exp(gust() * rough * 1.7)), chance = l.grit ? along(l.grit, p) / rate : 0;
      for (let j = 0; j < m; j++) {
        let s;
        if (chance) s = rng() < chance ? (rng() * 2 - 1) * (0.2 + 2 * Math.pow(rng(), 3)) * 6 : 0;
        else s = rng() * 2 - 1;
        for (const x of filters) s = x.run.run(s);
        out[from + i + j] += s * (was + (to - was) * j / m);
      }
      was = to;
    }
  }

  // 무언가가 공기를 가르는 소리. f는 가장 빠를 때의 높이다. 빠를수록 높고 큰 띠가 살아난다.
  const BANDS = [0.45, 0.8, 1.3, 2.2, 3.7, 6];
  function air(out, l, rate, rng, from, pitch, gain) {
    const n = span(l, out, rate, from), lean = l.lean || 1; // lean이 1보다 크면 뒤쪽에서 가장 빠르다
    BANDS.forEach((ratio, k) => {
      const late = (rng() - 0.5) * 0.14, own = Math.pow(ratio, -(l.dark || 0.8)) * (0.7 + rng() * 0.6), f = new Filter('bp', 0.8 + rng() * 0.5);
      const gust = drift(rng, 28 + 14 * k, rate / BLOCK), bend = drift(rng, 14, rate / BLOCK);
      let was = 0;
      for (let i = 0; i < n; i += BLOCK) {
        const m = Math.min(BLOCK, n - i), p = FT.clamp((i + m) / n + late * (1 - i / n), 0, 1), fast = Math.pow(Math.sin(Math.PI * Math.pow(p, lean)), 1.6);
        f.tune(l.f * pitch * ratio * (0.4 + 0.6 * fast) * (1 + bend() * 0.25), rate);
        const to = Math.pow(fast, 0.9 + k * 0.45) * own * gain * FT.clamp(1 + gust() * 1.1, 0.1, 2.4);
        for (let j = 0; j < m; j++) out[from + i + j] += f.run(rng() * 2 - 1) * (was + (to - was) * j / m);
        was = to;
      }
    });
  }

  // 부딪힌 물체. 짧고 거친 충격(닿는 시간 contact)이 물체의 떨림 여러 개를 함께 울린다.
  // hits: [번, 초]. 한 번의 충돌에서도 물체는 짧은 사이에 여러 번 닿는다. slap: 떨림 없이 바로 들리는 충격의 양
  function strike(out, l, rate, rng, from, pitch, gain) {
    const M = FT.MATERIALS[l.of], n = span(l, out, rate, from), push = new Float32Array(n), sum = new Float32Array(n);
    const [times, spread] = l.hits || [1, 0], contact = Math.max(5, (l.contact || M.contact) * rate);
    for (let k = 0; k < times; k++) {
      const at = k ? Math.floor(Math.pow(rng(), 1.4) * spread * rate) : 0, force = k ? 0.15 + rng() * 0.45 : 1, len = Math.ceil(contact * (k ? 0.5 + rng() * 0.5 : 1));
      for (let i = 0; i < len && at + i < n; i++) {
        const x = i / len;
        push[at + i] += force * (Math.sin(Math.PI * x) * 0.55 + (rng() * 2 - 1) * Math.pow(1 - x, 1.5) * 0.9);
      }
    }
    const dull = new Filter('lp', 0.6).tune((l.bright || M.bright) * (0.8 + rng() * 0.4), rate), slap = (l.slap === undefined ? M.slap : l.slap) * gain;
    for (let i = 0; i < n; i++) { push[i] = dull.run(push[i]); sum[i] = push[i] * slap; }

    // 같은 재질이라도 물체마다 떨림이 다르다. own이 있으면 늘 같은 물체(북, 종)다.
    const body = l.own ? FT.makeRng(l.own) : rng, spot = 0.12 + rng() * 0.3, end = n * 0.4;
    const line = M.modes ? [...M.modes] : Array.from({ length: M.count }, (_, k) => M.law === 'bar' ? Math.pow((2 * k + 3) / 3.011, 2) : 1 + k * M.gap);
    if (M.more) for (let k = 0; k < M.more[0]; k++) line.push(M.more[1] + k * M.more[2]); // 비틀리고 휘는 다른 떨림들
    line.forEach((base, k) => {
      const ratio = base * (1 + (body() - 0.5) * 2 * M.jitter), loud = (0.25 + 0.75 * body()) * Math.pow(ratio, -M.tilt) * (0.3 + Math.abs(Math.sin(Math.PI * spot * (k + 1))));
      const life = M.life * (l.d || 1) * Math.pow(ratio, -M.fall) * (0.65 + 0.7 * body());
      for (let twin = 0; twin < (M.twin ? 2 : 1); twin++) { // 쇠와 유리는 거의 같은 높이의 떨림이 짝을 이뤄 일렁인다
        const f = l.f * pitch * ratio * (twin ? 1 + M.twin * (0.3 + body()) : 1);
        if (f > rate * 0.43 || f < 25) continue;
        const w = TAU * f / rate, r = Math.exp(-1 / (life * rate)), c = 2 * r * Math.cos(w), rr = r * r, v = loud * gain * Math.sin(w) * (twin ? 0.7 : 1);
        const stop = Math.min(n, Math.floor((spread + life * 7.5) * rate + contact));
        let y1 = 0, y2 = 0;
        for (let i = 0; i < stop; i++) {
          const y = push[i] + c * y1 - rr * y2;
          y2 = y1; y1 = y;
          sum[i] += y * v;
        }
      }
    });
    for (let i = 0; i < n; i++) out[from + i] += sum[i] * Math.min(1, (n - i) / end);
  }

  // 튕긴 줄. 짧은 잡음이 줄을 오가며 높은 소리부터 잦아든다(Karplus-Strong). 조금 어긋난 두 줄을 나무통이 함께 울린다.
  function pluck(out, l, rate, rng, from, pitch, gain) {
    const n = span(l, out, rate, from), dry = new Float32Array(n), end = n * 0.55;
    for (const [bend, amp] of [[1, 1], [1 + (0.0008 + rng() * 0.0012), 0.7]]) {
      const f = l.f * pitch * bend, dull = 0.5 * Math.sqrt(Math.min(1, 300 / f)), long = rate / f - dull, size = Math.floor(long), part = long - size, line = new Float32Array(size + 2), pick = Math.max(1, Math.floor(size * (0.13 + rng() * 0.1)));
      const soft = (l.hard || 0.5) * (0.8 + rng() * 0.4);
      let low = 0;
      for (let i = 0; i < line.length; i++) { low += (rng() * 2 - 1 - low) * soft; line[i] = low; }
      const raw = line.slice(), mean = raw.reduce((a, b) => a + b) / raw.length;
      for (let i = 0; i < line.length; i++) line[i] = raw[i] - raw[(i + pick) % raw.length] * 0.8 - mean * 0.2; // 줄의 끝 가까이를 튕긴 음색
      const keep = Math.pow(0.001, 1 / (f * (l.ring || l.t)));
      let at = 0, before = 0;
      for (let i = 0; i < n; i++) {
        const next = (at + 1) % line.length, tap = line[next] * (1 - part) + line[at] * part;
        line[(at + size + 1) % line.length] = (tap * (1 - dull) + before * dull) * keep;
        before = tap; at = next;
        dry[i] += tap * amp * Math.min(1, i / (rate * 0.0008)) * Math.pow(Math.min(1, (n - i) / end), 1.5);
      }
    }
    const box = [[105, 5, 1.2], [215, 6, 1], [390, 7, 0.7], [820, 5, 0.4]].map(([f, q, v]) => [new Filter('bp', q).tune(f, rate), v]);
    const nail = new Filter('bp', 0.8).tune(2600, rate);
    for (let i = 0; i < n; i++) {
      let s = dry[i] * 0.75;
      for (const [f, v] of box) s += f.run(dry[i]) * v;
      if (i < rate * 0.006) s += nail.run(rng() * 2 - 1) * 0.35 * (1 - i / (rate * 0.006)); // 손톱이 줄을 긁는 소리
      out[from + i] += s * gain;
    }
  }

  // 뿔피리와 나팔. men명이 저마다의 숨으로 분다. 세게 불수록 높은 배음이 살아나고, 첫 순간에는 음을 찾느라 흔들린다.
  const TONES = 9, SIZE = 1024, SINE = Float32Array.from({ length: SIZE }, (_, i) => Math.sin(TAU * i / SIZE));
  function tones(f, bright, rng) { // 약하게 분 소리부터 세게 분 소리까지의 한 주기
    const list = [], top = Math.min(40, Math.floor(11000 / f)), phase = Array.from({ length: top }, () => Math.floor(rng() * SIZE * 0.25));
    for (let j = 0; j < TONES; j++) {
      const force = j / (TONES - 1), t = new Float32Array(SIZE + 1), cut = (380 + 2700 * Math.pow(force, 1.3) * bright);
      for (let k = 1; k <= top; k++) {
        const hz = k * f, horn = 0.55 + Math.exp(-Math.pow(Math.log2(hz / 620), 2) / 0.9) + 0.55 * Math.exp(-Math.pow(Math.log2(hz / 1450), 2) / 0.35);
        const amp = horn * Math.pow(k, -0.35) * Math.exp(-hz / cut) * Math.min(1, hz / 170);
        for (let i = 0; i <= SIZE; i++) t[i] += amp * SINE[(k * i + phase[k - 1]) % SIZE];
      }
      let power = 0;
      for (const v of t) power += v * v;
      power = Math.sqrt(power / SIZE);
      list.push(t.map(v => v / power));
    }
    return list;
  }
  function brass(out, l, rate, rng, from, pitch, gain) {
    const men = l.men || 3, block = rate / BLOCK, set = tones(l.f, l.bright || 1, rng);
    for (let man = 0; man < men; man++) {
      const might = 0.82 + rng() * 0.18, late = man ? 0.006 + rng() * 0.032 : 0, n = span({ t: l.t }, out, rate, from + Math.floor(late * rate)), start = from + Math.floor(late * rate);
      const tune = (rng() - 0.5) * 11, wander = drift(rng, 2.6, block), shake = drift(rng, 6.5, block), swell = drift(rng, 3.2, block);
      const low = 45 + rng() * 60, find = 0.035 + rng() * 0.03, rise = (l.a || 0.045) * (0.8 + rng() * 0.5), fade = Math.min(l.t * 0.45, 0.16 + rng() * 0.08), hiss = new Filter('bp', 0.7).tune(Math.min(3200, l.f * 5), rate);
      let phase = rng(), was = 0;
      for (let i = 0; i < n; i += BLOCK) {
        const sec = i / rate, left = l.t - sec, m = Math.min(BLOCK, n - i), settle = Math.exp(-sec / find);
        const cents = tune + wander() * 7 + shake() * 5 * Math.min(1, sec * 2) - low * settle * Math.cos(sec / find * 1.9) - (left < fade ? 22 * Math.pow(1 - left / fade, 2) : 0);
        let force = Math.pow(Math.min(1, sec / rise), 1.3) * (1 - 0.22 * Math.min(1, Math.max(0, sec - rise) / 0.12)) * (left < fade ? Math.pow(Math.max(0, left / fade), 1.5) : 1);
        force *= FT.clamp(1 + swell() * 0.13 + (sec < 0.06 ? (rng() - 0.5) * 0.35 : 0), 0, 1.25);
        const step = l.f * pitch * Math.pow(2, cents / 1200) / rate, x = Math.min(0.999, force * might) * (TONES - 1), a = set[Math.floor(x)], b = set[Math.floor(x) + 1] || a, mix = x % 1, to = force * gain / Math.sqrt(men);
        const breath = 0.09 + 0.35 * Math.exp(-sec / 0.03);
        for (let j = 0; j < m; j++) {
          phase += step; if (phase >= 1) phase -= 1;
          const at = phase * SIZE, k = Math.floor(at), y = at - k, wave = (a[k] + (a[k + 1] - a[k]) * y) * (1 - mix) + (b[k] + (b[k + 1] - b[k]) * y) * mix;
          out[start + i + j] += (wave + hiss.run(rng() * 2 - 1) * breath * (0.6 + wave * 0.5)) * (was + (to - was) * j / m);
        }
        was = to;
      }
    }
  }

  // 짐승의 목청. 여러 성대가 제각각 불규칙하게 떨리고, 입 모양(mouth)이 바뀌며 울부짖는다.
  function growl(out, l, rate, rng, from, pitch, gain) {
    const n = span(l, out, rate, from), block = rate / BLOCK, mouth = l.mouth.map(([f, q, v]) => ({ f, v, run: new Filter('bp', q) }));
    const cords = [1, 1.013, 0.52].map(ratio => ({ ratio, p: rng(), bend: 1, amp: 1, wander: drift(rng, 7, block) })), sway = drift(rng, 5, block), rasp = drift(rng, 34, block);
    let was = 0, breath = 0;
    for (let i = 0; i < n; i += BLOCK) {
      const p = i / n, m = Math.min(BLOCK, n - i), f = along(l.f, p) * pitch * (1 + sway() * 0.07), to = envelope(l, (i + m) / rate) * gain * FT.clamp(1 + rasp() * 0.9, 0.15, 2);
      for (const x of mouth) x.run.tune(along(x.f, p) * pitch * (1 + sway() * 0.05), rate);
      for (const c of cords) c.now = f * c.ratio * (1 + c.wander() * 0.08);
      for (let j = 0; j < m; j++) {
        let s = 0, open = 0;
        for (const c of cords) {
          c.p += c.now * c.bend / rate;
          if (c.p >= 1) { c.p -= 1; c.bend = 1 + (rng() - 0.5) * 0.34; c.amp = 0.35 + rng() * 0.9; } // 한 번 떨릴 때마다 길이와 세기가 다르다
          const x = c.p < 0.62 ? (0.5 + 0.5 * SINE[Math.floor((c.p / 0.62 + 0.75) % 1 * SIZE)]) * (c.p < 0.4 ? 1 : 1.5) : 0;
          s += (x - 0.3) * c.amp; open += x;
        }
        breath += (rng() * 2 - 1 - breath) * 0.7;
        s += breath * (0.25 + open * 0.55);
        let sum = 0;
        for (const x of mouth) sum += x.run.run(s) * x.v;
        out[from + i + j] += sum * (was + (to - was) * j / m);
      }
      was = to;
    }
  }
  const MAKE = { noise, air, strike, pluck, brass, growl };

  // 귀에 들리는 크기. 낮은 소리는 덜, 2kHz 위는 더 크게 듣는 것을 흉내 내어 가장 큰 순간의 크기를 잰다.
  FT.loudness = function (data, rate, window = 0.1) {
    const hop = Math.max(1, Math.floor(window * rate / 4)), low = 1 - Math.exp(-TAU * 90 / rate), high = 1 - Math.exp(-TAU * 1700 / rate);
    const sums = [];
    let bass = 0, body = 0, sum = 0;
    for (let i = 0; i < data.length; i++) {
      bass += (data[i] - bass) * low;
      const x = data[i] - bass * 0.8;
      body += (x - body) * high;
      const y = x + (x - body) * 0.6;
      sum += y * y;
      if ((i + 1) % hop === 0 || i === data.length - 1) { sums.push(sum); sum = 0; }
    }
    let most = 0;
    for (let i = 0; i < sums.length; i++) most = Math.max(most, sums[i] + (sums[i - 1] || 0) + (sums[i - 2] || 0) + (sums[i - 3] || 0));
    return Math.sqrt(most / (hop * 4));
  };

  // 들리지 않으면서 스피커만 밀어내는 아주 낮은 떨림을 뺀다.
  function clean(data, rate) {
    const c = 1 - Math.exp(-TAU * 24 / rate);
    let slow = 0;
    for (let i = 0; i < data.length; i++) { slow += (data[i] - slow) * c; data[i] -= slow; }
  }

  const LEVEL = 0.22;  // 모든 소리를 이 크기로 맞춘다. 얼마나 크게 들릴지는 sounds.js의 gain만으로 정한다
  const PEAK = 1.3;    // 짧고 날카로운 순간은 여기에 닿기 전에 부드럽게 눌러, 작아지지 않으면서 두꺼워지게 한다

  // 층이나 알갱이를 하나 만들 때마다 멈춰, 여러 프레임에 나눠 만들 수 있다. seed가 다르면 같은 소리의 다른 녹음이 된다.
  FT.bakeSound = function* (spec, rate, seed = 0) {
    const vary = spec.vary === undefined ? 0.06 : spec.vary, rng = FT.makeRng(FT.hash(seed, 0x50d));
    const about = size => 1 + (rng() * 2 - 1) * size, whole = about(vary);
    const reach = l => (l.at || 0) + l.t + (l.scatter ? l.scatter.over : 0) + 0.06;
    const out = new Float32Array(Math.ceil(Math.max(...spec.layers.map(reach)) * rate));
    for (const l of spec.layers) {
      const from = Math.floor(((l.at || 0) + (l.at ? rng() * 0.012 : 0)) * rate); // 사람이 연주한 것처럼 박자가 조금씩 어긋난다
      const part = new Float32Array(Math.min(Math.ceil((l.t + (l.scatter ? l.scatter.over : 0) + 0.045) * rate), out.length - from));
      const make = MAKE[l.wave], pitch = whole * about(vary * 0.5);
      if (l.scatter) { // 파편이나 동전처럼 잘게 흩어지는 소리. skew가 클수록 앞쪽에 몰린다
        const { n, over, skew = 1.6, spread = 0.35 } = l.scatter;
        for (let i = 0; i < n; i++) {
          const when = over * Math.pow(rng(), skew);
          make(part, l, rate, rng, Math.floor(when * rate), pitch * about(spread), (0.12 + 0.88 * Math.pow(rng(), 1.7)) * (1 - 0.65 * when / over));
          yield;
        }
      } else make(part, l, rate, rng, 0, pitch, 1);
      // 층마다 크기를 맞춘 뒤 섞으므로 v가 곧 들리는 크기의 비율이다.
      const size = FT.loudness(part, rate, 0.03), v = size ? l.v * about(0.06 + vary * 1.5) / size : 0;
      for (let i = 0; i < part.length; i++) out[from + i] += part[i] * v;
      yield;
    }
    clean(out, rate);
    let peak = 0;
    for (const s of out) peak = Math.max(peak, Math.abs(s));
    if (spec.drive && peak) for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * spec.drive / peak); // 세게 친 소리는 눌러서 두껍게 만든다
    const knee = PEAK * 0.45, room = PEAK - knee, edge = rate * 0.03;
    for (let round = 0; round < 3; round++) { // 누르면 조금 작아지므로 크기를 다시 맞춘다
      const scale = LEVEL / (FT.loudness(out, rate) || 1);
      for (let i = 0; i < out.length; i++) {
        const s = out[i] * scale, size = Math.abs(s);
        out[i] = size > knee ? Math.sign(s) * (knee + room * Math.tanh((size - knee) / room)) : s;
      }
    }
    clean(out, rate);
    for (let i = 0; i < out.length; i++) out[i] *= Math.min(1, i / 10, (out.length - 1 - i) / edge);
    return out;
  };
  FT.makeSound = function (spec, rate, seed) {
    const job = FT.bakeSound(spec, rate, seed);
    let step;
    do step = job.next(); while (!step.done);
    return step.value;
  };
})();
