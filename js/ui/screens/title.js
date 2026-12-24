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
    if (t.blast) return `기본 공격력 ${t.atk}의 불덩이로 뭉친 적을 한꺼번에 공격합니다.`;
    return `기본 체력 ${t.hp} · 공격력 ${t.atk} · 방어력 ${t.armor}`;
  }

  // 새 원정의 편성만 보여 준다. 이어 하던 부대의 레벨이나 강화는 합산하지 않는다.
  function partyLines(party) {
    return [1, 2].map(squad => {
      const members = party.members.filter(m => m.squad === squad);
      const classes = members.map(m => FT.typeOf(m));
      const hp = classes.reduce((sum, t) => sum + t.hp, 0);
      const info = `${squad}군 · ${classes.map(t => t.name).join(', ')} · 체력 합계 ${hp}`;
      return `<span class="party-line" role="img" aria-label="${info}" title="${info}">
        <span class="company-tag">${squad}군</span>
        <span class="faces">${members.map(m => Icons.portrait(m.type)).join('')}</span>
        <span class="company-hp">${hp}</span></span>`;
    }).join('');
  }

  FT.extend(FT.Screens, {
    setupTitle() {
      $('title-unlocks').tabIndex = 0;
      for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = Icons.mark(el.dataset.icon);
      for (const button of $('title').querySelectorAll('[aria-controls]')) {
        const dialog = $(button.getAttribute('aria-controls'));
        button.onclick = () => {
          dialog.showModal();
          dialog.scrollTop = 0;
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

    // saved: 저장된 판 { run, battle } 또는 null. dropping이면 그 판을 버리겠냐고 한 번 더 묻는 중이다.
    title(meta, party, saved, dropping, note) {
      const pool = meta.pool();
      $('title-saved').hidden = !saved;
      if (saved) {
        const { run: r, battle } = saved;
        // 이어하기에서 여는 화면을 따른다. 보스처럼 후보가 하나면 전장 선택을 건너뛴다.
        let where;
        if (battle) {
          const elapsed = Number.isSafeInteger(battle.tick) && battle.tick >= 0
            ? ' ' + FT.clockText(battle.tick * FT.CONFIG.step) : '';
          where = `${FT.MAP_KINDS[r.option.map].name} 전투 중${elapsed}`;
        } else if (r.phase === 'reward') where = '보상 선택';
        else if (r.phase === 'camp') where = '정비';
        else where = r.options.length > 1 ? `전장 선택 · ${r.options.length}곳` : '출전 준비';
        // 전투가 끝나기 전에는 저장 명단이 출전 당시의 인원이다.
        const party = `${FT.PARTIES[r.partyId].name} ${r.party.length}명${battle ? ' 출전' : ''}`;
        $('saved-where').textContent = `스테이지 ${r.stage}/${FT.LAST_STAGE} · ${where}`;
        $('saved-what').textContent = `${party} · 유물 ${r.relics.length}개 · 금화 ${r.gold}`;
        $('continue').setAttribute('aria-describedby', 'saved-where saved-what');
      }
      $('start').textContent = !saved ? '원정 시작' : dropping ? '기존 기록을 지우고 시작' : '새 원정 시작';
      $('start').className = !saved ? 'primary' : dropping ? 'plain danger' : 'plain';
      $('title-note').hidden = !note;
      $('title-note').textContent = note;
      const current = FT.PARTIES[party], preview = $('party-preview');
      preview.querySelector('.faces').innerHTML = current.members.map(m => Icons.face(m.type)).join('');
      preview.querySelector('b').textContent = current.name;
      preview.setAttribute('aria-label', `새 원정 부대 변경 · ${current.name}`);
      redraw($('title-parties'), Object.entries(FT.PARTIES).map(([id, p]) => {
        const open = pool.parties.includes(id), lock = FT.UNLOCKS.find(u => u.kind === 'party' && u.ref === id);
        return `<button class="party" data-act="party" data-arg="${id}" data-focus="p-${id}" aria-pressed="${id === party}" ${open ? '' : 'disabled'}>
          <span class="party-lines">${partyLines(p)}</span>
          <span><b>${p.name}</b><i>${open ? p.desc : lock.need}</i></span>${!open ? Icons.mark('lock') : party === id ? Icons.mark('check') : Icons.mark('next')}</button>`;
      }).join(''));
      // 작은 화면에서는 타이틀의 해금 수가 숨겨지므로 도감 제목에도 같은 값을 표시한다.
      const total = `${meta.done.length} / ${FT.UNLOCKS.length}`;
      $('title-unlock-count').textContent = total;
      $('collection-heading').innerHTML = `해금 도감 <small>${total}</small>`;
      $('title-unlocks').innerHTML = FT.UNLOCKS.map(u => {
        const open = meta.done.includes(u.id);
        const name = (u.kind === 'unit' ? FT.UNIT_TYPES : u.kind === 'party' ? FT.PARTIES : FT.RELICS)[u.ref].name;
        const now = FT.clamp(meta.stats[u.stat], 0, u.at);
        const art = u.kind === 'relic' ? Icons.img(u.ref) : Icons.portrait(u.kind === 'unit' ? u.ref : FT.PARTIES[u.ref].members[1].type);
        // 작은 목표는 한 칸이 한 번이다. 누적 처치처럼 큰 목표는 열 칸으로 나눈다.
        const progress = open ? `${Icons.mark('check')}해금됨` :
          `<i aria-hidden="true" style="--cells:${Math.min(u.at, 10)};--filled:${now / u.at * 100}%"></i>${now}/${u.at}`;
        return `<li class="${open ? 'open' : ''}">${art}<b>${FT.UNLOCK_KINDS[u.kind]} ${name}</b>
          <span class="need">${u.need}</span><span class="unlock-progress">${progress}</span>
          <div class="unlock-info">${unlockInfo(u)}</div></li>`;
      }).join('');
      this.show('title');
    }
  });
})();
