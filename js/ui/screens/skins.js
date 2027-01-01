// 실제 전투와 같은 방향·동작 순서로 의상을 입혀 본다. 확정 전에는 저장을 바꾸지 않는다.
(function () {
  const { $, Icons } = FT.ScreenParts;
  const ids = FT.SKIN_IDS, still = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = 2 * Math.PI;
  const directions = ['정면', '오른쪽', '뒷모습', '왼쪽'];
  const sequences = { idle: [0], run: [0, 1, 0, 2], attack: [0, 3, 3, 4, 4, 3, 0, 0, 0] };
  let pick, face, pose, start, frame, done;

  function shimmer(g, spec, t, hit) {
    g.clearRect(0, 0, 480, 360);
    g.save();
    g.translate(240, 168);
    const c = spec.color;
    g.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = i === 1 ? '#fff0ab' : c;
      g.beginPath();
      g.ellipse(0, 119, 144 - i * 13, 22 - i * 3, 0, 0, tau);
      g.globalAlpha = 0.64 - i * 0.13;
      g.stroke();
    }
    for (let i = 0; i < 40; i++) {
      const p = (t * (0.1 + i % 5 * 0.025) + i * 0.618) % 1;
      const x = Math.round(Math.sin(i * 27) * 199 + 10 * Math.cos(i * 2 + t)), y = Math.round(143 - 288 * p);
      g.globalAlpha = Math.sin(Math.PI * p) * (0.55 + 0.35 * Math.cos(i + t * 3));
      if (!(i % 6)) {
        FT.skinMote(g, spec, x, y, 3);
        continue;
      }
      g.fillStyle = i % 3 ? c : '#ffebbf';
      g.fillRect(x, y, 3, 3);
      if (!(i % 4)) { g.fillRect(x - 3, y + 1, 9, 1); g.fillRect(x + 1, y - 4, 1, 11); }
    }
    if (hit) {
      g.scale(face === 3 ? -1 : 1, 1);
      g.lineWidth = 6;
      g.globalAlpha = 0.85;
      g.strokeStyle = c;
      g.beginPath();
      g.ellipse(0, 26, 187, 60, -0.45, -1.5, 2.85);
      g.stroke();
    }
    g.restore();
  }

  function animate(now) {
    if (!$('skins').open) return;
    const t = still.matches ? 0 : (now - start) / 1000, seq = sequences[pose];
    const step = still.matches ? { idle: 0, run: 1, attack: 3 }[pose] : Math.floor(t * (pose === 'run' ? 7 : 6)) % seq.length;
    const row = seq[step] * 3 + (face === 3 ? 1 : face);
    const model = $('skin-model');
    model.style.backgroundPosition = ids.indexOf(pick) * 100 / 9 + '% ' + row * 100 / 14 + '%';
    const lift = pose === 'idle' ? Math.round(1.8 * Math.sin(t * 3)) : pose === 'run' && seq[step] ? -5 : 0;
    model.style.transform = 'translateY(' + lift + 'px) scaleX(' + (face === 3 ? -1 : 1) + ')';
    shimmer($('skin-stage').firstElementChild.getContext('2d'), FT.SKINS[pick], t, seq[step] === 4);
    if (!still.matches) frame = requestAnimationFrame(animate);
  }

  function restart() {
    cancelAnimationFrame(frame);
    for (const btn of $('skin-poses').querySelectorAll('[data-pose]')) btn.setAttribute('aria-pressed', btn.dataset.pose === pose);
    $('skin-turn').textContent = '↻ ' + directions[face];
    start = performance.now();
    animate(start);
  }

  function show(id) {
    const g = FT.Game, { heroId, skin } = g.run, spec = FT.SKINS[id];
    pick = id;
    const scene = $('skin-scene');
    scene.style.setProperty('--shine', spec.color);
    scene.style.setProperty('--shade', spec.shade);
    $('skin-name').textContent = spec.name;
    $('skin-title').textContent = spec.title;
    $('skin-line').textContent = spec.line;
    $('skin-active').textContent = FT.HEROES[heroId].name + ' · ' + (skin ? FT.SKINS[skin].name : '기본 외형');
    $('skin-note').textContent = g.testing ? '체험 중 · 페이지를 새로고침하면 초기화됩니다.' : '전직 후에도 유지됩니다. 능력치는 그대로입니다.';
    $('skin-apply').disabled = skin === pick;
    $('skin-apply').textContent = skin === pick ? '장착 중' : '스킨 장착';
    $('skin-remove').disabled = !skin;
    for (const btn of $('skin-catalog').querySelectorAll('button')) btn.setAttribute('aria-pressed', btn.dataset.skin === pick);
    restart();
  }

  function apply(id) {
    const g = FT.Game;
    if (!g.setSkin(id)) {
      $('skin-note').textContent = '스킨을 저장할 수 없어 이전 외형을 유지했습니다.';
      return;
    }
    if (g.mode === 'title') FT.Screens.company(FT.Meta.pool(), g.party, g.hero);
    else {
      if (g.mode === 'camp') g.showCamp();
      else FT.Screens.paintHaven();
      FT.Screens.showGrowth(g.mode);
      if (g.mode === 'brief' && g.battle.def.boss) {
        $('brief-lineup').firstElementChild.outerHTML = Icons.portrait(g.run.heroId, g.run.outfit);
      }
    }
    done?.();
    $('skins').close();
    FT.Sound.play(id ? 'ward' : 'dodge', null, 0.8, id ? 1.12 : 1);
  }

  FT.extend(FT.Screens, {
    setupSkins() {
      const dialog = $('skins');
      $('open-skins').onclick = $('company-skins').onclick = () => {
        if (FT.Game.dropping) $('cancel-replace').click();
        this.openSkins();
      };
      dialog.querySelector('.close').onclick = () => dialog.close();
      dialog.addEventListener('close', () => { if (!dialog.open) { cancelAnimationFrame(frame); done = null; } });
      still.addEventListener('change', () => { if (dialog.open) restart(); });
      $('skin-catalog').onclick = e => {
        const btn = e.target.closest('[data-skin]');
        if (btn) show(btn.dataset.skin);
      };
      $('skin-poses').onclick = e => {
        const btn = e.target.closest('button');
        if (!btn) return;
        if (btn.dataset.pose) pose = btn.dataset.pose;
        else face = (face + 1) % 4;
        restart();
      };
      $('skin-apply').onclick = () => apply(pick);
      $('skin-remove').onclick = () => apply(null);
    },

    openSkins(refresh) {
      const g = FT.Game, { heroId, skin } = g.run;
      if (!['title', 'brief', 'camp', 'choose'].includes(g.mode) || g.roll) return;
      done = refresh;
      face = 0; pose = 'idle';
      $('skin-owner').textContent = FT.HEROES[heroId].name + ' · ' + FT.JOBS[g.run.jobs.id].name;
      $('skin-count').textContent = '보유 ' + ids.length + '종';
      const groups = $('skin-catalog').querySelectorAll('.skin-cards');
      groups.forEach((list, n) => {
        list.innerHTML = ids.slice(n * 5, n * 5 + 5).map(id => {
          const spec = FT.SKINS[id];
          return `<button data-skin="${id}" style="--shine:${spec.color}" aria-label="${spec.name}${id === skin ? ' 장착 중' : ''}">
            ${Icons.portrait(heroId, { skin: id })}<b>${spec.name.split(' ').map(word => `<span>${word}</span>`).join(' ')}</b>${id === skin ? '<i>장착</i>' : ''}
          </button>`;
        }).join('');
      });
      $('skins').showModal();
      show(skin || ids[Object.keys(FT.HEROES).indexOf(heroId)] || ids[0]);
      $('skin-catalog').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
      $('skin-room').scrollTop = 0;
    }
  });
})();
