// 다음 전장 고르기.
(function () {
  const { $, pct, redraw, track, lineup, levelText, rosterText, perilText, fieldMaps, mapLegend } = FT.ScreenParts;

  // 다음 전장을 고를 때 견딜 수 있는지 가늠할 지금 부대의 형편
  const condition = run => {
    const mean = f => run.party.reduce((n, m) => n + f(m), 0) / run.party.length;
    return `${run.party.length}명, 평균 체력 ${pct(mean(m => m.hp / run.typeOf(m).hp))}, 평균 피로 ${Math.round(mean(m => m.fatigue))}, 금화 ${run.gold}`;
  };

  FT.extend(FT.Screens, {
    choose(run) {
      $('choose-track').innerHTML = track(run.stage);
      const path = FT.PATHS[run.path], rank = FT.pathRank(run.stage);
      $('choose-party').textContent = condition(run) + ' · ' + path.name + ' ' + rank + '단계' +
        ([4, 7].includes(run.stage) ? ' 강화! ' + path.ranks[rank - 1] : '');
      redraw($('choose-cards'), run.options.map((o, i) => {
        const map = FT.MAP_KINDS[o.map];
        return `<button class="pick ${o.tier}" data-act="stage" data-arg="${i}" data-focus="s${i}" data-key="${i + 1}" aria-pressed="${o === run.option}">
          <span class="lineup" data-map="${o.map}"><i data-field-map="${i}"></i></span>
          ${this.choiceContent(FT.GOALS[o.goal].name, FT.TIERS[o.tier].name, `${map.name} <span class="scout">적 ${o.enemies}명 · 금화 ${o.gold}</span>`)}
        </button>`;
      }).join(''));
      fieldMaps($('choose-cards'), run);
      const o = run.option, map = FT.MAP_KINDS[o.map];
      $('choose-legend').innerHTML = mapLegend(run.options);
      $('choose-detail').innerHTML = `<p>${FT.GOALS[o.goal].brief}</p>
        <dl><dt>지형</dt><dd>${map.name} <i>${FT.Beacon.hint(run, map)}</i></dd>
          <dt>적</dt><dd>${o.enemies}명, ${FT.THEMES[o.theme].name}${levelText(o)}
            <span class="enemies">${lineup(o)} ${rosterText(FT.enemyRoster(o))}</span></dd>
          <dt>악조건</dt><dd>${perilText(o)}</dd>
          <dt>보상</dt><dd class="gain">${this.rewardText(o)}${FT.TIERS[o.tier].recruits > 1 ? ' <i>신병을 고르면 두 명이 옵니다</i>' : ''}</dd></dl>`;
      if ($('choose').hidden) this.show('choose');
      else this.paintHaven();
    }
  });
})();
