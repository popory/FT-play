// 진행 중인 게임의 상태. main 폴더의 파일들이 FT.Game에 기능을 하나씩 더하고, main.js가 시작시킨다.
(function () {
  const G = FT.Game = {
    // title | loading | brief | playing | paused | ending | result | reward | camp | choose | over
    // scene은 이 사이에 끼어드는 본편 장면이다(main/saga.js)
    mode: '',
    run: null,
    battle: null,
    journal: null,                       // 이 전투의 입력 기록. 플레이어의 지시는 모두 이것을 거친다

    // 화면에서 고르는 중인 것
    party: 'militia',                    // 타이틀에서 고른 시작 부대
    hero: 'hero',                        // 타이틀에서 고른 영웅
    picked: [],                          // 고른 보상의 번호
    plan: { act: 'rest', trainee: null },// 정비에서 고른 할 일
    roll: null,                          // 정비에서 돌고 있는 슬롯 { spin, t, shown }
    saved: null,                         // 타이틀에서 이어할 수 있는 판
    dropping: false,                     // 그 판을 버리겠냐고 묻는 중인가
    replay: false,                       // 이야기 창에서 고른 장면을 다시 보는 중인가

    // 시간(초)
    acc: 0,                              // 아직 계산하지 않은 전투 시간
    freeze: 0,                           // 강한 타격의 짧은 멈춤
    slow: 0,                             // 느린 화면
    endT: 0,                             // 승패 연출이 끝날 때까지
    saveT: 0,                            // 다음 자동 저장까지

    // main.js가 채운다
    renderer: null, hud: null,
    debug: false,
    testing: false,                      // 확인용 주소로 열었는가. 이때는 진행과 해금을 저장하지 않는다
    fixedSeed: null, firstStage: 1
  };

  G.setMode = function (mode) {
    G.mode = mode;
    G.fitScreen(mode);
    if (mode === 'paused') G.resetCommandHint();
    FT.Screens.show(mode === 'paused' ? mode : null);
  };

  const previewSkins = {};
  G.skins = () => G.testing ? previewSkins : FT.Save.skins();
  G.setSkin = function (skin) {
    if (skin !== null && !FT.SKIN_IDS.includes(skin)) return false;
    const hero = G.run.heroId;
    if (G.testing) previewSkins[hero] = skin;
    else if (!FT.Save.saveSkin(hero, skin)) return false;
    G.run.skin = G.battle.def.skin = skin;
    // 같은 전투를 둔 채 얼굴만 바뀌므로 조작 중인 영웅과 부대 카드도 갱신한다.
    G.hud.portrait = null;
    G.hud.setBattle(G.battle);
    return true;
  };

  G.newRun = function (seed) {
    if (seed === null) seed = G.fixedSeed !== null ? G.fixedSeed : (Math.random() * 0xffffffff) >>> 0;
    G.run = new FT.Run(seed, { party: G.party, hero: G.hero, pool: FT.Meta.pool(), stage: G.firstStage });
    if (!G.testing) G.run.jobs = FT.Save.jobs(G.run.heroId);
    else if (FT.Tales.all) for (const id of FT.JOB_IDS) G.run.jobs.levels[id] = FT.JOB_MAX;
    G.loadStage();
  };

  // 현재 스테이지의 전장을 만들어 안내 화면 뒤에 깔아 둔다.
  G.loadStage = function (savedBattle = null) {
    G.run.skin = G.skins()[G.run.heroId] || null;
    // 구버전 전투 기록은 그때의 영웅 무기로 끝까지 재생한다.
    G.battle = G.run.newBattle(savedBattle ? savedBattle.armed === true : undefined);
    G.journal = new FT.Journal(G.battle, savedBattle);
    FT.run = G.run; FT.battle = G.battle; // 콘솔에서 살펴보기 위한 참조
    G.renderer.setBattle(G.battle);
    G.hud.setBattle(G.battle);
    G.releaseKeys();
    G.acc = 0;
  };
})();
