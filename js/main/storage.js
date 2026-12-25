// 진행 저장과 이어하기. 저장하는 형식은 core/save.js에 있다.
(function () {
  const G = FT.Game;

  G.persist = function () {
    G.saveT = 2;
    if (G.testing || ['title', 'over', 'loading'].includes(G.mode)) return;
    const fighting = ['playing', 'paused', 'ending'].includes(G.mode);
    if (!FT.Save.write(G.run, fighting ? G.journal : null)) FT.Meta.saved = false;
  };

  // s: FT.Save.read()가 돌려준 { run, battle }
  G.resumeRun = function (s) {
    G.run = s.run;
    G.saved = null;
    G.picked = [];
    G.resetCamp();
    if (s.battle && !FT.Journal.valid(s.battle)) {
      G.loadStage();
      G.enterBrief('전투 기록을 읽을 수 없어 이번 전투만 다시 시작합니다.');
      return;
    }
    G.loadStage(s.battle);
    if (s.battle) { G.mode = 'loading'; FT.Screens.show('loading'); }
    else if (G.run.phase === 'reward') G.enterReward();
    else if (G.run.phase === 'camp') { G.mode = 'camp'; G.showCamp(); }
    else G.enterNext();
  };

  // 저장한 시점까지 전투를 다시 계산한다. 화면이 굳지 않게 프레임마다 조금씩 한다.
  G.keepLoading = function () {
    const { journal, battle } = G, until = performance.now() + 24;
    const done = journal.replay(() => performance.now() < until);
    document.getElementById('loading-text').textContent = `${Math.floor(journal.progress * 100)}%`;
    if (!done) return;
    if (!journal.intact) { // 게임 수치가 바뀌었으면 결과가 달라지므로 이 전투만 처음부터 한다
      G.loadStage();
      G.enterBrief('저장한 전투와 결과가 달라 이번 전투만 다시 시작합니다.');
      G.persist();
      return;
    }
    battle.orderTarget = journal.saved.target;
    G.renderer.setBattle(battle, journal.deaths);
    G.hud.update();
    if (battle.status === 'playing') G.setMode('paused'); else G.endBattle();
  };
})();
