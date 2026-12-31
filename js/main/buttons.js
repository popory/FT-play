// 화면의 버튼과 카드를 눌렀을 때 하는 일.
(function () {
  const G = FT.Game;

  // id로 찾는 버튼
  const BUTTONS = {
    start() {
      if (G.mode !== 'title') return;
      if (G.saved && !G.dropping) { G.dropping = true; G.showTitle(); document.getElementById('cancel-replace').focus(); return; }
      G.saved = null;
      const seed = document.getElementById('seed').value;
      G.newRun(seed === '' ? null : Number(seed) >>> 0);
      G.play(FT.Saga.before(G.run.stage), () => G.enterBrief());
    },
    'cancel-replace'() {
      if (G.mode !== 'title' || !G.dropping) return;
      G.dropping = false;
      G.showTitle();
      document.getElementById('continue').focus();
    },
    continue() {
      if (G.mode !== 'title' || !G.saved) return;
      try { G.resumeRun(G.saved); } catch (e) { // 저장이 손상됐으면 버리고 처음 화면에 머문다
        console.error(e);
        FT.Save.clear();
        G.newRun(null);
        G.enterTitle('저장한 판을 불러오지 못했습니다. 새로 시작해 주세요.');
      }
    },
    fight() { if (G.mode === 'brief') G.startBattle(); },
    next() { if (G.mode === 'result') G.enterReward(); },
    take() {
      if (G.mode !== 'reward' || G.picked.length < G.run.reward.picks) return;
      G.run.take(G.picked);
      G.resetCamp();
      G.mode = 'camp';
      G.showCamp();
    },
    'act-rest'() { G.planNight('rest'); },
    'act-train'() { G.planNight('train'); },
    leave() {
      if (G.mode !== 'camp' || G.roll || (G.plan.act === 'train' && !G.plan.trainee)) return;
      G.roll = null;
      G.run.leaveCamp(G.plan.trainee);
      G.loadStage();
      G.enterNext();
    },
    go() { if (G.mode === 'choose') G.startBattle(); },
    again() { if (G.mode === 'over') { G.newRun(null); G.enterTitle(); } },
    pause() { G.togglePause(); },
    speed() { G.changeSpeed(); },
    resume() { G.togglePause(); },
    'leave-battle'() {
      if (G.mode !== 'paused') return;
      if (!G.testing && !G.persist()) {
        document.querySelector('#paused > span').textContent = '저장 실패 · 다시 저장하거나 전투를 계속하세요.';
        return;
      }
      G.newRun(null);
      G.enterTitle();
    }
  };

  // 카드와 목록의 버튼(data-act). in은 이 버튼이 통하는 화면(여럿이면 배열)이고, do는 data-arg를 받는다.
  const ACTS = {
    path: { in: 'brief', do(id) {
      if (G.run.stage !== 1 || !Object.hasOwn(FT.PATHS, id)) return;
      G.run.path = G.battle.path = id;
      FT.Screens.showPath(G.run);
    } },
    party: { in: 'title', do(id) { G.party = id; G.newRun(G.run.seed); G.showTitle(); } },
    // 부대까지 이어서 고를 수 있게 창을 닫지 않는다.
    hero: { in: 'title', do(id) { G.hero = id; G.newRun(G.run.seed); FT.Screens.company(FT.Meta.pool(), G.party, G.hero); } },
    // 이야기 창. saga는 본편, people은 인물록, 비어 있으면 소설의 목차, 나머지는 소설의 장이다.
    story: { in: ['title', 'result', 'over', 'brief', 'choose', 'camp'], do(id) {
      if (G.mode === 'title' && G.dropping) { G.dropping = false; G.showTitle(); }
      FT.Tales.mark(id);
      FT.Screens.story(id);
    } },
    march: { in: ['title', 'result', 'over', 'brief', 'choose', 'camp'], do(id) { G.replayMarch(id); } },
    scene: { in: ['title', 'result', 'over', 'brief', 'choose', 'camp'], do(arg) { G.replayScene(arg); } },
    pick: { in: 'reward', do(arg) {
      const i = Number(arg);
      if (G.picked.includes(i)) G.picked = G.picked.filter(k => k !== i);
      else G.picked = [...G.picked, i].slice(-G.run.reward.picks); // 다 골랐으면 먼저 고른 것을 바꾼다
      FT.Screens.reward(G.run, G.picked);
    } },
    move: { in: 'camp', do(i) { G.run.move(G.run.party[i]); G.showCamp(); } },
    train: { in: 'camp', do(i) { const m = G.run.party[i]; G.plan.trainee = G.plan.trainee === m ? null : m; G.showCamp(); } },
    hire: { in: 'camp', do(i) { if (G.run.hire(Number(i))) FT.Sound.play('coin'); G.showCamp(); } },
    upgrade: { in: 'camp', do(type) { if (!G.roll && G.run.upgrade(type)) FT.Sound.play('gain'); G.showCamp(); } },
    pull: { in: 'camp', do() { G.pull(); } },
    stage: { in: 'choose', do(i) { G.run.choose(Number(i)); G.loadStage(); FT.Screens.choose(G.run); } } // 고른 전장이 뒤에 비친다
  };

  G.bindButtons = function () {
    // 버튼을 누를 때마다 진행을 저장한다. 어느 화면에서 창을 닫아도 그 화면부터 이어진다.
    for (const [id, fn] of Object.entries(BUTTONS)) document.getElementById(id).onclick = () => {
      fn();
      if (id !== 'leave-battle') G.persist(); // 전투에서 나갈 때는 저장 결과를 먼저 확인했다.
    };
    // 카드는 화면을 다시 그려도 되도록 문서에서 한 번에 받는다.
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'), act = b && ACTS[b.dataset.act];
      if (!act || b.disabled || ![].concat(act.in).includes(G.mode)) return;
      act.do(b.dataset.arg);
      G.persist();
    });
    // 창의 버튼 소리. 전투 중의 버튼은 명령 소리가 따로 난다.
    document.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b && !b.disabled && !b.closest('#hud')) FT.Sound.play(b.id === 'take' ? 'gain' : 'click');
    }, true);

    const seedBox = document.getElementById('seed');
    if (G.fixedSeed !== null) seedBox.value = G.fixedSeed;
    seedBox.oninput = () => { seedBox.value = seedBox.value.replace(/\D/g, ''); };
    // 화면이 바뀌며 초점이 옮겨 가므로, 막지 않으면 같은 Enter가 다음 버튼까지 누른다.
    seedBox.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('company-done').click(); } };
  };
})();
