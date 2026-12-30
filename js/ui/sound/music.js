// 로비와 야영지는 한 곡을 공유한다. 재생 위치와 음원은 이 창에서만 유지한다.
(function () {
  const home = { file: 'by-the-embers', key: 'campTrack', offset: 0 };
  const battle = { file: 'dawn-riders', key: 'battleTrack', offset: 0 };
  const mix = FT.SOUND_MIX.music;

  function current() {
    if (document.hidden) return null;
    const mode = FT.Game.mode;
    if (mode === 'playing') return battle;
    return ['title', 'brief', 'camp', 'choose'].includes(mode) ? home : null;
  }

  FT.extend(FT.Sound, {
    // 파일로 직접 열어도 동작하도록 일반 스크립트로 읽는다. 두 곡은 따로 준비한다.
    prepareMusic(song) {
      if (song.buffer || song.loading) return;
      song.loading = true;
      const script = document.createElement('script');
      script.src = 'assets/music/' + song.file + '.js';
      script.onerror = () => { song.loading = false; script.remove(); };
      script.onload = async () => {
        script.remove();
        try {
          const data = atob(FT[song.key]);
          const bytes = new Uint8Array(data.length);
          for (let i = 0; i < bytes.length; i++) bytes[i] = data.charCodeAt(i);
          song.buffer = await this.ctx.decodeAudioData(bytes.buffer);
          // 준비하는 사이 다른 화면으로 넘어갔으면 뒤늦게 시작하지 않는다.
          if (current() === song) this.playMusic();
        } catch {
          console.warn('배경음악을 준비하지 못했습니다.', song.file);
        } finally {
          delete FT[song.key];
          song.loading = false;
        }
      };
      document.head.appendChild(script);
    },

    // 전투 배속과 무관하게 오디오 시계로 곡마다 듣던 위치를 기억한다.
    playMusic() {
      if (!this.musicBus) return;
      const song = current(), mode = FT.Game.mode;
      if (!document.hidden && ['brief', 'choose', 'paused'].includes(mode)) this.prepareMusic(battle);
      if (this.track?.song === song) return;
      const ctx = this.ctx, now = ctx.currentTime;
      if (this.track) {
        const { src, fade, start, song: old } = this.track;
        old.offset = (now - start) % old.buffer.duration;
        const end = now + (old === home ? mix.homeOut : mode === 'ending' ? mix.ending : mix.pause);
        const level = fade.gain.value;
        fade.gain.cancelScheduledValues(now);
        fade.gain.setValueAtTime(level, now);
        fade.gain.linearRampToValueAtTime(0, end);
        src.stop(end);
        this.track = null;
      }
      if (!song) return;
      if (!song.buffer) { this.prepareMusic(song); return; }
      const src = ctx.createBufferSource(), fade = ctx.createGain();
      src.buffer = song.buffer;
      src.loop = true;
      src.connect(fade).connect(this.musicBus);
      fade.gain.setValueAtTime(0, now);
      fade.gain.linearRampToValueAtTime(1, now + (song === home ? mix.homeIn : mix.battleIn));
      src.start(now, song.offset);
      this.track = { src, fade, song, start: now - song.offset };
    }
  });

  document.addEventListener('visibilitychange', () => FT.Sound.playMusic());
})();
