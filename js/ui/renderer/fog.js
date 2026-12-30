// 악조건 '안개'의 그림. 아군의 눈이 닿는 곳만 걷힌다. 어디까지 보이는지 알려주는 표시이므로 동작 줄이기에서도 그리고, 흐르는 움직임만 멈춘다.
(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const CELL = 8, EDGE = 40;                       // 도트 한 칸의 크기, 걷힌 자리의 가장자리가 짙어지는 폭(px)
  const LEVELS = [0, 34, 68, 100, 128];            // 짙기의 단계(0~255)
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; // 단계 사이를 점으로 섞는다
  const [R, G, B] = [196, 208, 222];

  FT.extend(FT.Renderer, class {
    drawFog(ctx, dt) {
      const b = this.b, F = FT.Fog.rule(b);
      if (!F) return;
      const x0 = Math.floor(this.view.x / CELL), y0 = Math.floor(this.view.y / CELL);
      // 확대하는 동안에도 안개를 그릴 공간은 기본 시야 크기로 유지한다.
      const w = Math.ceil(this.canvas.width / this.k / CELL) + 2, h = Math.ceil(this.canvas.height / this.k / CELL) + 2;
      let f = this.fogLayer;
      if (!f || f.b !== b || f.w !== w || f.h !== h) {
        const canvas = FT.Sprites.canvas(w, h), g = canvas.getContext('2d');
        f = this.fogLayer = { b, w, h, canvas, g, image: g.createImageData(w, h), thick: new Float32Array(w * h), reach: f && f.b === b ? f.reach : new Map() };
      }
      f.thick.fill(1);
      const eyes = FT.Fog.eyes(b, F), kept = new Map();
      for (const e of eyes) {
        // 언덕에 오르내리거나 거점을 얻을 때 걷힌 자리가 부드럽게 넓어지고 좁아진다.
        const was = f.reach.get(e.key) ?? (this.clock < 0.5 ? e.r : 0), r = was + (e.r - was) * (1 - Math.exp(-6 * dt));
        kept.set(e.key, r);
        const far = r + EDGE, cx = e.x / CELL - x0 - 0.5, cy = e.y / CELL - y0 - 0.5, n = far / CELL;
        for (let j = Math.max(0, Math.floor(cy - n)); j <= Math.min(h - 1, cy + n); j++) {
          for (let i = Math.max(0, Math.floor(cx - n)); i <= Math.min(w - 1, cx + n); i++) {
            const t = Math.max(0, (Math.hypot(i - cx, j - cy) * CELL - r) / EDGE), k = j * w + i;
            if (t < f.thick[k]) f.thick[k] = t;
          }
        }
      }
      f.reach = kept;
      const drift = still.matches ? 0 : this.clock, data = f.image.data, top = LEVELS.length - 1;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const k = j * w + i, t = f.thick[k], X = x0 + i, Y = y0 + j;
        let level = 0;
        if (t > 0) {
          const puff = Math.sin(X * 0.13 + drift * 0.35 + Math.sin(Y * 0.17)) * Math.sin(Y * 0.21 - drift * 0.22 + X * 0.05);
          const v = t * (0.8 + puff * 0.2) * top;
          level = Math.min(top, Math.floor(v + BAYER[(Y & 3) * 4 + (X & 3)] / 16));
        }
        const q = k * 4;
        data[q] = R; data[q + 1] = G; data[q + 2] = B; data[q + 3] = LEVELS[level];
      }
      f.g.putImageData(f.image, 0, 0);
      ctx.drawImage(f.canvas, x0 * CELL, y0 * CELL, w * CELL, h * CELL);
    }
  });
})();
