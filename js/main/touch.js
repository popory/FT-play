// 화면 터치 입력. 전장을 누른 채 끌면 그쪽 방향키를, 공격·구르기·스킬 버튼은 그 키를 누른 것으로 키보드(keyboard.js)에 넘긴다.
// 전투는 방향키의 8방향으로만 입력을 기록하므로 끈 방향도 8방향으로 맞춘다. 저장과 이어하기는 키보드로 할 때와 같다.
(function () {
  const G = FT.Game;
  const T = FT.CONFIG.touch;
  const EIGHTH = Math.PI / 4;
  const [R, D, L, U] = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
  const WAYS = [[R], [R, D], [D], [D, L], [L], [L, U], [U], [U, R]]; // 오른쪽부터 시계 방향

  const fingers = new Map(); // 화면에 닿은 손가락과 그 손가락이 누른 버튼
  let thumb = null;          // 이동하는 손가락 { id, x, y, way }. x, y는 스틱의 중심이고 way가 -1이면 아직 끌지 않았다
  let moved = false;         // 끌어서 움직여 본 적이 있는가
  let echo = null;           // 방금 대신 눌러 준 버튼

  function steer(way) {
    if (way === thumb.way) return;
    const before = WAYS[thumb.way] || [], now = WAYS[way] || [];
    thumb.way = way;
    for (const code of before) if (!now.includes(code)) G.releaseKey(code);
    for (const code of now) if (!before.includes(code)) G.pressKey(code);
  }

  function drag(e) {
    let dx = e.clientX - thumb.x, dy = e.clientY - thumb.y;
    const dist = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
    if (dist > T.radius) { // 멀리 끌면 중심이 따라온다. 그래야 조금만 되돌려도 반대로 간다
      dx *= T.radius / dist; dy *= T.radius / dist;
      thumb.x = e.clientX - dx; thumb.y = e.clientY - dy;
    }
    // 두 방향의 경계에서 떨리지 않도록, 가던 방향은 조금 더 벗어나야 바뀐다.
    const keep = thumb.way >= 0 && Math.abs(FT.angleDiff(angle, thumb.way * EIGHTH)) < EIGHTH / 2 + T.sway * Math.PI / 180;
    steer(dist < T.dead ? -1 : keep ? thumb.way : (Math.round(angle / EIGHTH) + 8) % 8);
    if (thumb.way >= 0) moved = true;
    G.hud.showStick(thumb, dx, dy);
  }

  function drop() {
    if (!thumb) return;
    steer(-1);
    thumb = null;
    G.hud.showStick(null);
  }

  // 정지하거나 창을 벗어나면 대고 있던 손가락을 모두 잊는다. 다시 움직이려면 손을 뗐다가 댄다.
  G.releaseTouch = function () {
    drop();
    for (const f of fingers.values()) f.code = f.button = null;
  };

  function down(e) {
    if (e.pointerType === 'mouse') return;
    G.hud.useTouch(true);
    echo = null;
    // 첫 손가락인데 남은 기록이 있으면, 떼었다는 신호를 받지 못한 것이다.
    if (e.isPrimary && fingers.size) {
      for (const f of fingers.values()) if (f.code) G.releaseKey(f.code);
      drop();
      fingers.clear();
    }
    fingers.set(e.pointerId, { button: e.target.closest('#hud button:not([data-press])'), code: null, shared: false });
    if (fingers.size > 1) for (const f of fingers.values()) f.shared = true;
    if (G.mode === 'playing' && !thumb && e.target.id === 'view') {
      thumb = { id: e.pointerId, x: e.clientX, y: e.clientY, way: -1 };
      G.hud.showStick(thumb, 0, 0);
    }
  }

  function up(e) {
    if (thumb && thumb.id === e.pointerId) {
      if (e.type === 'pointerup' && thumb.way < 0 && !moved && G.mode === 'playing') G.hud.toast('누른 채 끌면 그쪽으로 움직입니다');
      drop();
    }
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    if (f.code) G.releaseKey(f.code);
    // 다른 손가락이 닿아 있으면 브라우저가 click을 보내지 않는다. 버튼 위에서 뗐으면 대신 눌러 준다.
    if (e.type !== 'pointerup' || !f.shared || !f.button) return;
    const r = f.button.getBoundingClientRect(), near = 8;
    if (e.clientX < r.left - near || e.clientX > r.right + near || e.clientY < r.top - near || e.clientY > r.bottom + near) return;
    f.button.click();
    echo = { button: f.button, t: e.timeStamp };
  }

  G.bindTouch = function () {
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointermove', e => { if (thumb && thumb.id === e.pointerId) drag(e); });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    // 대신 눌러 준 뒤에 브라우저도 click을 보내면 한 번만 받는다.
    window.addEventListener('click', e => {
      if (!e.isTrusted || !echo || !echo.button.contains(e.target) || e.timeStamp - echo.t > 700) return;
      echo = null;
      e.stopImmediatePropagation();
      e.preventDefault();
    }, true);
    // 길게 눌러도 메뉴가 뜨지 않게 한다. 마우스 오른쪽 버튼은 그대로 둔다.
    window.addEventListener('contextmenu', e => { if (fingers.size && e.target.closest('#view, #hud')) e.preventDefault(); });
    window.addEventListener('keydown', () => { if (G.mode === 'playing' && !fingers.size) G.hud.useTouch(false); });

    // 공격은 누르고 있는 동안 이어지고, 구르기와 스킬은 닿는 순간 나간다.
    for (const button of document.querySelectorAll('[data-press]')) {
      const code = button.dataset.press;
      button.addEventListener('pointerdown', e => {
        if (e.button) return;
        const f = fingers.get(e.pointerId);
        if (f) f.code = code;
        G.pressKey(code);
        if (!f) window.addEventListener('pointerup', () => G.releaseKey(code), { once: true }); // 마우스
      });
      // 화면 읽기 도구나 키보드로 누른 것
      button.addEventListener('click', e => { if (!e.detail) { G.pressKey(code); G.releaseKey(code); } });
    }
    G.hud.useTouch(matchMedia('(pointer: coarse)').matches);
  };
})();
