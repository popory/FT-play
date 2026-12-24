// 길잡이: 화면 밖의 목표를 가리키는 화살표와 미니맵.
(function () {
  const { SQUAD_COLOR, ENEMY_COLOR } = FT;

  FT.extend(FT.Renderer, class {
    // 목표가 화면 밖에 있으면 가장자리에 방향을 표시한다.
    drawPointer(ctx) {
      const b = this.b, goal = FT.GOALS[b.goal.kind], t = goal.focus && goal.focus(b);
      if (!t) return;
      const v = this.view, cx = v.x + this.viewW / 2, cy = v.y + this.viewH / 2;
      const dx = t.x - cx, dy = t.y - cy;
      const scale = this.viewH / window.innerHeight;
      const blocked = (x, y, margin) => this.panels.some(box =>
        x >= box.left * scale - margin && x <= box.right * scale + margin &&
        y >= box.top * scale - margin && y <= box.bottom * scale + margin);
      const hw = this.viewW / 2, hh = this.viewH / 2;
      if (Math.abs(dx) < hw - 10 && Math.abs(dy) < hh - 10 && !blocked(dx + hw, dy + hh, 5)) return;
      // 패널이 커져도 화살표와 글자가 드러나는 가장 바깥 지점을 고른다.
      const a = Math.atan2(dy, dx), ux = Math.cos(a), uy = Math.sin(a);
      let k = Math.min((hw - 24) / Math.abs(ux), (hh - 24) / Math.abs(uy));
      while (k > 50 && (blocked(hw + ux * k, hh + uy * k, 20) ||
        blocked(hw + ux * (k - 24), hh + uy * (k - 18), 14))) k -= 6;
      const x = cx + ux * k, y = cy + uy * k;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.fillStyle = '#1c1622';
      ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-9, -12); ctx.lineTo(-4, 0); ctx.lineTo(-9, 12); ctx.fill();
      ctx.fillStyle = b.goal.kind === 'slay' ? ENEMY_COLOR : '#ffd95a';
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8); ctx.fill();
      ctx.restore();
      this.label(ctx, b.goal.kind === 'slay' ? '적장' : b.goal.kind === 'defend' ? '군기' : '목표', x - Math.cos(a) * 24, y - Math.sin(a) * 18, 10, '#fff3c4');
    }

    drawMinimap() {
      const g = this.miniCtx, b = this.b;
      const s = this.mini.width / b.map.width;
      g.drawImage(this.miniBase, 0, 0);
      g.fillStyle = 'rgba(15,12,20,.25)';
      g.fillRect(0, 0, this.mini.width, this.mini.height);
      if (FT.GOALS[b.goal.kind].radius) {
        g.strokeStyle = '#ffd95a'; g.lineWidth = 3;
        g.beginPath(); g.arc(b.goal.x * s, b.goal.y * s, FT.GOALS[b.goal.kind].radius * s, 0, 7); g.stroke();
      }
      for (const p of b.points) {
        const x = Math.round(p.x * s), y = Math.round(p.y * s), r = Math.round(p.radius * s);
        const ring = (radius, width, color, amount = 1) => {
          g.strokeStyle = color; g.lineWidth = width;
          g.beginPath(); g.arc(x, y, radius, -Math.PI / 2, Math.PI * (2 * amount - 0.5)); g.stroke();
        };
        // 바깥 고리는 소유 진영, 안쪽 호는 전장과 같은 방향으로 채워지는 점령 게이지다.
        const amount = Math.abs(p.meter);
        const width = amount === 1 ? 5 : 3;
        ring(r, width + 2, '#211c2c');
        ring(r, width, p.owner === 'ally' ? '#8fe9ff' : p.owner ? '#ff9482' : '#ffe5a3');
        if (amount > 0 && amount < 1) {
          ring(r - 4, 5, '#211c2c');
          ring(r - 4, 3, p.meter > 0 ? '#74d8ff' : '#ff846c', amount);
        }
      }
      // 병력이 겹쳐도 적장과 조작 병사의 표식이 묻히지 않게 그리는 순서를 나눈다.
      const drawMarker = u => {
        if (u.hidden && u.team === 'enemy') return;
        const mine = u === b.controlled;
        const r = u.isTarget ? 7 : mine ? 4 : u.type.scale ? 4 : 3;
        const x = Math.round(u.x * s), y = Math.round(u.y * s);
        g.fillStyle = '#17131c';
        g.fillRect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2);
        g.fillStyle = mine ? '#ffd95a' : u.team === 'ally' ? SQUAD_COLOR[u.squad] : ENEMY_COLOR;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      };
      for (const u of b.units) {
        if (!u.isTarget && u !== b.controlled) drawMarker(u);
      }
      for (const u of b.units) {
        if (u.isTarget && u !== b.controlled) drawMarker(u);
      }
      for (const p of this.pings) { // 증원이 나타난 곳
        const k = p.t % 1;
        g.globalAlpha = 1 - k;
        g.strokeStyle = '#ff5b4d'; g.lineWidth = 4;
        g.beginPath(); g.arc(p.x * s, p.y * s, 6 + k * 34, 0, 7); g.stroke();
      }
      g.globalAlpha = 1;
      g.strokeStyle = 'rgba(255,255,255,.8)';
      g.lineWidth = 2;
      g.strokeRect(this.view.x * s, this.view.y * s, this.viewW * s, this.viewH * s);
      if (b.units.includes(b.controlled)) drawMarker(b.controlled);
    }
  });
})();
