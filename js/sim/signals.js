// 지금 알아야 할 전장의 신호. 화면 밖에 있으면 ui/renderer/edge.js가 가장자리에서 방향과 남은 시간을 알려준다.
// 전투 상태를 읽기만 하고 바꾸지 않는다.
(function () {
  const Signals = FT.Signals = {};

  // 병사를 조작하는 동안 영웅이 위급한가. 영웅이 쓰러지면 원정이 끝나므로, 다친 채 싸우고 있으면 알린다.
  Signals.heroPeril = function (b) {
    const A = FT.CONFIG.heroAlarm, h = b.hero;
    return b.status === 'playing' && h !== b.controlled && !h.dead && h.hp <= h.type.hp * A.hp && b.time - h.lastCombat < A.fight;
  };

  // left는 남은 시간의 비율(1에서 0으로 준다). 조작 캐릭터에게 가까운 것부터 돌려준다.
  // hero: 위급한 영웅. 무엇보다 먼저 알리므로 맨 앞에 두고, left는 남은 체력의 비율이다.
  // horn: 끊으러 갈 수 있는 호령. keg: 아군이 휘말릴 화약통. fall: 우리 편 낙석. loot: 달아나는 짐꾼. 놓쳐도 되는 것이므로 맨 뒤에 둔다.
  Signals.list = function (b) {
    const out = [];
    if (b.status !== 'playing') return out;
    const add = (kind, at, left) => out.push({ kind, x: at.x, y: at.y, left: FT.clamp(left, 0, 1), d: FT.dist(at, b.controlled) });
    for (const u of b.units) {
      if (u.horn && !u.dead && !u.hidden) add('horn', u, (u.horn.at - b.time) / (u.horn.at - u.horn.from));
    }
    // 적만 휘말리는 화약통은 손쓸 일이 없으므로 알리지 않는다. 혼령은 잃어도 되는 병사라 세지 않는다.
    for (const k of b.kegs) {
      if (b.units.some(u => u.team === 'ally' && !u.dead && !u.spirit && FT.dist(u, k) <= k.zone.r)) add('keg', k, (k.at - b.time) / k.zone.dur);
    }
    const f = b.rockfall;
    if (f && f.ours && f.wait > 0) add('fall', f, f.wait / f.dur);
    out.sort((p, q) => p.d - q.d);
    for (const u of b.units) if (FT.Loot.is(u) && !u.dead && !u.hidden) add('loot', u, FT.Loot.left(u));
    if (Signals.heroPeril(b)) { add('hero', b.hero, b.hero.hp / b.hero.type.hp); out.unshift(out.pop()); }
    return out;
  };
})();
