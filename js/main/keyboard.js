// 키보드 입력. 한글 입력 상태에서도 동작하도록 key가 아니라 code를 쓴다.
(function () {
  const G = FT.Game;
  const held = new Set();
  const MOVE = {
    KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
    KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0]
  };

  // 멈춘 동안에도 통하는 키
  const COMMANDS = {
    KeyP: () => G.togglePause(), Escape: () => G.togglePause(),
    KeyR: () => G.rotate(),
    KeyF: () => G.summon(),
    KeyQ: () => G.cycleTarget(),
    Tab: e => G.cycleControl(e.shiftKey ? -1 : 1)
  };
  for (const [name, o] of Object.entries(FT.ORDERS)) COMMANDS['Digit' + o.key] = COMMANDS['Numpad' + o.key] = () => G.giveOrder(name);
  // 타격 정지나 감속 중에는 화면이 여러 번 그려져도 전투가 한 틱도 진행되지 않을 수 있다.
  let pending = null;
  function currentTap() {
    if (pending && (pending.tick !== G.journal.tick || pending.unit !== G.battle.controlled)) pending = null;
    return pending;
  }
  function remember() {
    return currentTap() || (pending = { tick: G.journal.tick, unit: G.battle.controlled });
  }
  function readDirection(out) {
    let mx = 0, my = 0;
    for (const code of held) if (MOVE[code]) { mx += MOVE[code][0]; my += MOVE[code][1]; }
    out.mx = Math.sign(mx);
    out.my = Math.sign(my);
  }

  // 전투가 진행되는 동안만 통하는 키
  const ACTIONS = {
    KeyE: () => G.journal.skill(),
    KeyC() {
      const tap = remember(), { controlled: u } = G.battle;
      readDirection(tap);
      // 즉시 구르기는 아래의 짧은 입력 처리를 쓰고, 미리 눌러 둔 방향만 대기 시간 동안 보관한다.
      const roll = u.type.roll;
      G.journal.rollAim = roll && u.rollCd > FT.CONFIG.step && u.rollCd <= roll.buffer + FT.CONFIG.step &&
        (tap.mx || tap.my) ? { unit: u, mx: tap.mx, my: tap.my } : null;
      G.journal.roll();
    },
    Space() {
      held.add('Space');
      remember().attack = true;
    }
  };

  G.releaseKeys = () => {
    held.clear(); pending = null;
    // 정지하거나 창을 벗어나면 방향과 함께 아직 실행하지 않은 구르기와 스킬도 취소한다.
    // 이어하기 계산 중에는 창이 바뀌어도 과거의 입력 기록을 건드리지 않는다.
    if (G.mode === 'playing') G.journal.cancelActions();
  };
  G.readKeys = function () {
    const { input, controlled } = G.battle, tap = currentTap();
    readDirection(input);
    // 방향키를 먼저 뗀 경우에만 C를 누른 순간의 방향을 쓴다. 재사용 대기 중에는 이동을 만들지 않는다.
    if (tap && input.roll && !input.mx && !input.my && (tap.mx || tap.my) &&
        controlled.type.roll && !controlled.roll && controlled.rollCd <= FT.CONFIG.step) {
      input.mx = tap.mx;
      input.my = tap.my;
    }
    input.attack = held.has('Space') || !!tap?.attack;
  };

  // 창에서는 버튼의 기본 동작(Enter)을 쓰고, 카드는 숫자 키로도 고른다.
  function menuKey(e) {
    if (e.repeat) return; // 숫자 키를 누르고 있어도 카드를 한 번만 고른다.
    if (G.mode === 'camp' && e.code === 'KeyF') { document.getElementById('pull').click(); return; }
    const n = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
    const card = n && document.querySelector(`.dialog:not([hidden]) [data-key="${n[1]}"]`);
    if (!card) return;
    card.click();
    // 초점이 다른 카드에 남아 있으면 Enter가 선택을 바꿔 버린다. 다 골랐으면 확인 버튼으로 옮긴다.
    const ok = document.getElementById(G.mode === 'brief' ? 'fight' : G.mode === 'reward' ? 'take' : 'go');
    if (!ok.disabled) ok.focus({ preventScroll: true });
  }

  function battleKey(e) {
    const { code } = e;
    if (G.mode === 'paused' && code === 'Space' && e.target.closest('#paused')) return; // 창의 버튼과 체크 상자
    if (MOVE[code] || code === 'Space' || code === 'Tab') e.preventDefault();
    if (e.repeat) return;
    if (COMMANDS[code]) COMMANDS[code](e);
    else if (G.mode === 'playing') {
      if (ACTIONS[code]) ACTIONS[code]();
      else if (MOVE[code]) {
        held.add(code);
        // 두 입력 확인 사이에 키를 떼더라도 마지막으로 누른 방향 조합은 남긴다.
        const tap = {};
        readDirection(tap);
        G.journal.moveTap = tap;
      }
    }
  }

  G.bindKeys = function () {
    // 창이 바뀌어도 누르고 있던 Enter로 새 버튼이나 시드 입력란을 다시 확인하지 않는다.
    window.addEventListener('keydown', e => {
      if (!e.repeat || e.key !== 'Enter') return;
      if (e.target.id === 'seed') e.stopPropagation();
      if (e.target.id === 'seed' || e.target.tagName === 'BUTTON') e.preventDefault();
    }, true);

    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyM' && !e.repeat) G.toggleSound();
      // 소리 크기를 키보드로 맞추는 동안은 방향키를 게임이 가져가지 않는다.
      if (e.target.type === 'range' && /^(Arrow|Page|Home|End)/.test(e.code)) return;
      if (G.mode === 'playing' || G.mode === 'paused') battleKey(e); else menuKey(e);
    });
    window.addEventListener('keyup', e => held.delete(e.code));
    window.addEventListener('blur', G.releaseKeys);
  };
})();
