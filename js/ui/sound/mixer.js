// 소리가 섞여 나가는 길. 전투 소리와 신호를 나눠, 중요한 신호가 울릴 때 전투 소리를 잠시 줄인다.
//   주변 병사와 내 동작 -> 각각 음색 조절 -> 전투 길 -> 합침 -> 넘침 막기 -> 소리 크기 -> 스피커
//   신호, 큰 충격, 화면 -> 앞쪽 길 -^      ^- 울림(두 길에서 조금씩 보낸다)
(function () {
  const { crowd, player, room } = FT.SOUND_MIX;
  const OPEN = 20000; // 전투 소리를 막지 않을 때의 밝기(Hz)
  const TAIL = 1.35;  // 울림이 남는 시간(초)

  // 들판과 골짜기에서 울리는 듯한 잔향을 계산한다. 가까운 바위에 부딪혀 돌아오는 소리 몇 번 뒤에 흐린 울림이 이어진다.
  function space(ctx) {
    const rate = ctx.sampleRate, n = Math.floor(TAIL * rate), buf = ctx.createBuffer(2, n, rate);
    for (let side = 0; side < 2; side++) {
      const data = buf.getChannelData(side), rng = FT.makeRng(FT.hash(side, 77));
      let low = 0, power = 0;
      for (let i = 0; i < n; i++) {
        const sec = i / rate, bright = 0.5 * Math.exp(-sec * 3.2) + 0.06; // 뒤로 갈수록 높은 소리부터 사라진다
        low += (rng() * 2 - 1 - low) * bright;
        data[i] = low / Math.sqrt(bright) * Math.exp(-sec * room.decay) * Math.min(1, Math.max(0, sec - room.predelay) / 0.03) * Math.min(1, (n - i) / (rate * 0.1));
      }
      for (let k = 0; k < 7; k++) data[Math.floor((room.predelay + k * 0.0137 + rng() * 0.009) * rate)] += (k % 2 ? -1 : 1) * 2.4 * Math.pow(0.74, k);
      for (const v of data) power += v * v;
      for (let i = 0; i < n; i++) data[i] /= Math.sqrt(power);
    }
    return buf;
  }

  function filter(ctx, type, hz, gain = 0) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.gain.value = gain;
    node.Q.value = 0.7;
    return node;
  }

  FT.extend(FT.Sound, {
    // 길을 잇는다. 검사와 소리 듣기 화면에서는 파일로 뽑는 장치(OfflineAudioContext)에도 잇는다.
    wire() {
      const { ctx } = this;
      const sum = ctx.createGain(), guard = ctx.createDynamicsCompressor();
      this.master = ctx.createGain();
      guard.threshold.value = -9; guard.knee.value = 6; guard.ratio.value = 14; guard.attack.value = 0.002; guard.release.value = 0.14;
      sum.gain.value = 1.7;
      sum.connect(guard); guard.connect(this.master); this.master.connect(ctx.destination);

      // 배경음악은 효과음의 잔향을 거치지 않고 최종 음량과 넘침 방지 장치만 공유한다.
      if (FT.Game && this === FT.Sound && this.playMusic) {
        this.musicBus = ctx.createGain();
        this.musicBus.gain.value = FT.SOUND_MIX.music.gain;
        this.musicBus.connect(guard);
        this.playMusic();
      }

      // 주변 병사의 저역과 거친 고음을 정리해 내 칼날과 타격의 중심을 남긴다.
      this.battle = ctx.createGain();
      this.crowd = ctx.createGain();
      this.crowd.connect(filter(ctx, 'highpass', crowd.lowCut))
        .connect(filter(ctx, 'highshelf', ...crowd.edge)).connect(this.battle);
      this.player = filter(ctx, 'peaking', ...player.weight);
      this.player.connect(filter(ctx, 'highshelf', ...player.edge)).connect(this.battle);
      this.veil = ctx.createBiquadFilter();
      this.veil.type = 'lowpass'; this.veil.frequency.value = OPEN; this.veil.Q.value = 0.5;
      this.battle.connect(this.veil); this.veil.connect(sum);
      this.front = ctx.createGain();
      this.front.connect(sum);

      const echo = ctx.createConvolver(), dry = filter(ctx, 'highpass', room.lowCut);
      echo.normalize = false;
      echo.buffer = space(ctx);
      // 첫 타격은 선명하게 두고, 잔향에서만 날카로운 쇳소리와 바닥 울림을 줄인다.
      this.far = ctx.createGain(); this.near = ctx.createGain();
      this.far.connect(dry); this.near.connect(dry);
      dry.connect(filter(ctx, 'lowpass', room.highCut)).connect(echo).connect(sum);
    },
    applyVolume() {
      const S = FT.Settings;
      if (this.master) this.master.gain.value = S.muted ? 0 : S.volume * S.volume * 0.9; // 귀에는 제곱으로 줄여야 고르게 들린다
    },

    // 소리 하나를 내보낸다. 신호와 큰 충격은 앞쪽 길로 보내, 전투 소리를 줄이거나 막는 동안에도 또렷하게 들린다.
    // 멀수록 높은 소리가 깎이고 울림이 늘어난다.
    start(buffer, { now, spec, gain, pan, near, rank, pitch, swing = 0 }) {
      const front = rank >= 3;
      const { ctx } = this, src = ctx.createBufferSource(), out = ctx.createGain(), wet = ctx.createGain();
      src.buffer = buffer;
      const speed = src.playbackRate.value = pitch * (spec.vary === 0 ? 1 : 0.95 + Math.random() * 0.1);
      out.gain.value = gain;
      const close = rank >= 2 && !front ? room.close : 1;
      wet.gain.value = (spec.wet || 0) * (close + (1 - near) * (room.far - close));
      let last = src;
      if (near < 0.9) {
        const air = ctx.createBiquadFilter();
        air.type = 'lowpass'; air.Q.value = 0.4; air.frequency.value = 1400 * Math.pow(9, near);
        last.connect(air); last = air;
      }
      last.connect(out);
      last = out;
      if ((pan || swing) && ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = pan - swing;
        if (swing) {
          // 검이 시야를 가로지른 뒤 칼바람이 원래 위치로 잦아든다.
          const duration = buffer.duration / speed;
          p.pan.setValueAtTime(pan - swing, now);
          p.pan.linearRampToValueAtTime(pan + swing, now + duration * 0.44);
          p.pan.linearRampToValueAtTime(pan, now + duration);
        }
        last.connect(p); last = p;
      }
      last.connect(front ? this.front : rank >= 2 ? this.player : this.crowd);
      last.connect(wet); wet.connect(front ? this.near : this.far);
      src.start(now);
      return {
        rank, gain, end: now + buffer.duration / speed,
        stop(t) { out.gain.setValueAtTime(gain, t); out.gain.linearRampToValueAtTime(0, t + 0.02); src.stop(t + 0.03); }
      };
    },

    // 공격을 주고받는 순간에만 주변 병사를 살짝 낮춘다. 명령과 경고에는 영향을 주지 않는다.
    clearHit(now) {
      const g = this.crowd.gain;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(crowd.dip, now, crowd.attack);
      g.setTargetAtTime(1, now + crowd.hold, crowd.release);
    },

    // 전투 소리를 depth배로 줄였다가 sec초 뒤에 되돌린다.
    duck(now, depth, sec) {
      if (now < (this.duckEnd || 0) && depth >= this.duckDepth) return;
      this.duckEnd = now + sec; this.duckDepth = depth;
      for (const g of [this.battle.gain, this.far.gain]) {
        g.cancelScheduledValues(now);
        g.setTargetAtTime(depth, now, 0.03);
        g.setTargetAtTime(1, now + sec, 0.22);
      }
    },
    // 완벽하게 피한 순간, 느려진 화면에 맞춰 주변의 소리를 멀어지게 한다.
    hush(now, sec) {
      const f = this.veil.frequency;
      f.cancelScheduledValues(now);
      f.setTargetAtTime(700, now, 0.02);
      f.setTargetAtTime(OPEN, now + sec, 0.12);
    }
  });
})();
