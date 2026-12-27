// 전투 중에 내리는 지시: 명령, 교대, 소환, 조작할 병사 바꾸기. 멈춘 동안에도 내릴 수 있다.
(function () {
  const G = FT.Game;
  const active = () => G.mode === 'playing' || G.mode === 'paused';

  // 정지 창이 전장 알림을 가리므로 기존 안내 줄에서 마지막 지시를 확인한다.
  const hint = document.querySelector('#paused > span');
  const help = hint.textContent;
  hint.setAttribute('role', 'status');
  G.resetCommandHint = () => {
    hint.style.minHeight = '';
    hint.textContent = help;
  };

  function report(text) {
    if (G.mode !== 'paused') return G.hud.toast(text);
    // 좁은 화면에서 두 줄 안내가 한 줄로 줄어도 계속 버튼이 움직이지 않게 한다.
    if (!hint.style.minHeight) hint.style.minHeight = hint.getBoundingClientRect().height + 'px';
    hint.textContent = text;
  }

  const targetName = () => G.battle.orderTarget ? `${G.battle.orderTarget}군` : '전군';

  // 일시정지 중에는 주기 저장도 멈추므로 새 지시를 반영한 시점에 저장한다.
  function updateCommand(message) {
    G.hud.update();
    if (G.mode === 'paused') {
      if (message) report(message);
      G.persist();
    }
  }

  // 명령은 즉시 바뀌지만 돌격 강화와 후퇴 엄호는 부대마다 재사용 시점이 다르다.
  function orderReport(name) {
    const title = `${targetName()} ${FT.ORDERS[name].name}!`;
    if (name !== 'charge' && name !== 'retreat') return title;
    const b = G.battle, rush = name === 'charge';
    const effect = rush ? '강화' : '엄호';
    const status = squad => {
      if (!b.allies.some(u => u.squad === squad && !u.dead && u !== b.controlled)) return '대상 없음';
      const order = b.orders[squad];
      const left = (rush ? order.rushUntil : order.coverUntil) - b.time;
      if (left > 0) return `${effect} 중`;
      const wait = (rush ? b.marchReady[squad] : order.coverReady) - b.time;
      // 소수점 오차로 대기 시간을 한 초 더 표시하지 않는다.
      if (wait > 0) return `${effect} 대기 ${Math.max(1, Math.ceil(wait - 1e-8))}초`;
      // 준비가 끝나도 같은 명령을 반복하면 새 효과가 생기지 않는다.
      return `다른 명령 후 ${effect}`;
    };
    if (b.orderTarget) return `${title} · ${status(b.orderTarget)}`;
    const first = status(1), second = status(2);
    if (first === second) return `${title} · ${first}`;
    const group = (s, text) => `${s}군 ${text}`.replaceAll(' ', '\u00a0');
    return `${title} · ${group(1, first)} / ${group(2, second)}`;
  }

  G.giveOrder = function (name) {
    if (!active()) return;
    G.journal.order(name);
    report(orderReport(name));
    updateCommand();
  };

  G.aimOrder = function (target) { G.battle.orderTarget = target; updateCommand(`명령 대상 · ${targetName()}`); };
  G.cycleTarget = function () { G.battle.cycleOrderTarget(); updateCommand(`명령 대상 · ${targetName()}`); };

  // 직접 조작 중인 병사와 지원병은 교대 인원에서 빠진다. 조작을 옮겨 해결될 때만 안내한다.
  function rotationHint(b) {
    const other = 3 - b.controlled.squad;
    const available = b.squadStatus(other);
    if (!available) return `교대 불가 · ${other}군 정규병 없음`;
    if (available.size >= 2) return `Tab으로 ${other}군 조작 후 다시 교대`;
    return '교대 불가 · 조작자 외 각 군 1명 필요';
  }

  G.rotate = function () {
    if (!active()) return;
    const r = G.journal.rotate();
    if (!r) return report(rotationHint(G.battle));
    const order = FT.ORDERS[G.battle.orders[r.next].name].name;
    report(`${r.out}군 후퇴 · ${r.next}군 ${order} ${r.swapped ? '시작' : '유지'}`);
    updateCommand();
  };

  G.summon = function () {
    if (!active()) return;
    const { battle, hud } = G, s = battle.slot;
    if (G.journal.summon()) {
      G.persist(); // 바로 저장해, 창을 닫았다가 다시 돌리는 일이 없게 한다
      if (G.mode === 'paused') report('소환 시작 · 재개하면 슬롯이 돌아갑니다');
    } else if (battle.def.cutoff) report('고립된 전장이라 지원병을 부를 수 없습니다');
    else if (!s.faces.length) report('부를 병사가 없습니다');
    else if (!s.spin || s.spin.done) report(`${battle.summonCost - s.charge}명을 더 쓰러뜨리면 부를 수 있습니다`);
    else if (G.mode === 'paused') report('재개하면 소환이 계속됩니다');
    hud.update();
  };

  function updateControl() {
    const u = G.battle.controlled;
    updateCommand(`조작 중 · ${u.squad}군 ${u.name}`);
  }

  G.controlUnit = function (u) { if (active()) { G.journal.control(u); updateControl(); } };
  G.cycleControl = function (dir) { G.journal.cycleControl(dir); updateControl(); };
})();
