// 부대 정비: 편성, 야영 계획, 병과 업그레이드, 뽑기와 고용.
(function () {
  const { $, Icons, pct, redraw, typeName, levelText } = FT.ScreenParts;
  const personality = m => FT.CONFIG.personality[m.personality].name;

  // came: 방금 뽑기로 온 병사들의 이름
  function manRow(run, plan, came, m) {
    const training = plan.act === 'train', night = run.night;
    const t = run.typeOf(m), i = run.party.indexOf(m), hp = m.hp / t.hp;
    const after = training ? hp : Math.min(1, hp + night.heal), tired = training ? m.fatigue : Math.max(0, m.fatigue - night.rest);
    const chosen = plan.trainee === m;
    return `<div class="man ${chosen ? 'chosen' : came.includes(m.name) ? 'joined' : ''}">${Icons.portrait(m.type)}
          <span class="man-who"><b>${m.name}${FT.Screens.badge(m)}</b><i>${t.name}${chosen ? ` 레벨 ${m.level} → ${m.level + 1}` : levelText(m)} · ${personality(m)}</i>
            <span class="bar hp"><em class="${hp > 0.4 ? '' : hp > 0.2 ? 'warn' : 'bad'}" style="width:${pct(hp)}"></em><u style="left:${pct(hp)};width:${pct(after - hp)}"></u></span>
            <span class="bar ft"><em class="${tired >= 50 ? 'warn' : ''}" style="width:${pct(tired / 100)}"></em></span></span>
          ${training && run.canTrain(m) ? `<button class="small" data-act="train" data-arg="${i}" data-focus="t${m.name}" aria-pressed="${chosen}">훈련</button>` : ''}
          <button class="small" data-act="move" data-arg="${i}" data-focus="m${m.name}" title="${3 - m.squad}군으로 옮기기">${3 - m.squad}군으로</button></div>`;
  }

  function squads(run, plan, came, hidden) {
    const box = [$('camp-1').scrollTop, $('camp-2').scrollTop];
    for (const s of [1, 2]) {
      const list = run.party.filter(m => m.squad === s && !hidden(m));
      $(`camp-n${s}`).textContent = `${list.length}명`;
      redraw($(`camp-${s}`), list.map(m => manRow(run, plan, came, m)).join('') || '<p class="none">병사가 없습니다.</p>');
      $(`camp-${s}`).scrollTop = box[s - 1];
    }
  }

  function pullPanel(run, last, rolling) {
    const { closed } = run.camp, S = FT.CONFIG.slot;
    $('pull-name').textContent = rolling ? '바로 보기' : '뽑기';
    $('pull-cost').textContent = rolling ? '' : closed ? '용병 없음' : run.pullable ? `금화 ${run.pullCost}` : '뽑을 것 없음';
    $('pull').setAttribute('aria-disabled', !rolling && !run.canPull());
    $('pull-text').className = !rolling && last && last.jackpot ? 'jackpot' : '';
    $('pull-text').textContent = rolling ? '무엇이 나올까요?' : closed ? FT.Screens.closedText : last ? pullText(last)
      : `같은 그림이 가로나 대각선으로 맞으면 ${S.pay[1]}개, 두 대각선이 다 맞으면 ${S.pay[2]}개를 받습니다. 안 맞으면 가운데 칸 ${S.pay[0]}개입니다. ▲는 업그레이드입니다.${run.room > 0 ? '' : ' 부대가 가득 차서 업그레이드만 나옵니다.'}`;
  }
  function pullText({ type, level, count, joined, refund, upgrade, gained, jackpot }) {
    const head = jackpot ? '잭팟! ' : '';
    if (upgrade) return `${head}${typeName(type)} 업그레이드 +${gained}단계.${refund ? ` 남은 ${count - gained}단계는 금화 ${refund}으로 받았습니다.` : ''}`;
    return `${head}${typeName(type)} ${count}명${level > 1 ? `(레벨 ${level})` : ''} 합류: ${joined.join(', ')}${refund ? `. 자리가 모자라 ${count - joined.length}명은 금화 ${refund}으로 받았습니다.` : ''}`;
  }

  // 지금 부대에 있거나 이미 올린 병과의 단계와 다음 단계의 값. 릴이 도는 동안에는 뽑힌 단계를 감추고 살 수 없다.
  function upgrades(run, last, rolling, hidden) {
    const { max } = FT.CONFIG.upgrade, here = new Set(run.party.filter(m => !hidden(m)).map(m => m.type));
    const list = Object.keys(FT.UPGRADES).filter(t => here.has(t) || (run.rankOf(t) && !(rolling && rolling.type === t)));
    redraw($('upgrades'), list.map(t => {
      const U = FT.UPGRADES[t], rank = run.rankOf(t) - (rolling && rolling.type === t ? rolling.gained : 0), full = rank >= max;
      const raised = !rolling && last && last.upgrade && last.type === t;
      return `<div class="man ${raised ? 'raised' : ''}" title="${U.name}: 단계마다 ${U.desc}. ${max}단계에서 ${U.topDesc}.">${Icons.portrait(t)}
        <span class="man-who"><b>${typeName(t)}<span class="pips" role="img" aria-label="${max}단계 중 ${rank}단계">${'●'.repeat(rank)}<u>${'●'.repeat(max - rank)}</u></span></b>
          <i>${rank >= max - 1 ? U.topDesc : U.desc}</i></span>
        <button class="small" data-act="upgrade" data-arg="${t}" data-focus="u${t}" ${!rolling && run.canUpgrade(t) ? '' : 'disabled'}>${full ? '완료' : `금화 ${FT.CONFIG.upgrade.cost[rank]}`}</button></div>`;
    }).join('') || '<p class="none">업그레이드할 병과가 없습니다.</p>');
  }

  function market(run) {
    redraw($('market'), run.camp.market.map((o, i) => `<div class="man">${Icons.portrait(o.member.type)}
        <span class="man-who"><b>${typeName(o.member.type)}${levelText(o.member)}</b><i>${o.member.name} · ${personality(o.member)}</i></span>
        <button class="small" data-act="hire" data-arg="${i}" data-focus="h${i}" ${run.canHire(i) ? '' : 'disabled'}>${o.sold ? '고용함' : `금화 ${o.cost}`}</button></div>`).join('') || '<p class="none">고용할 용병이 없습니다.</p>');
  }

  function nightPlan(run, plan) {
    const training = plan.act === 'train', night = run.night;
    $('act-rest').setAttribute('aria-pressed', !training);
    $('act-rest').querySelector('span').textContent = run.camp.rough ? `험로라서 절반만: 체력 ${pct(night.heal)}, 피로 ${night.rest} 회복` : `전원 체력 ${pct(night.heal)} 회복, 피로 0`;
    $('act-train').setAttribute('aria-pressed', training);
    $('leave').disabled = training && !plan.trainee;
    $('leave').textContent = $('leave').disabled ? '훈련할 병사를 고르세요' : '정비 마치기';
  }

  function belongings(run) {
    const owned = [...run.relics.map(id => [id, FT.RELICS[id]]), ...run.skills.map(id => ['skill', FT.SKILLS[id]])];
    $('camp-owned').hidden = !owned.length;
    $('camp-owned').innerHTML = `<h2>가진 유물과 강화</h2>${owned.map(([art, o]) => `<span class="owned" title="${o.desc}">${Icons.img(art)}${o.name}</span>`).join('')}`;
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
      squads(run, plan, came, hidden);
      market(run);
      upgrades(run, last, rolling, hidden);
      nightPlan(run, plan);
      belongings(run);
      if ($('camp').hidden) this.show('camp');
    }
  });
})();
