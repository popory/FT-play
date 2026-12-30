// 단련한 영웅이 곁의 병사를 지켜 주는 범위. 단계가 오를수록 조금 짙다. 규칙은 js/sim/growth.js의 coverMult에 있다.
FT.extend(FT.Renderer, class {
  drawCover(ctx, alpha) {
    const b = this.b, rank = b.def.training?.vitality, h = b.hero;
    if (!rank || h.dead || this.eye || b.status !== 'playing') return;
    const { radius } = FT.GROWTH.training.vitality.cover;
    const x = h.px + (h.x - h.px) * alpha, y = h.py + (h.y - h.py) * alpha, dot = radius * Math.PI / 60;
    ctx.save();
    ctx.lineWidth = 2;
    ctx.setLineDash([dot * 0.6, dot * 1.4]);
    ctx.strokeStyle = `rgba(150, 232, 205, ${0.2 + rank * 0.07})`;
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
});
