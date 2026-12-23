// 전투 밖의 화면: 타이틀, 출전 안내, 일시정지, 전투 결과, 보상, 정비, 스테이지 선택, 런 종료.
// 그리기만 하고 상태는 바꾸지 않는다. 버튼을 누르면 data-act의 이름으로 main.js에 알린다.
(function () {
  const $ = id => document.getElementById(id);
  const pct = v => `${Math.round(FT.clamp(v, 0, 1) * 100)}%`;
  const rows = list => list.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  const typeName = t => FT.UNIT_TYPES[t].name;
  const SCREENS = ['title', 'brief', 'paused', 'loading', 'result', 'reward', 'camp', 'choose', 'over'];
  const Icons = FT.Icons;

  // 받침이 있으면 앞, 없으면 뒤의 조사를 붙인다. 예: 로웬이, 미라가
  const josa = (word, [a, b]) => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? a : b);
  const lossReason = b => (b.hero.dead ? `영웅 ${josa(b.hero.name, ['이', '가'])} 쓰러졌습니다.` : '군기를 빼앗겼습니다.');

  const track = (stage, done) => Array.from({ length: FT.LAST_STAGE }, (_, i) => {
    const n = i + 1, cls = [n < stage || done ? 'done' : n === stage ? 'now' : '', FT.STAGES[i].boss ? 'boss' : ''].join(' ');
    return `<li class="${cls}">${FT.STAGES[i].boss ? '보스' : n}</li>`;
  }).join('');
  const lineup = option => {
    const roster = FT.enemyRoster(option);
    const types = Object.keys(roster).filter(id => roster[id]).sort((a, b) => roster[b] - roster[a]);
    const front = option.boss || FT.THEMES[option.theme].main || types[0];
    const rest = types.filter(t => t !== front);
    return [rest[0], front, rest[1] || rest[0]].filter(Boolean)
      .map(t => Icons.face(t)).join('');
  };
  const rosterText = roster => Object.entries(roster).filter(([t, n]) => n && !FT.UNIT_TYPES[t].boss).map(([t, n]) => `${typeName(t)} ${n}`).join(', ');
  const levelText = m => (m.level > 1 ? ` 레벨 ${m.level}` : '');

  // 다시 그려도 키보드 포커스가 사라지지 않게 한다.
  const redraw = (el, html) => {
    const a = document.activeElement, key = a && el.contains(a) && a.dataset.focus;
    el.innerHTML = html;
    const again = key && el.querySelector(`[data-focus="${key}"]`);
    if (again) again.focus({ preventScroll: true });
  };

  FT.Screens = {
    setupTitle() {
      for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = Icons.mark(el.dataset.icon);
      for (const button of $('title').querySelectorAll('[aria-controls]')) {
        const dialog = $(button.getAttribute('aria-controls'));
        button.onclick = () => {
          dialog.showModal();
          dialog.scrollTop = 0;
          dialog.querySelector('[aria-pressed=true], input[type=range]')?.focus();
        };
        dialog.querySelector('.close').onclick = () => dialog.close();
        dialog.onclick = e => {
          if (e.target !== dialog) return;
          const rect = dialog.getBoundingClientRect();
          if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
        };
      }
    },

    // name이 null이면 모두 닫는다. 열린 화면의 주 버튼에 포커스를 두어 Enter로 넘어갈 수 있다.
    show(name) {
      $('title').querySelector('dialog[open]')?.close();
      $('hud').inert = !!name && name !== 'paused';
      for (const k of SCREENS) $(k).hidden = k !== name;
      document.body.classList.toggle('modal', !!name && name !== 'paused');
      if (name && name !== 'paused') {
        $(name).scrollTop = 0;
        const b = [...$(name).querySelectorAll('button.primary')].find(el => el.offsetParent);
        if (b) (b.disabled ? $(name).querySelector('[data-focus]') || b : b).focus({ preventScroll: true });
      }
    },

    // saved: 저장된 판 { run, battle } 또는 null. dropping이면 그 판을 버리겠냐고 한 번 더 묻는 중이다.
    title(meta, party, saved, dropping, note) {
      const pool = meta.pool();
      $('title-saved').hidden = !saved;
      if (saved) {
        const r = saved.run, where = saved.battle ? '전투 중' : { reward: '보상 선택', camp: '정비' }[r.phase] || '출전 준비';
        $('saved-where').textContent = `스테이지 ${r.stage} / ${FT.LAST_STAGE}, ${where}`;
        $('saved-what').textContent = `${FT.PARTIES[r.partyId].name} ${r.party.length}명, 유물 ${r.relics.length}개, 금화 ${r.gold}`;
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
          <span class="faces">${p.members.map(m => Icons.portrait(m.type)).join('')}</span>
          <span><b>${p.name}</b><i>${open ? p.desc : lock.need}</i></span>${!open ? Icons.mark('lock') : party === id ? Icons.mark('check') : Icons.mark('next')}</button>`;
      }).join(''));
      $('title-unlock-count').textContent = `${meta.done.length} / ${FT.UNLOCKS.length}`;
      $('title-unlocks').innerHTML = FT.UNLOCKS.map(u => {
        const open = meta.done.includes(u.id);
        const name = (u.kind === 'unit' ? FT.UNIT_TYPES : u.kind === 'party' ? FT.PARTIES : FT.RELICS)[u.ref].name;
        const now = Math.min(meta.stats[u.stat], u.at);
        const art = u.kind === 'relic' ? Icons.img(u.ref) : Icons.portrait(u.kind === 'unit' ? u.ref : FT.PARTIES[u.ref].members[1].type);
        return `<li class="${open ? 'open' : ''}">${art}<b>${FT.UNLOCK_KINDS[u.kind]} ${name}</b><span>${open ? '해금됨' : `${u.need}${u.at > 1 ? ` (${now}/${u.at})` : ''}`}</span></li>`;
      }).join('');
      this.show('title');
    },

    brief(run, b, note = '') {
      const goal = FT.GOALS[b.goal.kind], map = FT.MAP_KINDS[b.def.mapKind];
      const boss = b.def.boss && b.targets[0].type;
      $('brief-lineup').dataset.map = run.option.map;
      $('brief-lineup').classList.toggle('duel', !!boss);
      $('brief-lineup').innerHTML = boss
        ? Icons.portrait('hero') + Icons.img('laststand') + Icons.portrait(b.def.boss)
        : lineup(run.option);
      $('brief-track').innerHTML = track(run.stage);
      $('brief-stage').textContent = `스테이지 ${run.stage} / ${FT.LAST_STAGE}`;
      $('brief-title').textContent = boss ? boss.name : goal.name;
      $('brief-goal').textContent = goal.brief;
      $('brief-rows').innerHTML = rows([
        ['지형', `${map.name}. <span>${map.hint}</span>`],
        [`적 ${b.enemyTotal}명${levelText(run.option)}`, rosterText(FT.enemyRoster(run.option))],
        [`아군 ${b.allies.length}명`, [1, 2].map(s => `${s}군 ${b.allies.filter(u => u.squad === s).length}명`).join(', ')],
        ...(run.stage < FT.LAST_STAGE ? [['보상', this.rewardText(run.option)]] : [])
      ]);
      const tip = [note, boss && boss.tip].filter(Boolean).join(' ');
      $('brief-tip').hidden = !tip;
      $('brief-tip').textContent = tip;
      this.show('brief');
    },

    // 두 설정 창이 음량과 그림의 대비를 공유한다.
    settings(onChange) {
      const boxes = [...document.querySelectorAll('.settings')], S = FT.Settings;
      const slider = (name, label, min) => `<label>${label}
        <input type="range" min="${min}" max="100" step="5" data-set="${name}"><output></output></label>`;
      for (const box of boxes) {
        const preview = box.closest('#options')
          ? `<div class="tone-sample" aria-hidden="true">${Icons.portrait('hero')}${Icons.portrait('archer')}${Icons.img('charm')}${Icons.portrait('bossGordan')}</div>` : '';
        box.innerHTML = `${preview}${slider('contrast', '이미지 대비', 60)}${slider('volume', '소리', 0)}
          <label><input type="checkbox" data-set="shake"> 화면 흔들림</label>`;
        box.oninput = ({ target }) => {
          const key = target.dataset.set;
          if (key === 'volume') onChange({ volume: target.valueAsNumber / 100, muted: false });
          else if (key === 'contrast') onChange({ contrast: target.valueAsNumber / 100 });
          else onChange({ shake: target.checked });
        };
      }
      return () => {
        document.documentElement.style.setProperty('--contrast', S.contrast);
        for (const box of boxes) {
          for (const slider of box.querySelectorAll('input[type=range]')) {
            const key = slider.dataset.set;
            slider.value = key === 'volume' && S.muted ? 0 : Math.round(S[key] * 100);
            slider.nextElementSibling.textContent = slider.value + '%';
          }
          box.querySelector('[data-set=shake]').checked = S.shake;
        }
      };
    },

    rewardText(o) {
      const picks = FT.TIERS[o.tier].picks;
      return `${FT.REWARD_KINDS[o.reward]} 위주 3개 중 ${picks}개, 금화 ${o.gold}`;
    },

    result(run, record, b) {
      const alive = b.livingAllies().filter(u => !u.summoned), hp = alive.reduce((n, u) => n + u.hp / u.type.hp, 0) / alive.length;
      const R = FT.CONFIG.run;
      $('result-stage').textContent = `스테이지 ${record.stage} / ${FT.LAST_STAGE}`;
      $('result-rows').innerHTML = rows([
        ['전사', record.fallen.length ? `${record.fallen.length}명 (${record.fallen.join(', ')})` : '없음'],
        ['쓰러뜨린 적', `${record.kills} / ${b.enemyTotal}명`],
        ['전투 시간', FT.clockText(record.time)],
        ['생존자 평균 체력', pct(hp)],
        ...(record.called ? [['지원병', `${record.called}명을 부름 <span>부대에는 남지 않습니다</span>`]] : []),
        ['얻은 금화', `${record.gold} (모두 ${run.gold})`]
      ]);
      $('result-note').textContent = `살아남은 병사는 체력 ${pct(R.heal)}와 피로 ${R.rest}을 회복했습니다.`;
      this.show('result');
    },

    reward(run, picked) {
      const { cards, picks } = run.reward;
      $('reward-sub').textContent = picks > 1 ? `어려운 전장을 돌파했습니다. 3개 중 ${picks}개를 고르세요.` : '3개 중 1개를 고르세요.';
      redraw($('reward-cards'), cards.map((c, i) => {
        const on = picked.includes(i), head = kind => `<span class="kind">${kind}</span>`;
        const open = `<button class="pick" data-kind="${c.kind}" data-act="pick" data-arg="${i}" data-focus="r${i}" data-key="${i + 1}" aria-pressed="${on}">`;
        if (c.kind === 'relic') {
          const r = FT.RELICS[c.id];
          return `${open}${Icons.img(c.id)}${head(`유물 · ${r.style}`)}<b>${r.name}</b><span class="desc">${r.desc}</span></button>`;
        }
        if (c.kind === 'skill') {
          const s = FT.SKILLS[c.id];
          return `${open}${Icons.img('skill')}${head('스킬 강화 · 회전베기')}<b>${s.name}</b><span class="desc">${s.desc}</span></button>`;
        }
        const over = c.members.length - Math.max(0, run.room);
        return `${open}<span class="faces">${c.members.map(m => Icons.portrait(m.type)).join('')}</span>${head('신병 영입')}<b>${c.members.map(m => typeName(m.type) + levelText(m)).join(', ')}</b>
          <span class="desc">${c.members.map(m => `${m.name} (${FT.CONFIG.personality[m.personality].name})`).join(', ')}
          ${over > 0 ? `<br>빈자리가 모자라 ${over}명은 금화 ${over * FT.CONFIG.run.noRoomGold}으로 받습니다.` : ''}</span></button>`;
      }).join(''));
      $('take').disabled = picked.length < picks;
      if ($('reward').hidden) this.show('reward');
    },

    // plan: { act: 'rest' | 'train', trainee }, rolling: 슬롯이 도는 중이면 그 결과. 멈출 때까지는 누가 왔는지 보여주지 않는다.
    camp(run, plan, rolling = null) {
      const training = plan.act === 'train', last = run.camp.last, came = last ? last.joined : [];
      const hidden = m => !!rolling && came.includes(m.name);
      $('camp-size').textContent = `인원 ${run.party.filter(m => !hidden(m)).length} / ${FT.CONFIG.run.maxParty}명`;
      $('camp-gold').textContent = `금화 ${run.gold - (rolling ? rolling.refund : 0)}`;
      const reels = this.reels || (this.reels = new FT.Reels($('camp-reels')));
      if (reels.spin !== last) { reels.set(last, run.pool.units); if (last && !rolling) reels.draw(99); }
      $('pull-name').textContent = rolling ? '바로 보기' : '뽑기';
      $('pull-cost').textContent = rolling ? '' : run.room > 0 ? `금화 ${run.pullCost}` : '자리 없음';
      $('pull').setAttribute('aria-disabled', !rolling && !run.canPull());
      $('pull-text').className = !rolling && last && last.count === 3 ? 'jackpot' : '';
      $('pull-text').textContent = rolling ? '무엇이 나올까요?' : last ? this.pullText(last)
        : `같은 얼굴이 나온 수만큼 그 병사가 옵니다. 모두 다르면 가운데 한 명만 옵니다. 둘이 같을 확률 ${pct(FT.CONFIG.slot.two)}, 셋은 ${pct(FT.CONFIG.slot.three)}.`;
      const row = m => {
        const t = run.typeOf(m), i = run.party.indexOf(m), hp = m.hp / t.hp;
        const after = training ? hp : Math.min(1, hp + FT.CONFIG.run.campHeal), tired = training ? m.fatigue : 0;
        const chosen = plan.trainee === m;
        return `<div class="man ${chosen ? 'chosen' : came.includes(m.name) ? 'joined' : ''}">${Icons.portrait(m.type)}
          <span class="man-who"><b>${m.name}</b><i>${t.name}${chosen ? ` 레벨 ${m.level} → ${m.level + 1}` : levelText(m)} · ${FT.CONFIG.personality[m.personality].name}</i>
            <span class="bar hp"><em class="${hp > 0.4 ? '' : hp > 0.2 ? 'warn' : 'bad'}" style="width:${pct(hp)}"></em><u style="left:${pct(hp)};width:${pct(after - hp)}"></u></span>
            <span class="bar ft"><em class="${tired >= 50 ? 'warn' : ''}" style="width:${pct(tired / 100)}"></em></span></span>
          ${training && run.canTrain(m) ? `<button class="small" data-act="train" data-arg="${i}" data-focus="t${m.name}" aria-pressed="${chosen}">훈련</button>` : ''}
          <button class="small" data-act="move" data-arg="${i}" data-focus="m${m.name}" title="${3 - m.squad}군으로 옮기기">${3 - m.squad}군으로</button></div>`;
      };
      const box = [$('camp-1').scrollTop, $('camp-2').scrollTop];
      for (const s of [1, 2]) {
        const list = run.party.filter(m => m.squad === s && !hidden(m));
        $(`camp-n${s}`).textContent = `${list.length}명`;
        redraw($(`camp-${s}`), list.map(row).join('') || '<p class="none">병사가 없습니다.</p>');
        $(`camp-${s}`).scrollTop = box[s - 1];
      }
      redraw($('market'), run.camp.market.map((o, i) => `<div class="man">${Icons.portrait(o.member.type)}
        <span class="man-who"><b>${typeName(o.member.type)}${levelText(o.member)}</b><i>${o.member.name} · ${FT.CONFIG.personality[o.member.personality].name}</i></span>
        <button class="small" data-act="hire" data-arg="${i}" data-focus="h${i}" ${run.canHire(i) ? '' : 'disabled'}>${o.sold ? '고용함' : `금화 ${o.cost}`}</button></div>`).join(''));
      $('act-rest').setAttribute('aria-pressed', !training);
      $('act-train').setAttribute('aria-pressed', training);
      const owned = [...run.relics.map(id => [id, FT.RELICS[id]]), ...run.skills.map(id => ['skill', FT.SKILLS[id]])];
      $('camp-owned').hidden = !owned.length;
      $('camp-owned').innerHTML = `<h2>가진 유물과 강화</h2>${owned.map(([art, o]) => `<span class="owned" title="${o.desc}">${Icons.img(art)}${o.name}</span>`).join('')}`;
      $('leave').disabled = training && !plan.trainee;
      $('leave').textContent = $('leave').disabled ? '훈련할 병사를 고르세요' : '정비 마치기';
      if ($('camp').hidden) this.show('camp');
    },

    pullText({ type, level, count, joined, refund }) {
      const who = `${typeName(type)} ${count}명${level > 1 ? `(레벨 ${level})` : ''}`;
      return `${count === 3 ? '잭팟! ' : ''}${who} 합류: ${joined.join(', ')}${refund ? `. 자리가 모자라 ${count - joined.length}명은 금화 ${refund}으로 받았습니다.` : ''}`;
    },

    choose(run) {
      $('choose-track').innerHTML = track(run.stage);
      redraw($('choose-cards'), run.options.map((o, i) => {
        const map = FT.MAP_KINDS[o.map];
        return `<button class="pick ${o.tier}" data-act="stage" data-arg="${i}" data-focus="s${i}" data-key="${i + 1}" aria-pressed="${o === run.option}">
          <span class="lineup" data-map="${o.map}">${lineup(o)}</span><span class="kind">${FT.TIERS[o.tier].name}</span><b>${FT.GOALS[o.goal].name}</b><span class="desc">${FT.GOALS[o.goal].brief}</span>
          <dl><dt>지형</dt><dd>${map.name} <i>${map.hint}</i></dd>
          <dt>적</dt><dd>${o.enemies}명, ${FT.THEMES[o.theme].name}${levelText(o)} <i>${rosterText(FT.enemyRoster(o))}</i></dd>
          <dt>보상</dt><dd class="gain">${this.rewardText(o)}${FT.TIERS[o.tier].recruits > 1 ? ' <i>신병을 고르면 두 명이 옵니다</i>' : ''}</dd></dl></button>`;
      }).join(''));
      if ($('choose').hidden) this.show('choose');
    },

    over(run, b, fresh) {
      const won = run.status === 'won', H = run.history;
      const fallen = H.flatMap(r => r.fallen);
      const count = {};
      for (const u of b.allies) if (!u.summoned) count[u.typeId] = (count[u.typeId] || 0) + 1;
      $('over').classList.toggle('lost', !won);
      $('over-track').innerHTML = track(run.stage, won);
      $('over-emblem').innerHTML = Icons.mark(won ? 'crown' : 'charge');
      $('over-title').textContent = won ? '모든 전장을 돌파했습니다' : `스테이지 ${run.stage}에서 패배`;
      $('over-sub').textContent = won ? `${josa(b.targets[0].name, ['을', '를'])} 쓰러뜨리고 약탈단을 무너뜨렸습니다.` : lossReason(b);
      $('over-rows').innerHTML = rows([
        ['돌파한 스테이지', `${H.filter(r => r.won).length} / ${FT.LAST_STAGE}`],
        ['마지막 부대', Object.entries(count).map(([t, n]) => `${typeName(t)} ${n}`).join(', ')],
        ['유물과 강화', [...run.relics.map(id => FT.RELICS[id].name), ...run.skills.map(id => FT.SKILLS[id].name)].join(', ') || '없음'],
        ['쓰러뜨린 적', `${H.reduce((n, r) => n + r.kills, 0)}명`],
        ['전사한 병사', fallen.length ? `${fallen.length}명 (${fallen.join(', ')})` : '없음'],
        ['전투 시간 합계', FT.clockText(H.reduce((n, r) => n + r.time, 0))],
        ['시드', run.seed]
      ]);
      $('over-unlocks').hidden = !fresh.length;
      $('over-unlocks').innerHTML = `<h2>새로 해금했습니다</h2>` + fresh.map(u => {
        const o = (u.kind === 'unit' ? FT.UNIT_TYPES : u.kind === 'party' ? FT.PARTIES : FT.RELICS)[u.ref];
        const art = u.kind === 'unit' ? Icons.portrait(u.ref) : u.kind === 'relic' ? Icons.img(u.ref) : Icons.portrait('hero');
        return `<div class="fresh">${art}<span><b>${FT.UNLOCK_KINDS[u.kind]} ${o.name}</b><i>${u.need}</i></span></div>`;
      }).join('');
      this.show('over');
    }
  };
})();
