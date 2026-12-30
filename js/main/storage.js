// 진행 저장과 이어하기. 저장하는 형식은 core/save.js에 있다.
(function () {
  const G = FT.Game;

  G.persist = function () {
    G.saveT = 2;
    if (G.testing || G.replay || ['title', 'over', 'loading'].includes(G.mode)) return;
    // 받기 전에는 먼저 고른 카드부터 교체되므로 순서도 함께 남긴다.
    if (G.mode === 'reward') G.run.reward.picked = G.picked.slice();
    // 훈련 대상이 아직 없을 때도 휴식과 구분한다. 휴식은 예전 저장처럼 필드를 생략한다.
    if (G.mode === 'camp') {
      if (G.plan.act === 'train') G.run.camp.trainee = G.plan.trainee?.name ?? null;
      else delete G.run.camp.trainee;
    }
    // 이긴 뒤의 장면을 보는 동안에는 아직 결과를 적지 않았으므로 전투로 남긴다.
    const fighting = ['playing', 'paused', 'ending'].includes(G.mode) || (G.mode === 'scene' && G.battle.status !== 'playing');
    const saved = FT.Save.write(G.run, fighting ? G.journal : null);
    if (!saved) FT.Meta.saved = false;
    return saved;
  };

  // 타이틀의 안내와 실제 복귀가 같은 순서로 카드를 읽는다. 예전 저장이나 잘못된 선택은 다시 고른다.
  G.savedPicks = function ({ picked, picks, cards }) {
    const valid = Array.isArray(picked) && picked.length <= picks && new Set(picked).size === picked.length &&
      picked.every(i => Number.isInteger(i) && i >= 0 && i < cards.length);
    return valid ? picked.slice() : [];
  };

  // 휴식과 대상이 정해지지 않은 훈련을 구분한다. 동명이인이 있거나 훈련할 수 없으면 다시 고른다.
  G.savedTraining = function (run) {
    const { camp, party } = run;
    if (!camp || !Object.hasOwn(camp, 'trainee')) return null;
    const matches = camp.trainee && party.filter(m => m.name === camp.trainee);
    const trainee = matches?.length === 1 && run.canTrain(matches[0]) ? matches[0] : null;
    return { act: 'train', trainee };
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
    else if (G.run.phase === 'reward') {
      G.picked = G.savedPicks(G.run.reward);
      G.mode = 'reward';
      FT.Screens.reward(G.run, G.picked);
    } else if (G.run.phase === 'camp') {
      G.plan = G.savedTraining(G.run) || G.plan;
      G.mode = 'camp';
      G.showCamp();
    } else G.enterNext();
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
    G.hud.markTurns(battle);
    G.hud.update();
    if (battle.status === 'playing') G.setMode('paused'); else G.endBattle();
  };
})();
