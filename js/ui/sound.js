// data/sounds.js의 수치로 효과음을 만들고 재생한다. 전투 상태는 읽지 않고 이벤트만 받는다.
(function () {
  const MAX_VOICES = 24;   // 난전에서 소리가 뭉개지지 않게 동시에 나는 수를 묶는다
  const RATE = 24000;      // 만드는 소리의 초당 표본 수
  const NEAR = 220, FAR = 620; // 화면 중심에서 이 거리부터 작아지고, 이 거리에서 들리지 않는다

  const WAVE = {
    sine: p => Math.sin(p * Math.PI * 2),
    tri: p => 1 - 4 * Math.abs((p % 1) - 0.5),
    square: p => (p % 1 < 0.5 ? 1 : -1),
    saw: p => (p % 1) * 2 - 1
  };
  const slide = ([a, b], p) => a * Math.pow(b / a, p);

  // 소리 하나를 -1~1 사이의 값으로 만든다. 브라우저의 소리 장치 없이도 계산할 수 있다.
  FT.makeSound = function (spec, rate) {
    const total = Math.max(...spec.layers.map(l => (l.at || 0) + l.t));
    const out = new Float32Array(Math.ceil(total * rate));
    spec.layers.forEach((l, k) => {
      const n = Math.floor(l.t * rate), from = Math.floor((l.at || 0) * rate), rng = FT.makeRng(k * 977 + 5);
      let phase = 0, low = 0, low2 = 0, floor = 0;
      for (let i = 0; i < n; i++) {
        const p = i / n, sec = i / rate;
        let s;
        if (l.wave === 'noise') s = rng() * 2 - 1;
        else {
          phase += slide(l.f, p) * (l.wobble ? 1 + Math.sin(sec * l.wobble[0] * Math.PI * 2) * l.wobble[1] : 1) / rate;
          s = WAVE[l.wave](phase);
        }
        if (l.lp) {
          const c = 1 - Math.exp(-2 * Math.PI * slide(l.lp, p) / rate);
          low += (s - low) * c; low2 += (low - low2) * c;
          s = low2;
        }
        if (l.hp) { floor += (s - floor) * (1 - Math.exp(-2 * Math.PI * l.hp / rate)); s -= floor; }
        const fade = Math.min(1, (n - i) / (rate * 0.004)); // 끝이 뚝 끊기는 소리를 막는다
        out[from + i] += s * l.v * Math.min(1, sec / l.a) * Math.pow(1 - p, l.d) * fade;
      }
    });
    let peak = 0;
    for (const v of out) peak = Math.max(peak, Math.abs(v));
    if (peak) for (let i = 0; i < out.length; i++) out[i] /= peak;
    return out;
  };

  const Sound = FT.Sound = {
    ctx: null, data: {}, buffers: {}, last: {}, voices: 0, played: 0,

    // 아직 만들지 않은 소리를 하나 만든다. 한꺼번에 만들면 화면이 멈칫하므로 프레임마다 한 번씩 부른다.
    prepare() {
      const name = Object.keys(FT.SOUNDS).find(k => !this.data[k]);
      if (name) this.data[name] = FT.makeSound(FT.SOUNDS[name], RATE);
      this.ready = !name;
    },

    // 브라우저는 사용자가 누르거나 클릭한 뒤에만 소리를 허용한다.
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try { this.ctx = new AC(); } catch (e) { return; }
        const squash = this.ctx.createDynamicsCompressor();
        squash.threshold.value = -14; squash.ratio.value = 8; squash.attack.value = 0.001; squash.release.value = 0.12;
        this.master = this.ctx.createGain();
        this.master.connect(squash);
        squash.connect(this.ctx.destination);
        this.applyVolume();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    },
    applyVolume() {
      const S = FT.Settings;
      if (this.master) this.master.gain.value = S.muted ? 0 : S.volume * S.volume * 2; // 귀에는 제곱으로 줄여야 고르게 들린다
    },

    buffer(name) {
      if (!this.buffers[name]) {
        const data = this.data[name] || (this.data[name] = FT.makeSound(FT.SOUNDS[name], RATE));
        const buf = this.buffers[name] = this.ctx.createBuffer(1, data.length, RATE);
        buf.getChannelData(0).set(data);
      }
      return this.buffers[name];
    },

    // at이 있으면 화면 중심(this.ear)에서의 거리와 방향에 맞춰 들려준다.
    play(name, at = null, boost = 1) {
      const spec = FT.SOUNDS[name], ctx = this.ctx;
      if (!ctx || ctx.state !== 'running' || FT.Settings.muted || !FT.Settings.volume) return;
      const now = ctx.currentTime;
      if (now - (this.last[name] || -9) < (spec.gap || 0.02) || (this.voices >= MAX_VOICES && !spec.ui)) return;
      let gain = spec.gain * boost, pan = 0;
      if (at && !spec.ui && this.ear) {
        const dx = at.x - this.ear.x, d = Math.hypot(dx, at.y - this.ear.y);
        gain *= FT.clamp(1 - (d - NEAR) / (FAR - NEAR), 0, 1);
        pan = FT.clamp(dx / 480, -1, 1) * 0.6;
      }
      if (gain < 0.01) return;
      const buffer = this.buffer(name);
      this.last[name] = now;
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buffer;
      src.playbackRate.value = spec.ui ? 1 : 0.92 + Math.random() * 0.16; // 같은 소리가 되풀이되는 느낌을 줄인다
      g.gain.value = gain;
      src.connect(g);
      if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.master); } else g.connect(this.master);
      this.voices++; this.played++;
      src.onended = () => { this.voices--; };
      src.start();
    },

    // 전투 이벤트를 소리로 바꾼다. ear는 화면 중심이다.
    consume(events, ear) {
      this.ear = ear;
      for (const e of events) {
        switch (e.type) {
          case 'slash': this.play(e.thrust ? 'thrust' : 'swing', e); break;
          case 'hit': this.play(e.controlled ? 'hurt' : e.flank ? 'flank' : e.metal ? 'clang' : 'hit', e, e.mine ? 1.4 : e.controlled ? 1 : 0.75); break;
          case 'shoot': this.play(e.fire ? 'cast' : 'bow', e); break;
          case 'roll': this.play('tumble', e); break;
          case 'dodge': this.play('dodge', e); break;
          case 'counter': this.play('counter', e, 1.15); break;
          case 'chain': this.play('chain', e.unit, Math.min(1.2, e.count / 3)); break;
          case 'shock': this.play('slam', e); break;
          case 'capture': this.play(e.team === 'ally' ? 'rally' : 'warn', e.point); break;
          case 'death': this.play(e.unit.team === 'ally' && !e.unit.summoned ? 'lost' : 'fall', e, e.mine ? 1.4 : 1); break;
          case 'spinup': this.play('roll'); break;
          case 'reel': this.play('reel'); break;
          case 'summon': this.play(e.jackpot ? 'jackpot' : 'join'); break;
          case 'upgrade': this.play(e.jackpot ? 'jackpot' : 'gain'); break;
          case 'song': case 'ward': case 'block': this.play(e.type, e.unit); break;
          case 'order': this.play(e.name); break;
          case 'shout': if (e.roar) this.play('roar'); break;
          case 'rally': this.play('rally', e.unit); break;
          case 'advance': if (e.boss) this.play('roar'); break;
          case 'end': this.play(e.status === 'won' ? 'win' : 'lose'); break;
          case 'blast': case 'heal': case 'spin': case 'slam': case 'crash': case 'warn': case 'rotate': case 'arrive': this.play(e.type, e); break;
        }
      }
    }
  };
})();
