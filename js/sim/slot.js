// 아홉 칸 슬롯. 전투 중의 소환(battle/summon.js)과 정비의 뽑기(run.js)가 같은 규칙을 쓴다.
// 그림은 병사의 얼굴이나 병과 업그레이드다. 맞은 줄의 그림을 받고, 맞은 줄이 없으면 가운데 칸의 그림을 받는다.
(function () {
  const S = FT.CONFIG.slot;
  // 칸 번호는 왼쪽 위부터 오른쪽으로 0~8. 릴 하나가 세로 세 칸이라, 줄마다 왼쪽 릴부터 적는다.
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 4, 8], [2, 4, 6]].map(l => l.sort((a, b) => a % 3 - b % 3));
  const CENTER = 4, UP = '+';

  // 그림은 글자 하나로 나타낸다: 병사는 'archer', 업그레이드는 '+archer', 꽝은 null.
  FT.slotSymbol = { upgrade: type => UP + type, isUpgrade: s => !!s && s[0] === UP, type: s => s && s.replace(UP, '') };

  const matched = cells => LINES.filter(l => cells[l[0]] && l.every(i => cells[i] === cells[l[0]]));

  // faces: 나올 수 있는 병사 { type, ... }, ups: 업그레이드가 나올 수 있는 병과. 같은 병과가 여럿이면 그만큼 자주 나온다.
  FT.spinSlot = function (rng, faces, ups = []) {
    const any = list => list[Math.floor(rng() * list.length)];
    const wantUp = () => ups.length > 0 && (!faces.length || rng() < S.upgrade);
    const roll = rng(), lines = roll < S.cross ? LINES.slice(3) : roll < S.cross + S.line ? [any(LINES)] : [];
    // 노래와 보호막은 여럿이 겹쳐도 이득이 적으므로, 잭팟에는 되도록 싸우는 병과가 나온다.
    const fighters = lines.length === 2 ? faces.filter(f => !FT.UNIT_TYPES[f.type].support) : [];
    const isUp = wantUp(), pick = isUp ? { type: any(ups) } : any(fighters.length ? fighters : faces), symbol = isUp ? UP + pick.type : pick.type;
    const hits = lines.length ? [...new Set(lines.flat())].sort((a, b) => a - b) : [CENTER];

    // 나머지 칸은 아무 그림이나 채우되, 정해진 줄 말고는 맞지 않게 한다. 그림이 모자라면 꽝이 섞인다.
    const kinds = new Set([...faces.map(f => f.type), ...ups.map(t => UP + t)]).size;
    const filler = () => (kinds < 3 && rng() < 0.4 ? null : wantUp() ? UP + any(ups) : any(faces)?.type || null);
    let cells;
    for (let tries = 0; ; tries++) {
      cells = Array.from({ length: 9 }, (_, i) => (hits.includes(i) ? symbol : tries < 40 ? filler() : null));
      if (matched(cells).length === lines.length) break;
    }

    // 두 릴까지 맞은 줄이 있으면 마지막 릴이 조금 더 돈다.
    const near = LINES.some(l => cells[l[0]] && cells[l[0]] === cells[l[1]]), stops = [...S.stops];
    if (near) stops[2] += S.tease;
    return { cells, hits, lines: lines.length, count: S.pay[lines.length], upgrade: isUp, pick, stops, near, jackpot: lines.length === 2 };
  };
  FT.slotLines = LINES;
})();
