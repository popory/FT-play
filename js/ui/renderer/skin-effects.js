// 미리보기와 전장에서 같은 작은 도트 문양을 쓴다. 전투 난수와 효과 대기열에는 손대지 않는다.
(function () {
  const marks = {
    crown: ['..*..', '+.*.+', '+***+', '.+++.', '.***.'],
    fire: ['...+.', '.+*+.', '.+**+', '+**++', '.+++.'],
    leaf: ['...++', '.++*+', '+**+.', '.++..', '+....'],
    wing: ['+....', '+*+..', '.**++', '.+++.', '..++.'],
    feather: ['..+*+', '.+*+.', '.**++', '.++..', '+....'],
    snow: ['+.*.+', '.+*+.', '*****', '.+*+.', '+.*.+'],
    moon: ['.+++.', '+*...', '+*..+', '.+**+', '..++.'],
    sun: ['..+..', '.***.', '+*+*+', '.***.', '..+..'],
    wave: ['..++.', '.+**+', '.+..+', '++..*', '.+++.'],
    petal: ['.+.+.', '+*+*+', '+**+.', '.++..', '.+...']
  };
  FT.skinMote = function (ctx, spec, x, y, size) {
    const pattern = marks[spec.motif];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) {
      const c = pattern[j][i];
      if (c === '.') continue;
      ctx.fillStyle = c === '+' ? spec.color : '#fff8d5';
      ctx.fillRect(x + (i - 2) * size, y + (j - 2) * size, size, size);
    }
  };
  FT.extend(FT.Renderer, class {
    drawSkinTrail(ctx, u, x, y, hit) {
      const spec = FT.SKINS[this.b.def.skin];
      if (!spec || this.calm || this.eye || this.fastEffects || u.flash || u.stun) return;
      const angle = hit ? u.facing : Math.atan2(u.py - u.y, u.px - u.x);
      const t = this.clock, alpha = ctx.globalAlpha;
      ctx.save();
      for (let i = 0; i < (hit ? 5 : 3); i++) {
        const p = (t * (hit ? 3.5 : 2) + i * 0.38) % 1;
        const a = angle + (hit ? (i - 2) * 0.65 : Math.sin(i * 4 + t) * 0.36);
        const r = hit ? 11 + p * 19 : 7 + p * 16;
        const px = Math.round(x + Math.cos(a) * r);
        const py = Math.round(y + Math.sin(a) * r * 0.64 - (hit ? 14 : 2) - p * 8);
        ctx.globalAlpha = alpha * Math.sin(p * Math.PI) * 0.94;
        if (i % 3 === 0) FT.skinMote(ctx, spec, px, py, 1);
        else { ctx.fillStyle = spec.color; ctx.fillRect(px, py, 2, 2); }
      }
      ctx.restore();
    }
  });
})();
