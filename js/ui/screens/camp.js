// 부대 정비: 편성, 야영 계획, 병과 업그레이드, 뽑기와 고용.
(function () {
  const { $, Icons, pct, redraw, typeName, levelText } = FT.ScreenParts;
  const personality = m => FT.CONFIG.personality[m.personality].name;

  // 다음 레벨도 실제 병과 계산을 쓴다. 훈련으로 최대 체력이 늘 때 잃은 체력은 그대로다.
  function trainingStats(m, t, next, hp) {
    const power = { heal: '치유', song: '노래', ward: '보호막' }[t.support] || '공격';
    const unit = t.support === 'song' ? '%' : '';
    return `<span class="training-stats" role="group" aria-label="훈련 후 예상 능력">
      <span>레벨 ${m.level}→<strong>${m.level + 1}</strong></span><span>체력 <strong>${Math.ceil(hp)}/${next.hp}</strong></span>
      <span>${power} ${t.atk}→<strong>${next.atk}${unit}</strong></span><span>방어 ${t.armor}→<strong>${next.armor}</strong></span>
    </span>`;
  }

  // came: 방금 뽑기로 온 병사들의 이름
  function manRow(run, plan, came, m, ranks) {
    const training = plan.act === 'train', night = run.night;
    const chosen = training && plan.trainee === m, i = run.party.indexOf(m);
    const actual = FT.veteranType(run.typeOf(m), m);
    const t = ranks === run.upgrades ? actual : FT.veteranType(run.typeOf(m, ranks), m);
    const next = chosen ? FT.veteranType(FT.typeOf({ ...m, level: m.level + 1 }, run.skills, ranks), m) : t;
    const current = m.hp + (t.hp - actual.hp), hp = current / t.hp;
    const trained = current + (next.hp - t.hp);
    const after = training ? trained / next.hp : Math.min(1, hp + night.heal);
    const tired = training ? m.fatigue : Math.max(0, m.fatigue - night.rest);
    return `<div class="man ${chosen ? 'chosen' : came.includes(m.name) ? 'joined' : ''}">${Icons.portrait(m.type, run.outfit)}
          <span class="man-who"><b>${m.name}${FT.Screens.badge(m)}</b><i>${t.name}${chosen ? '' : levelText(m)} · ${personality(m)}</i>
            <span class="bar hp"><em class="${hp > 0.4 ? '' : hp > 0.2 ? 'warn' : 'bad'}" style="width:${pct(hp)}"></em><u style="left:${pct(hp)};right:${100 - Math.round(after * 100)}%"></u></span>
            <span class="bar ft"><em class="${tired >= 50 ? 'warn' : ''}" style="width:${pct(tired / 100)}"></em></span></span>
          ${training && run.canTrain(m) ? `<button class="small" data-act="train" data-arg="${i}" data-focus="t${m.name}" aria-pressed="${chosen}">훈련</button>` : ''}
          <button class="small" data-act="move" data-arg="${i}" data-focus="m${m.name}" title="${3 - m.squad}군으로 옮기기">${3 - m.squad}군으로</button>
          ${chosen ? trainingStats(m, t, next, trained) : ''}</div>`;
  }

  function squads(run, plan, came, hidden, rolling) {
    // 릴이 멈추기 전에는 체력 막대와 훈련 미리보기에도 당첨 전 단계를 쓴다.
    const ranks = rolling?.upgrade ? { ...run.upgrades, [rolling.type]: run.rankOf(rolling.type) - rolling.gained } : run.upgrades;
    const previous = $('camp').querySelector('.chosen [data-act="train"]')?.dataset.arg;
    const box = [$('camp-1').scrollTop, $('camp-2').scrollTop];
    for (const s of [1, 2]) {
      const list = run.party.filter(m => m.squad === s && !hidden(m));
      $(`camp-n${s}`).textContent = `${list.length}명`;
      redraw($(`camp-${s}`), list.map(m => manRow(run, plan, came, m, ranks)).join('') || '<p class="none">병사가 없습니다.</p>');
      const troop = $(`camp-${s}`);
      troop.scrollTop = box[s - 1];
      // 아래쪽 병사를 고르면 펼친 수치까지만 명단 안에서 보이게 한다.
      const row = troop.querySelector('.chosen');
      if (row && previous !== row.querySelector('[data-act="train"]').dataset.arg && troop.scrollHeight > troop.clientHeight) {
        const rect = row.getBoundingClientRect(), view = troop.getBoundingClientRect();
        troop.scrollTop += Math.min(rect.top - view.top, Math.max(0, rect.bottom - view.bottom));
      }
    }
  }

  function pullPanel(run, last, rolling) {
    const { closed } = run.camp, S = FT.CONFIG.slot;
    $('pull-name').textContent = rolling ? '바로 보기' : '뽑기';
    $('pull-cost').textContent = rolling ? '' : closed ? '용병 없음' : run.pullable ? `금화 ${run.pullCost}` : '뽑을 것 없음';
    $('pull').setAttribute('aria-disabled', !rolling && !run.canPull());
    const text = $('pull-text');
    text.className = !rolling && last?.jackpot ? 'jackpot' : '';
    text.textContent = rolling ? '무엇이 나올까요?' : closed ? FT.Screens.closedText : last ? pullText(last)
      : `같은 그림을 가로나 대각선으로 맞추면 ${S.pay[1]}개, 두 대각선은 ${S.pay[2]}개. 안 맞으면 가운데 칸 ${S.pay[0]}개. ▲는 업그레이드입니다.`;
    // 뽑기 직후에는 이미 인원이 늘어 있다. 릴이 멈춘 뒤에만 다음 뽑기의 빈자리를 알린다.
    if (rolling || !run.pullable || run.room >= Math.max(...S.pay)) return;
    const hint = run.room > 0 ? `빈자리 ${run.room}칸 · 초과 1명당 금화 ${FT.CONFIG.run.noRoomGold}` : '정원 도달 · 다음 뽑기는 업그레이드만';
    text.append(document.createElement('br'), hint);
  }
  function pullText({ type, level, count, joined, refund, upgrade, gained, jackpot }) {
    const head = jackpot ? '잭팟! ' : '';
    if (upgrade) return `${head}${typeName(type)} 업그레이드 +${gained}단계.${refund ? ` 남은 ${count - gained}단계는 금화 ${refund}으로 받았습니다.` : ''}`;
    const total = refund ? `${count}명 중 ` : '';
    const extra = refund ? ` · 남은\u00a0${count - joined.length}명 → 금화\u00a0${refund}` : '';
    return `${head}${typeName(type)}${levelText({ level })} · ${total}${joined.length}명 합류 (${joined.join(', ')})${extra}`;
  }

  // 지금 부대에 있거나 이미 올린 병과의 단계와 다음 단계의 값. 릴이 도는 동안에는 뽑힌 단계를 감추고 살 수 없다.
  function upgrades(run, last, rolling, hidden) {
    const { max } = FT.CONFIG.upgrade, here = new Set(run.party.filter(m => !hidden(m)).map(m => m.type));
    const list = Object.keys(FT.UPGRADES).filter(t => here.has(t) || (run.rankOf(t) && !(rolling && rolling.type === t)));
    // 저장에서 돌아오거나 명단만 다시 그릴 때는 반짝이지 않는다. 릴이 멈춘 뒤에는 실제 오른 별만 밝힌다.
    const shown = new Map();
    if (!$('camp').hidden) for (const p of $('upgrades').querySelectorAll('.pips')) shown.set(p.dataset.type, Number(p.dataset.rank));
    redraw($('upgrades'), list.map(t => {
      const U = FT.UPGRADES[t], rank = run.rankOf(t) - (rolling && rolling.type === t ? rolling.gained : 0), full = rank >= max;
      const raised = !rolling && last && last.upgrade && last.type === t;
      const before = Math.min(rank, shown.get(t) ?? (raised && !$('camp').hidden ? rank - last.gained : rank));
      const gained = rank > before ? `<span class="rank-gain">${'★'.repeat(rank - before)}</span>` : '';
      return `<div class="man ${raised ? 'raised' : ''}" title="${U.name}: 단계마다 ${U.desc}. ${max}단계에서 ${U.topDesc}.">${Icons.portrait(t)}
        <span class="man-who"><b>${typeName(t)}<span class="pips" role="img" aria-label="${max}단계 중 ${rank}단계" data-type="${t}" data-rank="${rank}">${'★'.repeat(before)}${gained}<u>${'☆'.repeat(max - rank)}</u></span></b>
          <i>${rank >= max - 1 ? U.topDesc : U.desc}</i></span>
        <button class="small" data-act="upgrade" data-arg="${t}" data-focus="u${t}" ${!rolling && run.canUpgrade(t) ? '' : 'disabled'}>${full ? '완료' : `금화 ${FT.CONFIG.upgrade.cost[rank]}`}</button></div>`;
    }).join('') || '<p class="none">업그레이드할 병과가 없습니다.</p>');
  }

  function market(run) {
    redraw($('market'), run.camp.market.map((o, i) => `<div class="man">${Icons.portrait(o.member.type)}
        <span class="man-who"><b>${typeName(o.member.type)}${levelText(o.member)}</b><i>${o.member.name} · ${personality(o.member)}</i>${FT.UNIT_TYPES[o.member.type].way ? `<i>${FT.UNIT_TYPES[o.member.type].way}</i>` : ''}</span>
        <button class="small" data-act="hire" data-arg="${i}" data-focus="h${i}" ${run.canHire(i) ? '' : 'disabled'}>${o.sold ? '고용함' : `금화 ${o.cost}`}</button></div>`).join('') || '<p class="none">고용할 용병이 없습니다.</p>');
  }

  // 영웅의 강화는 금화가 들지 않으므로, 남아 있으면 대장간 탭에서부터 알린다.
  function smith(run) {
    const steps = run.heroSteps, men = run.party.filter(m => !FT.isHero(m.type) && FT.canEquip(run, m)).length;
    const offers = [steps && `영웅\u00a0${steps}회`, men && `용병\u00a0${men}명`].filter(Boolean).join('\u00a0· '); // 좁은 화면에서는 가운뎃점 뒤에서만 줄을 바꾼다
    $('gear-open').querySelector('b + span').textContent = offers || (run.armoryOpen ? '영웅 · 용병' : `용병은 ${FT.GEAR.open}명부터`);
    const tab = $('haven-tabs').querySelector('[data-station="smith"]');
    tab.classList.toggle('ready', steps > 0);
    tab.dataset.steps = steps;
    tab.setAttribute('aria-label', steps ? '대장간 · 영웅 무료 강화 ' + steps + '회' : '대장간');
  }

  // 버튼 안에서 두 선택을 비교한다. 훈련은 최대 체력 증가분만 회복한다.
  function forecast(run, trainee, rest) {
    let health = 0, fatigue = 0;
    for (const m of run.party) {
      const max = run.typeOf(m).hp;
      const next = m === trainee ? run.typeOf({ ...m, level: m.level + 1 }).hp : max;
      health += Math.min(1, (m.hp + next - max) / next + (rest ? run.night.heal : 0));
      fatigue += Math.max(0, m.fatigue - (rest ? run.night.rest : 0));
    }
    return '체력 ' + Math.round(health * 100 / run.party.length) + '% · 피로 ' + Math.round(fatigue / run.party.length);
  }

  function scouting(run, plan, rolling) {
    const box = $('camp-outlook');
    box.hidden = !!rolling;
    if (rolling) return;
    const roles = { 전열: 0, 원거리: 0, 지원: 0 };
    for (const m of run.party) {
      const t = run.typeOf(m);
      const shot = FT.isHero(m.type) && run.jobs.armed ? FT.JOB_ATTACKS[run.jobs.id]?.shot : t.ranged;
      roles[t.support ? '지원' : shot ? '원거리' : '전열']++;
    }
    const boss = FT.STAGES.findIndex((s, i) => i >= run.stage && s.boss) + 1;
    const when = boss === run.stage + 1 ? '다음은 보스전' : boss ? '보스전까지 ' + (boss - run.stage) + '전' : '';
    const groups = Object.entries(roles).map(([name, count]) => count ? name + ' ' + count : '<strong>' + name + ' 부족</strong>');
    box.innerHTML = '<span>평균 ' + forecast(run, null, false) + '</span><b>' + when + '</b><span>' + groups.join(' · ') + '</span>';
    const chosen = plan.act === 'train' && plan.trainee;
    $('act-rest').querySelector('span').textContent = (run.camp.rough ? '험로 · ' : '') + forecast(run, null, true);
    $('act-train').querySelector('span').textContent = chosen ? forecast(run, chosen, false) : '한 명 레벨 +1 · 회복 없음';
    $('act-train').querySelector('b').textContent = chosen ? '훈련 · Lv.' + chosen.level + ' → ' + (chosen.level + 1) : '훈련';
  }

  function nightPlan(run, plan) {
    const training = plan.act === 'train';
    $('act-rest').setAttribute('aria-pressed', !training);
    $('act-train').setAttribute('aria-pressed', training);
    $('leave').disabled = !!FT.Game.roll || (training && !plan.trainee);
    const action = training && plan.trainee ? plan.trainee.name + ' 훈련' : '전원 휴식';
    $('leave').textContent = FT.Game.roll ? '뽑는 중…' : $('leave').disabled ? '훈련할 병사를 고르세요' : action + ' 후 출전 준비';
  }

  function belongings(run) {
    const owned = [...run.relics.map(id => [id, FT.RELICS[id]]), ...run.skills.map(id => ['skill', FT.skillCard(id, run.heroId, run.jobs.armed)])];
    const box = $('camp-owned');
    box.hidden = !owned.length;
    const links = FT.ScreenParts.relicLinks(run.relics).map(([a, b, tip]) =>
      `<p class="camp-link"><b>${FT.RELICS[a].name} + ${FT.RELICS[b].name}</b> · ${tip}</p>`);
    box.innerHTML = `<h2>가진 유물과 강화</h2>${owned.map(([art, o]) =>
      `<button type="button" class="owned" title="${o.desc}" aria-expanded="false" aria-controls="owned-effect">${Icons.img(art)}${o.name}</button>`
    ).join('')}<div id="owned-effect" role="status" hidden></div>${links.join('')}`;
    const effect = $('owned-effect');
    let active = null;
    function reveal(button, desc) {
      active?.setAttribute('aria-expanded', 'false');
      active = button;
      effect.hidden = !button;
      effect.textContent = desc || '';
      if (!button) return;
      button.setAttribute('aria-expanded', 'true');
      effect.scrollIntoView({ block: 'nearest' });
    }
    box.querySelectorAll('.owned').forEach((button, i) => {
      const desc = owned[i][1].desc;
      button.onfocus = () => { if (button.matches(':focus-visible')) reveal(button, desc); };
      button.onclick = () => active === button ? reveal(null) : reveal(button, desc);
      button.onkeydown = e => { if (e.key === 'Escape') reveal(null); };
    });
  }

  FT.extend(FT.Screens, {
    closedText: '폐허라서 용병을 구할 수 없습니다. 남은 금화는 다음 정비에서 쓸 수 있습니다.',

    // plan: { act: 'rest' | 'train', trainee }, rolling: 슬롯이 도는 중이면 그 결과. 멈출 때까지는 누가 왔는지 보여주지 않는다.
    camp(run, plan, rolling = null) {
      const last = run.camp.last, came = last ? last.joined : [];
      const hidden = m => !!rolling && came.includes(m.name);
      $('camp-size').textContent = `인원 ${run.party.filter(m => !hidden(m)).length} / ${FT.CONFIG.run.maxParty}명`;
      $('camp-gold').textContent = `금화 ${run.gold - (rolling ? rolling.refund : 0)}`;
      const reels = this.reels || (this.reels = new FT.Reels($('camp-reels')));
      if (reels.spin !== last) { reels.set(last, [...run.pool.units, ...run.pool.units.map(FT.slotSymbol.upgrade)]); if (last && !rolling) reels.draw(99); }
      pullPanel(run, last, rolling);
      this.service(run, hidden);
      squads(run, plan, came, hidden, rolling);
      market(run);
      upgrades(run, last, rolling, hidden);
      $('gear-open').disabled = !!rolling;
      if (!rolling) smith(run); // 릴이 도는 동안에는 뽑기 전의 안내를 남겨, 늘어난 인원을 미리 알리지 않는다
      nightPlan(run, plan);
      scouting(run, plan, rolling);
      belongings(run);
      $('growth-open').disabled = !!rolling;
      if ($('camp').hidden) this.show('camp');
      else this.paintHaven();
    }
  });
})();
