// 지형 충돌과 길찾기. 그리기는 ui/terrain.js가 맡는다.
(function () {
  const TILE = FT.TILE = { GRASS: 0, WATER: 1, BRIDGE: 2, TREE: 3, ROCK: 4, FOREST: 5, HILL: 6 };
  const BLOCKED = [false, true, false, true, true, false, false];
  FT.tileBlocked = v => BLOCKED[v];

  // def: { tile, cols, rows, cells }. cells는 mapgen.js가 만든다.
  FT.GameMap = class {
    constructor(def) {
      this.tile = def.tile;
      this.cols = def.cols;
      this.rows = def.rows;
      this.width = def.cols * def.tile;
      this.height = def.rows * def.tile;
      this.cells = def.cells;

      const n = this.cells.length;
      this.gScore = new Float32Array(n);
      this.from = new Int32Array(n);
      this.stamp = new Int32Array(n);
      this.closed = new Int32Array(n);
      this.searchId = 0;
      // 탐색마다 후보 한 칸씩 배열을 만들지 않고 전장 안에서 두 배열을 재사용한다.
      this.openCosts = [];
      this.openCells = [];
    }

    at(c, r) {
      if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return TILE.ROCK;
      return this.cells[r * this.cols + c];
    }
    blocked(c, r) { return BLOCKED[this.at(c, r)]; }
    groundAt(x, y) { return this.at(Math.floor(x / this.tile), Math.floor(y / this.tile)); }

    // 원(x, y, r)이 막힌 타일과 겹치지 않는가
    isClear(x, y, r) {
      const t = this.tile;
      const c0 = Math.floor((x - r) / t), c1 = Math.floor((x + r) / t);
      const r0 = Math.floor((y - r) / t), r1 = Math.floor((y + r) / t);
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          if (!this.blocked(col, row)) continue;
          const nx = FT.clamp(x, col * t, (col + 1) * t);
          const ny = FT.clamp(y, row * t, (row + 1) * t);
          if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return false;
        }
      }
      return true;
    }

    lineClear(x0, y0, x1, y1, r) {
      const d = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.ceil(d / 12);
      for (let i = 1; i <= steps; i++) {
        const k = i / steps;
        if (!this.isClear(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, r)) return false;
      }
      return true;
    }

    // 유닛을 막힌 타일과 맵 밖에서 밀어낸다.
    resolve(u) {
      u.x = FT.clamp(u.x, u.r, this.width - u.r);
      u.y = FT.clamp(u.y, u.r, this.height - u.r);
      const t = this.tile;
      const c0 = Math.floor((u.x - u.r) / t), c1 = Math.floor((u.x + u.r) / t);
      const r0 = Math.floor((u.y - u.r) / t), r1 = Math.floor((u.y + u.r) / t);
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          if (!this.blocked(col, row)) continue;
          const left = col * t, top = row * t;
          const nx = FT.clamp(u.x, left, left + t);
          const ny = FT.clamp(u.y, top, top + t);
          const dx = u.x - nx, dy = u.y - ny;
          const d = Math.hypot(dx, dy);
          if (d >= u.r) continue;
          if (d > 0.001) {
            u.x = nx + dx / d * u.r;
            u.y = ny + dy / d * u.r;
          } else {
            // 중심이 타일 안으로 들어간 경우: 열린 이웃 중 가장 가까운 면으로 뺀다.
            const exits = [
              [u.x - left, -1, 0, left - u.r, u.y], [left + t - u.x, 1, 0, left + t + u.r, u.y],
              [u.y - top, 0, -1, u.x, top - u.r], [top + t - u.y, 0, 1, u.x, top + t + u.r]
            ].filter(e => !this.blocked(col + e[1], row + e[2])).sort((a, b) => a[0] - b[0]);
            if (exits.length) { u.x = exits[0][3]; u.y = exits[0][4]; }
          }
        }
      }
    }

    nearestOpenCell(x, y) {
      const c = FT.clamp(Math.floor(x / this.tile), 0, this.cols - 1);
      const r = FT.clamp(Math.floor(y / this.tile), 0, this.rows - 1);
      if (!this.blocked(c, r)) return r * this.cols + c;
      for (let ring = 1; ring < 8; ring++) {
        let best = -1, bestD = Infinity;
        for (let rr = r - ring; rr <= r + ring; rr++) {
          for (let cc = c - ring; cc <= c + ring; cc++) {
            if (Math.max(Math.abs(rr - r), Math.abs(cc - c)) !== ring || this.blocked(cc, rr)) continue;
            const d = Math.hypot((cc + 0.5) * this.tile - x, (rr + 0.5) * this.tile - y);
            if (d < bestD) { bestD = d; best = rr * this.cols + cc; }
          }
        }
        if (best >= 0) return best;
      }
      return -1;
    }

    // A* 길찾기. 지나갈 지점 목록을 돌려주고, 길이 없으면 null.
    findPath(x0, y0, x1, y1) {
      const start = this.nearestOpenCell(x0, y0), goal = this.nearestOpenCell(x1, y1);
      if (start < 0 || goal < 0) return null;
      const cols = this.cols, id = ++this.searchId;
      const gc = goal % cols, gr = (goal / cols) | 0;
      const h = i => {
        const dx = Math.abs(i % cols - gc), dy = Math.abs(((i / cols) | 0) - gr);
        return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
      };
      // 비용이 같은 후보는 기존처럼 먼저 올라온 쪽을 유지한다.
      const costs = this.openCosts, cells = this.openCells;
      let size = 0;
      const push = (f, i) => {
        let k = size++;
        while (k > 0) {
          const p = (k - 1) >> 1;
          if (costs[p] <= f) break;
          costs[k] = costs[p];
          cells[k] = cells[p];
          k = p;
        }
        costs[k] = f;
        cells[k] = i;
      };
      const pop = () => {
        const top = cells[0];
        if (--size === 0) return top;
        const f = costs[size], i = cells[size];
        let k = 0;
        for (;;) {
          const l = k * 2 + 1, r = l + 1;
          if (l >= size) break;
          const child = r < size && costs[r] < costs[l] ? r : l;
          if (costs[child] >= f) break;
          costs[k] = costs[child];
          cells[k] = cells[child];
          k = child;
        }
        costs[k] = f;
        cells[k] = i;
        return top;
      };

      this.gScore[start] = 0;
      this.from[start] = -1;
      this.stamp[start] = id;
      push(h(start), start);
      while (size) {
        const cur = pop();
        if (cur === goal) break;
        if (this.closed[cur] === id) continue;
        this.closed[cur] = id;
        const cc = cur % cols, cr = (cur / cols) | 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (!dr && !dc) continue;
            const nc = cc + dc, nr = cr + dr;
            if (this.blocked(nc, nr)) continue;
            if (dr && dc && (this.blocked(nc, cr) || this.blocked(cc, nr))) continue;
            const ni = nr * cols + nc;
            const g = this.gScore[cur] + (dr && dc ? 1.414 : 1) * (this.cells[ni] === TILE.FOREST ? FT.CONFIG.terrain.forestPathCost : 1);
            if (this.stamp[ni] === id && g >= this.gScore[ni]) continue;
            this.stamp[ni] = id;
            this.gScore[ni] = g;
            this.from[ni] = cur;
            push(g + h(ni), ni);
          }
        }
      }
      if (this.stamp[goal] !== id) return null;
      const path = [];
      for (let i = goal; i !== start && i >= 0; i = this.from[i]) {
        path.push({ x: (i % cols + 0.5) * this.tile, y: (((i / cols) | 0) + 0.5) * this.tile });
      }
      return path.reverse();
    }
  };
})();
