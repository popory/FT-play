// 전투 중에 내리는 지시: 명령, 교대, 소환, 조작할 병사 바꾸기. 멈춘 동안에도 내릴 수 있다.
(function () {
  const G = FT.Game;
  const active = () => G.mode === 'playing' || G.mode === 'paused';

  // 일시정지 중에는 주기 저장도 멈추므로 새 지시를 반영한 시점에 저장한다.
  function updateCommand() {
    G.hud.update();
    if (G.mode === 'paused') G.persist();
  }

  G.giveOrder = function (name) {
    if (!active()) return;
    G.journal.order(name);
    const who = G.battle.orderTarget === 0 ? '전군' : `${G.battle.orderTarget}군`;
    G.hud.toast(`${who} ${FT.ORDERS[name].name}!`);
    updateCommand();
  };

  G.aimOrder = function (target) { G.battle.orderTarget = target; updateCommand(); };
  G.cycleTarget = function () { G.battle.cycleOrderTarget(); updateCommand(); };

  G.rotate = function () {
    if (!active()) return;
    const r = G.journal.rotate();
    G.hud.toast(!r ? '교대할 부대가 없습니다' : r.swapped ? `${r.out}군 후퇴, ${r.next}군 투입!` : `${r.out}군 후퇴, ${r.next}군이 막는다!`);
    updateCommand();
  };

  G.summon = function () {
    if (!active()) return;
    const { battle, hud } = G, s = battle.slot;
    if (G.journal.summon()) G.persist(); // 바로 저장해, 창을 닫았다가 다시 돌리는 일이 없게 한다
    else if (battle.def.cutoff) hud.toast('고립된 전장이라 지원병을 부를 수 없습니다');
    else if (!s.faces.length) hud.toast('부를 병사가 없습니다');
    else if (!s.spin || s.spin.done) hud.toast(`${battle.summonCost - s.charge}명을 더 쓰러뜨리면 부를 수 있습니다`);
    hud.update();
  };

  G.controlUnit = function (u) { if (active()) { G.journal.control(u); updateCommand(); } };
  G.cycleControl = function (dir) { G.journal.cycleControl(dir); updateCommand(); };
})();
