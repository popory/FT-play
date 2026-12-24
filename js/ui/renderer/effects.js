// 화면 효과 그리기. 새 효과는 DRAW에 항목을 더하면 된다.
(function () {
  const lineOf = team => (team === 'ally' ? '#eaf4ff' : '#ffd0bf');
  const ring = (ctx, x, y, rx, ry = rx) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); };

  // 효과 종류별 그리기. p는 0에서 1까지 지나간 정도, r은 렌더러다. 투명도는 1 - p²으로 맞춰진 채 넘어온다.
  const DRAW = {
    num(ctx, f, p, r) {
      const color = f.color || (f.team === 'ally' ? '#ff8a7a' : f.flank ? '#ffd95a' : '#ffffff');
      r.label(ctx, f.text + (f.flank ? '!' : ''), f.x, f.y - 16 * (1 - (1 - p) ** 2), f.flank ? 13 : 10, color);
    },
    shout(ctx, f, p, r) {
      const up = f.unit === r.b.controlled ? 62 : 46; // 조작 캐릭터는 머리 위 화살표보다 높이 띄운다
      r.label(ctx, f.text, f.unit.x, f.unit.y - up - p * 6, 11, f.bad ? '#ff8a7a' : '#fff3c4');
    },
    spark(ctx, f, p, r, dt) {
      f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 220 * dt;
      ctx.fillStyle = f.color;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), 2, 2);
    },
    dust(ctx, f, p) {
      ctx.globalAlpha = 0.35 * (1 - p);
      ctx.fillStyle = '#d8cfa8';
      ctx.beginPath(); ctx.arc(f.x, f.y - p * 5, f.r * (1 + p), 0, 7); ctx.fill();
    },
    impact(ctx, f, p) { // 베인 자리에서 번쩍이는 네 갈래 빛
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = f.spin + i * Math.PI / 4, r = i % 2 ? 2.5 : f.r * (1 - p * 0.4);
        ctx.lineTo(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r);
      }
      ctx.fill();
    },
    slash(ctx, f, p) { (f.thrust ? thrust : f.wide ? crescent : swing)(ctx, f, p); },
    spin(ctx, f, p) {
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 7 * (1 - p) + 1;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.45 + p * 0.55), p * 9, p * 9 + 4.6); ctx.stroke();
    },
    blast(ctx, f, p) {
      ctx.fillStyle = '#ff9b3d';
      ctx.globalAlpha *= 0.5;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.4 + p * 0.6), 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 3 * (1 - p) + 0.5; ctx.stroke();
    },
    wave(ctx, f, p) {
      const r = f.r * (0.1 + p * 0.9);
      ctx.globalAlpha *= 0.7;
      ctx.strokeStyle = f.color; ctx.lineWidth = 3 * (1 - p) + 0.5;
      ring(ctx, f.x, f.y, r, r * 0.62); ctx.stroke();
    },
    ping(ctx, f, p) {
      ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 2;
      ring(ctx, f.unit.x, f.unit.y, 44 * (1 - p) + 12, 24 * (1 - p) + 7); ctx.stroke();
    },
    beam(ctx, f, p) {
      const w = 18 * (1 - p) + 1;
      ctx.fillStyle = '#ffe9a0';
      ctx.globalAlpha *= 0.55;
      ctx.fillRect(f.unit.x - w / 2, f.unit.y - 86, w, 88);
      ring(ctx, f.unit.x, f.unit.y + 1, 16, 8); ctx.fill();
    },
    mark(ctx, f, p) {
      const x = f.unit.x, y = f.unit.y - 45 + (f.still ? 0 : f.dir * p * 8), d = f.dir * 4;
      ctx.fillStyle = f.color;
      ctx.beginPath(); ctx.moveTo(x - 6, y - d); ctx.lineTo(x + 6, y - d); ctx.lineTo(x, y + d); ctx.fill();
    }
  };

  // ── 무기별 궤적 ──
  function thrust(ctx, f, p) {
    const c = Math.cos(f.angle), s = Math.sin(f.angle), far = f.r * (0.8 + p * 0.3);
    ctx.strokeStyle = lineOf(f.team);
    ctx.lineWidth = 2.5 * (1 - p) + 0.5;
    ctx.beginPath(); ctx.moveTo(f.x + c * f.r * 0.5, f.y + s * f.r * 0.5); ctx.lineTo(f.x + c * far, f.y + s * far); ctx.stroke();
  }
  // 영웅의 베기는 함께 베이는 범위를 초승달로 보여준다.
  function crescent(ctx, f, p) {
    const half = f.wide / 2, to = f.angle - half + f.wide * Math.min(1, p * 1.8), from = Math.max(f.angle - half, to - f.wide * 0.85);
    ctx.fillStyle = '#eaf4ff';
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, from, to);
    ctx.arc(f.x + Math.cos(f.angle) * 2, f.y + Math.sin(f.angle) * 2, f.r * (0.66 + p * 0.25), to, from, true);
    ctx.fill();
  }
  function swing(ctx, f, p) {
    const a = f.angle - 0.9 + p * 1.2;
    ctx.strokeStyle = lineOf(f.team);
    ctx.lineWidth = 3 * (1 - p) + 0.5;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 0.85, a, a + 0.8); ctx.stroke();
  }

  FT.extend(FT.Renderer, class {
    drawFx(ctx, dt) {
      // 일시정지 중에는 시간이 흐르지 않으므로 이전 병사의 전환 고리는 즉시 지운다.
      let latest;
      for (const f of this.fx) if (f.kind === 'ping') latest = f;
      if (latest) {
        const current = latest.unit === this.b.controlled && !latest.unit.dead;
        this.fx = this.fx.filter(f => f.kind !== 'ping' || (current && f === latest));
      }
      for (const f of this.fx) {
        f.t += dt;
        const p = Math.min(1, f.t / f.dur);
        ctx.globalAlpha = 1 - p * p;
        DRAW[f.kind](ctx, f, p, this, dt);
      }
      ctx.globalAlpha = 1;
      if (this.b.rockfall?.wait > 0) this.drawFallWarning(ctx, this.b.rockfall);
      if (dt) this.fx = this.fx.filter(f => f.t < f.dur);
    }
  });
})();
