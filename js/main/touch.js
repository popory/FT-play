// 마우스 왼쪽 클릭은 목적지만 정한다. 터치로는 적을 눌러 쫓아가거나 두 번 눌러 구를 수도 있다.
// 누른 채 있거나 끌면 손가락을 계속 따라간다. 걷고 싸우는 규칙은 sim/battle/walk.js에 있고, 여기서는 지시를 기록(journal.js)에 남긴다.
(function () {
  const G = FT.Game;
  const T = FT.CONFIG.touch;
  const clock = () => performance.now() / 1000;
  // 느린 기기에서는 늦게 전해지므로, 누른 간격은 실제로 손이 닿은 시각으로 잰다.
  const timeOf = e => e.isTrusted ? e.timeStamp / 1000 : clock();

  const fingers = new Map(); // 화면에 닿은 손가락과 그 손가락이 누른 버튼
  let lead = null;           // 이동을 정하는 손가락 { id, x, y, t, dragged, sent }. sent는 마지막으로 목적지를 고친 시각이다
  let tap = null;            // 방금 전장을 누른 것 { x, y, t }. 이어서 또 누르면 구른다
  let echo = null;           // 방금 대신 눌러 준 버튼

  const apart = (a, e) => Math.hypot(e.clientX - a.x, e.clientY - a.y);

  // 누른 곳에 가장 가까운 적. 몸을 누르면 되고, 손가락이 굵으므로 조금 빗나가도 받는다.
  function foeAt(p, margin) {
    let best = null, bestD = margin;
    for (const e of G.battle.units) {
      if (e.dead || e.hidden || e.team === 'ally') continue;
      const s = e.type.scale || 1, top = e.y - 34 * s, bottom = e.y + 6;
      const d = Math.hypot(Math.max(0, Math.abs(p.x - e.x) - 9 * s), Math.max(0, top - p.y, p.y - bottom));
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function press(e) {
    const now = timeOf(e), p = G.renderer.toField(e.clientX, e.clientY), foe = foeAt(p, T.pick * p.scale);
    const twice = tap && now - tap.t < T.twice && apart(tap, e) < T.near;
    lead = { id: e.pointerId, x: e.clientX, y: e.clientY, t: now, dragged: false, sent: now };
    if (foe) G.journal.chase(foe); else G.journal.walk(p.x, p.y);
    if (twice && G.battle.controlled.type.roll) G.journal.roll();
    tap = twice ? null : { x: e.clientX, y: e.clientY, t: now }; // 연달아 눌러도 두 번마다 한 번만 구른다
  }

  function drag(e) {
    if (!lead.dragged && apart(lead, e) < T.drag) return;
    lead.dragged = true;
    lead.x = e.clientX; lead.y = e.clientY;
    tap = null;
  }

  // 누르고 있는 동안에는 화면이 움직인 만큼 목적지도 옮긴다. 적을 누르고 있으면 끌기 전까지 그 적을 쫓는다.
  G.followTouch = function () {
    const now = clock(), { walk } = G.battle;
    if (!lead || now - lead.sent < T.follow || !lead.dragged && (now - lead.t < T.hold || walk && walk.foe)) return;
    lead.sent = now;
    const p = G.renderer.toField(lead.x, lead.y);
    if (!walk || walk.foe || Math.hypot(p.x - walk.x, p.y - walk.y) > T.arrive) G.journal.walk(p.x, p.y);
  };

  // 정지하거나 창을 벗어나면 대고 있던 손가락을 모두 잊는다. 이미 누른 곳까지는 이어서 간다.
  G.releaseTouch = function () {
    lead = tap = null;
    for (const f of fingers.values()) f.button = null;
  };

  // 터치로 하면 공격과 스킬을 스스로 쓰고, 키보드를 누르면 원래대로 돌아간다. 전투를 시작하거나 이어할 때도 맞춘다.
  G.applyTouch = function (on = G.hud.touching) {
    G.hud.useTouch(on);
    if (G.mode === 'playing') G.journal.guide(on);
  };

  function down(e) {
    if (e.pointerType === 'mouse') {
      if (e.button !== 0 || e.target.id !== 'view' || G.mode !== 'playing' || fingers.size) return;
      // 클릭한 순간의 전장 좌표만 기록한다. 커서를 옮겨도 목적지는 따라가지 않는다.
      tap = null;
      G.applyTouch(false);
      const p = G.renderer.toField(e.clientX, e.clientY);
      G.journal.walk(p.x, p.y);
      return;
    }
    G.applyTouch(true);
    echo = null;
    // 첫 손가락인데 남은 기록이 있으면, 떼었다는 신호를 받지 못한 것이다.
    if (e.isPrimary && fingers.size) { lead = null; fingers.clear(); }
    fingers.set(e.pointerId, { button: e.target.closest('#hud button'), shared: false });
    if (fingers.size > 1) for (const f of fingers.values()) f.shared = true;
    if (G.mode === 'playing' && !lead && e.target.id === 'view') press(e);
  }

  function up(e) {
    if (lead && lead.id === e.pointerId) {
      lead = null;
      // 떼지 않았는데 끊긴 것은 휴대폰의 다른 동작이었다는 뜻이므로 그 자리에 선다.
      if (e.type === 'pointercancel' && G.mode === 'playing') { tap = null; G.journal.walk(G.battle.controlled.x, G.battle.controlled.y); }
    }
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    // 다른 손가락이 닿아 있으면 브라우저가 click을 보내지 않는다. 버튼 위에서 뗐으면 대신 눌러 준다.
    if (e.type !== 'pointerup' || !f.shared || !f.button) return;
    const r = f.button.getBoundingClientRect(), near = 8;
    if (e.clientX < r.left - near || e.clientX > r.right + near || e.clientY < r.top - near || e.clientY > r.bottom + near) return;
    f.button.click();
    echo = { button: f.button, t: e.timeStamp };
  }

  // 전투 중에는 확대할 수 없으므로, 앞 화면에서 확대해 둔 것을 원래 크기로 되돌린다. 그러지 않으면 전장의 일부만 보인다.
  const viewport = document.querySelector('meta[name="viewport"]'), free = viewport.content;
  G.fitScreen = mode => { viewport.content = mode === 'playing' ? `${free}, maximum-scale=1` : free; };

  G.bindTouch = function () {
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointermove', e => { if (lead && lead.id === e.pointerId) drag(e); });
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
    window.addEventListener('keydown', () => { if (G.mode === 'playing' && !fingers.size) G.applyTouch(false); }, true);
    G.hud.useTouch(matchMedia('(pointer: coarse)').matches);
  };
})();
