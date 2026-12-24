// 땅 위의 것: 물결, 목표 범위와 깃발, 사수 자리, 보스 기술 예고, 나무와 바위.
(function () {
  const { SQUAD_COLOR, ENEMY_COLOR } = FT;

  FT.extend(FT.Renderer, class {
    drawField(ctx) {
      ctx.save();
      for (const p of this.b.points) {
        const color = p.owner === 'ally' ? '#8fe9ff' : p.owner === 'enemy' ? '#ff9482' : '#ffe5a3';
        ctx.fillStyle = color + '1a';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 5]);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, 7); ctx.stroke(); ctx.fill();
        ctx.setLineDash([]);
        ctx.strokeStyle = p.meter > 0 ? '#74d8ff' : '#ff846c';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, -Math.PI / 2, -Math.PI / 2 + Math.abs(p.meter) * Math.PI * 2); ctx.stroke();
        this.pointLabel(ctx, p, color);
      }
      const f = this.b.rockfall;
      if (f && f.wait > 0) {
        ctx.fillStyle = '#ff912840';
        ctx.strokeStyle = '#ffbb61';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.radius, 0, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(f.x, f.y, f.radius * (1 - f.wait / 2.1), 0, 7); ctx.fill();
        this.label(ctx, '낙석 ' + f.wait.toFixed(1), f.x, f.y - f.radius - 10, 13, '#ffde8a');
      } else if (f) {
        const img = this.terrain.sprites.rock[1];
        ctx.globalAlpha = f.block ? 1 : 0.4;
        ctx.drawImage(img, f.x - 22, f.y - 27);
        if (f.block) this.label(ctx, '봉쇄 ' + Math.ceil(f.life), f.x, f.y - 32, 10, '#ffcf96');
      }
      ctx.restore();
    }

    drawRipples(ctx) {
      ctx.fillStyle = '#9fd0e8';
      for (const r of this.terrain.ripples) {
        const s = Math.sin(this.clock * 1.6 + r.p);
        if (s > 0.2) { ctx.globalAlpha = (s - 0.2) * 0.7; ctx.fillRect(Math.round(r.x), Math.round(r.y), 6, 1); }
      }
      ctx.globalAlpha = 1;
    }

    // 지켜야 할 곳이나 도착해야 할 곳의 범위
    drawZone(ctx) {
      const b = this.b, z = b.goal, goal = FT.GOALS[z.kind];
      if (!goal.radius) return;
      const lost = b.capture > 0;
      ctx.fillStyle = lost ? 'rgba(240, 96, 90, .16)' : 'rgba(255, 217, 90, .10)';
      ctx.strokeStyle = lost ? ENEMY_COLOR : '#ffd95a';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -this.clock * 14;
      ctx.beginPath(); ctx.arc(z.x, z.y, goal.radius, 0, 7); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      if (lost) { // 빼앗긴 정도를 굵은 호로 보여준다
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(z.x, z.y, goal.radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, b.capture / FT.CONFIG.goals.defend.captureTime)); ctx.stroke();
      }
    }

    drawFlag(ctx, z) {
      const x = Math.round(z.x), y = Math.round(z.y), wave = Math.round(Math.sin(this.clock * 4));
      ctx.fillStyle = 'rgba(15,20,10,.35)';
      ctx.beginPath(); ctx.ellipse(x, y, 9, 4, 0, 0, 7); ctx.fill();
      const defend = z.kind === 'defend';
      const ink = '#362939', cloth = defend ? '#548bc3' : '#dda24d';
      const light = defend ? '#9bcae4' : '#ffe09b', fold = defend ? '#365c92' : '#ab593b';
      const dot = (dx, dy, w, h, color) => {
        ctx.fillStyle = color;
        ctx.fillRect(x + dx, y + dy, w, h);
      };
      // 깃대는 금속 장식 아래에 한 줄의 밝은 결을 남긴다.
      dot(-2, -49, 5, 50, ink);
      dot(-1, -48, 3, 48, '#935f40');
      dot(-1, -48, 1, 47, '#d39d62');
      dot(-3, -50, 7, 5, ink);
      dot(-1, -52, 3, 9, ink);
      dot(-2, -49, 5, 3, '#d49648');
      dot(-1, -51, 3, 4, '#ffe1a0');
      // 깃대 옆의 문양은 고정하고 접힌 끝자락만 두 단계로 펄럭인다.
      dot(2, -46, 18, 19, ink);
      dot(3, -45, 16, 17, cloth);
      dot(3, -45, 16, 1, light);
      dot(3, -30, 16, 2, fold);
      dot(18, -45 + wave, 6, 19, ink);
      dot(19, -44 + wave, 4, 17, fold);
      const tip = -46 + wave * 2;
      dot(22, tip, 7, 19, ink);
      dot(23, tip + 1, 5, 17, cloth);
      dot(23, tip + 1, 5, 1, light);
      dot(23, tip + 16, 5, 2, fold);
      if (defend) {
        // 방어전은 방패, 돌파전은 앞으로 향한 꺾쇠로 구분한다.
        dot(6, -42, 10, 7, '#fff1cb');
        dot(7, -35, 8, 2, '#fff1cb');
        dot(9, -33, 4, 1, '#fff1cb');
        dot(8, -40, 6, 4, fold);
        dot(10, -36, 2, 2, fold);
        dot(10, -40, 2, 4, light);
      } else {
        for (let i = 0; i < 5; i++) {
          dot(6 + i, -42 + i, 4, 10 - 2 * i, '#fff1cb');
          dot(10 + i, -42 + i, 3, 10 - 2 * i, fold);
        }
      }
    }

    drawHoldSpots(ctx) {
      for (const s of [1, 2]) {
        const o = this.b.orders[s];
        if (o.name !== 'hold') continue;
        ctx.strokeStyle = SQUAD_COLOR[s];
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.7;
        for (const [u, p] of o.spots) {
          if (u.dead || u === this.b.controlled) continue;
          ctx.strokeRect(p.x - 7, p.y - 4, 14, 8);
        }
        ctx.globalAlpha = 1;
      }
    }

    // 보스 기술 예고. 안쪽이 다 차면 맞는다.
    drawTelegraphs(ctx) {
      if (this.b.status !== 'playing') return;
      for (const t of this.b.telegraphs) {
        const p = Math.min(1, t.t / t.dur);
        ctx.save();
        // 돌진과 내려찍기는 시전 중 밀려난 보스의 실제 위치와 조작 병사의 반경으로 판정한다.
        // 추적 망치, 포격, 충격파, 파열은 시전 때 고정된 영역을 그대로 쓴다.
        const move = t.owner.cast?.name;
        const origin = move === 'charge' || move === 'slam' ? t.owner : t;
        ctx.translate(origin.x, origin.y);
        ctx.fillStyle = 'rgba(230, 50, 40, .22)';
        ctx.strokeStyle = 'rgba(255, 90, 70, .9)';
        ctx.lineWidth = 2;
        if (t.kind === 'circle') {
          const r = move === 'slam' ? t.r + this.b.controlled.r / 2 : t.r;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, r * p, 0, 7); ctx.fill();
        } else if (move === 'charge') {
          // 첫 이동부터 끝 지점까지의 원형 충돌 범위를 잇는다. 장애물에 부딪히면 도중에 멈춘다.
          const r = t.width / 2 + this.b.controlled.r;
          const first = Math.min(t.len, t.owner.type.moves.charge.speed * FT.CONFIG.step);
          const length = t.len - first + 2 * r;
          ctx.rotate(t.angle);
          ctx.beginPath(); ctx.roundRect(first - r, -r, length, 2 * r, r);
          ctx.fill(); ctx.stroke(); ctx.clip();
          ctx.fillRect(first - r, -r, length * p, 2 * r);
        } else {
          ctx.rotate(t.angle);
          ctx.fillRect(0, -t.width / 2, t.len, t.width); ctx.strokeRect(0, -t.width / 2, t.len, t.width);
          ctx.fillRect(0, -t.width / 2, t.len * p, t.width);
        }
        ctx.restore();
      }
    }

    // 발이 (x, y)에 있는 병사의 몸이 이 그림 뒤로 숨는가
    covers(p, x, y) {
      const img = this.terrain.sprites[p.kind][p.v];
      return p.y > y && Math.abs(p.x - x) < img.width / 2 && p.y - img.height + 6 < y - 16;
    }

    drawProp(ctx, p) {
      const img = this.terrain.sprites[p.kind][p.v];
      ctx.drawImage(img, Math.round(p.x - img.width / 2), Math.round(p.y - img.height + 6));
    }
  });
})();
