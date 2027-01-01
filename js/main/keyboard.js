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
    KeyT: e => G.changeSpeed(e.shiftKey ? -1 : 1),
    KeyH: () => G.controlUnit(G.battle.hero),
    Tab: e => G.cycleControl(e.shiftKey ? -1 : 1)
  };
  for (const [name, o] of Object.entries(FT.ORDERS)) COMMANDS['Digit' + o.key] = COMMANDS['Numpad' + o.key] = () => G.giveOrder(name);

  function readDirection(out) {
    let mx = 0, my = 0;
    for (const code of held) if (MOVE[code]) { mx += MOVE[code][0]; my += MOVE[code][1]; }
    out.mx = Math.sign(mx);
    out.my = Math.sign(my);
  }

  // 전투가 진행되는 동안만 통하는 키
  const ACTIONS = {
    KeyV: () => G.journal.special(),
    KeyX: () => G.journal.job(),
    KeyE: () => G.journal.skill(),
    KeyC() {
      const { controlled: u } = G.battle;
      // 낙석으로 입력 직후 기절할 수도 있다. 실제로 구를 때까지 C를 누른 방향을 남긴다.
      const aim = { unit: u };
      readDirection(aim);
      // 이동을 계산하기 전에 방향키를 뗐다면 아직 쓰지 않은 한 틱의 방향으로 구른다.
      if (!aim.mx && !aim.my && G.journal.moveTap) Object.assign(aim, G.journal.moveTap);
      G.journal.rollAim = u.type.roll && (aim.mx || aim.my) ? aim : null;
      G.journal.roll();
    },
    Space() {
      held.add('Space');
      G.journal.attackTap = true;
    }
  };

  G.releaseKeys = () => {
    held.clear();
    G.releaseTouch();
    // 정지하거나 창을 벗어나면 방향과 함께 아직 실행하지 않은 구르기와 스킬도 취소한다.
    // 이어하기 계산 중에는 창이 바뀌어도 과거의 입력 기록을 건드리지 않는다.
    if (G.mode === 'playing') G.journal.cancelActions();
  };
  G.readKeys = function () {
    const { input } = G.battle;
    readDirection(input);
    input.attack = held.has('Space');
  };

  // 창에서는 버튼의 기본 동작(Enter)을 쓰고, 카드는 숫자 키로도 고른다.
  function menuKey(e) {
    if (document.querySelector('dialog[open]')) return;
    if (e.repeat) return; // 숫자 키를 누르고 있어도 카드를 한 번만 고른다.
    if (G.mode === 'camp' && e.code === 'KeyF') { FT.Screens.station('market'); document.getElementById('pull').click(); return; }
    const n = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
    if (!n) return;
    const selector = `.dialog:not([hidden]) [data-key="${n[1]}"]`;
    const card = document.querySelector(selector);
    if (!card) return;
    card.click();
    // 고른 뒤 카드 목록을 다시 그리므로 새 카드에서 위치와 초점을 찾는다.
    const shown = document.querySelector(selector);
    if (!shown) return;
    const body = shown.closest('.sheet-body');
    const height = body?.clientHeight || window.innerHeight;
    shown.scrollIntoView({ block: shown.offsetHeight > height ? 'start' : 'nearest', inline: 'nearest' });
    // 더 골라야 하면 방금 누른 카드에, 다 골랐으면 확인 버튼에 초점을 둔다.
    const ok = document.getElementById(G.mode === 'brief' ? 'fight' : G.mode === 'reward' ? 'take' : 'go');
    (ok.disabled ? shown : ok).focus({ preventScroll: true });
  }

  function battleKey(e) {
    const { code } = e;
    if (G.mode === 'paused') {
      const menu = document.getElementById('paused');
      if (code === 'F6') {
        e.preventDefault();
        if (menu.contains(document.activeElement)) document.activeElement.blur();
        else document.getElementById('resume').focus();
        return;
      }
      if (code === 'Tab' && menu.contains(document.activeElement)) {
        e.preventDefault();
        const items = [...menu.querySelectorAll('button, input, select')].filter(el => !el.disabled && el.offsetWidth);
        const i = items.indexOf(document.activeElement);
        items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
        return;
      }
    }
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
        // 구르기 예약 중에 새로 누른 방향은 실행 전에 키를 떼도 남긴다.
        const { controlled: u, input } = G.battle;
        if (input.roll && u.type.roll && (tap.mx || tap.my)) G.journal.rollAim = { unit: u, ...tap };
      }
    }
  }

  G.bindKeys = function () {
    // 창이 바뀌어도 누르고 있던 Enter로 새 버튼이나 시드 입력란을 다시 확인하지 않는다.
    window.addEventListener('keydown', e => {
      if (!e.repeat) return;
      // 연속 공격 중 결과 창이 열리면 반복 입력이 새 버튼을 누른 상태로 만들지 않게 한다.
      if (e.code === 'Space' && e.target.tagName === 'BUTTON') e.preventDefault();
      if (e.key !== 'Enter') return;
      if (e.target.id === 'seed') e.stopPropagation();
      if (e.target.id === 'seed' || e.target.tagName === 'BUTTON') e.preventDefault();
    }, true);

    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyM' && !e.repeat) G.toggleSound();
      // 소리 크기를 키보드로 맞추는 동안은 방향키를 게임이 가져가지 않는다.
      if (e.target.type === 'range' && /^(Arrow|Page|Home|End)/.test(e.code)) return;
      if (G.mode === 'playing' || G.mode === 'paused') battleKey(e); else if (G.mode === 'scene') FT.Scene.key(e); else menuKey(e);
    });
    window.addEventListener('keyup', e => held.delete(e.code));
    window.addEventListener('blur', G.releaseKeys);
  };
})();
