// 악조건 '안개'. 적은 아군의 눈이 닿는 곳에서만 보인다. 언덕에 선 아군과 우리가 차지한 거점에서는 더 멀리 보인다.
// 아군에게만 걸린다. 적은 우리를 평소처럼 찾아온다. 수치는 data/stages.js의 PERILS.fog에 있다.
(function () {
  const Fog = FT.Fog = {
    rule: b => (b.def.perils || []).includes('fog') ? FT.PERILS.fog : null,

    // 안개가 걷힌 자리들. 전장 규칙과 화면이 같은 목록을 쓴다. key는 화면에서 넓어지고 좁아지는 움직임을 잇는 데 쓴다.
    eyes(b, F) {
      const list = [];
      for (const u of b.units) if (u.team === 'ally' && !u.dead) list.push({ key: u, x: u.x, y: u.y, r: u.ground === FT.TILE.HILL ? F.high : F.sight });
      for (const p of b.points) if (p.owner === 'ally') list.push({ key: p, x: p.x, y: p.y, r: F.high });
      return list;
    },

    // 숲의 은신을 정한 뒤에 부른다. 안개에서 갓 나온 적의 첫 타격은 숲의 매복처럼 강하므로, 멀리 볼수록 기습을 막는다.
    update(b) {
      const F = Fog.rule(b);
      if (!F) return;
      if (!b.fogTold) {
        b.fogTold = true;
        b.emit({ type: 'notice', text: '안개! 언덕에 서거나 거점을 차지하면 멀리 보입니다', within: FT.CONFIG.notice.news });
      }
      const eyes = Fog.eyes(b, F);
      for (const u of b.units) {
        if (u.team !== 'enemy' || u.dead) continue;
        // 휘두르거나 쏘는 적은 드러나고, 한번 드러나면 잠시 더 보여 경계에서 깜박이지 않는다.
        if (u.swing || eyes.some(e => FT.dist(e, u) <= e.r)) u.seenUntil = b.time + F.linger;
        // 숲의 은신은 매 틱 새로 정해지지만, 다른 전장에서는 앞서 안개로 가린 것을 여기서 푼다.
        if (b.def.mapKind !== 'forest') u.hidden = false;
        if (!u.isTarget && b.time >= u.markUntil && !(u.seenUntil > b.time)) {
          u.hidden = true;
          u.ambushUntil = b.time + F.ambush;
        }
      }
    }
  };
})();
