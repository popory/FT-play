// data/sounds.js의 소리를 만들어 두었다가 재생한다. 소리의 계산은 sound/synth.js, 섞는 길은 sound/mixer.js,
// 전투 이벤트를 소리로 바꾸는 표는 sound/events.js가 맡는다.
(function () {
  const RATE = 44100;       // 만드는 소리의 초당 표본 수
  const MAX_VOICES = 28;    // 난전에서 소리가 뭉개지지 않게 동시에 나는 수를 묶는다
  const NEAR = 220, FAR = 620; // 화면 중심에서 이 거리부터 작아지고, 이 거리에서 들리지 않는다
  const SLICE = 4;          // 한 프레임에 소리를 만드는 데 쓰는 시간(ms)
  const CROWD = 0.3;        // 이 시간(초) 안에 난 전투 소리가 많을수록 하나하나를 작게 낸다

  FT.Sound = {
    ctx: null, takes: {}, last: {}, turn: {}, voices: [], recent: [], played: 0,

    // 미리 만들 목록. 모든 소리를 하나씩 만든 뒤에 나머지 녹음을 만든다.
    plan() {
      const list = [], names = Object.keys(FT.SOUNDS), most = Math.max(...names.map(k => FT.SOUNDS[k].takes || 1));
      for (let i = 0; i < most; i++) for (const name of names) if (i < (FT.SOUNDS[name].takes || 1)) list.push([name, i]);
      return list;
    },
    // 매 프레임 조금씩 만든다. 한꺼번에 만들면 화면이 멈칫한다. 소리를 꺼 두었으면 켤 때까지 만들지 않는다.
    prepare() {
      if (FT.Settings.muted || !FT.Settings.volume) return;
      const until = performance.now() + SLICE;
      this.todo = this.todo || this.plan();
      while (this.todo.length) {
        const [name, i] = this.todo[0], have = this.takes[name] = this.takes[name] || [];
        // 준비 도중 첫 재생이 같은 녹음을 먼저 완성했으면 남은 계산도 함께 버린다.
        if (have[i]) { this.job = null; this.todo.shift(); continue; }
        if (!FT.hasClips(FT.SOUNDS[name])) return; // 녹음이 아직 오는 중이다
        this.job = this.job || FT.bakeSound(FT.SOUNDS[name], RATE, i);
        const step = this.job.next();
        if (step.done) { have[i] = step.value; this.job = null; this.todo.shift(); return; }
        if (performance.now() >= until) return;
      }
      if (!this.ready) FT.closeClips();
      this.ready = true;
    },
    // 다음에 쓸 녹음. 직전에 쓴 것을 피한다. 아직 하나도 만들지 않았으면 바로 만든다.
    take(name) {
      const have = this.takes[name] = this.takes[name] || [];
      if (!have[0]) have[0] = FT.makeSound(FT.SOUNDS[name], RATE, 0);
      // 직전 녹음의 바로 다음 번호에 확률이 두 배로 몰리지 않게 한다.
      const previous = this.turn[name], skip = have.length > 1 && previous !== undefined;
      let i = Math.floor(Math.random() * (have.length - Number(skip)));
      if (skip && i >= previous) i++;
      this.turn[name] = i;
      if (have[i] instanceof Float32Array) {
        const buf = this.ctx.createBuffer(1, have[i].length, RATE);
        buf.getChannelData(0).set(have[i]);
        have[i] = buf; // 재생할 형태로 바꾼 뒤에는 원래 값을 버린다
      }
      return have[i];
    },

    // 브라우저는 사용자가 누르거나 클릭한 뒤에만 소리를 허용한다.
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return; }
        this.wire();
        this.applyVolume();
      }
      if (this.ctx.state !== 'running') this.ctx.resume();
    },
    live() { return !!this.ctx && this.ctx.state === 'running'; },

    // at이 있으면 화면 중심(this.ear)에서의 거리와 방향에 맞춰 들려준다. pitch는 높이의 배율이다.
    play(name, at = null, boost = 1, pitch = 1) {
      const spec = FT.SOUNDS[name];
      if (!spec) { console.error(`없는 소리: ${name}`); return; } // 소리 하나 때문에 게임이 멈추지 않게 한다
      if (!this.live() || FT.Settings.muted || !FT.Settings.volume || !FT.hasClips(spec)) return;
      const now = this.ctx.currentTime;
      // 주변 병사가 조금 먼저 같은 무기를 써도 내 동작은 빠뜨리지 않는다.
      const mine = !!at?.mine && !spec.ui;
      const key = mine ? 'mine:' + name : name;
      if (now - (this.last[key] ?? -9) < (spec.gap || 0.02)) return;
      let gain = spec.gain * boost, pan = 0, near = 1;
      if (at && !spec.ui && this.ear) {
        const dx = at.x - this.ear.x, d = Math.hypot(dx, at.y - this.ear.y);
        near = FT.clamp(1 - (d - NEAR) / (FAR - NEAR), 0, 1);
        gain *= near;
        pan = FT.clamp(dx / 480, -1, 1) * 0.6;
      }
      const rank = spec.ui ? 3 : mine ? FT.SOUND_MIX.player.rank : (spec.first || 1);
      const impact = at?.type === 'hit' && (mine || at.controlled);
      if (impact && Number.isFinite(at.amount)) {
        const m = FT.SOUND_MIX.impact;
        const weight = FT.clamp((at.amount - m.light) / (m.heavy - m.light), 0, 1);
        gain *= m.gain[0] + (m.gain[1] - m.gain[0]) * weight;
        pitch *= m.pitch[0] + (m.pitch[1] - m.pitch[0]) * weight;
      }
      if (!spec.ui) {
        this.recent = this.recent.filter(t => now - t < CROWD);
        if (rank < 2) gain /= Math.sqrt(1 + this.recent.length / 7); // 내 공격과 중요한 소리는 난전에서도 그대로 들린다
      }
      if (gain < 0.008 || !this.room(now, rank, gain)) return;
      this.last[key] = now;
      if (mine) this.last[name] = now;
      if (!spec.ui) this.recent.push(now);
      this.played++;
      if (spec.duck) this.duck(now, ...spec.duck);
      if (impact) this.clearHit(now);
      const swing = mine && (at.type === 'slash' || at.type === 'windup') && !at.thrust && Number.isFinite(at.angle)
        ? Math.cos(at.angle) * FT.SOUND_MIX.player.swing : 0;
      this.voices.push(this.start(this.take(name), { now, spec, gain, pan, near, rank, pitch, swing }));
    },
    // 자리가 없으면 덜 중요하고 작은 소리를 끊고 넣는다.
    room(now, rank, gain) {
      this.voices = this.voices.filter(v => v.end > now);
      if (this.voices.length < MAX_VOICES) return true;
      const least = this.voices.reduce((a, b) => (b.rank - a.rank || b.gain - a.gain) < 0 ? b : a);
      if (least.rank > rank || least.rank === rank && least.gain >= gain) return false;
      this.voices.splice(this.voices.indexOf(least), 1);
      least.stop(now);
      return true;
    }
  };
})();
