// 강의 급류. 물에 빠진 적의 물보라와, 적을 빠뜨릴 준비가 된 다리의 물살 표시를 그린다.
(function () {
  FT.extend(FT.Renderer, class {
    // 지키는 병사가 있고 다시 쓸 수 있는 다리의 하류에 흐르는 쪽을 가리키는 겹화살촉을 둔다.
    drawCurrent(ctx) {
      const b = this.b;
      if (b.def.mapKind !== 'river') return;
      for (const p of b.points) {
        if (!FT.River.ready(b, p) || !b.units.some(u => FT.dist(u, p) < p.radius + 46 && FT.River.guarding(b, u))) continue;
        const from = FT.River.lane(b, p)[0], x = Math.round(from.x), y = Math.round(from.y) + (this.calm ? 0 : Math.round(Math.sin(this.clock * 4) * 2));
        ctx.save();
        for (const [color, width] of [['#16384f', 6], ['#c9fbff', 3]]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          for (const dy of [-2, 7]) { ctx.moveTo(x - 10, y + dy - 6); ctx.lineTo(x, y + dy); ctx.lineTo(x + 10, y + dy - 6); }
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 허리까지 잠긴 모습. 몸의 아래쪽을 잘라 내고 물결을 두른다.
    drawAdrift(ctx, u, x, y) {
      const line = Math.round(y) - 5, wave = this.calm ? 0 : Math.sin(this.clock * 9 + u.id), t = this.b.time - u.adrift.from;
      ctx.save();
      ctx.beginPath(); ctx.rect(x - 60, line - 90, 120, 90); ctx.clip();
      this.drawUnit(ctx, u, x, y + 1 + wave);
      ctx.restore();
      ctx.save();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#e4ffff';
      ctx.beginPath(); ctx.ellipse(x, line, u.r + 4 + wave, 4, 0, 0, 7); ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#8de2d9';
      ctx.beginPath(); ctx.ellipse(x, line + 1, u.r + 9 - wave, 7, 0, 0, 7); ctx.stroke();
      if (t < 0.45 && !this.calm) { // 빠지는 순간 튀는 물방울
        ctx.globalAlpha = 1 - t / 0.45;
        ctx.fillStyle = '#e4ffff';
        for (let i = 0; i < 10; i++) {
          const a = Math.PI * (0.1 + i * 0.09), far = 14 + t * 60 + i % 3 * 5;
          ctx.fillRect(Math.round(x + Math.cos(a) * far), Math.round(line - Math.sin(a) * far + t * t * 90), 3, 3);
        }
      }
      ctx.restore();
    }
  });
})();
