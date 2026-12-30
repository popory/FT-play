// 시작점. 그림을 준비하고 주소의 설정을 읽은 뒤, main 폴더의 기능들을 이어 게임을 연다.
(async function () {
  const G = FT.Game;
  const title = document.getElementById('title');
  title.inert = true;
  try {
    await FT.Sprites.prepare();
  } catch (error) {
    title.textContent = error.message + ' 파일을 확인하고 새로고침해 주세요.';
    title.setAttribute('role', 'alert');
    return;
  } finally {
    title.inert = false;
  }

  // 확인용 주소: ?seed=21은 그 시드로, ?stage=5는 그 스테이지부터, ?unlock=all은 모두 해금한 상태로 시작한다. ?debug=1은 수치를 보여준다.
  const params = new URLSearchParams(location.search), unlocked = params.get('unlock') === 'all';
  G.debug = params.get('debug') === '1';
  G.fixedSeed = params.has('seed') ? Number(params.get('seed')) >>> 0 : null;
  G.firstStage = FT.clamp(Math.floor(Number(params.get('stage'))) || 1, 1, FT.LAST_STAGE);
  G.testing = G.firstStage > 1 || unlocked;
  FT.Meta.load();
  FT.Tales.load();
  FT.Saga.load({ all: unlocked, keep: !G.testing });
  FT.Settings.load();
  if (unlocked) FT.Meta.done = FT.UNLOCKS.map(u => u.id);
  FT.Tales.all = unlocked;

  document.title = FT.GAME_TITLE;
  document.getElementById('title-name').textContent = FT.GAME_TITLE;
  document.getElementById('debug').hidden = !G.debug;
  G.renderer = new FT.Renderer(document.getElementById('view'), document.getElementById('minimap'));
  G.renderer.debug = G.debug;
  G.hud = new FT.Hud({ order: G.giveOrder, rotate: G.rotate, summon: G.summon, target: G.aimOrder, control: G.controlUnit });

  G.bindSettings();
  G.showSpeed();
  FT.Screens.setupTitle();
  FT.Screens.setupHaven();
  FT.Screens.setupJobs();
  FT.Screens.setupGrowth();
  FT.Screens.setupStory();
  FT.Screens.setupGear();
  G.bindButtons();
  G.bindKeys();
  G.bindTouch();
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => FT.Sound.unlock(), true);
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'playing') G.togglePause(); });
  window.addEventListener('pagehide', G.persist);

  G.newRun(null);
  G.enterTitle();
  G.startLoop();
  setTimeout(FT.SceneStage.preload, 1500); // 장면 그림은 첫 화면이 뜬 뒤에 미리 받는다
})();
