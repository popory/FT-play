// 전투 밖의 화면. 여기에는 여러 화면이 함께 쓰는 도우미와 화면을 여닫는 일이 있고, 화면마다 screens 폴더에 파일이 하나씩 있다.
// 그리기만 하고 상태는 바꾸지 않는다. 버튼을 누르면 data-act의 이름으로 main/buttons.js에 알린다.
(function () {
  const $ = id => document.getElementById(id);
  const pct = v => `${Math.round(FT.clamp(v, 0, 1) * 100)}%`;
  const rows = list => list.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  const typeName = t => FT.UNIT_TYPES[t].name;
  const SCREENS = ['title', 'brief', 'paused', 'loading', 'result', 'reward', 'camp', 'choose', 'over'];
  const Icons = FT.Icons;

  const track = (stage, done) => Array.from({ length: FT.LAST_STAGE }, (_, i) => {
    const n = i + 1, cls = [n < stage || done ? 'done' : n === stage ? 'now' : '', FT.STAGES[i].boss ? 'boss' : ''].join(' ');
    return `<li class="${cls}">${FT.STAGES[i].boss ? '보스' : n}</li>`;
  }).join('');
  // counted면 얼굴마다 인원수를 적는다. 바로 옆에 인원을 글로 적지 않는 출전 안내의 띠에서 쓴다.
  const lineup = (option, counted) => {
    const roster = FT.enemyRoster(option);
    const types = Object.keys(roster).filter(id => roster[id]).sort((a, b) => roster[b] - roster[a]);
    return types.map(t => `<span class="foe" title="${typeName(t)} ${roster[t]}명">${Icons.portrait(t)}${counted ? `<b>${roster[t]}</b>` : ''}</span>`).join('');
  };
  const rosterText = roster => Object.entries(roster).filter(([t, n]) => n && !FT.UNIT_TYPES[t].boss).map(([t, n]) => `${typeName(t)} ${n}${FT.UNIT_TYPES[t].loot ? ` (잡고 이기면 금화 ${FT.UNIT_TYPES[t].loot})` : ''}`).join(', ');
  const levelText = m => (m.level > 1 ? ` 레벨 ${m.level}` : '');
  const perilText = o => o.perils.map(id => `<span class="peril"><em>${FT.PERILS[id].name}</em> ${FT.PERILS[id].desc}</span>`).join('') || '없음';

  // 다시 그려도 키보드 포커스가 사라지지 않게 한다.
  const redraw = (el, html) => {
    const a = document.activeElement, key = a && el.contains(a) && a.dataset.focus;
    el.innerHTML = html;
    const again = key && el.querySelector(`[data-focus="${key}"]`);
    if (again) again.focus({ preventScroll: true });
  };

  // 화면 파일들이 함께 쓰는 도우미
  FT.ScreenParts = { $, Icons, pct, rows, redraw, typeName, levelText, track, lineup, rosterText, perilText };

  FT.Screens = {
    // name이 null이면 모두 닫는다. 열린 화면의 주 버튼에 포커스를 두어 Enter로 넘어갈 수 있다.
    show(name) {
      $('title').querySelector('dialog[open]')?.close();
      $('hud').inert = !!name && name !== 'paused';
      for (const k of SCREENS) $(k).hidden = k !== name;
      FT.Sound.playMusic?.();
      this.showHaven(name);
      this.showGrowth(name);
      document.body.classList.toggle('modal', !!name && name !== 'paused');
      if (name && name !== 'paused') {
        $(name).scrollTop = 0;
        const body = $(name).querySelector('.sheet-body');
        if (body) body.scrollTop = 0;
        const b = [...$(name).querySelectorAll('button.primary')].find(el => el.offsetParent);
        if (b) (b.disabled ? $(name).querySelector('[data-focus]') || b : b).focus({ preventScroll: true });
      }
    }
  };
})();
