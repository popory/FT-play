// 미끼를 문 적은 체력 막대 왼쪽에 낚싯바늘을 단다. 사나워진 화살표나 매의 발톱 자국이 있으면 그 옆에 둔다.
(function () {
  // 글자 J로 읽히지 않게 위에는 줄을 꿰는 고리를, 바늘 끝에는 붉은 미끼를 둔다. k는 짙은 윤곽이다.
  const COLORS = { k: '#19152b', w: '#f4f1e2', s: '#a9b4cc', r: '#ff8a5c', o: '#ffd0a0' };
  const HOOK = [
    '......kkkk.',
    '.....kwwwwk',
    '.....kwkkwk',
    '.....kwwwwk',
    '......kwsk.',
    '..kk..kwsk.',
    '.krrk.kwsk.',
    'krorrkkwsk.',
    'krrrrkkwsk.',
    '.krrkkkwsk.',
    '.kwskkwwsk.',
    '.kwwwwwsk..',
    '..kssssk...',
    '...kkkk....'
  ];
  let icon = null;
  const hook = () => {
    if (icon) return icon;
    icon = FT.Sprites.canvas(HOOK[0].length, HOOK.length);
    const g = icon.getContext('2d');
    HOOK.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '.') return;
      g.fillStyle = COLORS[c];
      g.fillRect(x, y, 1, 1);
    }));
    return icon;
  };

  FT.extend(FT.Renderer, class {
    drawBaited(ctx, u, x, top) {
      const now = this.b.time;
      if (!u.baited || now > u.baited.until) return;
      const beside = (u.rousedUntil > now ? 12 : 0) + (u.markUntil > now ? 12 : 0);
      ctx.drawImage(hook(), Math.round(x) - 24 - beside, Math.round(top) - 7);
    }
  });
})();
