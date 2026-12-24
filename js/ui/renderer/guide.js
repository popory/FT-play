// 길잡이: 화면 밖의 목표를 가리키는 화살표와 미니맵.
(function () {
  const { SQUAD_COLOR, ENEMY_COLOR } = FT;

  FT.extend(FT.Renderer, class {
    // 목표가 화면 밖에 있으면 가장자리에 방향을 표시한다.
    drawPointer(ctx) {
      const b = this.b, goal = FT.GOALS[b.goal.kind], t = goal.focus && goal.focus(b);
      if (!t) return;
      const v = this.view, w = this.viewW, h = this.viewH, scale = h / window.innerHeight;
      const panel = (x, y, m) => this.panels.some(p => p.width && p.height &&
        x >= p.left * scale - m && x <= p.right * scale + m &&
        y >= p.top * scale - m && y <= p.bottom * scale + m);
      const tx = t.x - v.x, ty = t.y - v.y;
      if (tx > 10 && tx < w - 10 && ty > 10 && ty < h - 10 && !panel(tx, ty, 5)) return;

      // 전장 끝이나 조작 교대 중에는 병사와 화면 중심이 다르다.
      const cx = b.controlled.x - v.x, cy = b.controlled.y - v.y;
      const dx = tx - cx, dy = ty - cy, distance = Math.hypot(dx, dy);
      if (!distance) return;
      const ux = dx / distance, uy = dy / distance, a = Math.atan2(dy, dx);
      const clear = (x, y, m) => x >= m && x <= w - m && y >= m && y <= h - m &&
        !panel(x, y, m) && (Math.abs(x - cx) > 18 + m || y < cy - 55 - m || y > cy + 7 + m);

      // 병사와 목표를 잇는 선에서 가장 바깥 자리를 찾고, 좁으면 방향을 유지한 채 옆으로 비킨다.
      const locate = (ox, oy, limit, min) => {
        const edgeX = ux ? ((ux > 0 ? w - 22 : 22) - ox) / ux : Infinity;
        const edgeY = uy ? ((uy > 0 ? h - 22 : 22) - oy) / uy : Infinity;
        for (let d = Math.min(limit, edgeX, edgeY); d >= min; d -= 8) {
          const x = ox + ux * d, y = oy + uy * d;
          if (clear(x, y, 19) && clear(x - ux * 24, y - uy * 18, 14)) return { x, y, d };
        }
      };
      let spot;
      if (cx >= 0 && cx <= w && cy >= 0 && cy <= h) {
        let near;
        for (const offset of [0, 24, -24, 48, -48, 72, -72, 96, -96]) {
          const candidate = locate(cx - offset * uy, cy + offset * ux, distance, -48);
          if (!candidate) continue;
          if (candidate.d >= 0) { spot = candidate; break; }
          // 목표 쪽이 패널로 꽉 찼다면 병사 곁에서 최소한만 물러난다.
          if (!near || candidate.d > near.d) near = candidate;
        }
        spot ??= near;
      }
      // 지휘판 바로 앞이나 카메라가 병사에게 도착하기 전에는 화면 안쪽에서 빈자리를 찾는다.
      if (!spot) {
        for (const offset of [0, 44, -44, 88, -88]) {
          spot = locate(w / 2 - offset * uy, h / 2 + offset * ux, Infinity, -80);
          if (spot) break;
        }
      }
      if (!spot) return;
      const x = v.x + spot.x, y = v.y + spot.y;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.fillStyle = '#1c1622';
      ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-9, -12); ctx.lineTo(-4, 0); ctx.lineTo(-9, 12); ctx.fill();
      ctx.fillStyle = b.goal.kind === 'slay' ? ENEMY_COLOR : '#ffd95a';
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8); ctx.fill();
      ctx.fillStyle = b.goal.kind === 'slay' ? '#ffaf8a' : '#fff2b1';
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.fill();
      ctx.restore();
      this.label(ctx, b.goal.kind === 'slay' ? '적장' : b.goal.kind === 'defend' ? '군기' : '목표', x - ux * 24, y - uy * 18, 10, '#fff3c4');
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
