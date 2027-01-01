// 출전 안내. 스크롤하지 않아도 이번 전투를 가르는 것(보스 대응과 고비, 악조건, 적)부터 보이게 놓는다.
(function () {
  const { $, Icons, rows, track, lineup, levelText, rosterText, perilText, fieldMaps, mapLegend } = FT.ScreenParts;

  FT.extend(FT.Screens, {
    brief(run, b, note = '') {
      const goal = FT.GOALS[b.goal.kind], map = FT.MAP_KINDS[b.def.mapKind];
      const boss = b.def.boss && b.targets[0].type;
      const slot = `<i data-field-map="${run.options.indexOf(run.option)}"></i>`;
      $('brief-lineup').dataset.map = run.option.map;
      $('brief-lineup').classList.toggle('duel', !!boss);
      $('brief-lineup').innerHTML = boss
        ? Icons.portrait(run.heroId, b.def) + slot + Icons.portrait(b.def.boss)
        : slot + `<span class="foes">${lineup(run.option, true)}</span>`;
      const foes = $('brief-lineup').querySelector('.foes');
      if (foes) foes.style.setProperty('--n', foes.children.length);
      fieldMaps($('brief-lineup'), run);
      $('brief-legend').innerHTML = mapLegend([run.option]);
      $('brief-track').innerHTML = track(run.stage);
      $('brief-stage').textContent = `스테이지 ${run.stage} / ${FT.LAST_STAGE}`;
      $('brief-title').textContent = boss ? boss.name : goal.name;
      $('brief-goal').textContent = goal.brief;
      $('brief-rows').innerHTML = rows([
        ...(boss ? [
          ['대응', `<span>${boss.tip}</span>`],
          ['고비', FT.Boss.turns(boss).map(t => `<span>체력 ${Math.round(t.at * 100)}%</span> ${FT.Boss.turnText(t)}`).join('<br>')]
        ] : []),
        ...(run.option.perils.length ? [['악조건', perilText(run.option)]] : []),
        [`적 ${b.enemyTotal}명${levelText(run.option)}`, rosterText(FT.enemyRoster(run.option))],
        ['지형', `${map.name}. <span>${FT.Beacon.hint(run, map)}</span>`],
        [`아군 ${b.allies.length}명`, [1, 2].map(s => `${s}군 ${b.allies.filter(u => u.squad === s).length}명`).join(', ')],
        ...(run.stage < FT.LAST_STAGE ? [['보상', this.rewardText(run.option)]] : [])
      ]);
      $('brief-tip').hidden = !note;
      $('brief-tip').textContent = note;
      $('brief').dataset.note = note;
      this.showPath(run);
      // 영웅의 길은 첫 출전에서만 고른다. 고른 뒤에는 확인용이므로 전장 정보 아래로 내린다.
      if (run.stage === 1) $('brief-rows').before($('path-picker')); else $('brief-rows').after($('path-picker'));
      this.show('brief');
    }
  });
})();
