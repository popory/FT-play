// 출전 전에는 직업과 외형을 미리 보고, 확인할 때만 저장한다.
(function () {
  const { $ } = FT.ScreenParts;
  const { JOBS: jobs, JOB_IDS: ids } = FT;
  const icon = (id, look) => {
    const i = ids.indexOf(id) * 2 + look;
    return `<i class="job-art" aria-hidden="true" style="--col:${i % 4};--row:${Math.floor(i / 4)}"></i>`;
  };
  // 실제 전투의 그리기만 빌린다. 선택을 바꿔도 출전할 영웅과 입력 기록에는 손대지 않는다.
  function attackPreview(g, modal) {
    const ctx = $('job-preview').getContext('2d'), view = Object.create(g.renderer);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    view.k = 2;
    ctx.scale(view.k, view.k);
    ctx.imageSmoothingEnabled = false;
    const demo = $('job-demo'), label = demo.querySelector('small');
    let frame, start, mode = 0, baseX;
    const advance = () => { mode = (mode + 1) % 3; restart(); };
    function draw(now) {
      if (!modal.open) return;
      const b = view.b, hero = b.hero, a = hero.type.attackProfile;
      // 절반 속도로 보여 주고, 동작 줄이기를 켜면 무기를 뻗는 순간에 멈춘다.
      const elapsed = Math.max(0, now - start);
      if (elapsed >= 1440 && !reduced.matches) {
        advance();
        return;
      }
      const t = reduced.matches ? 0.25 : elapsed / 2000, skill = mode !== 0;
      hero.x = hero.px = baseX;
      hero.y = hero.py = 44;
      view.clock = b.time = t;
      hero.swing = !skill && t < 0.36 ? { t, windup: 0.2, dur: 0.36, done: t >= 0.2, angle: 0 } : null;
      b.projectiles = [];
      if (!skill && a.shot && t >= 0.2) {
        const x = hero.x + 14 + (t - 0.2) * 155, y = hero.y;
        b.projectiles.push({ owner: hero, shot: a.shot, angle: 0, x, px: x, y, py: y });
      }
      ctx.clearRect(0, 0, 80, 56);
      b.jobReady = 0;
      if (skill) {
        const j = jobs[b.def.jobId];
        b.jobReady = FT.gearCooldown(j.cd, hero.member?.gear);
        FT.Screens.jobPreviewEffect(ctx, b, reduced.matches ? 0.58 : t / 0.72, mode === 2);
      }
      ctx.fillStyle = '#15142799';
      ctx.beginPath(); ctx.ellipse(hero.x, hero.y + 1, 14, 4, 0, 0, 7); ctx.fill();
      view.drawUnit(ctx, hero, hero.x, hero.y);
      view.drawProjectiles(ctx, 1);
      if (!reduced.matches) frame = requestAnimationFrame(draw);
    }
    const restart = () => {
      cancelAnimationFrame(frame);
      if (!view.b?.hero || !modal.open) return;
      const id = view.b.def.jobId;
      label.textContent = ['기본 공격', 'X · ' + jobs[id].skill, 'E · ' + FT.eSkill(view.b.hero.typeId, id).name][mode];
      start = performance.now();
      draw(start);
    };
    demo.onclick = advance;
    reduced.addEventListener('change', restart);
    modal.addEventListener('close', () => { if (!modal.open) cancelAnimationFrame(frame); });
    return (id, look) => {
      const a = FT.JOB_ATTACKS[id], typeId = g.run.heroId, x = a.shot ? 22 : 30;
      const type = { ...FT.UNIT_TYPES[typeId], attackProfile: a, weapon: a.weapon, ranged: !!a.shot, range: a.range };
      const hero = { id: 0, isHero: true, team: 'ally', typeId, type, facing: 0, x, px: x, y: 44, py: 44 };
      baseX = x; mode = 0;
      view.b = { def: { jobId: id, jobLook: look, armed: true, skin: g.run.skin }, hero, controlled: hero };
      $('job-range').textContent = (a.shot ? '원거리' : '근접') + ' 기본 공격';
      $('job-weapon').textContent = a.name;
      // 녹스가 원거리 무기를 들면 달라지는 점을 함께 알린다.
      $('job-motion').textContent = a.verb + (a.shot && type.shotInterval ? ` · 기본 ${type.shotInterval}초 간격 · 녹스의 측후방 보너스는 근거리만` : '');
      restart();
    };
  }
  FT.extend(FT.Screens, {
    jobBadge(run) {
      const { id, levels, look, original } = run.jobs;
      const body = run.skin ? FT.Icons.face(run.heroId, run.outfit) : original ? FT.Icons.face(run.heroId) : icon(id, look);
      $('change-job').innerHTML = body + `<span>${jobs[id].name} Lv.${levels[id]}<small>${levels[id] === FT.JOB_MAX ? '◆ 달인 · ' : ''}직업 변경 ›</small></span>`;
    },
    setupJobs() {
      const g = FT.Game, modal = $('job-dialog'), list = $('job-list'), apply = $('apply-job');
      const preview = attackPreview(g, modal), tree = $('job-map'), toggle = $('job-switch');
      const view = (map, focus) => {
        list.hidden = map;
        tree.hidden = !map;
        toggle.setAttribute('aria-pressed', map);
        toggle.textContent = map ? '직업 목록' : '전직 계통도';
        if (focus) (map ? tree : list).querySelector('[aria-pressed=true]').focus();
      };
      toggle.onclick = () => view(tree.hidden, true);
      const canChange = () => !g.roll && ['brief', 'choose', 'camp'].includes(g.mode);
      let pick, look, original;
      const render = () => {
        $('job-detail').scrollTop = 0;
        const run = g.run, profile = run.jobs, levels = profile.levels, job = jobs[pick], ok = run.jobOpen(pick);
        $('job-count').textContent = ids.filter(k => run.jobOpen(k)).length + ' / ' + ids.length;
        for (const el of list.children) el.setAttribute('aria-pressed', el.dataset.job === pick);
        const hero = FT.HEROES[run.heroId].name;
        $('job-current').textContent = hero + ' · ' + jobs[profile.id].name + ' Lv.' + levels[profile.id];
        $('job-skins').innerHTML = run.skin ? FT.Icons.portrait(run.heroId, run.outfit) + '<b>' + FT.SKINS[run.skin].name + '</b> · 스킨 변경 ›' : '영웅 스킨 10종 보기 ›';
        $('job-looks').hidden = !!run.skin;
        $('job-looks').innerHTML = [0, 1].map(n =>
          `<button aria-label="외형 ${n + 1}" aria-pressed="${!original && n === look}" data-look="${n}">${icon(pick, n)}<small>외형 ${n + 1}</small></button>`
        ).join('') + `<button aria-label="${hero} 원래 모습" aria-pressed="${original}" data-look="hero">${FT.Icons.face(run.heroId)}<small>${hero}</small></button>`;
        $('job-title').textContent = job.name + (ok ? '  Lv.' + levels[pick] : '  · 잠김');
        preview(pick, original ? -1 : look);
        this.jobCompare(run, pick);
        this.jobMap(run, pick);
        const member = run.party.find(m => FT.isHero(m.type)), gear = member?.gear;
        const tech = FT.eSkill(run.heroId, pick);
        $('job-e').textContent = 'E  ' + tech.name + '  ·  ' + run.typeOf(member).skill.cooldown + '초';
        $('job-e-info').textContent = tech.desc;
        $('job-skill').textContent = 'X  ' + job.skill + '  ·  ' + FT.gearCooldown(job.cd, gear) + '초';
        $('job-info').textContent = job.desc;
        $('job-needs').innerHTML = Object.entries(job.needs).map(([k, v]) =>
          `<button data-need="${k}" class="small${levels[k] >= v ? ' met' : ''}">${levels[k] >= v ? '✓' : '›'} ${jobs[k].name} ${run.jobOpen(k) ? levels[k] : 0}/${v}</button>`).join('') || '기본 직업';
        apply.disabled = !ok;
        apply.textContent = !ok ? '조건 미달' : pick === profile.id && profile.armed ? '외형 적용' : job.name + ' 전직';
      };
      $('job-skins').onclick = () => {
        if (canChange()) this.openSkins(render);
      };
      $('change-job').onclick = () => {
        if (!canChange()) return;
        const r = g.run;
        ({ id: pick, look, original } = r.jobs);
        tree.replaceChildren();
        view(false, false);
        list.innerHTML = ids.map(k => `<button data-job="${k}" class="${r.jobOpen(k) ? (r.jobs.levels[k] === FT.JOB_MAX ? 'mastered' : '') : 'locked'}">${icon(k, r.jobs.look)}
          <span>${jobs[k].name}<small>${r.jobOpen(k) ? (k === pick ? '★ ' : '') + 'Lv.' + r.jobs.levels[k] : '잠김'}</small></span></button>`).join('');
        modal.showModal();
        render();
        list.querySelector('[aria-pressed=true]').focus();
      };
      modal.addEventListener('click', e => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const { job = btn.dataset.route, look: n, need } = btn.dataset;
        if (job || need) {
          pick = job || need;
          if (!g.run.skin) original = false;
          render();
          if (need) view(!tree.hidden, true);
        } else if (n != null) {
          original = n === 'hero';
          if (!original) look = Number(n);
          render();
          $('job-looks').querySelector('[aria-pressed=true]').focus();
          for (const el of list.children) el.firstElementChild.outerHTML = icon(el.dataset.job, look);
        }
      });
      $('close-jobs').onclick = () => modal.close();
      apply.onclick = () => {
        if (!canChange() || !g.run.changeJob(pick, look, original)) return;
        if (g.mode === 'camp') g.showCamp();
        else { g.loadStage(); this.paintHaven(); if (g.mode === 'brief') this.showPath(g.run); }
        if (g.mode === 'brief' && g.battle.def.boss) {
          $('brief-lineup').firstElementChild.outerHTML = FT.Icons.portrait(g.run.heroId, g.battle.def);
        }
        g.persist();
        modal.close();
        $('change-job').focus({ preventScroll: true });
      };
      $('job-action').onclick = () => { if (g.mode === 'playing') g.journal.job(); };
    }
  });
})();
