// 시작점. 그림을 준비하고 주소의 설정을 읽은 뒤, main 폴더의 기능들을 이어 게임을 연다.
(async function () {
  const G = FT.Game;
  const title = document.getElementById('title');
  // 필수 스크립트를 끝내 못 받으면 초기화와 저장을 시작하지 않고 새로고침 안내를 유지한다.
  if (title.hasAttribute('data-failed')) return;
  const loading = document.getElementById('title-loading');
  const showLoading = part => {
    const percent = Math.floor(part * 100);
    loading.setAttribute('aria-valuenow', percent);
    loading.querySelector('b').textContent = percent + '%';
    loading.querySelector('em').style.width = percent + '%';
  };
  // 준비 상태는 화면 읽기 도구에 남기고 아직 사용할 수 없는 메뉴만 잠근다.
  const controls = title.querySelectorAll('.title-menu > :not(#title-loading), nav');
  for (const el of controls) el.inert = true;
  try {
    await FT.Sprites.prepare(showLoading);
  } catch (error) {
    // 재시도까지 실패하면 배경과 제목은 남기고 새로고침만 열어 둔다.
    title.dataset.failed = '';
    const message = document.getElementById('title-error');
    message.title = error.message;
    message.textContent = location.protocol === 'file:' ? error.message : '전장 그림을 불러오지 못했습니다.';
    const retry = document.querySelector('#title-retry button');
    document.getElementById('title-retry').inert = false;
    retry.onclick = () => location.reload();
    retry.focus({ preventScroll: true });
    return;
  } finally {
    if (!title.hasAttribute('data-failed')) for (const el of controls) el.inert = false;
    delete title.dataset.loading;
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
  FT.Screens.setupSkins();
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
  // 장면과 보물 그림은 첫 화면이 뜬 뒤에 미리 받는다.
  setTimeout(() => {
    FT.SceneStage.preload();
    new Image().src = 'assets/ui/treasures.png';
  }, 1500);
})();
