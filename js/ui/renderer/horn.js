// 약탈대장의 호령: 부는 동안의 고리와, 호령을 들은 적의 표시. 피해를 주는 붉은 예고와 헷갈리지 않게 보랏빛 점선으로 그린다.
(function () {
  FT.extend(FT.Renderer, class {
    drawHorns(ctx) {
      const b = this.b;
      if (b.status !== 'playing') return;
      for (const u of b.units) {
        if (!u.horn || u.dead || u.hidden) continue;
        const r = u.type.horn.radius, p = FT.clamp((b.time - u.horn.from) / (u.horn.at - u.horn.from), 0, 1);
        const dots = 48;
        ctx.save();
        ctx.translate(Math.round(u.x), Math.round(u.y));
        ctx.fillStyle = 'rgba(176, 92, 214, .1)';
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        // 점이 한 바퀴 밝아지면 호령이 끝난다.
        for (let i = 0; i < dots; i++) {
          const a = i / dots * Math.PI * 2 - Math.PI / 2, x = Math.round(Math.cos(a) * r), y = Math.round(Math.sin(a) * r);
          ctx.fillStyle = '#2c1838';
          ctx.fillRect(x - 3, y - 3, 6, 6);
          ctx.fillStyle = i / dots < p ? '#ffd9ff' : '#a765c9';
          ctx.fillRect(x - 2, y - 2, 4, 4);
        }
        ctx.restore();
      }
    }

    // 사나워진 적은 체력 막대 왼쪽에 위로 솟는 두 겹 화살표를 단다.
    drawRoused(ctx, u, x, top) {
      if (!(u.rousedUntil > this.b.time)) return;
      const cx = Math.round(x) - 17, cy = Math.round(top) - 4;
      ctx.fillStyle = '#2c1838';
      ctx.fillRect(cx - 5, cy - 1, 11, 11);
      ctx.fillStyle = '#f3a2ff';
      for (const y of [1, 5]) for (let d = -3; d <= 3; d++) ctx.fillRect(cx + d, cy + y + Math.abs(d) - (d ? 1 : 0), 1, 2);
    }
  });
})();
