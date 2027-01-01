// 협공할 수 있는 동안, 붙들린 적의 발밑에서 쳐야 할 옆과 뒤를 금빛 호로 표시한다. 열린 쪽이 적의 정면이다.
FT.extend(FT.Renderer, class {
  drawPincer(ctx) {
    const b = this.b, front = FT.CONFIG.combat.frontArc * Math.PI / 180;
    for (const s of [1, 2]) {
      if (b.orders[3 - s].name !== 'hold' || !b.allies.some(u => u.squad === s && FT.Pincer.ready(b, u))) continue;
      for (const e of FT.Pincer.held(b, s)) {
        if (e.stun > 0) continue;
        ctx.save();
        ctx.translate(Math.round(e.x), Math.round(e.y) + 1);
        ctx.scale(1, 0.62);
        for (const [color, width] of [['#2b2134', 6], ['#ffd76a', 3]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.arc(0, 0, e.r + 8, e.facing + front, e.facing - front + Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }
});
