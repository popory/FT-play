// 화약통 그림: 바닥에 떨어진 통과 타들어 가는 심지. 규칙은 js/sim/keg.js, 붉은 범위는 보스 기술과 같은 renderer/ground.js에 있다.
(function () {
  const INK = { k: '#1d1420', a: '#6d2f26', b: '#a8432c', c: '#d9693a', y: '#f0c452', s: '#c9b57a' };
  const KEG = [
    '......ss....',
    '.....s......',
    '..kkkkkkkk..',
    '.kaabbbbcak.',
    'kyyyyyyyyyyk',
    'kabbbbbccbak',
    'kabbbbbccbak',
    'kabbbbbccbak',
    'kyyyyyyyyyyk',
    '.kaabbbbcak.',
    '..kkkkkkkk..'
  ];
  let img = null;
  function keg() {
    if (img) return img;
    img = FT.Sprites.canvas(12, 11);
    const g = img.getContext('2d');
    KEG.forEach((row, y) => [...row].forEach((c, x) => { if (INK[c]) { g.fillStyle = INK[c]; g.fillRect(x, y, 1, 1); } }));
    return img;
  }

  // 심지 끝의 불꽃. 터질 때가 가까울수록 커진다.
  function flare(ctx, x, y, clock, left) {
    const big = (left < 0.5 ? 1 : 0) + (Math.floor(clock * 14) % 2);
    ctx.fillStyle = '#ff7a3d';
    ctx.fillRect(x - 2 - big, y - 1, 5 + big * 2, 3);
    ctx.fillRect(x - 1, y - 2 - big, 3, 5 + big * 2);
    ctx.fillStyle = '#fff2b8';
    ctx.fillRect(x - 1, y - 1, 3, 3);
  }

  FT.extend(FT.Renderer, class {
    // 떨어진 통은 병사들의 발밑에 놓는다.
    drawKegs(ctx) {
      for (const k of this.b.kegs) if (!k.held) ctx.drawImage(keg(), Math.round(k.x) - 9, Math.round(k.y) - 14, 18, 17);
    }
    // 불꽃은 난전에 가려지지 않도록 병사들 위에 그린다.
    drawFuses(ctx, alpha) {
      const b = this.b;
      if (b.status !== 'playing') return;
      for (const k of b.kegs) {
        const u = k.held ? k.from : null;
        const x = u ? u.px + (u.x - u.px) * alpha : k.x + 1, y = u ? u.py + (u.y - u.py) * alpha - 31 : k.y - 15;
        flare(ctx, Math.round(x), Math.round(y), this.clock, k.at - b.time);
      }
    }
  });
})();
