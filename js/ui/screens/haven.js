// 원정의 단계와 저장 형식은 유지하고, 부대와 대화는 같은 야영지에 남긴다.
(function () {
  const { $, Icons, campProfile } = FT.ScreenParts;
  let members = [], speaker, turn = 0, briefing;

  function speak(run, m, index) {
    speaker = m;
    turn = index;
    const { role, level } = campProfile(run, m);
    $('haven-portrait').innerHTML = Icons.portrait(m.type, run.outfit);
    $('haven-speaker').textContent = m.name;
    $('haven-role').textContent = m.squad + '군 · ' + role + ' Lv.' + level;
    $('haven-speech').textContent = FT.campTalk(run, m, index, briefing);
  }

  FT.extend(FT.Screens, {
    setupHaven() {
      const g = FT.Game, canvas = $('camp-cast');
      $('haven-orders').append($('brief'), $('camp'), $('choose'));
      this.setupMuster();
      const fold = $('haven-fold');
      fold.onclick = () => {
        const collapsed = $('haven').classList.toggle('folded');
        fold.setAttribute('aria-expanded', !collapsed);
        fold.textContent = collapsed ? '야영지 펼치기 ▾' : '야영지 접기 ▴';
      };
      for (const button of $('haven-tabs').children) button.onclick = () => this.station(button.dataset.station);
      const home = $('haven-home');
      const label = home.querySelector('span');
      if (g.testing) label.textContent = home.title = '나가기 (저장 안 됨)';
      home.onclick = () => {
        if (g.roll || $('haven').hidden) return;
        if (!g.testing && !g.persist()) {
          label.textContent = '저장 실패 · 재시도';
          return;
        }
        if (!g.testing) label.textContent = '저장 후 나가기';
        g.newRun(null);
        g.enterTitle();
      };
      canvas.addEventListener('comrade', e => {
        if (members.includes(e.detail)) speak(g.run, e.detail, e.detail === speaker ? turn + 1 : 0);
      });
      $('haven-talk').onclick = () => {
        const detail = members[(members.indexOf(speaker) + 1) % members.length];
        canvas.dispatchEvent(new CustomEvent('comrade', { detail }));
      };
    },

    station(id) {
      if (FT.Game.roll && id !== 'market') return;
      $('camp').dataset.station = id;
      for (const button of $('haven-tabs').children) button.setAttribute('aria-pressed', button.dataset.station === id);
      $('camp').querySelector('.sheet-body').scrollTop = 0;
    },

    showHaven(name) {
      const haven = $('haven');
      haven.hidden = !['brief', 'camp', 'choose'].includes(name);
      if (haven.hidden) {
        if (name !== null) delete haven.dataset.phase;
        return;
      }
      if (name === 'camp' && haven.dataset.phase !== name) this.station('plan');
      haven.dataset.phase = name;
      this.paintHaven();
    },

    paintHaven() {
      const g = FT.Game, run = g.run, spin = g.roll?.spin;
      const night = g.mode === 'camp';
      $('haven').dataset.light = night ? 'night' : 'morning';
      $('haven-time').textContent = run.stage + ' / ' + FT.LAST_STAGE + (night ? ' · 밤' : ' · 아침');
      $('haven-funds').textContent = '금화 ' + (run.gold - (spin?.refund || 0));
      for (const id of ['muster-open', 'haven-home', 'change-job', 'haven-story']) $(id).disabled = !!spin;
      for (const button of $('haven-tabs').children) button.disabled = !!spin && button.dataset.station !== 'market';
      // 뽑기가 멈출 때까지 새 대원은 그림, 명부, 대화에 등장하지 않는다.
      members = run.party.filter(m => !spin?.joined.includes(m.name));
      $('haven-count').textContent = members.length + '명';
      $('muster-preview').innerHTML = [1, 2].map(n => {
        const group = members.filter(m => m.squad === n);
        return '<span>' + n + '군 ' + group.length + '</span>';
      }).join('');
      this.jobBadge(run);
      const role = FT.HEROES[run.heroId].name + ' · 직업 ' + FT.JOBS[run.jobs.id].name + ' · 길 ' + FT.PATHS[run.path].name;
      $('change-job').title = role;
      this.campCast($('camp-cast'), run, members);
      // 출전할 전장이 달라지면 영웅에게 돌아간다. 같은 카드를 누르거나 편성을 고쳐도 대화가 이어진다.
      const option = night ? null : run.option;
      const changed = !!option && option !== briefing;
      briefing = option;
      if (changed && speaker) $('camp-cast').dispatchEvent(new Event('camp-clear'));
      const keep = !changed && members.includes(speaker);
      speak(run, keep ? speaker : members.find(m => FT.isHero(m.type)) || members[0], keep ? turn : 0);
    }
  });
})();
