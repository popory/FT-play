// 본편 장면을 원정의 흐름에 끼운다. 장면을 보는 동안의 화면은 'scene'이고 전투의 계산은 멈춰 있다.
// 무엇을 언제 보여 줄지는 core/saga.js가 정하고, 어떻게 보이는지는 ui/scene.js가 맡는다.
(function () {
  const G = FT.Game;

  function open(scene, ctx, opts) {
    G.releaseKeys();
    G.mode = 'scene';
    FT.Screens.show(null);
    FT.Scene.start(scene, ctx, opts);
  }

  // ids의 장면 가운데 지금 보여 줄 것만 차례로 보여 주고 next를 부른다. 없으면 바로 next로 간다.
  // 다음 장면이 나올지는 앞 장면에서 고른 것에 따라 달라질 수 있어 하나씩 확인한다.
  G.play = function (ids, next, start = {}) {
    const queue = [...ids];
    const turn = () => {
      while (queue.length) {
        const id = queue.shift(), hero = start.hero || G.run.heroId, scene = FT.Saga.due(id, hero);
        if (!scene) continue;
        const done = ctx => {
          FT.Saga.mark(scene, hero);
          if (id === 'ending' && !G.replay) G.run.ending = ctx.choice; // 원정 종료 화면이 무엇이 남았는지 적는다
          turn();
        };
        open(scene, FT.Saga.context(G.battle, G.run.stage, hero), { field: !!scene.field && !G.replay, done });
        return;
      }
      next();
    };
    turn();
  };

  // 서장 대화만 볼 때는 본편의 해금 기록과 원정 저장을 바꾸지 않는다.
  G.replayMarch = function (hero) {
    const dialog = document.getElementById('story'), body = document.getElementById('story-body');
    if (!dialog.open || !Object.hasOwn(FT.HEROES, hero) || dialog.dataset.chapter !== hero + '-0') return;
    const back = G.mode, scroll = body.scrollTop;
    G.replay = true;
    dialog.close();
    const battle = back === 'camp' ? G.run.newBattle() : G.battle; // 정비 중에는 지금 고른 외형을 쓴다
    open(FT.SAGA.march, FT.Saga.context(battle, 1, hero), { done() {
      G.replay = false;
      G.mode = back;
      FT.Screens.show(back);
      dialog.showModal();
      body.scrollTop = scroll;
      body.focus({ preventScroll: true });
    } });
  };

  // 이야기 창에서 고른 장면을 다시 본다. 원정에는 아무 영향이 없고, 끝나면 보던 창으로 돌아간다.
  G.replayScene = function (arg) {
    const [id, hero] = arg.split('/'), scene = FT.Saga.find(id), back = G.mode;
    if (!scene || !FT.Saga.open(scene, hero)) return;
    G.replay = true;
    document.getElementById('story').close();
    const leave = () => {
      G.replay = false;
      G.mode = back;
      FT.Screens.show(back);
      FT.Screens.story('saga/' + hero, id);
    };
    const done = () => {
      FT.Saga.mark(scene, hero);
      if (id === 'ending') G.play(['true'], leave, { hero }); else leave(); // 다섯 번째 증거를 여기서 고쳐 남길 수도 있다
    };
    // 정비 중에는 방금 합류한 대원과 지금 고른 외형을 쓰고 직전 전투는 그대로 둔다.
    const battle = back === 'camp' ? G.run.newBattle() : G.battle;
    open(scene, FT.Saga.context(battle, parseInt(id, 10) || 1, hero), { done });
  };
})();
