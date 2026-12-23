// 키보드 입력, 고정 시간 루프, 화면 전환.
(async function () {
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

  const params = new URLSearchParams(location.search);
  const debug = params.get('debug') === '1';
  const fixedSeed = params.has('seed') ? Number(params.get('seed')) >>> 0 : null;
  // 확인용: ?stage=5는 그 스테이지부터, ?unlock=all은 모두 해금한 상태로 시작한다. 이때는 해금 기록을 남기지 않는다.
  const firstStage = FT.clamp(Math.floor(Number(params.get('stage'))) || 1, 1, FT.LAST_STAGE);
  const testing = firstStage > 1 || params.get('unlock') === 'all';
  FT.Meta.load();
  FT.Settings.load();
  if (params.get('unlock') === 'all') FT.Meta.done = FT.UNLOCKS.map(u => u.id);

  const renderer = new FT.Renderer(document.getElementById('view'), document.getElementById('minimap'));
  renderer.debug = debug;
  const debugEl = document.getElementById('debug');
  debugEl.hidden = !debug;
  document.title = FT.GAME_TITLE;
  document.getElementById('title-name').textContent = FT.GAME_TITLE;

  let run, battle, mode; // mode: title | loading | brief | playing | paused | ending | result | reward | camp | choose | over
  let journal;                                   // 이 전투의 입력 기록. 플레이어의 지시는 모두 이것을 거친다
  let saved = null, dropping = false;            // 타이틀에서 이어할 수 있는 판, 그 판을 버리겠냐고 묻는 중인가
  let titleNote = '';
  let endT = 0, saveT = 0;
  let freeze = 0, slow = 0, lastFreeze = 0;      // 강한 타격의 짧은 멈춤과 느린 화면(초)
  let party = 'militia';                         // 타이틀에서 고른 시작 부대
  let picked = [];                               // 고른 보상의 번호
  let plan = { act: 'rest', trainee: null };     // 정비에서 고른 할 일
  let roll = null;                               // 정비에서 돌고 있는 슬롯 { spin, t, shown }
  const held = new Set();

  const hud = new FT.Hud({
    order: giveOrder,
    rotate,
    summon,
    target: n => { battle.orderTarget = n; hud.update(); },
    control: u => { if (mode === 'playing' || mode === 'paused') { journal.control(u); hud.update(); } }
  });
  const showSettings = FT.Screens.settings(change => { FT.Settings.set(change); applySettings(); });
  function applySettings() {
    FT.Sound.applyVolume();
    renderer.shaky = FT.Settings.shake;
    showSettings();
  }
  applySettings();
  FT.Screens.setupTitle();
  const seedBox = document.getElementById('seed');
  if (fixedSeed !== null) seedBox.value = fixedSeed;
  seedBox.oninput = () => { seedBox.value = seedBox.value.replace(/\D/g, ''); };
  // 화면이 바뀌며 초점이 옮겨 가므로, 막지 않으면 같은 Enter가 다음 버튼까지 누른다.
  seedBox.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); BUTTONS.start(); persist(); } };

  const BUTTONS = {
    start() {
      if (mode !== 'title') return;
      if (saved && !dropping) { dropping = true; showTitle(); document.getElementById('start').focus(); return; }
      saved = null;
      newRun(seedBox.value === '' ? null : Number(seedBox.value) >>> 0);
      enterBrief();
    },
    continue() {
      if (mode !== 'title' || !saved) return;
      try { resumeRun(saved); } catch (e) { // 저장이 손상됐으면 버리고 처음 화면에 머문다
        console.error(e);
        FT.Save.clear();
        newRun(null);
        enterTitle('저장한 판을 불러오지 못했습니다. 새로 시작해 주세요.');
      }
    },
    fight() { if (mode === 'brief') startBattle(); },
    next() { if (mode === 'result') { picked = []; mode = 'reward'; FT.Screens.reward(run, picked); } },
    take() {
      if (mode !== 'reward' || picked.length < run.reward.picks) return;
      run.take(picked);
      plan = { act: 'rest', trainee: null };
      mode = 'camp';
      showCamp();
    },
    'act-rest'() { planNight('rest'); },
    'act-train'() { planNight('train'); },
    leave() {
      if (mode !== 'camp' || (plan.act === 'train' && !plan.trainee)) return;
      roll = null;
      run.leaveCamp(plan.trainee);
      loadStage();
      enterNext();
    },
    go() { if (mode === 'choose') startBattle(); },
    again() { if (mode === 'over') { newRun(null); enterTitle(); } },
    pause: togglePause,
    resume: togglePause,
    'leave-battle'() { if (mode === 'paused') { persist(); newRun(null); enterTitle(); } }
  };
  // 버튼을 누를 때마다 진행을 저장한다. 어느 화면에서 창을 닫아도 그 화면부터 이어진다.
  for (const [id, fn] of Object.entries(BUTTONS)) document.getElementById(id).onclick = () => { fn(); persist(); };
  function planNight(act) {
    if (mode !== 'camp') return;
    plan = { act, trainee: null };
    showCamp();
  }
  const showCamp = () => FT.Screens.camp(run, plan, roll && roll.spin);

  // 정비의 슬롯. 결과는 돌리는 순간 정해져 저장되고, 화면은 릴이 멈출 때 보여준다.
  function turnRoll(dt) {
    roll.t += dt;
    const done = FT.Screens.reels.draw(roll.t);
    while (roll.shown < 3 && roll.t >= roll.spin.stops[roll.shown]) { roll.shown++; FT.Sound.play('reel'); }
    if (done) endRoll();
  }
  function endRoll() {
    const { spin } = roll;
    roll = null;
    FT.Screens.reels.draw(99);
    FT.Sound.play(spin.count === 3 ? 'jackpot' : 'join');
    showCamp();
    const man = [...document.querySelectorAll('#camp .joined')].pop();
    if (man) man.scrollIntoView({ block: 'nearest' });
  }

  // 카드와 목록의 버튼. 화면을 다시 그려도 되도록 문서에서 한 번에 받는다.
  const ACTS = {
    party(id) { party = id; newRun(run.seed); showTitle(); },
    pick(i) {
      i = Number(i);
      if (picked.includes(i)) picked = picked.filter(k => k !== i);
      else picked = [...picked, i].slice(-run.reward.picks); // 다 골랐으면 먼저 고른 것을 바꾼다
      FT.Screens.reward(run, picked);
    },
    move(i) { run.move(run.party[i]); showCamp(); },
    train(i) { plan.trainee = plan.trainee === run.party[i] ? null : run.party[i]; showCamp(); },
    hire(i) { if (run.hire(Number(i))) FT.Sound.play('coin'); showCamp(); },
    pull() {
      if (roll) { endRoll(); return; } // 도는 중에 다시 누르면 바로 결과를 본다
      const spin = run.pull();
      if (!spin) {
        document.getElementById('pull-text').textContent = run.room > 0 ? `금화가 ${run.pullCost - run.gold} 모자랍니다.` : '부대가 가득 차서 뽑을 수 없습니다.';
        return;
      }
      roll = { spin, t: 0, shown: 0 };
      FT.Sound.play('coin');
      FT.Sound.play('roll');
      showCamp();
    },
    stage(i) { run.choose(Number(i)); loadStage(); FT.Screens.choose(run); } // 고른 전장이 뒤에 비친다
  };
  const WHERE = { party: 'title', pick: 'reward', move: 'camp', train: 'camp', hire: 'camp', pull: 'camp', stage: 'choose' };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled || WHERE[b.dataset.act] !== mode) return;
    ACTS[b.dataset.act](b.dataset.arg);
    persist();
  });
  // 창의 버튼 소리. 전투 중의 버튼은 명령 소리가 따로 난다.
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b && !b.disabled && !b.closest('#hud')) FT.Sound.play(b.id === 'take' ? 'gain' : 'click');
  }, true);
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => FT.Sound.unlock(), true);

  function newRun(seed) {
    if (seed === null) seed = fixedSeed !== null ? fixedSeed : (Math.random() * 0xffffffff) >>> 0;
    run = new FT.Run(seed, { party, pool: FT.Meta.pool(), stage: firstStage });
    loadStage();
  }
  function enterTitle(note = '') {
    mode = 'title';
    titleNote = note;
    dropping = false;
    saved = testing ? null : FT.Save.read();
    hud.clearBanner();
    showTitle();
  }
  function showTitle() {
    FT.Screens.title(FT.Meta, party, saved, dropping, titleNote || (FT.Meta.saved ? '' : '이 브라우저에서는 저장할 수 없어, 창을 닫으면 진행이 사라집니다.'));
  }

  // ── 저장과 이어하기 ──
  function persist() {
    saveT = 2;
    if (testing || mode === 'title' || mode === 'over' || mode === 'loading') return;
    const fighting = mode === 'playing' || mode === 'paused' || mode === 'ending';
    if (!FT.Save.write(run, fighting ? journal : null)) FT.Meta.saved = false;
  }
  function resumeRun(s) {
    run = s.run;
    saved = null;
    picked = [];
    plan = { act: 'rest', trainee: null };
    roll = null;
    loadStage(s.battle);
    if (s.battle) { mode = 'loading'; FT.Screens.show('loading'); }
    else if (run.phase === 'reward') { mode = 'reward'; FT.Screens.reward(run, picked); }
    else if (run.phase === 'camp') { mode = 'camp'; showCamp(); }
    else enterNext();
  }
  // 저장한 시점까지 전투를 다시 계산한다. 화면이 굳지 않게 프레임마다 조금씩 한다.
  function keepLoading() {
    const until = performance.now() + 24;
    const done = journal.replay(() => performance.now() < until);
    document.getElementById('loading-text').textContent = `${Math.floor(journal.progress * 100)}%`;
    if (!done) return;
    if (!journal.intact) { // 게임 수치가 바뀌었으면 결과가 달라지므로 이 전투만 처음부터 한다
      loadStage();
      enterBrief('저장한 뒤에 게임이 업데이트되어, 이 전투만 처음부터 다시 시작합니다.');
      return;
    }
    battle.orderTarget = journal.saved.target;
    renderer.setBattle(battle, journal.deaths);
    hud.update();
    if (battle.status === 'playing') setMode('paused'); else endBattle();
  }

  // 현재 스테이지의 전장을 만들어 안내 화면 뒤에 깔아 둔다.
  function loadStage(savedBattle = null) {
    battle = run.newBattle();
    journal = new FT.Journal(battle, savedBattle);
    FT.run = run; FT.battle = battle; // 콘솔에서 살펴보기 위한 참조
    renderer.setBattle(battle);
    hud.setBattle(battle);
    held.clear();
    acc = 0;
  }
  function setMode(m) {
    mode = m;
    FT.Screens.show(m === 'paused' ? m : null);
  }
  function enterBrief(note) { mode = 'brief'; FT.Screens.brief(run, battle, note); }
  function enterNext() { if (run.options.length === 1) enterBrief(); else { mode = 'choose'; FT.Screens.choose(run); } }
  function startBattle() {
    setMode('playing');
    freeze = slow = 0;
    const boss = battle.def.boss && battle.targets[0];
    hud.banner(boss ? `스테이지 ${run.stage} 보스전` : `스테이지 ${run.stage}`, `${boss ? boss.name : FT.GOALS[battle.goal.kind].name}, ${FT.MAP_KINDS[battle.def.mapKind].name}`);
  }
  function endBattle() {
    const won = battle.status === 'won';
    setMode('ending');
    hud.banner(won ? '승리' : '패배', '', won ? 'stay' : 'stay lost');
    hud.update();
    endT = 1.9;
    slow = 0.7;
    persist();
  }
  function finishBattle() {
    const record = run.finish(battle);
    hud.clearBanner();
    if (run.status === 'active') { mode = 'result'; FT.Screens.result(run, record, battle); persist(); return; }
    mode = 'over';
    if (!testing) FT.Save.clear();
    const fresh = testing ? [] : FT.Meta.record(run);
    FT.Screens.over(run, battle, fresh);
    if (fresh.length) FT.Sound.play('gain');
  }
  function togglePause() {
    if (mode === 'playing') { held.clear(); setMode('paused'); persist(); }
    else if (mode === 'paused') { if (document.activeElement) document.activeElement.blur(); setMode('playing'); }
  }
  function toggleSound() {
    FT.Settings.set(FT.Settings.volume ? { muted: !FT.Settings.muted } : { muted: false, volume: 0.6 });
    applySettings();
    hud.toast(FT.Settings.muted ? '소리 끔' : '소리 켬');
  }
  function giveOrder(name) {
    if (mode !== 'playing' && mode !== 'paused') return;
    journal.order(name);
    const who = battle.orderTarget === 0 ? '전군' : `${battle.orderTarget}군`;
    hud.toast(`${who} ${FT.ORDERS[name].name}!`);
    hud.update();
  }

  function rotate() {
    if (mode !== 'playing' && mode !== 'paused') return;
    const r = journal.rotate();
    hud.toast(!r ? '교대할 부대가 없습니다' : r.swapped ? `${r.out}군 후퇴, ${r.next}군 투입!` : `${r.out}군 후퇴, ${r.next}군이 막는다!`);
    hud.update();
  }

  function summon() {
    if (mode !== 'playing' && mode !== 'paused') return;
    const s = battle.slot;
    if (journal.summon()) persist(); // 바로 저장해, 창을 닫았다가 다시 돌리는 일이 없게 한다
    else if (!s.faces.length) hud.toast('부를 병사가 없습니다');
    else if (!s.spin || s.spin.done) hud.toast(`${battle.summonCost - s.charge}명을 더 쓰러뜨리면 부를 수 있습니다`);
    hud.update();
  }

  // 한글 입력 상태에서도 동작하도록 key가 아니라 code를 쓴다.
  const ORDER_KEYS = {};
  Object.entries(FT.ORDERS).forEach(([name, o]) => { ORDER_KEYS['Digit' + o.key] = ORDER_KEYS['Numpad' + o.key] = name; });
  const MOVE = {
    KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
    KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0]
  };

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyM' && !e.repeat) toggleSound();
    // 소리 크기를 키보드로 맞추는 동안은 방향키를 게임이 가져가지 않는다.
    if (e.target.type === 'range' && /^(Arrow|Page|Home|End)/.test(e.code)) return;
    const active = mode === 'playing' || mode === 'paused';
    if (!active) { // 창에서는 버튼의 기본 동작(Enter)을 쓰고, 카드는 숫자 키로도 고른다.
      if (mode === 'camp' && e.code === 'KeyF' && !e.repeat) { document.getElementById('pull').click(); return; }
      const n = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
      const card = n && document.querySelector(`.dialog:not([hidden]) [data-key="${n[1]}"]`);
      if (card) {
        card.click();
        // 초점이 다른 카드에 남아 있으면 Enter가 선택을 바꿔 버린다. 다 골랐으면 확인 버튼으로 옮긴다.
        const ok = document.getElementById(mode === 'reward' ? 'take' : 'go');
        if (!ok.disabled) ok.focus({ preventScroll: true });
      }
      return;
    }
    const code = e.code;
    if (mode === 'paused' && code === 'Space' && e.target.closest('#paused')) return; // 창의 버튼과 체크 상자
    if (MOVE[code] || code === 'Space' || code === 'Tab') e.preventDefault();
    if (e.repeat) return;
    if (code === 'KeyP' || code === 'Escape') togglePause();
    else if (code === 'KeyR') rotate();
    else if (code === 'KeyF') summon();
    else if (code === 'KeyQ') { battle.cycleOrderTarget(); hud.update(); }
    else if (code === 'Tab') { journal.cycleControl(e.shiftKey ? -1 : 1); hud.update(); }
    else if (ORDER_KEYS[code]) giveOrder(ORDER_KEYS[code]);
    else if (mode === 'playing') {
      if (code === 'KeyE') journal.skill();
      else if (code === 'KeyC') journal.roll();
      else held.add(code);
    }
  });
  window.addEventListener('keyup', e => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'playing') togglePause(); });
  window.addEventListener('pagehide', persist);

  function readInput() {
    let mx = 0, my = 0;
    for (const code of held) if (MOVE[code]) { mx += MOVE[code][0]; my += MOVE[code][1]; }
    battle.input.mx = Math.sign(mx);
    battle.input.my = Math.sign(my);
    battle.input.attack = held.has('Space');
  }

  const STEP = FT.CONFIG.step;
  let last = performance.now(), acc = 0, fps = 60, simMs = 0;

  // 전투 이벤트 중에서 화면 전체에 영향을 주는 것
  function react(e, now) {
    const stop = sec => { if (now - lastFreeze > 0.3) { freeze = sec; lastFreeze = now; } }; // 연달아 멈춰 답답해지지 않게 한다
    if (e.type === 'arrive') hud.toast('적 증원!');
    else if (e.type === 'summon') {
      const who = `${FT.UNIT_TYPES[e.unitType].name} ${e.count}명`;
      if (e.count === 3) hud.banner('잭팟!', `지원병 ${who}${e.level > 1 ? `, 레벨 ${e.level}` : ''}`); else hud.toast(`지원병 ${who} 합류!`);
    }
    else if (e.type === 'advance' && e.boss) hud.banner(e.boss.name, e.boss.type.tip, 'boss', e.boss.typeId);
    else if (e.type === 'counter') stop(0.07);
    else if (e.type === 'death' && e.mine) stop(0.05);
    else if (e.type === 'slam' || e.type === 'crash') stop(0.07);
  }

  function frame(now) {
    const real = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (real > 0) fps += (1 / real - fps) * 0.05;
    // 멈춤과 느린 화면은 전투를 진행하는 속도만 바꾼다. 한 틱의 계산은 그대로라 결과에는 영향이 없다.
    const pace = freeze > 0 ? 0 : slow > 0 ? 0.35 : 1;
    if (mode === 'playing' || mode === 'ending') { freeze -= real; slow -= real; }

    if (mode === 'playing') {
      readInput();
      acc += real * pace;
      const t0 = performance.now();
      while (acc >= STEP && battle.status === 'playing') {
        journal.step(STEP);
        acc -= STEP;
      }
      simMs += (performance.now() - t0 - simMs) * 0.05;
      saveT -= real;
      if (battle.status !== 'playing') endBattle(); else if (saveT <= 0) persist();
    } else if (mode === 'ending') {
      endT -= real;
      if (endT <= 0) finishBattle();
    } else if (mode === 'loading') keepLoading();
    else if (roll) turnRoll(real);
    if (!FT.Sound.ready) FT.Sound.prepare();
    for (const e of battle.events) react(e, now / 1000);
    FT.Sound.consume(battle.events, renderer.cam);
    renderer.consume(battle.events);
    battle.events.length = 0;

    const running = mode === 'playing' || mode === 'ending';
    renderer.draw(mode === 'playing' ? Math.min(1, acc / STEP) : 1, running ? real * pace : 0, real);
    hud.tick(real);
    if (debug) {
      debugEl.textContent = `FPS ${fps.toFixed(0)}  로직 ${simMs.toFixed(2)}ms  유닛 ${battle.units.length}  화살 ${battle.projectiles.length}  런 시드 ${run.seed}  스테이지 ${run.stage}\n` +
        `적 무리 ${battle.groups.map((g, i) => `${i + 1}:${g.active ? '진군' : g.advanceAt === Infinity ? '경비' : `대기(${Math.max(0, g.advanceAt - battle.time).toFixed(0)}초)`}`).join('  ')}`;
    }
    requestAnimationFrame(frame);
  }

  newRun(null);
  enterTitle();
  requestAnimationFrame(frame);
})();
