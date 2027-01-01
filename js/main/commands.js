// 전투 중에 내리는 지시: 명령, 교대, 소환, 조작할 병사 바꾸기. 멈춘 동안에도 내릴 수 있다.
(function () {
  const G = FT.Game;
  const active = () => G.mode === 'playing' || G.mode === 'paused';

  // 정지 창이 전장 알림을 가리므로 기존 안내 줄에서 마지막 지시를 확인한다.
  const hint = document.querySelector('#paused > span');
  const help = hint.textContent;
  hint.setAttribute('role', 'status');
  G.resetCommandHint = () => {
    if (G.testing) document.getElementById('leave-battle').textContent = '나가기 (저장 안 됨)';
    hint.style.minHeight = '';
    hint.textContent = pendingSummon() ? summonReport() : help;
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

  const seconds = FT.secondsLeft;

  // 내리닫이는 머리 위의 돌격 화살표를 가리지 않도록 명령 확인 문구에 표시한다.
  function orderName(name, squad) {
    const b = G.battle;
    if (name === 'charge' && b.allies.some(u => (!squad || u.squad === squad) && !u.dead && u.downhill && b.time <= u.downhill.until)) return '내리닫이 돌격';
    if (name === 'charge' && squad && b.allies.some(u => u.squad === squad && FT.Pincer.ready(b, u)) && FT.Pincer.held(b, squad).length) return '협공 돌격';
    if (name === 'retreat' && b.orders[squad]?.luring) return '유인 후퇴';
    return FT.ORDERS[name].name;
  }

  // 명령은 즉시 바뀌지만 돌격 강화와 후퇴 엄호는 부대마다 재사용 시점이 다르다.
  function orderReport(name) {
    const title = `${targetName()} ${orderName(name, G.battle.orderTarget)}!`;
    if (name !== 'charge' && name !== 'retreat') return title;
    const b = G.battle, rush = name === 'charge';
    const effect = rush ? '강화' : '엄호';
    const relic = b.has(rush ? 'horn' : 'boots');
    const boost = rush ? '나팔 가속' : '장화 엄호';
    const status = squad => {
      // 유물의 가속은 직접 조작 중인 병사에게도 적용된다.
      const followers = b.allies.some(u => u.squad === squad && !u.dead && u !== b.controlled);
      if (!followers && !(relic && b.controlled.squad === squad && !b.controlled.dead)) return '대상 없음';
      const order = b.orders[squad];
      if (relic) {
        // 나팔의 첫 적중 강화는 가속이 끝나도 남을 수 있으므로 가속 시간만 표시한다.
        const haste = order.hasteUntil - b.time;
        if (haste > 0) return `${boost} ${seconds(haste)}초`;
        if (!rush) return '다른 명령 후 장화';
        const wait = b.hornReady[squad] - b.time;
        if (wait <= 0) return '다른 명령 후 나팔';
        // 나팔의 재사용을 기다리는 중에도 돌격의 기본 이동 가속은 가능하다.
        const moving = followers && order.rushUntil > b.time;
        return `${moving ? '가속 중 · ' : ''}나팔 대기 ${seconds(wait)}초`;
      }
      const left = (rush ? order.rushUntil : order.coverUntil) - b.time;
      if (left > 0) return `${effect} 중`;
      const wait = (rush ? b.marchReady[squad] : order.coverReady) - b.time;
      if (wait > 0) return `${effect} 대기 ${seconds(wait)}초`;
      // 준비가 끝나도 같은 명령을 반복하면 새 효과가 생기지 않는다.
      return `다른 명령 후 ${effect}`;
    };
    if (b.orderTarget) return `${title} · ${status(b.orderTarget)}`;
    const first = status(1), second = status(2);
    if (first === second) return `${title} · ${first}`;
    const group = (s, text) => `${s}군 ${text}`.replaceAll(' ', '\u00a0');
    // 두 부대 모두 같은 유물을 쓰는 동안은 이름을 한 번만 읽어도 된다.
    if (first.startsWith(boost) && second.startsWith(boost)) {
      return `${title} · ${boost} ${group(1, first.slice(boost.length + 1))} / ${group(2, second.slice(boost.length + 1))}`;
    }
    return `${title} · ${group(1, first)} / ${group(2, second)}`;
  }

  G.giveOrder = function (name) {
    if (!active()) return;
    G.journal.order(name);
    report(orderReport(name));
    updateCommand();
  };

  // 소환 중에는 시작할 때 정한 부대를 읽고, 당첨 종류는 릴이 멈출 때까지 밝히지 않는다.
  function pendingSummon() {
    const spin = G.battle.slot.spin;
    return spin && !spin.done ? spin.squad : 0;
  }

  function summonReport() {
    const phase = G.mode === 'paused' ? '재개 시 진행' : '소환 중';
    return `${phase} · 병사가 나오면 ${pendingSummon()}군`;
  }

  function updateTarget() {
    const b = G.battle, squad = pendingSummon();
    if (squad) report(`명령 ${targetName()} · 병사 당첨 시 ${squad}군`);
    else if (b.canSummon) {
      // 전군으로 지금 소환하면 생존자가 적은 부대로 간다. 지원병도 세고 동수면 1군이다.
      const allies = b.livingAllies();
      const smaller = allies.filter(u => u.squad === 1).length * 2 <= allies.length ? 1 : 2;
      report(`명령 ${targetName()} · 지금 소환 시 지원병 ${b.orderTarget || smaller}군`);
    } else if (G.mode === 'paused') report(`명령 대상 · ${targetName()}`);
    updateCommand();
  }

  G.aimOrder = function (target) { G.battle.orderTarget = target; updateTarget(); };
  G.cycleTarget = function () { G.battle.cycleOrderTarget(); updateTarget(); };

  // 직접 조작 중인 병사와 지원병은 교대 인원에서 빠진다. 조작을 옮겨 해결될 때만 안내한다.
  function rotationHint(b) {
    const other = 3 - b.controlled.squad;
    const available = b.squadStatus(other);
    if (!available) return `교대 불가 · ${other}군 정규병 없음`;
    if (available.size >= 2) return G.hud.touching ? `${other}군 병사를 눌러 조작한 뒤 다시 교대` : `Tab으로 ${other}군 조작 후 다시 교대`;
    return '교대 불가 · 조작자 외 각 군 1명 필요';
  }

  G.rotate = function () {
    if (!active()) return;
    const b = G.battle, wait = b.drumReady - b.time;
    const r = G.journal.rotate();
    if (!r) return report(rotationHint(G.battle));
    const order = orderName(b.orders[r.next].name, r.next);
    // 지휘관이나 다른 효과의 기세와 구분해 이번 교대에서 북이 울렸는지만 알린다.
    const drum = !b.has('drum') ? '' : wait > 0 ? ` · 북 대기 ${seconds(wait)}초` : ' · 교대의 북 발동';
    report(`${r.out}군 ${orderName('retreat', r.out)} · ${r.next}군 ${order} ${r.swapped ? '시작' : '유지'}${drum}`);
    updateCommand();
  };

  G.summon = function () {
    if (!active()) return;
    const { battle, hud } = G, s = battle.slot;
    if (G.journal.summon()) {
      G.persist(); // 바로 저장해, 창을 닫았다가 다시 돌리는 일이 없게 한다
      report(summonReport());
    } else if (battle.def.cutoff) report('고립된 전장이라 지원병을 부를 수 없습니다');
    else if (!s.faces.length) report('부를 병사가 없습니다');
    else if (!s.spin || s.spin.done) report(`${battle.summonCost - s.charge}명을 더 쓰러뜨리면 부를 수 있습니다`);
    else report(summonReport());
    hud.update();
  };

  function updateControl() {
    const u = G.battle.controlled;
    updateCommand(`조작 중 · ${u.squad}군 ${u.name}`);
  }

  G.controlUnit = function (u) { if (active()) { G.journal.control(u); updateControl(); } };
  G.cycleControl = function (dir) { G.journal.cycleControl(dir); updateControl(); };
})();
