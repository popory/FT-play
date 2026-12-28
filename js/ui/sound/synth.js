// data/sounds.js에 적힌 층대로 녹음을 겹쳐 소리 하나를 만든다. 소리 장치 없이도 만들 수 있어 검사에도 쓴다.
(function () {
  const TAU = Math.PI * 2;

  // 밝기를 정하는 필터(TPT 상태 변수 필터)
  class Filter {
    constructor(kind) { this.kind = kind; this.k = 1 / 0.7; this.s1 = this.s2 = 0; }
    tune(f, rate) {
      const g = Math.tan(Math.PI * Math.min(f, rate * 0.45) / rate);
      this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
      return this;
    }
    run(x) {
      const v3 = x - this.s2, v1 = this.a1 * this.s1 + this.a2 * v3, v2 = this.s2 + this.a2 * this.s1 + this.a3 * v3;
      this.s1 = 2 * v1 - this.s1; this.s2 = 2 * v2 - this.s2;
      return this.kind === 'lp' ? v2 : x - this.k * v1 - v2;
    }
  }

  const SOFT = 0.008; // 녹음의 중간부터 쓸 때 이 시간(초) 동안 커지게 한다. 갑자기 시작하면 앞에 틱 소리가 붙는다

  // 녹음 하나를 층의 길이와 높이에 맞춰 옮긴다. of에 여러 이름을 적으면 만드는 번호(seed)마다 다음 것을 쓴다.
  function clip(out, l, rate, pitch, seed) {
    let names = [].concat(l.of);
    if (l.f) {
      const far = names.map(name => Math.abs(Math.log(FT.CLIPS[name][2] / l.f))), near = Math.min(...far) + 0.001;
      names = names.filter((name, i) => far[i] <= near);
    }
    const { rate: own, data, f } = FT.clip(names[(seed + (l.skip || 0)) % names.length]), step = pitch * (l.f ? l.f / f : l.rate || 1) * own / rate, start = (l.from || 0) * own;
    const n = Math.min(Math.floor(l.t * rate), out.length, Math.floor((data.length - start - 3) / step)), rise = Math.max(l.a || 0, l.from ? SOFT : 0) * rate, fall = Math.min(n, (l.z || 0.05) * rate);
    const filters = ['lp', 'hp'].filter(k => l[k]).map(k => new Filter(k).tune(l[k], rate));
    for (let i = 0; i < n; i++) {
      const x = start + i * step, k = Math.floor(x), p = x - k, a = data[k - 1] || 0, b = data[k], c = data[k + 1], d = data[k + 2];
      let s = b + 0.5 * p * (c - a + p * (2 * a - 5 * b + 4 * c - d + p * (3 * (b - c) + d - a))); // 표본 사이를 매끄럽게 잇는다
      for (const f of filters) s = f.run(s);
      out[i] = s * (i < rise ? i / rise : 1) * Math.min(1, (n - i) / fall);
    }
  }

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

  // 층을 하나 만들 때마다 멈춰, 여러 프레임에 나눠 만들 수 있다. seed가 다르면 다른 녹음을 골라 겹친다.
  FT.bakeSound = function* (spec, rate, seed = 0) {
    const vary = spec.vary === undefined ? 0.06 : spec.vary, rng = FT.makeRng(FT.hash(seed, 0x50d));
    const about = size => 1 + (rng() * 2 - 1) * size, whole = about(vary);
    const reach = l => (l.at || 0) + l.t + 0.06;
    const out = new Float32Array(Math.ceil(Math.max(...spec.layers.map(reach)) * rate));
    for (const l of spec.layers) {
      const from = Math.floor(((l.at || 0) + (l.at ? rng() * 0.012 : 0)) * rate); // 사람이 연주한 것처럼 박자가 조금씩 어긋난다
      const part = new Float32Array(Math.min(Math.ceil((l.t + 0.045) * rate), out.length - from));
      clip(part, l, rate, whole * about(vary * 0.5), seed);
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
