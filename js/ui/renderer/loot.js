// 약탈 짐꾼의 머리 위에 띄우는 금화 자루. 난전 속에서도 쫓을 상대를 바로 알아보게 한다. 규칙은 js/sim/loot.js에 있다.
(function () {
  const COLORS = { k: '#24172a', b: '#a9713a', c: '#d9a055', l: '#f3cf86', r: '#fff1c4', y: '#ffd34a' };
  const SACK = [
    '...kk.kk...',
    '..kcykyck..',
    '...kcyck...',
    '...krrrk...',
    '..kclccbk..',
    '.kcllccbbk.',
    'kcllyyccbbk',
    'kclyyyycbbk',
    'kclcyyccbbk',
    '.kcccccbbk.',
    '..kkkkkkk..'
  ];
  let icon = null;
  const sack = () => {
    if (icon) return icon;
    icon = FT.Sprites.canvas(SACK[0].length, SACK.length);
    const g = icon.getContext('2d');
    SACK.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '.') return;
      g.fillStyle = COLORS[c];
      g.fillRect(x, y, 1, 1);
    }));
    return icon;
  };

  FT.extend(FT.Renderer, class {
    drawSack(ctx, u, x, top) {
      if (!FT.Loot.is(u) || u.dead || this.b.status !== 'playing') return;
      const lift = Math.floor(this.clock * 3) % 2;
      ctx.drawImage(sack(), Math.round(x) - 8, Math.round(top) - 21 - lift, 17, 17);
    }
  });
})();
