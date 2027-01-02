// 메아리 방패: 화살을 막은 쪽에 종소리처럼 번지는 금빛 호를 두 겹 그리고, 되돌아가는 화살에 금빛 꼬리를 남긴다.
(function () {
  const INK = '#19152b', GOLD = '#f0b94a', LIGHT = '#fff0b8';
  // 이웃한 점의 테두리가 색을 덮지 않도록 테두리를 모두 그린 뒤 색을 얹는다.
  const dots = (ctx, list) => {
    ctx.fillStyle = INK;
    for (const [x, y, size] of list) ctx.fillRect(x - 2, y - 2, size + 2, size + 2);
    for (const [x, y, size, color] of list) { ctx.fillStyle = color; ctx.fillRect(x - 1, y - 1, size, size); }
  };

  Object.assign(FT.DrawFx, {
    rebound(ctx, f, p) {
      const { shot } = f, x = f.x, y = f.y - 8, arc = [], tail = [];
      for (const [r, size, color] of [[5 + p * 8, 2, GOLD], [11 + p * 12, 3, LIGHT]]) {
        for (let i = -4; i <= 4; i++) {
          const a = f.angle + i * 0.24;
          arc.push([Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), size, color]);
        }
      }
      ctx.globalAlpha = 1 - p * p;
      dots(ctx, arc);
      if (shot.left <= 0) return; // 맞거나 떨어진 화살은 꼬리도 사라진다
      ctx.globalAlpha = 1;
      const c = Math.cos(shot.angle), s = Math.sin(shot.angle);
      for (let i = 0; i < 5; i++) tail.push([Math.round(shot.x - c * (10 + i * 5)), Math.round(shot.y - 8 - s * (10 + i * 5)), i < 2 ? 3 : 2, i < 2 ? LIGHT : GOLD]);
      dots(ctx, tail);
    }
  });
})();
