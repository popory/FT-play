// 매 프레임 하는 일: 고정 시간 간격으로 전투를 진행하고, 일어난 일을 소리와 화면에 전한 뒤 그린다.
(function () {
  const G = FT.Game;
  const STEP = FT.CONFIG.step;
  let last = 0, lastFreeze = 0, fps = 60, simMs = 0;

  // 전투 이벤트 중에서 화면 전체에 영향을 주는 것
  function react(e, now) {
    const { hud } = G;
    const stop = sec => { if (now - lastFreeze > 0.3) { G.freeze = sec; lastFreeze = now; } }; // 연달아 멈춰 답답해지지 않게 한다
    if (e.type === 'notice') { if (e.priority || e.reply) hud.toast(e.text, e.priority); else hud.notify(e.text, e.within); }
    else if (e.type === 'capture') hud.notify(e.point.name + (e.team === 'ally' ? ' 확보!' : ' 적군 점령'), FT.CONFIG.notice.news);
    else if (e.type === 'dodge' && G.mode === 'playing' && !matchMedia('(prefers-reduced-motion: reduce)').matches) G.slow = 0.23;
    else if (e.type === 'arrive') hud.notify('적 증원!', FT.CONFIG.notice.news);
    else if (e.type === 'summon') {
      const who = `${FT.UNIT_TYPES[e.unitType].name} ${e.count}명`;
      if (e.jackpot) hud.banner('잭팟!', `지원병 ${who}${e.level > 1 ? `, 레벨 ${e.level}` : ''}`); else hud.notify(`지원병 ${who} 합류!`, FT.CONFIG.notice.news);
    }
    else if (e.type === 'upgrade') {
      const text = `${FT.UNIT_TYPES[e.unitType].name} 업그레이드 ${e.rank}단계`;
      if (e.jackpot) hud.banner('잭팟!', `${text}, 이번 전투 동안`); else hud.notify(`${text}!`, FT.CONFIG.notice.news);
    }
    else if (e.type === 'advance' && e.boss) hud.banner(e.boss.name, e.boss.type.tip, 'boss', e.boss.typeId);
    else if (e.type === 'special') hud.showSpecial(e);
    else if (e.type === 'counter') stop(0.07);
    else if (e.type === 'death' && e.mine) stop(0.05);
    else if (e.type === 'slam' || e.type === 'crash') stop(0.07);
  }

  function fight(real, pace) {
    const { battle } = G, { speed } = FT.Settings;
    G.readKeys();
    G.followTouch();
    G.acc += real * pace;
    const t0 = performance.now();
    while (G.acc >= STEP && battle.status === 'playing') {
      G.journal.step(STEP);
      G.acc -= STEP;
      // 빠른 프레임 도중 시작한 예고도 첫 틱부터 보여 준다.
      if (pace > 1 && battle.telegraphs.length && G.frameSpeed() === 1) G.acc = Math.min(G.acc, STEP * 0.99);
      if (speed > 1 && performance.now() - t0 > FT.CONFIG.speed.budget) G.acc = Math.min(G.acc, STEP * 0.99);
    }
    simMs += (performance.now() - t0 - simMs) * 0.05;
    G.saveT -= real;
    if (battle.status !== 'playing') G.endBattle(); else if (G.saveT <= 0) G.persist();
  }

  function showDebug() {
    const { battle, run } = G;
    document.getElementById('debug').textContent = `FPS ${fps.toFixed(0)}  로직 ${simMs.toFixed(2)}ms  유닛 ${battle.units.length}  화살 ${battle.projectiles.length}  런 시드 ${run.seed}  스테이지 ${run.stage}\n` +
      `적 무리 ${battle.groups.map((g, i) => `${i + 1}:${g.active ? '진군' : g.advanceAt === Infinity ? '경비' : `대기(${Math.max(0, g.advanceAt - battle.time).toFixed(0)}초)`}`).join('  ')}`;
  }

  function frame(now) {
    const elapsed = Math.max(0, (now - last) / 1000);
    const real = Math.min(0.1, elapsed);
    // 배속과 무관하게 화면이 보인 동안만 센다. 탭 복귀 직후의 긴 공백은 빼고 다음 전투에 귀속한다.
    if (!document.hidden && elapsed < 1 && ['result', 'reward', 'camp', 'choose', 'brief'].includes(G.mode)) {
      G.run.planning = (G.run.planning || 0) + elapsed;
    }
    last = now;
    if (real > 0) fps += (1 / real - fps) * 0.05;
    // 배속, 멈춤, 느린 화면은 전투를 진행하는 빠르기만 바꾼다. 한 틱의 계산은 그대로라 결과에는 영향이 없다.
    // 멈춤과 느린 화면은 배속만큼 짧아진다. 승패가 갈린 뒤의 연출은 배속과 상관없이 보여준다.
    const speed = G.frameSpeed();
    const pace = speed * (G.freeze > 0 ? 0 : G.slow > 0 ? 0.35 : 1);
    if (G.mode === 'playing' || G.mode === 'ending') { G.freeze -= real * speed; G.slow -= real * speed; }

    if (G.mode === 'playing') fight(real, pace);
    else if (G.mode === 'ending') {
      G.endT -= real;
      if (G.endT <= 0) G.finishBattle();
    } else if (G.mode === 'loading') G.keepLoading();
    else if (G.mode === 'scene') FT.Scene.tick(real);
    else if (G.roll) G.turnRoll(real);

    const { battle, renderer, hud, mode } = G; // 위에서 전장이나 화면이 바뀌었을 수 있다
    if (!FT.Sound.ready) FT.Sound.prepare();
    for (const e of battle.events) react(e, now / 1000);
    FT.Sound.consume(battle.events, renderer.cam);
    renderer.consume(battle.events);
    battle.events.length = 0;

    // 전장 위의 장면에서는 전투가 멈춰 있어도 병사들이 숨을 쉰다.
    const running = ['playing', 'ending', 'scene'].includes(mode);
    if (!FT.Scene.covers) renderer.draw(mode === 'playing' ? Math.min(1, G.acc / STEP) : 1, running ? real * pace : 0, real, speed);
    hud.tick(real, mode === 'playing');
    if (G.debug) showDebug();
    requestAnimationFrame(frame);
  }

  G.startLoop = function () {
    last = performance.now();
    requestAnimationFrame(frame);
  };
})();
