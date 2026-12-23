// 용병 슬롯. 전투 중의 소환(battle.js)과 정비의 뽑기(run.js)가 같은 규칙을 쓴다.
// 세 얼굴 중 같은 얼굴이 나온 수만큼 그 병사가 온다. 모두 다르면 가운데 한 명만 온다.
(function () {
  const S = FT.CONFIG.slot;

  // faces: 나올 수 있는 병사 { type, ... }. 같은 병과가 여럿이면 그만큼 자주 나온다.
  // 병과가 모자라 짝을 채울 수 없는 칸은 null(꽝)이다.
  FT.spinSlot = function (rng, faces) {
    const roll = rng(), count = roll < S.three ? 3 : roll < S.three + S.two ? 2 : 1;
    const pick = faces[Math.floor(rng() * faces.length)];
    const others = FT.shuffle(rng, [...new Set(faces.map(f => f.type))].filter(t => t !== pick.type));
    const other = () => others.shift() || null;
    let reels;
    if (count === 1) reels = [other(), pick.type, other()];
    else {
      reels = [pick.type, pick.type, pick.type];
      if (count === 2) reels[Math.floor(rng() * 3)] = other();
    }
    // 앞의 둘이 맞으면 마지막 릴이 조금 더 돈다.
    const near = reels[0] !== null && reels[0] === reels[1], stops = [...S.stops];
    if (near) stops[2] += S.tease;
    return { reels, count, pick, stops, near };
  };
})();
