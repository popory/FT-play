// 고지에서 달려 내려가는 병사의 발밑에 금빛 갈매기 무늬를 그린다. 첫 타격에 힘이 남아 있는 동안만 보인다.
(function () {
  FT.extend(FT.Renderer, class {
    drawDownhill(ctx, list) {
      const now = this.b.time;
      for (const { u, x, y } of list) {
        if (!u || !u.downhill || now > u.downhill.until || u === this.b.controlled || u.fleeing) continue;
        const fast = Math.hypot(u.vx, u.vy) > 10;
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y) + 8);
        ctx.rotate(fast ? Math.atan2(u.vy, u.vx) : u.facing);
        // 달리는 쪽 앞에 두 겹으로 놓는다. 어두운 테두리가 풀밭과 갈라 준다.
        for (const [color, width] of [['#2b2134', 5], ['#ffd76a', 2]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          for (const at of [13, 19]) { ctx.moveTo(at - 5, -7); ctx.lineTo(at, 0); ctx.lineTo(at - 5, 7); }
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  });
})();
