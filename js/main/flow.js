// 화면이 넘어가는 순서: 타이틀 → 출전 안내 → 전투 → 결과 → (보상 → 정비 → 전장 선택) → 전투 …
// 본편 장면은 출전 안내 앞, 전투가 시작될 때, 이긴 뒤에 끼어든다(main/saga.js의 G.play).
(function () {
  const G = FT.Game;
  const NO_STORAGE = '이 브라우저에서는 저장할 수 없어, 창을 닫으면 진행이 사라집니다.';
  let titleNote = '';

  // ── 타이틀 ──
  G.enterTitle = function (note = '') {
    G.mode = 'title';
    titleNote = note;
    G.dropping = false;
    G.saved = G.testing ? null : FT.Save.read();
    G.hud.clearBanner();
    G.showTitle();
  };
  G.showTitle = () => FT.Screens.title(FT.Meta, G.party, G.hero, G.saved, G.dropping, titleNote || (FT.Meta.saved ? '' : NO_STORAGE));

  // ── 전투 앞뒤 ──
  G.enterBrief = function (note) { G.mode = 'brief'; FT.Screens.brief(G.run, G.battle, note); };
  // 갈 곳이 하나뿐이면 고르지 않고 바로 출전 안내로 간다.
  G.enterNext = () => G.play(FT.Saga.before(G.run.stage), () => {
    if (G.run.options.length === 1) G.enterBrief(); else { G.mode = 'choose'; FT.Screens.choose(G.run); }
  });
  G.enterReward = function () { G.picked = []; G.mode = 'reward'; FT.Screens.reward(G.run, G.picked); };

  G.startBattle = () => G.play([`${G.run.stage}-open`], G.beginBattle);
  G.beginBattle = function () {
    const { run, battle } = G;
    G.setMode('playing');
    G.applyTouch();
    G.hud.markTurns(battle);
    G.freeze = G.slow = 0;
    const boss = battle.def.boss && battle.targets[0];
    // 동작 줄이기로 날씨 그림을 꺼도 출전할 때 효과를 알 수 있게 한다.
    const perils = run.option.perils.map(id => {
      const p = FT.PERILS[id];
      if (p.tire) return `${p.name}(피로 누적 +${Math.round((p.tire - 1) * 100)}%)`;
      if (p.range) return `${p.name}(사거리 -${Math.round((1 - p.range) * 100)}%)`;
      return p.name;
    });
    const about = [boss ? boss.name : FT.GOALS[battle.goal.kind].name, FT.MAP_KINDS[battle.def.mapKind].name, ...perils];
    G.hud.banner(boss ? `스테이지 ${run.stage} 보스전` : `스테이지 ${run.stage}`, about.join(', '), perils.length ? 'perils' : '');
  };

  // 승패가 갈리면 잠깐 느리게 보여준 뒤 결과로 넘어간다.
  G.endBattle = function () {
    const won = G.battle.status === 'won';
    G.setMode('ending');
    G.hud.banner(won ? '승리' : '패배', '', won ? 'stay' : 'stay lost');
    G.hud.update();
    G.endT = 1.9;
    G.slow = 0.7;
    G.persist();
  };
  // 이긴 뒤의 장면을 다 본 다음에 결과를 적는다. 보다가 창을 닫으면 이어할 때 그 장면부터 다시 나온다.
  G.finishBattle = function () {
    G.hud.clearBanner();
    if (G.battle.status === 'won') G.play(FT.Saga.after(G.run.stage), G.settleBattle); else G.settleBattle();
  };
  G.settleBattle = function () {
    const { run, battle } = G, record = run.finish(battle);
    if (record.won && !G.testing && !FT.Save.saveJobs(run.jobs, run.heroId)) FT.Meta.saved = false;
    const tales = G.testing ? [] : FT.Tales.record(run); // 이번에 새로 열린 이야기
    if (run.status === 'active') { G.mode = 'result'; FT.Screens.result(run, record, battle, tales); G.persist(); return; }
    G.mode = 'over';
    if (!G.testing) FT.Save.clear();
    const fresh = G.testing ? [] : FT.Meta.record(run);
    FT.Screens.over(run, battle, fresh, tales);
    if (fresh.length || tales.length) FT.Sound.play('gain');
  };

  G.togglePause = function () {
    if (G.mode === 'playing') { G.releaseKeys(); G.setMode('paused'); G.persist(); }
    else if (G.mode === 'paused') { if (document.activeElement) document.activeElement.blur(); G.setMode('playing'); G.applyTouch(); }
  };
})();
