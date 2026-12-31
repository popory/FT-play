// 보스 시전은 가장자리의 붉은 빛과 모이는 불씨로, 발동은 갈라진 땅과 내뻗는 열기로 구분한다.
// 위험 예고와 병사보다 먼저 그린다. 전투 시간이나 공격 영역은 바꾸지 않는다.
(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const { round, sin, cos } = Math;
  const tau = 2 * Math.PI;

  // 길게 뻗은 불꽃 한 줄. 밝은 끝에서 뒤쪽으로 가늘어진다.
  function streak(g, x, y, len, w) {
    g.fillStyle = '#fb553f';
    g.beginPath();
    g.moveTo(x - len, y);
    g.lineTo(x - w, y - w);
    g.lineTo(x + w, y);
    g.lineTo(x - w, y + w);
    g.fill();
    g.fillStyle = '#ffe197';
    g.fillRect(round(x - len * 0.45), round(y), round(len * 0.45), 1);
    g.fillStyle = '#fff4ce';
    g.fillRect(round(x) - 1, round(y) - 1, 2, 2);
  }

  function windup(g, r, u) {
    const c = u.cast, move = u.type?.moves?.[c.name];
    if (!move) return;
    if (c.wait <= 0) {
      if (c.name !== 'charge') return;
      // 달린 만큼만 잔상을 남겨 벽 뒤로 꼬리가 튀어나가지 않게 한다.
      g.translate(round(u.x), round(u.y) - 9);
      g.rotate(c.angle);
      const d = Math.min(96, move.len - c.left);
      const tail = g.createLinearGradient(-d, 0, 4, 0);
      tail.addColorStop(0, '#f4451400');
      tail.addColorStop(0.8, '#fa7d33a6');
      tail.addColorStop(1, '#ffedbeee');
      g.fillStyle = tail;
      g.fillRect(-d, -25, d, 41);
      for (let i = -4; i <= 3; i++) {
        const ripple = sin(c.left / 7 + i * 4);
        streak(g, 0, i * 6 + ripple, d * (0.8 + 0.2 * ripple), 3);
      }
      return;
    }
    const p = FT.clamp(1 - c.wait / move.windup, 0, 1);
    const { x, y } = r.view, w = r.viewW, h = r.viewH;
    const tint = g.createRadialGradient(u.x, u.y, 0, u.x, u.y, Math.hypot(w, h) * 0.56);
    tint.addColorStop(0, '#ff673c77');
    tint.addColorStop(0.36, '#8f294025');
    tint.addColorStop(1, '#580f32a0');
    g.globalAlpha = p * 0.83;
    g.fillStyle = tint;
    g.fillRect(x, y, w, h);
    g.translate(round(u.x), round(u.y) - 12);
    g.globalAlpha = p;
    for (let i = 0; i < 14; i++) {
      g.rotate(tau / 14);
      const d = 22 + (1 - p) * (45 + 24 * sin(i * 7));
      streak(g, -d, 0, 6 + 15 * p, 2);
    }
  }

  // 균열은 처음부터 판정 거리 안에 남고 불씨만 흔적을 따라 움직인다.
  function fracture(g, len, width, p, seed) {
    const n = Math.ceil(len / 9);
    g.beginPath();
    g.moveTo(0, 0);
    for (let i = 1; i <= n; i++) {
      const x = round(i * len / n), y = round(sin(seed + i * 4) * width);
      g.lineTo(x, y);
      if (i % 3 === 1) {
        g.lineTo(x - 6, round(y * 2.2));
        g.moveTo(x, y);
      }
    }
    g.strokeStyle = '#632c39';
    g.lineWidth = 5;
    g.stroke();
    g.strokeStyle = p < 0.35 ? '#ffdf91' : '#ff7952';
    g.lineWidth = 2;
    g.stroke();
    const d = len * (1 - (1 - p) ** 4);
    streak(g, d, 0, Math.min(d, 36), 3);
  }

  function strike(g, f, p) {
    g.translate(round(f.x), round(f.y));
    g.globalAlpha = 1 - p * p;
    g.lineJoin = 'bevel';
    if (f.len) {
      g.rotate(f.angle);
      const heat = g.createLinearGradient(0, -f.width / 2, 0, f.width / 2);
      heat.addColorStop(0, '#ff4c3900');
      heat.addColorStop(0.5, '#ff6547df');
      heat.addColorStop(1, '#ff4c3900');
      g.fillStyle = heat;
      g.fillRect(0, -f.width / 2, f.len, f.width);
      fracture(g, f.len, f.width / 8, p, f.angle + f.y);
      for (let i = 0; i < 8; i++) {
        const x = f.len * ((i % 4 + p) / 4);
        streak(g, x, (i < 4 ? 1 : -1) * (10 + 4 * sin(i * 7)), Math.min(x, 36), 2);
      }
      return;
    }
    // 포격과 내려찍기는 충격 지점에서 치솟는 불티를 먼저 그리고 금이 간 바닥을 남긴다.
    const height = f.r * (1 - p) * 2.1;
    const column = g.createLinearGradient(0, -height, 0, 0);
    column.addColorStop(0, '#f5361900');
    column.addColorStop(0.6, '#ff613594');
    column.addColorStop(1, '#ffdf87db');
    g.fillStyle = column;
    for (let i = -3; i <= 3; i++) {
      const x = round(i * f.r * 0.21);
      const h = round(height * (1 - Math.abs(i) * 0.16));
      g.beginPath();
      g.moveTo(x - 9, 2);
      g.lineTo(x * 1.35, -h);
      g.lineTo(x + 9, 2);
      g.fill();
    }
    const heat = g.createRadialGradient(0, 0, 0, 0, 0, f.r);
    heat.addColorStop(0, '#fff9cd');
    heat.addColorStop(0.42, '#ff693db8');
    heat.addColorStop(1, '#d12b4800');
    g.fillStyle = heat;
    g.fillRect(-f.r, -f.r, f.r * 2, f.r * 2);
    for (let i = 0; i < 9; i++) {
      g.rotate(tau / 9);
      fracture(g, f.r * (0.76 + 0.16 * sin(i * 4)), 4, p, i);
    }
  }

  FT.extend(FT.Renderer, class {
    bossImpact(e) {
      if (still.matches || !this.b.def.boss) return;
      // 낙석과 일반 병사의 벽 충돌은 같은 이벤트를 쓰므로 제외한다.
      const boss = this.b.targets[0];
      if (!boss?.type?.moves) return;
      if (e.type === 'slam' && !Object.values(boss.type.moves).some(m => m.radius === e.radius)) return;
      if (e.type === 'crash' && e.unit !== boss) return;
      this.addFx('bossLight', FT.CONFIG.flare.boss, {
        x: e.x, y: e.y, r: e.radius || 47, angle: e.angle, len: e.len, width: e.width
      });
      return true;
    }

    // 처음 모습을 드러낼 때 한 번, 새 기술이 열릴 때 한 번씩 짧은 문장을 펼친다.
    drawBossCrest(g, u, x, y) {
      if (this.eye || u.dead || u.hidden) return;
      const ice = u.typeId === 'bossVarg', phase = u.phase || 1;
      if (this.crestUnit !== u || this.crestPhase !== phase) {
        this.crestUnit = u; this.crestPhase = phase; this.crestAt = this.clock;
      }
      const elapsed = this.clock - this.crestAt;
      const spread = this.calm ? 0 : Math.max(0, 1 - elapsed / FT.CONFIG.jobArt.entrance);
      if (!spread && phase === 1 && !u.cast) return;
      g.save();
      g.translate(Math.round(x), Math.round(y - 21));
      const edge = ice ? '#a5eafe' : '#ffbb55', base = ice ? '#34476c' : '#7f2946';
      for (const side of [-1, 1]) {
        g.save(); g.scale(side, 1);
        const lift = u.cast?.name === 'charge' ? 9 : 0;
        for (let i = 0; i < phase; i++) {
          const a = 11 + i * 4, b = -6 + i * 5 + lift;
          g.fillStyle = base; g.fillRect(a, b, 9, 7);
          g.fillStyle = edge; g.fillRect(a, b, 8, 2);
          g.fillRect(a + 5, b - 3, 3, 4);
        }
        if (spread > 0) {
          g.globalAlpha = Math.min(1, spread * 3);
          const length = 12 + Math.round(48 * Math.sin(spread * Math.PI));
          for (let k = 0; k < length; k += 3) {
            const a = 15 + k, b = -12 + Math.round(3 * Math.sin(k / 10 + spread * 6));
            g.fillStyle = base; g.fillRect(a, b, 3, 18 - k % 7);
            g.fillStyle = edge; g.fillRect(a, b, 3, 2);
            if (k < length - 9) g.fillRect(a, b + 11, 3, 1);
          }
        }
        g.restore();
      }
      g.restore();
    }

    drawBossLight(ctx, dt) {
      if (still.matches || this.eye || !this.b.def.boss) return;
      const u = this.b.targets[0];
      if (u?.cast && !u.dead && this.b.status === 'playing') {
        ctx.save();
        windup(ctx, this, u);
        ctx.restore();
      }
      // 여러 곳에 동시에 떨어져도 전체 조명은 한 번만 칠한다.
      let lit = false;
      for (const f of this.fx) {
        if (f.kind !== 'bossLight') continue;
        const p = (f.t + dt) / f.dur;
        if (p >= 1) continue;
        if (!lit) {
          ctx.save();
          ctx.globalAlpha = (1 - p) ** 2;
          const w = this.viewW, h = this.viewH, x = this.view.x, y = this.view.y;
          const cx = x + w / 2, cy = y + h / 2;
          const edge = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(w, h) / 2);
          edge.addColorStop(0, '#f1824824');
          edge.addColorStop(1, '#490a28d4');
          ctx.fillStyle = edge;
          ctx.fillRect(x, y, w, h);
          ctx.restore();
          lit = true;
        }
        ctx.save();
        strike(ctx, f, p);
        ctx.restore();
      }
    }
  });
})();
