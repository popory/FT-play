// 전투 배경음악은 첫 입력 후 비동기로 준비한다. 재생 상태와 위치는 이 창에서만 유지한다.
(function () {
  FT.extend(FT.Sound, {
    // 파일을 직접 열 때도 재생할 수 있게 음원은 일반 스크립트로 읽는다. 효과음 준비는 기다리지 않는다.
    prepareMusic() {
      if (!this.musicBus || this.score || this.loadingMusic) return;
      this.loadingMusic = true;
      const script = document.createElement('script');
      script.src = 'assets/music/dawn-riders.js';
      script.onerror = () => { this.loadingMusic = false; script.remove(); };
      script.onload = async () => {
        script.remove();
        try {
          const data = atob(FT.battleTrack);
          const bytes = new Uint8Array(data.length);
          for (let i = 0; i < bytes.length; i++) bytes[i] = data.charCodeAt(i);
          this.score = await this.ctx.decodeAudioData(bytes.buffer);
          this.playMusic(FT.Game.mode === 'playing');
        } catch {
          console.warn('전투 음악을 준비하지 못했습니다.');
        } finally {
          delete FT.battleTrack;
          this.loadingMusic = false;
        }
      };
      document.head.appendChild(script);
    },

    // 전투 시간 대신 오디오 시계를 쓴다. 배속과 무관하게 재생하고 다음 전투에서도 이어 듣는다.
    playMusic(on) {
      if (!this.musicBus) return;
      if (!this.score) { if (on) this.prepareMusic(); return; }
      const ctx = this.ctx, now = ctx.currentTime;
      if (on && !this.track) {
        const src = ctx.createBufferSource(), fade = ctx.createGain();
        src.buffer = this.score;
        src.loop = true;
        src.connect(fade).connect(this.musicBus);
        fade.gain.setValueAtTime(0, now);
        fade.gain.linearRampToValueAtTime(1, now + 0.12);
        const offset = this.musicOffset || 0;
        src.start(now, offset);
        this.track = { src, fade, start: now - offset };
      } else if (!on && this.track) {
        const { src, fade, start } = this.track;
        this.musicOffset = (now - start) % this.score.duration;
        const end = now + (FT.Game.mode === 'ending' ? 0.42 : 0.045);
        const level = fade.gain.value;
        fade.gain.cancelScheduledValues(now);
        fade.gain.setValueAtTime(level, now);
        fade.gain.linearRampToValueAtTime(0, end);
        src.stop(end);
        this.track = null;
      }
    }
  });
})();
