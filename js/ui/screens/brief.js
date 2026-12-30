// 출전 안내.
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
        : slot + lineup(run.option);
      fieldMaps($('brief-lineup'), run);
      $('brief-legend').innerHTML = mapLegend([run.option]);
      $('brief-track').innerHTML = track(run.stage);
      $('brief-stage').textContent = `스테이지 ${run.stage} / ${FT.LAST_STAGE}`;
      $('brief-title').textContent = boss ? boss.name : goal.name;
      $('brief-goal').textContent = goal.brief;
      $('brief-rows').innerHTML = rows([
        ['지형', `${map.name}. <span>${FT.Beacon.hint(run, map)}</span>`],
        [`적 ${b.enemyTotal}명${levelText(run.option)}`, rosterText(FT.enemyRoster(run.option))],
        [`아군 ${b.allies.length}명`, [1, 2].map(s => `${s}군 ${b.allies.filter(u => u.squad === s).length}명`).join(', ')],
        ...(boss ? [['고비', FT.Boss.turns(boss).map(t => `<span>체력 ${Math.round(t.at * 100)}%</span> ${FT.Boss.turnText(t)}`).join('<br>')]] : []),
        ...(run.option.perils.length ? [['악조건', perilText(run.option)]] : []),
        ...(run.stage < FT.LAST_STAGE ? [['보상', this.rewardText(run.option)]] : [])
      ]);
      const tip = [note, boss && boss.tip].filter(Boolean).join(' ');
      $('brief-tip').hidden = !tip;
      $('brief-tip').textContent = tip;
      $('brief').dataset.note = note;
      this.showPath(run);
      this.show('brief');
    }
  });
})();
