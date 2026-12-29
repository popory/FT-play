// 날씨 악조건의 연출: 적 쪽에서 불어오는 맞바람과 폭염의 열기. 보여주기만 하고 전투에는 영향이 없다.
(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const mod = (v, n) => ((v % n) + n) % n;
  // 자리와 빠르기를 번호로 정해, 일시정지하면 그대로 서고 다시 움직이면 이어진다.
  const pick = (i, salt) => mod(Math.sin(i * 127.1 + salt * 311.7) * 43758.5453, 1);

  const DRAW = {
    // 옅은 바람결 사이로 잎이 섞여 날린다.
    wind(ctx, r) {
      const { x, y } = r.view, w = r.viewW + 80, h = r.viewH + 20, way = Math.cos(r.b.def.facing) > 0 ? -1 : 1;
      for (let i = 0; i < 30; i++) {
        const leaf = i % 5 === 0, speed = (leaf ? 150 : 300) + pick(i, 1) * 120;
        const wave = Math.sin(r.clock * (leaf ? 5 : 2) + i) * (leaf ? 7 : 3);
        const px = Math.round(x - 40 + mod(pick(i, 2) * w + way * speed * r.clock - x, w));
        const py = Math.round(y - 10 + mod(pick(i, 3) * h + wave - y, h));
        if (leaf) {
          ctx.fillStyle = '#2f4a2c'; ctx.fillRect(px - 2, py - 1, 5, 3);
          ctx.fillStyle = '#b9cf6d'; ctx.fillRect(px - 1, py - 1, 3, 2);
          continue;
        }
        const len = 14 + Math.round(pick(i, 4) * 22);
        ctx.fillStyle = '#eaf6ff66'; ctx.fillRect(way < 0 ? px : px - len, py, len, 1);
        ctx.fillStyle = '#ffffff8c'; ctx.fillRect(way < 0 ? px : px - 5, py + 1, 5, 1);
      }
    },
    // 누렇게 달아오른 빛과 땅에서 피어오르는 열기
    heat(ctx, r) {
      const { x, y } = r.view, w = r.viewW, h = r.viewH + 20;
      ctx.fillStyle = '#ff9a3c14';
      ctx.fillRect(x, y, w, r.viewH);
      for (let i = 0; i < 46; i++) {
        const age = mod(r.clock * (0.25 + pick(i, 1) * 0.2) + pick(i, 2), 1);
        const px = Math.round(x + mod(pick(i, 3) * w - x, w) + Math.sin(r.clock * 2 + i) * 3);
        const py = Math.round(y - 10 + mod(pick(i, 4) * h - y, h) - age * 34);
        ctx.globalAlpha = Math.sin(age * Math.PI) * 0.8;
        ctx.fillStyle = i % 3 ? '#ffd79a' : '#ff9d5c';
        ctx.fillRect(px, py, 2, 4);
        ctx.fillRect(px + (i % 2 ? 1 : -1), py + 4, 2, 3);
      }
    }
  };

  FT.extend(FT.Renderer, class {
    drawWeather(ctx) {
      const list = (this.b.def.perils || []).filter(id => DRAW[id]);
      if (!list.length || still.matches) return;
      ctx.save();
      for (const id of list) DRAW[id](ctx, this);
      ctx.restore();
    }
  });
})();
