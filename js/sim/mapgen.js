// 무작위 맵. 아군은 왼쪽, 적은 오른쪽을 기준으로 만든 뒤 절반의 확률로 좌우를 뒤집는다.
// 만들어진 맵에서 지나갈 수 있는 칸은 모두 서로 이어져 있다.
(function () {
  const T = FT.TILE;
  const TILE_PX = 32;

  // 결과: { tile, cols, rows, cells, start, far, roads, passes }. 좌표는 칸 번호 [열, 행]이다. passes는 다리나 바위 틈의 가운데다.
  FT.makeMap = function (kind, rng, [cols, rows], defend) {
    const cells = new Uint8Array(cols * rows);
    const inside = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows;
    const get = (c, r) => cells[r * cols + c];
    const set = (c, r, v) => { if (inside(c, r)) cells[r * cols + c] = v; };
    const int = (a, b) => a + Math.floor(rng() * (b - a + 1));
    const onGrass = (c, r, v) => { if (inside(c, r) && get(c, r) === T.GRASS) set(c, r, v); };

    // 가장자리가 울퉁불퉁한 덩어리
    const blob = (c, r, size, v) => {
      const p1 = rng() * 6, p2 = rng() * 6;
      for (let y = Math.floor(r - size * 1.4); y <= r + size * 1.4; y++) {
        for (let x = Math.floor(c - size * 1.4); x <= c + size * 1.4; x++) {
          const a = Math.atan2(y - r, x - c);
          if (Math.hypot(x - c, (y - r) * 1.25) <= size * (1 + 0.22 * Math.sin(2 * a + p1) + 0.14 * Math.sin(3 * a + p2))) onGrass(x, y, v);
        }
      }
    };
    const anywhere = () => [int(3, cols - 4), int(3, rows - 4)];
    const scatter = (count, size, v) => { for (let i = 0; i < count; i++) blob(...anywhere(), size[0] + rng() * (size[1] - size[0]), v); };
    // 서로 붙은 나무나 바위 몇 개
    const clump = (c, r, n, v) => { for (let i = 0; i < n; i++) onGrass(c + int(-1, 1), r + int(-1, 1), v); };

    const start = defend ? [Math.round(cols * 0.33), Math.round(rows / 2) + int(-3, 3)] : [int(5, 8), Math.round(rows / 2) + int(-5, 5)];
    const far = [cols - int(6, 9), Math.round(rows / 2) + int(-7, 7)];
    const passes = []; // 다리와 바위 틈의 가운데 칸

    // 세로로 길을 막는 띠. 두세 군데만 지나갈 수 있다.
    const barrier = (width, wall, gap, gapRows) => {
      const bands = FT.shuffle(rng, [[0.12, 0.26], [0.42, 0.56], [0.72, 0.85]]).slice(0, rng() < 0.5 ? 2 : 3);
      const gaps = bands.map(([a, b]) => ({ r: Math.round(rows * (a + rng() * (b - a))), h: int(...gapRows) }));
      const base = Math.round(cols * (0.47 + rng() * 0.08));
      let x = base;
      for (let r = 0; r < rows; r++) {
        const open = gaps.find(g => r >= g.r && r < g.r + g.h);
        const near = gaps.some(g => r >= g.r - 1 && r <= g.r + g.h);
        if (!near && rng() < 0.35) x = FT.clamp(x + (rng() < 0.5 ? -1 : 1), base - 3, base + 3);
        for (let c = x; c < x + width; c++) set(c, r, open ? gap : wall);
        if (open && r === open.r) passes.push([x + (width >> 1), open.r + (open.h >> 1), x - 2, x + width + 1, open.r, open.r + open.h - 1]);
      }
    };

    if (kind === 'river') {
      barrier(3, T.WATER, T.BRIDGE, [2, 3]);
    } else if (kind === 'canyon') {
      barrier(int(2, 3), T.ROCK, T.GRASS, [3, 4]);
      const c = Math.round(cols * 0.7), top = rng() < 0.5, len = Math.round(rows * 0.45);
      for (let i = 0; i < len; i++) for (let w = 0; w < 2; w++) set(c + w, top ? i : rows - 1 - i, T.ROCK);
    } else if (kind === 'forest') {
      scatter(int(6, 8), [3, 5], T.FOREST);
      for (let i = int(9, 12); i > 0; i--) clump(...anywhere(), int(3, 6), T.TREE);
    } else if (kind === 'hills') {
      scatter(int(4, 5), [3, 4.5], T.HILL);
      for (let i = int(5, 7); i > 0; i--) clump(...anywhere(), int(2, 5), T.ROCK);
    } else { // arena: 보스의 돌진을 막아 줄 큰 바위
      for (let y = 0; y < 3; y++) {
        for (let x = 0; x < 3; x++) {
          const c = Math.round(cols * (0.27 + x * 0.21)) + int(-2, 2), r = Math.round(rows * (0.2 + y * 0.3)) + int(-2, 2);
          for (const [dc, dr] of [[0, 0], [1, 0], [0, 1], [1, 1]]) set(c + dc, r + dr, T.ROCK);
        }
      }
    }
    if (kind !== 'hills') scatter(int(1, 2), [2.4, 3.4], T.HILL);
    if (kind !== 'forest') scatter(int(1, 3), [2, 3], T.FOREST);
    for (let i = int(3, 5); i > 0; i--) onGrass(...anywhere(), T.ROCK);
    for (let i = 0; i < 26; i++) { // 가장자리의 나무
      const side = rng() < 0.5;
      onGrass(side ? int(0, cols - 1) : (rng() < 0.5 ? int(0, 1) : cols - int(1, 2)), side ? (rng() < 0.5 ? int(0, 1) : rows - int(1, 2)) : int(0, rows - 1), T.TREE);
    }

    // 시작 지점, 적 본진, 길목 주변은 비운다.
    const clear = (c0, c1, r0, r1) => {
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (inside(c, r) && (get(c, r) === T.TREE || get(c, r) === T.ROCK)) set(c, r, T.GRASS);
    };
    for (const [c, r] of [start, far]) clear(c - 3, c + 3, r - 3, r + 3);
    for (const [, , c0, c1, r0, r1] of passes) clear(c0, c1, r0, r1);

    connect();
    if (rng() < 0.5) mirror();
    return { tile: TILE_PX, cols, rows, cells, start, far, roads: roads(), passes: passes.map(([c, , , , r0, r1]) => [c + 0.5, (r0 + r1 + 1) / 2]) };

    // 시작 지점에서 갈 수 있는 칸을 표시한다. 대각선 이동은 양옆이 모두 열려야 하므로 네 방향만 봐도 충분하다.
    function flood() {
      const seen = new Uint8Array(cells.length), queue = [start[1] * cols + start[0]];
      seen[queue[0]] = 1;
      for (let i = 0; i < queue.length; i++) {
        const c = queue[i] % cols, r = (queue[i] / cols) | 0;
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = (r + dr) * cols + c + dc;
          if (inside(c + dc, r + dr) && !seen[k] && !FT.tileBlocked(cells[k])) { seen[k] = 1; queue.push(k); }
        }
      }
      return seen;
    }
    function connect() {
      let seen = flood();
      if (!seen[far[1] * cols + far[0]]) { // 적 본진까지 길이 없으면 곧게 뚫는다
        const n = Math.max(Math.abs(far[0] - start[0]), Math.abs(far[1] - start[1]));
        for (let i = 0; i <= n; i++) {
          const c = Math.round(start[0] + (far[0] - start[0]) * i / n), r = Math.round(start[1] + (far[1] - start[1]) * i / n);
          for (const [dc, dr] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
            if (inside(c + dc, r + dr) && FT.tileBlocked(get(c + dc, r + dr))) set(c + dc, r + dr, get(c + dc, r + dr) === T.WATER ? T.BRIDGE : T.GRASS);
          }
        }
        seen = flood();
      }
      // 갇힌 빈칸은 막아서 병사가 고립된 곳에 놓이지 않게 한다.
      for (let i = 0; i < cells.length; i++) if (!seen[i] && !FT.tileBlocked(cells[i])) cells[i] = cells[i] === T.BRIDGE ? T.WATER : T.TREE;
    }
    function mirror() {
      for (let r = 0; r < rows; r++) cells.subarray(r * cols, (r + 1) * cols).reverse();
      for (const p of [start, far, ...passes]) p[0] = cols - 1 - p[0];
    }
    // 흙길은 실제로 찾은 길을 따라 그리므로, 길을 따라가면 반드시 적 본진에 닿는다.
    function roads() {
      const map = new FT.GameMap({ tile: TILE_PX, cols, rows, cells });
      const px = ([c, r]) => [(c + 0.5) * TILE_PX, (r + 0.5) * TILE_PX];
      const route = (a, b) => (map.findPath(...px(a), ...px(b)) || []).map(p => [p.x / TILE_PX, p.y / TILE_PX]);
      const lines = passes.length ? passes.slice(0, 2).map(p => [...route(start, p), ...route(p, far)]) : [route(start, far)];
      return lines.map(l => [[start[0] + 0.5, start[1] + 0.5], ...l]);
    }
  };
})();
