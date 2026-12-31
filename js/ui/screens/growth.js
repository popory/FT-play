// 결과, 정비, 출전 준비에서 같은 성장 버튼을 쓴다. 확정하기 전까지는 수치와 저장을 바꾸지 않는다.
(function () {
  const { $, Icons } = FT.ScreenParts;
  const { cap, training, completion } = FT.GROWTH;
  const places = { result: '#result h1', camp: '#camp .camp-top', brief: '#brief-goal', choose: '#choose .camp-top' };

  function meter(g) {
    const current = g.xp - g.floor, needed = g.next - g.floor;
    const ratio = g.next ? current / needed : 1;
    const label = g.next ? current + ' / ' + needed : '최고 레벨';
    return `<span class="growth-xp"><span>${g.next ? '다음 레벨' : ''} <b>${label}</b></span>
      <span class="growth-track"><i style="width:${ratio * 100}%"></i></span></span>`;
  }

  function rankText(stats) {
    const { score, title, next } = FT.renown(stats);
    const remaining = next ? `다음 등급까지 ${next.at - score}` : '최고 등급';
    return `<b>${title}</b> · 명성 ${score} <span class="growth-next">${remaining}</span>`;
  }

  const percent = (cover, n) => Math.round(cover.cuts[n] * 100);
  // 수치 하나로 끝나지 않는 갈래의 두 번째 효과. 단련은 곁의 병사 보호, 원군은 첫 지원병의 인원이다.
  const extra = {
    vitality: { text: t => `곁의 병사 보호 · 최대 ${percent(t.cover, cap)}%`, label: '피해 감소', value: (t, n) => percent(t.cover, n) + '%', say: v => `병사가 받는 피해 ${v} 감소` },
    aid: { text: t => `첫 지원병 · 단계당 +${t.first}명`, label: '첫 지원병', value: (t, n) => '+' + t.first * n, say: v => `전투마다 첫 지원병 ${v}명` }
  };

  function preview(run, key, n, left) {
    const m = run.party.find(u => FT.isHero(u.type));
    const type = run.typeOf(m);
    const aid = key === 'aid';
    const base = aid ? FT.summonStay(run.path, FT.pathRank(run.stage), run.training) :
      key === 'power' ? type.atk : type.hp;
    const unit = aid ? '초' : '';
    const amount = training[key].amount;
    const more = extra[key], now = run.training[key];
    const after = n || (left && now < cap ? 1 : 0);
    let second = '';
    if (more) {
      const next = after ? ` → <strong>${more.value(training[key], now + after)}</strong>` : '';
      second = `<small class="growth-cover">${more.label} ${more.value(training[key], now)}${next}</small>`;
    }
    return `${base}${unit}${after ? ' → <strong>' + (base + amount * after) + unit + '</strong>' : now >= cap ? ' · 최대' : ''}${second}`;
  }

  FT.extend(FT.Screens, {
    showGrowth(name) {
      if (!Object.hasOwn(places, name)) return;
      const run = FT.Game.run, g = run.growth, button = $('growth-open');
      const up = name === 'result' && g.level > g.before;
      const level = up ? `Lv.${g.before} → ${g.level}` : 'Lv.' + g.level;
      const bonus = name === 'result' ? `<small>경험치 +${g.gained}</small>` : '';
      button.classList.toggle('available', !!g.points);
      button.disabled = !!FT.Game.roll;
      button.innerHTML = `${Icons.portrait(run.heroId, run.outfit)}
        <span class="growth-name">영웅 성장 <b>${level}</b>${bonus}</span>${meter(g)}
        <span class="growth-invite">${g.points ? '배분 ' + g.points + '점' : '상세'} ›</span>`;
      const target = document.querySelector(places[name]);
      if (target.nextElementSibling !== button) target.after(button);
    },

    showRenown(stats) {
      $('growth-renown').innerHTML = `<div>${rankText(stats)}</div>
        <small>원정 종료 시 전장 승리당 명성 1 · 완주 보너스 ${completion}</small>`;
    },

    growthReport(run) {
      const g = run.growth;
      const earned = run.history.filter(r => r.won).length + (run.status === 'won' ? completion : 0);
      const rows = [['영웅 성장', `Lv.${g.level} · 누적 경험치 ${g.xp}`]];
      if (!FT.Game.testing) rows.push(['명성 +' + earned, rankText(FT.Meta.stats)]);
      return rows;
    },

    setupGrowth() {
      const game = FT.Game, modal = $('growth-dialog'), options = $('growth-options');
      const button = $('growth-open'), apply = $('growth-apply'), undo = $('growth-undo');
      const pending = [];
      const canOpen = () => Object.hasOwn(places, game.mode) && !game.roll;
      function render() {
        const run = game.run, g = run.growth, left = g.points - pending.length;
        $('growth-left').textContent = '남은 성장 포인트 ' + left + '점';
        undo.disabled = apply.disabled = !pending.length;
        apply.textContent = pending.length ? pending.length + '점 확정' : '성장 확정';
        for (const card of options.children) {
          const key = card.dataset.trainHero, count = pending.filter(id => id === key).length;
          const used = g.spent[key], full = used + count >= cap;
          card.setAttribute('aria-disabled', !left || full);
          card.classList.toggle('selected', !!count);
          card.querySelector('.growth-value').innerHTML = preview(run, key, count, left);
          card.querySelector('.growth-pips').innerHTML = Array.from({ length: cap }, (_, i) =>
            `<i class="${i < used ? 'earned' : i < used + count ? 'planned' : ''}"></i>`).join('');
          card.querySelector('.growth-add').textContent = count ? '선택 +' + count : full ? '최대' : left ? '강화' : used + '단계';
          const detail = card.querySelector('.growth-mastery');
          detail.textContent = (used >= cap ? '적용 중' : full ? '해금 예정' : '3단계') + ' · ' + FT.GROWTH.mastery[key].text;
          detail.classList.toggle('ready', full);
          const t = training[key], more = extra[key];
          const second = more ? ' · ' + more.text(t) + ' · ' + (count ? '선택 후 ' : '현재 ') + more.say(more.value(t, used + count)) : '';
          card.setAttribute('aria-label', training[key].name + ' · ' + training[key].effect + ' +' + training[key].amount +
            (key === 'aid' ? '초' : '') + second + ' · ' + (used + count) + '/' + cap + '단계 · ' + detail.textContent);
        }
        $('growth-help').textContent = !g.points ? (g.next ? '전장에서 승리하면 경험치를 얻습니다. 레벨마다 성장 1점과 대장간의 영웅 장비 강화 1회를 받습니다.' : '최고 레벨에 도달했습니다.') :
          (left ? '능력을 눌러 1점씩 선택하세요.' : '선택한 능력을 확인하세요.') + ' 확정한 강화는 이번 원정이 끝날 때까지 유지됩니다.';
      }
      button.onclick = () => {
        if (!canOpen()) return;
        const run = game.run, g = run.growth;
        pending.length = 0;
        $('growth-profile').innerHTML = `${Icons.portrait(run.heroId, run.outfit)}
          <span><b>${FT.HEROES[run.heroId].name} · Lv.${g.level}</b>
          <small>누적 경험치 ${g.xp}${run.heroSteps ? ` · 대장간 무료 강화 ${run.heroSteps}회` : ''}</small></span>${meter(g)}`;
        options.innerHTML = Object.entries(training).map(([id, t]) => `
          <button data-train-hero="${id}"><span class="growth-emblem">${FT.choiceEmblem(t.art)}</span>
          <b>${t.name}</b><span class="growth-pips"></span>
          <span class="growth-effect">${t.effect} +${t.amount}${id === 'aid' ? '초' : ''}${extra[id] ? `<small>${extra[id].text(t)}</small>` : ''}</span>
          <span class="growth-value"></span><span class="growth-add"></span><small class="growth-mastery"></small></button>`).join('');
        render();
        modal.showModal();
        $('growth-body').scrollTop = 0;
      };
      options.onclick = e => {
        const card = e.target.closest('[data-train-hero]');
        if (!card || card.getAttribute('aria-disabled') === 'true') return;
        pending.push(card.dataset.trainHero);
        render();
      };
      undo.onclick = () => { pending.pop(); render(); };
      $('growth-cancel').onclick = modal.querySelector('.close').onclick = () => modal.close();
      apply.onclick = () => {
        if (!canOpen() || !modal.open || !pending.length) return;
        for (const key of pending) game.run.trainHero(key);
        modal.close();
        if (game.mode === 'camp') game.showCamp();
        if (game.mode === 'brief' || game.mode === 'choose') game.loadStage();
        if (game.mode === 'choose') this.choose(game.run);
        this.showGrowth(game.mode);
        game.persist();
        FT.Sound.play('gain');
      };
    }
  });
})();
