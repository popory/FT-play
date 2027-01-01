// 맹세의 반지: 지금 맡으면 체력을 나눠 받는 아군의 머리 옆에 금반지를 띄우고, 나누는 순간 두 사람을 금빛 실로 잇는다.
(function () {
  const COLORS = { k: '#19152b', g: '#f0b94a', w: '#fff0b8', d: '#a9692c', r: '#ff7f86', p: '#ffd3cf' };
  const RING = [
    '...kkkk...',
    '..kprrrk..',
    '..krrrrk..',
    '..kkrrkk..',
    '.kwgkkggk.',
    'kwgk..kggk',
    'kgk....kgk',
    'kgk....kdk',
    'kggk..kgdk',
    '.kggggddk.',
    '..kkkkkk..'
  ];
  let icon = null;
  const ring = () => {
    if (icon) return icon;
    icon = FT.Sprites.canvas(RING[0].length, RING.length);
    const g = icon.getContext('2d');
    RING.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '.') return;
      g.fillStyle = COLORS[c];
      g.fillRect(x, y, 1, 1);
    }));
    return icon;
  };

  FT.extend(FT.Renderer, class {
    drawOath(ctx, u, x, top) {
      const b = this.b;
      if (u.team !== 'ally' || u.summoned || u === b.controlled || !FT.Oath.ready(b)) return;
      // 빠르게 여러 대원을 거치는 동안에는 마지막으로 맡았던 대원이 체력을 준다.
      if (!FT.Oath.gift(b.oath?.from || b.controlled, u)) return;
      ctx.drawImage(ring(), Math.round(x) + 13, Math.round(top) - 5);
    }
  });

  Object.assign(FT.DrawFx, {
    // 준 사람에게서 받은 사람 쪽으로 금빛 알이 흘러간다.
    oath(ctx, f, p) {
      const x0 = f.from.x, y0 = f.from.y - 14, x1 = f.unit.x, y1 = f.unit.y - 14;
      const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7));
      ctx.globalAlpha = p < 0.7 ? 1 : (1 - p) / 0.3;
      for (let i = 0; i <= n; i++) {
        const lit = Math.abs(i / n - p * 1.4) < 0.16, size = lit ? 5 : 3;
        const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n - Math.sin(i / n * Math.PI) * 12);
        ctx.fillStyle = COLORS.k; ctx.fillRect(x - (size >> 1) - 1, y - (size >> 1) - 1, size + 2, size + 2);
        ctx.fillStyle = lit ? COLORS.w : COLORS.g; ctx.fillRect(x - (size >> 1), y - (size >> 1), size, size);
      }
    }
  });
})();
