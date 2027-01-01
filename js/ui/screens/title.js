// 타이틀: 이어하기, 시작 부대, 도감.
(function () {
  const { $, Icons, redraw } = FT.ScreenParts;

  // 도감에서 해금 전에도 실제 편성과 강화 전 병과의 능력을 비교할 수 있다.
  function unlockInfo({ kind, ref }) {
    if (kind === 'relic') return FT.RELICS[ref].desc;
    if (kind === 'party') {
      const { members } = FT.PARTIES[ref];
      return [1, 2].map(squad => {
        const names = members.filter(m => m.squad === squad).map(m => FT.UNIT_TYPES[m.type].name);
        return `<strong>${squad}군</strong> ${names.join(' · ')}`;
      }).join('<br>');
    }
    const t = FT.UNIT_TYPES[ref];
    if (t.support === 'heal') return t.spread
      ? `다친 아군과 그 곁의 아군을 함께 치유해 체력을 ${t.atk}씩 회복합니다.`
      : `다친 아군 한 명의 체력을 ${t.atk} 회복합니다.`;
    if (t.support === 'song') return `주변 아군의 공격력을 ${t.songTime}초 동안 ${t.atk}% 높입니다.`;
    if (t.support === 'ward') return `아군 한 명에게 ${t.wardTime}초 동안 피해 ${t.atk}을 막는 보호막을 씌웁니다.`;
    if (t.tactic === 'falcon') return `매를 날려 뒷줄에 선 적까지 할큅니다. 할퀸 적은 ${t.markTime}초 동안 피해를 ${Math.round((t.expose - 1) * 100)}% 더 받습니다.`;
    if (t.tactic === 'trap') return `적이 다가올 길에 덫을 놓습니다. 밟은 적은 ${t.hold}초 동안 묶여 방어력이 사라집니다.`;
    if (t.tactic === 'hook') return '멀리서 쏘는 적을 사슬로 끌어옵니다. 끌려온 적은 잠시 비틀거려 방어력이 사라집니다.';
    if (t.tactic === 'raise') return `곁에 쓰러진 적의 혼을 불러 ${t.spiritTime}초 동안 함께 싸우게 합니다. 한 번에 ${t.spirits}명까지 거느립니다.`;
    if (t.blast) return `기본 공격력 ${t.atk}의 불덩이로 뭉친 적을 한꺼번에 공격합니다.`;
    return `기본 체력 ${t.hp} · 공격력 ${t.atk} · 방어력 ${t.armor}`;
  }

  // 부대의 영웅 자리에는 고른 영웅을 넣는다.
  const withHero = (party, hero) => party.members.map(m => FT.isHero(m.type) ? { ...m, type: hero } : m);

  // 새 원정의 편성만 보여 준다. 이어 하던 부대의 레벨이나 강화는 합산하지 않는다.
  function partyLines(party, hero) {
    return [1, 2].map(squad => {
      const members = withHero(party, hero).filter(m => m.squad === squad);
      const classes = members.map(m => FT.typeOf(m));
      const hp = classes.reduce((sum, t) => sum + t.hp, 0);
      const info = `${squad}군 · ${classes.map(t => t.name).join(', ')} · 체력 합계 ${hp}`;
      return `<span class="party-line" role="img" aria-label="${info}" title="${info}">
        <span class="company-tag">${squad}군</span>
        <span class="faces">${members.map(m => Icons.portrait(m.type, FT.Game.run.outfit)).join('')}</span>
        <span class="company-hp">${hp}</span></span>`;
    }).join('');
  }

  const squadSize = (run, squad) => run.party.filter(m => m.squad === squad).length;

  // 이어하기가 실제로 여는 화면을 안내한다. 전투를 재생하지 않고 저장된 입력의 형식만 확인한다.
  function resumeStep(run, battle, training) {
    if (battle) {
      if (!FT.Journal.valid(battle)) return '이번 전투만 재시작';
      const { map, goal, boss } = run.option;
      const objective = boss ? FT.UNIT_TYPES[boss].name : `${FT.MAP_KINDS[map].name} ${FT.GOALS[goal].name}`;
      return `${objective} · ${FT.clockText(battle.tick * FT.CONFIG.step)}`;
    }
    if (run.phase === 'reward') {
      const { cards, picks } = run.reward || {};
      if (!Array.isArray(cards) || !Number.isInteger(picks) || picks < 1 || picks > cards.length) return '보상 선택';
      const chosen = FT.Game.savedPicks?.(run.reward).length || 0;
      if (chosen === picks) return `보상 ${chosen}장 수령 대기`;
      if (chosen) return `보상 ${chosen}장 선택 · ${picks - chosen}장 더`;
      return `보상 ${cards.length}장 중 ${picks}장 선택`;
    }
    if (run.phase === 'camp') {
      if (training) return training.trainee ? `정비 · ${training.trainee.name} 훈련` : '정비 · 훈련 대상 선택';
      return `정비 1군 ${squadSize(run, 1)}명, 2군 ${squadSize(run, 2)}명`;
    }
    return run.options.length > 1 ? `전장 선택 · ${run.options.length}곳` : '출전 준비';
  }

  function showStart(saved, dropping) {
    $('cancel-replace').hidden = !dropping;
    $('start').textContent = !saved ? '원정 시작' : dropping ? '기존 기록을 지우고 시작' : '새 원정 시작';
    $('start').className = !saved ? 'primary' : dropping ? 'plain danger' : 'plain';
  }

  FT.extend(FT.Screens, {
    setupTitle() {
      $('title-unlocks').tabIndex = 0;
      $('company-done').onclick = () => $('company').close();
      for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = Icons.mark(el.dataset.icon);
      for (const button of $('title').querySelectorAll('[aria-controls]')) {
        const dialog = $(button.getAttribute('aria-controls'));
        button.onclick = () => {
          // 다른 메뉴에 들어간 뒤 시드에서 Enter를 눌러도 이전 덮어쓰기 확인이 이어지지 않게 한다.
          const game = FT.Game;
          if (game.dropping) {
            game.dropping = false;
            showStart(game.saved, false);
          }
          dialog.showModal();
          dialog.scrollTop = 0;
          if (dialog.id === 'company') {
            $('company-body').scrollTop = 0;
            this.heroPreview($('title-heroes').querySelector('[aria-pressed=true]').dataset.arg);
          }
          if (dialog.id === 'collection') $('title-unlocks').scrollTop = 0;
          dialog.querySelector('[aria-pressed=true], input[type=range], #title-unlocks')?.focus();
        };
        dialog.querySelector('.close').onclick = () => dialog.close();
        dialog.onclick = e => {
          if (e.target !== dialog) return;
          const rect = dialog.getBoundingClientRect();
          if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
        };
      }
    },

    // 영웅과 부대를 고르는 창과 시작 버튼 위의 표시. 영웅을 바꿀 때는 창을 연 채로 이것만 다시 그린다.
    company(pool, party, hero) {
      const current = FT.PARTIES[party], preview = $('party-preview'), H = FT.HEROES[hero];
      preview.querySelector('.faces').innerHTML = withHero(current, hero).map(m => Icons.face(m.type, FT.Game.run.outfit)).join('');
      const selection = H.name + ' · ' + current.name;
      preview.querySelector('b').textContent = selection;
      preview.setAttribute('aria-label', `새 원정의 영웅과 부대 변경 · ${H.job} ${H.name} · ${current.name}`);
      $('company-current').textContent = selection;
      $('company-count').textContent = `부대 해금 ${pool.parties.length} / ${Object.keys(FT.PARTIES).length}`;
      const skins = FT.Game.skins();
      $('company-skins').textContent = skins[hero] ? FT.SKINS[skins[hero]].name + ' ›' : '스킨 변경 ›';
      redraw($('title-heroes'), Object.entries(FT.HEROES).map(([id, h]) =>
        `<button class="hero-card" data-act="hero" data-arg="${id}" data-focus="h-${id}" aria-pressed="${id === hero}">${Icons.portrait(id, { skin: skins[id] })}<b>${h.name}</b><span>${h.job}</span></button>`).join(''));
      const skill = FT.UNIT_TYPES[hero].skill;
      $('title-hero-info').innerHTML = `
        <div class="hero-intro">
          <button type="button" class="hero-scene" aria-label="${skill.name} 미리보기">${Icons.face(hero, { skin: skins[hero] })}<canvas width="180" height="144" aria-hidden="true"></canvas><small>▶ E</small></button>
          <div><b>${H.name}</b><strong>${H.role}</strong><span class="hero-start-job">출전 직업 · ${FT.JOBS[FT.Game.run.jobs.id].name}</span><p>${H.desc}</p></div>
        </div>
        <div class="hero-skill"><b><kbd>E</kbd> ${skill.name} · ${skill.cooldown}초</b><p>${H.skill}</p></div>`;
      $('title-hero-info').querySelector('.hero-scene').onclick = () => this.heroPreview(hero);
      this.heroPreview(hero);
      redraw($('title-parties'), Object.entries(FT.PARTIES).map(([id, p]) => {
        const open = pool.parties.includes(id), lock = FT.UNLOCKS.find(u => u.kind === 'party' && u.ref === id);
        return `<button class="party" data-act="party" data-arg="${id}" data-focus="p-${id}" aria-pressed="${id === party}" ${open ? '' : 'disabled'}>
          <span class="party-lines">${partyLines(p, hero)}</span>
          <span><b>${p.name}</b><i>${open ? p.desc : lock.need}</i></span>${!open ? Icons.mark('lock') : party === id ? '' : Icons.mark('next')}</button>`;
      }).join(''));
    },

    // saved: 저장된 판 { run, battle } 또는 null. dropping이면 그 판을 버리겠냐고 한 번 더 묻는 중이다.
    title(meta, party, hero, saved, dropping, note) {
      $('title-saved').hidden = !saved;
      if (saved) {
        const { run: r, battle } = saved;
        // 전투가 끝나기 전에는 저장 명단이 출전 당시의 인원이다.
        const training = !battle && r.phase === 'camp' && FT.Game.savedTraining?.(r);
        const roster = training ? `1군 ${squadSize(r, 1)}·2군 ${squadSize(r, 2)}`
          : `${r.party.length}명${battle ? ' 출전' : ''}`;
        const party = `${FT.HEROES[r.heroId].name} · ${FT.PARTIES[r.partyId].name} ${roster}`;
        $('saved-where').textContent = `스테이지 ${r.stage}/${FT.LAST_STAGE} · ${resumeStep(r, battle, training)}`;
        $('saved-what').textContent = training ? `${party} · 유물${r.relics.length} · 금화${r.gold}`
          : `${party} · 유물 ${r.relics.length}개 · 금화 ${r.gold}`;
        $('continue').setAttribute('aria-describedby', 'saved-where saved-what');
      }
      showStart(saved, dropping);
      $('title-note').hidden = !note;
      $('title-note').textContent = note;
      this.company(meta.pool(), party, hero);
      // 본편의 장면과 소설의 장을 함께 센다. 장면은 어느 영웅으로든 한 번 열었으면 센다.
      const chapters = FT.Tales.list(), { scenes } = FT.SAGA;
      const open = chapters.filter(c => c.open).length + scenes.filter(s => FT.Saga.openAny(s.id)).length;
      $('title-story-count').textContent = `${open} / ${chapters.length + scenes.length}`;
      // 작은 화면에서는 타이틀의 해금 수가 숨겨지므로 도감 제목에도 같은 값을 표시한다.
      const total = `${meta.done.length} / ${FT.UNLOCKS.length}`;
      $('title-unlock-count').textContent = total;
      $('collection-heading').innerHTML = `해금 도감 <small>${total}</small>`;
      this.showRenown(meta.stats);
      const nearest = FT.UNLOCKS.filter(u => !meta.done.includes(u.id))
        .sort((a, b) => meta.stats[b.stat] / b.at - meta.stats[a.stat] / a.at)[0];
      $('title-unlocks').innerHTML = FT.UNLOCKS.map(u => {
        const open = meta.done.includes(u.id);
        const name = (u.kind === 'unit' ? FT.UNIT_TYPES : u.kind === 'party' ? FT.PARTIES : FT.RELICS)[u.ref].name;
        const now = FT.clamp(meta.stats[u.stat], 0, u.at);
        const art = u.kind === 'relic' ? Icons.img(u.ref) : Icons.portrait(u.kind === 'unit' ? u.ref : FT.PARTIES[u.ref].members[1].type);
        // 작은 목표는 한 칸이 한 번이다. 누적 처치처럼 큰 목표는 열 칸으로 나눈다.
        const progress = open ? `${Icons.mark('check')}해금됨` :
          `<i aria-hidden="true" style="--cells:${Math.min(u.at, 10)};--filled:${now / u.at * 100}%"></i>${now}/${u.at}`;
        return `<li class="${open ? 'open' : u === nearest ? 'nearest' : ''}">${art}<b>${FT.UNLOCK_KINDS[u.kind]} ${name}</b>
          <span class="need">${u.need}</span><span class="unlock-progress">${progress}</span>
          <div class="unlock-info">${unlockInfo(u)}</div></li>`;
      }).join('');
      this.show('title');
    }
  });
})();
