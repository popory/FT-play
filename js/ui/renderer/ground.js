// 땅 위의 것: 물결, 목표 범위와 깃발, 사수 자리, 보스 기술 예고, 나무와 바위.
(function () {
  const { SQUAD_COLOR, ENEMY_COLOR } = FT;

  // 예고 목록은 시전을 시작한 틱부터 시간을 더하지만 실제 기술은 다음 틱부터 센다.
  // 목록이 먼저 비면 아직 발동하지 않은 기술의 판정 범위로 마지막 예고를 그린다.
  function visibleWarnings(b) {
    if (b.telegraphs.length) return b.telegraphs;
    const owner = b.targets.find(u => !u.dead && u.cast?.wait > 0);
    if (!owner) return b.telegraphs;
    const cast = owner.cast, move = owner.type.moves[cast.name];
    const zones = cast.zones || (cast.name === 'charge'
      ? [{ kind: 'line', angle: cast.angle, len: cast.left, width: move.width }]
      : [{ kind: 'circle', r: move.radius }]);
    return zones.map(z => ({ ...z, owner, t: move.windup - cast.wait, dur: move.windup }));
  }

  // 붉은 원의 안쪽에서 밝은 선이 한 바퀴 돌면 준비가 끝난다.
  function circleWarning(ctx, r, p) {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    ctx.clip();
    ctx.beginPath(); ctx.arc(0, 0, r * p, 0, 2 * Math.PI); ctx.fill();
    const start = -Math.PI / 2;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#783938b0';
    ctx.beginPath(); ctx.arc(0, 0, r - 3, 0, 2 * Math.PI); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffdf9b';
    ctx.beginPath(); ctx.arc(0, 0, r - 3, start, start + p * 2 * Math.PI); ctx.stroke();
    // 네 방향의 눈금은 원이 일부 가려져도 남은 시간을 가늠하게 한다.
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#733638';
      ctx.fillRect(-4, 1 - r, 8, 5);
      ctx.fillRect(-2, 6 - r, 4, 2);
      ctx.fillStyle = p >= i / 4 ? '#ffe6af' : '#ff9680';
      ctx.fillRect(-3, 2 - r, 6, 2);
      ctx.fillRect(-1, 4 - r, 2, 2);
      ctx.rotate(Math.PI / 2);
    }
  }

  // 돌진은 다음 발을 디딜 수 있을 때만 피해를 준다. 보스가 밀리면 현재 위치부터 다시 짚는다.
  // sim/boss.js의 돌진과 같은 간격으로 이동해 마지막 짧은 걸음과 지형 모서리도 확인한다.
  function chargeReach(map, t, step) {
    const { owner: u, angle, len } = t;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    let x = u.x, y = u.y, left = len;
    while (left > 0 && step > 0) {
      const go = Math.min(left, step);
      x += dx * go;
      y += dy * go;
      if (x < u.r || y < u.r || x > map.width - u.r || y > map.height - u.r ||
          !map.isClear(x, y, u.r - 1)) break;
      left -= go;
    }
    return len - left;
  }

  // 공격 방향을 따라 띠 양쪽의 화살표가 차례로 밝아진다. 중앙은 발밑 표식을 위해 비운다.
  function lineWarning(ctx, x, length, r, rounded, p, blocked = false) {
    ctx.beginPath();
    if (rounded) ctx.roundRect(x, -r, length, 2 * r, r);
    else ctx.rect(x, -r, length, 2 * r);
    ctx.fill(); ctx.stroke(); ctx.clip();
    const front = length * p;
    ctx.fillRect(x, -r, front, 2 * r);
    const inset = rounded ? r : 0;
    const span = length - 2 * inset;
    const count = Math.floor(span / 56);
    for (const side of [-1, 1]) {
      const y = side * (r - 7);
      ctx.fillStyle = '#783938b0';
      ctx.fillRect(x + inset, y - 2, span, 4);
      ctx.fillStyle = '#ffdf9b';
      ctx.fillRect(x + inset, y - 1, span * p, 2);
      for (let i = 0; i < count; i++) {
        const fraction = (i + 0.5) / count;
        const at = x + inset + fraction * span;
        for (let pad = 1; pad >= 0; pad--) {
          ctx.fillStyle = pad ? '#733638' : fraction <= p ? '#ffe6af' : '#ff9680';
          for (let d = -3; d <= 3; d++) {
            ctx.fillRect(at + 1 - 2 * Math.abs(d) - pad, y + d * 2 - 1 - pad, 5 + 2 * pad, 2 + 2 * pad);
          }
        }
      }
      // 막히는 쪽은 양옆 눈금 끝에 짧은 두 줄과 부딪히는 불꽃을 찍는다.
      if (blocked) {
        const stop = x + length - inset;
        ctx.fillStyle = '#743934';
        ctx.fillRect(stop - 6, y - 6, 9, 12);
        ctx.fillStyle = '#ffb377';
        ctx.fillRect(stop - 5, y - 4, 2, 8);
        ctx.fillStyle = '#ffeabd';
        ctx.fillRect(stop - 1, y - 5, 3, 10);
        ctx.fillRect(stop + 5, y - side * 4, 3, 3);
        ctx.fillRect(stop + 9, y - side * 8, 2, 2);
      }
    }
  }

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
        const progress = FT.clamp(1 - f.wait / 2.1, 0, 1);
        ctx.fillStyle = '#ff912840';
        ctx.strokeStyle = '#573529';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.radius, 0, 7); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#f4a55d';
        ctx.lineWidth = 2;
        ctx.stroke();
        // 안쪽이 차는 동안 테두리도 위에서 시계 방향으로 밝아진다.
        ctx.strokeStyle = '#ffe4a3';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.radius, -Math.PI / 2, Math.PI * (2 * progress - 0.5)); ctx.stroke();
        ctx.beginPath(); ctx.arc(f.x, f.y, f.radius * progress, 0, 7); ctx.fill();
      } else if (f) {
        const img = this.terrain.sprites.rock[1];
        ctx.globalAlpha = f.block ? 1 : 0.4;
        ctx.drawImage(img, f.x - 22, f.y - 27);
        if (f.block) this.label(ctx, '봉쇄 ' + Math.ceil(f.life), f.x, f.y - 32, 10, '#ffcf96');
      }
      ctx.restore();
    }

    // 병사와 지형에 가리지 않게 효과를 그린 뒤 낙석 시간을 표시한다.
    drawFallWarning(ctx, f) {
      const x = f.x - this.view.x, y = f.y - this.view.y, r = f.radius;
      if (x < -r || x > this.viewW + r || y < -r || y > this.viewH + r) return;
      const scale = this.viewH / window.innerHeight, u = this.b.controlled;
      const half = 43, gap = 13;
      // 머리 위 표식과 겹치기 쉬워 아래부터 살핀다. 네 방향이 막히면 모서리 쪽으로 옮긴다.
      const side = r + half + 4, edge = r + gap + 4;
      const positions = [[0, edge], [0, -edge], [side, 0], [-side, 0],
        [side, -r], [-side, -r], [side, r], [-side, r], [0, -edge - 24], [0, edge + 24],
        [side + 24, 0], [-side - 24, 0]];
      for (const [dx, dy] of positions) {
        const cx = FT.clamp(x + dx, half, this.viewW - half), cy = y + dy;
        if (cy < gap || cy > this.viewH - gap) continue;
        const nearX = Math.max(0, Math.abs(cx - x) - half), nearY = Math.max(0, Math.abs(dy) - gap);
        if (Math.hypot(nearX, nearY) < r) continue;
        const px = Math.round(this.view.x + cx), py = Math.round(this.view.y + cy);
        if (Math.abs(px - u.x) < half + 21 && py > u.y - 65 - gap && py < u.y + 8 + gap) continue;
        if (this.panels.some(p => p.width && p.height && cx + half > p.left * scale &&
          cx - half < p.right * scale && cy + gap > p.top * scale && cy - gap < p.bottom * scale)) continue;
        // 남은 시간은 충돌 전까지 최소 0.1초다. 소수점 오차로 0.1초가 더 붙지 않게 한다.
        const tenths = Math.max(1, Math.ceil(f.wait * 10 - 1e-8));
        const color = tenths <= 5 ? '#ffab79' : '#ffda8e';
        ctx.save();
        ctx.fillStyle = '#33242af2';
        ctx.fillRect(px - 40, py - 10, 80, 20);
        ctx.fillRect(px - 42, py - 8, 2, 16);
        ctx.fillRect(px + 40, py - 8, 2, 16);
        // 떨어지는 바위와 부스러기를 작은 도트로 찍는다.
        ctx.fillStyle = color;
        ctx.fillRect(px - 35, py - 7, 2, 4);
        ctx.fillRect(px - 30, py - 5, 2, 2);
        ctx.fillRect(px - 37, py + 1, 10, 5);
        ctx.fillRect(px - 35, py - 1, 6, 8);
        ctx.fillStyle = '#b86a43';
        ctx.fillRect(px - 33, py + 3, 6, 3);
        ctx.fillRect(px - 31, py + 1, 3, 2);
        this.label(ctx, '낙석 ' + (tenths / 10).toFixed(1) + '초', px + 7, py, 12, color);
        ctx.restore();
        return;
      }
    }

    drawRipples(ctx) {
      if (!this.terrain.ripples.length) return;
      const map = this.b.map, t = map.tile, time = this.clock * 1.6;
      ctx.save();
      for (const r of this.terrain.ripples) {
        const phase = time + r.p, shine = Math.sin(phase);
        if (shine <= 0.2) continue;
        const c = Math.floor(r.x / t), row = Math.floor(r.y / t);
        const base = Math.round(r.y), offset = base - row * t;
        // 다리 위쪽 난간은 물 쪽으로 12픽셀, 아래쪽 그림자는 6픽셀 나온다. 물결의 이동 폭도 비운다.
        if (offset >= t - 16 && map.at(c, row + 1) === FT.TILE.BRIDGE) continue;
        if (offset < 10 && map.at(c, row - 1) === FT.TILE.BRIDGE) continue;

        // 희미할 때 나타난 물결이 아래로 흐른다. 밝아질수록 양옆으로 한 칸씩 펼친다.
        const x = Math.round(r.x) + 2, y = base - Math.round(2 * Math.cos(phase));
        const half = 2 + Math.round(shine * 3);
        ctx.globalAlpha = (shine - 0.2) * 0.76;
        ctx.fillStyle = '#8de2d9';
        ctx.fillRect(x - half, y, half * 2, 1);
        ctx.fillRect(x - half + 2, y + 2, half, 1);
        ctx.fillStyle = '#ddf7e5';
        ctx.fillRect(x, y - 1, half, 1);
        // 드문드문 수면의 반사광 끝에 작은 빛점을 남긴다.
        if (x % 4 === 0) ctx.fillRect(x + 1, y - 2, 1, 4);
      }
      ctx.restore();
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
      if (this.b.orders[1].name !== 'hold' && this.b.orders[2].name !== 'hold') return;
      ctx.save();
      for (const s of [1, 2]) {
        const o = this.b.orders[s];
        if (o.name !== 'hold') continue;
        for (const [u, p] of o.spots) {
          if (u.dead || u === this.b.controlled) continue;
          const x = Math.round(p.x), y = Math.round(p.y);
          // 사수 행동과 같은 거리로 이탈을 구분한다. 정면 피해 감소 여부와는 별개다.
          const away = FT.dist(u, p) > 18;
          ctx.globalAlpha = away ? 0.95 : 0.65;
          // 병사의 발밑 고리 밖에 양쪽 받침을 남기고, 비운 자리의 중심만 강조한다.
          for (let pad = 1; pad >= 0; pad--) {
            ctx.fillStyle = pad ? '#293642' : SQUAD_COLOR[s];
            for (const side of [-1, 1]) {
              const edge = x + side * 12;
              ctx.fillRect(edge - 1 - pad, y - 2 - pad, 2 + 2 * pad, 6 + 2 * pad);
              ctx.fillRect(x + side * 10 - 3 - pad, y + 4 - pad, 6 + 2 * pad, 2 + 2 * pad);
            }
            if (!away) continue;
            for (let i = 0; i < 3; i++) {
              const half = 5 - 2 * i + pad;
              ctx.fillRect(x - half, y - 6 + i * 2 - pad, 2 * half, 2 + 2 * pad);
            }
            ctx.fillRect(x - 3 - pad, y + 3 - pad, 6 + 2 * pad, 2 + 2 * pad);
          }
        }
      }
      ctx.restore();
    }

    // 보스 기술 예고. 안쪽이 다 차면 맞는다.
    drawTelegraphs(ctx) {
      if (this.b.status !== 'playing') return;
      for (const t of visibleWarnings(this.b)) {
        if (t.owner.dead || !t.owner.cast || t.owner.cast.wait <= 0) continue;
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
          circleWarning(ctx, r, p);
        } else if (move === 'charge') {
          // 첫 이동부터 끝 지점까지의 원형 충돌 범위를 잇는다. 장애물에 부딪히면 도중에 멈춘다.
          const r = t.width / 2 + this.b.controlled.r;
          const step = t.owner.type.moves.charge.speed * FT.CONFIG.step;
          const reach = chargeReach(this.b.map, t, step);
          if (reach > 0) {
            const first = Math.min(reach, step);
            ctx.rotate(t.angle);
            lineWarning(ctx, first - r, reach - first + 2 * r, r, true, p, reach < t.len);
          }
        } else {
          ctx.rotate(t.angle);
          lineWarning(ctx, 0, t.len, t.width / 2, false, p);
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
