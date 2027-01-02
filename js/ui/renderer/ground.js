// 땅 위의 것: 물결, 목표 범위와 깃발, 사수 자리, 보스 기술 예고, 나무와 바위.
(function () {
  const { SQUAD_COLOR, ENEMY_COLOR } = FT;

  // 바닥 예고가 시전보다 한 틱 먼저 사라져도 남은 보스 기술과 화약통은 끝까지 보여 준다.
  // 다른 예고가 함께 있는 경우에도 빠진 것만 보충하고 전투 목록은 건드리지 않는다.
  function visibleWarnings(b) {
    let list = b.telegraphs;
    for (const owner of b.targets) {
      const cast = owner.cast;
      if (owner.dead || !cast || cast.wait <= 0 || list.some(t => t.owner === owner)) continue;
      const move = owner.type.moves[cast.name];
      const zones = cast.zones || (cast.name === 'charge'
        ? [{ kind: 'line', angle: cast.angle, len: cast.left, width: move.width }]
        : [{ kind: 'circle', r: move.radius }]);
      list = list.concat(zones.map(z => ({ ...z, owner, dur: move.windup })));
    }
    for (const k of b.kegs) {
      if (k.at > b.time && !list.includes(k.zone)) list = list.concat(k.zone);
    }
    return list;
  }

  // 화약통은 조작 대원이 범위 안에 있을 때만 짧은 불씨로 경계를 다시 잇는다.
  // 폭발 반경에 맞춘 평시와 직전 그림을 한 번씩만 만든다.
  const fuseRings = new Map();
  function fuseRing(r, urgent) {
    const key = r + ':' + urgent;
    if (fuseRings.has(key)) return fuseRings.get(key);
    const mid = r + 4, img = FT.Sprites.canvas(2 * mid + 1, 2 * mid + 1);
    const g = img.getContext('2d');
    const ink = '#602d3a', glow = urgent ? '#fff0ad' : '#ff9474';
    // 어두운 외곽선을 먼저 찍고 그 위에 밝은 심지와 네 방향의 마름모를 놓는다.
    for (const pad of [1, 0]) {
      g.fillStyle = pad ? ink : glow;
      for (let i = 0; i < 24; i++) {
        const a = i * Math.PI / 12;
        if (i % 6 === 0) {
          const x = mid + Math.round(r * Math.cos(a)), y = mid + Math.round(r * Math.sin(a));
          const size = (urgent ? 3 : 2) + pad;
          for (let j = -size; j <= size; j++) {
            const half = size - Math.abs(j);
            g.fillRect(x - half, y + j, 2 * half + 1, 1);
          }
        } else {
          for (let j = -5; j <= 5; j++) {
            const t = a + j / r;
            const x = Math.round(r * Math.cos(t)), y = Math.round(r * Math.sin(t));
            g.fillRect(mid + x - 1 - pad, mid + y - 1 - pad, 2 + 2 * pad, 2 + 2 * pad);
          }
        }
      }
    }
    fuseRings.set(key, img);
    return img;
  }

  function drawFuseRing(ctx, keg, lead, urgent) {
    const img = fuseRing(keg.r, urgent), mid = (img.width - 1) / 2;
    ctx.save();
    // 경계에 걸쳐도 내 얼굴을 가리지 않는다. 발밑은 피할 거리 판단에 필요하다.
    const mask = new Path2D();
    mask.rect(-mid, -mid, img.width, img.height);
    mask.rect(lead.x - keg.x - 12, lead.y - keg.y - 35, 24, 25);
    ctx.clip(mask, 'evenodd');
    ctx.drawImage(img, -mid, -mid);
    ctx.restore();
  }

  // 바깥의 어두운 선은 밝은 길에서도 보인다. 범위와 판정은 안쪽 선의 중심에 맞춘다.
  function warningEdge(ctx) {
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = '#592f3ac9';
    ctx.lineWidth += 2;
    ctx.stroke();
    ctx.restore();
    ctx.stroke();
    ctx.clip();
  }

  // 붉은 원의 안쪽에서 밝은 선이 한 바퀴 돌면 준비가 끝난다.
  function circleWarning(ctx, r, p) {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 2 * Math.PI);
    warningEdge(ctx);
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
  function chargeReach(map, t, step, lead, radius) {
    const { owner: u, angle, len } = t;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    let x = u.x, y = u.y, left = len, inside = false;
    while (left > 0 && step > 0) {
      const go = Math.min(left, step);
      x += dx * go;
      y += dy * go;
      if (x < u.r || y < u.r || x > map.width - u.r || y > map.height - u.r ||
          !map.isClear(x, y, u.r - 1)) break;
      // 현재 칸에서 움직이지 않았을 때 돌진에 닿는지, 통과할 수 있는 걸음만 확인한다.
      if (!inside && Math.hypot(x - lead.x, y - lead.y) <= radius) inside = true;
      left -= go;
    }
    return { reach: len - left, inside };
  }

  // 공격 방향을 따라 띠 양쪽의 화살표가 차례로 밝아진다. 중앙은 발밑 표식을 위해 비운다.
  function lineWarning(ctx, x, length, r, rounded, p, blocked = false) {
    ctx.beginPath();
    if (rounded) ctx.roundRect(x, -r, length, 2 * r, r);
    else ctx.rect(x, -r, length, 2 * r);
    warningEdge(ctx);
    const front = length * p;
    ctx.fillRect(x, -r, front, 2 * r);
    const inset = rounded ? r : 0;
    const span = length - 2 * inset;
    const count = Math.floor(span / 56);
    // 좁은 띠에서도 양쪽 화살촉이 포개지지 않도록 폭에 맞춰 줄인다.
    const steps = r < 14 ? 1 : 3;
    for (const side of [-1, 1]) {
      const y = side * (r - (steps * 2 + 1));
      ctx.fillStyle = '#783938b0';
      ctx.fillRect(x + inset, y - 2, span, 4);
      ctx.fillStyle = '#ffdf9b';
      ctx.fillRect(x + inset, y - 1, span * p, 2);
      for (let i = 0; i < count; i++) {
        const fraction = (i + 0.5) / count;
        const at = x + inset + fraction * span;
        for (let pad = 1; pad >= 0; pad--) {
          ctx.fillStyle = pad ? '#733638' : fraction <= p ? '#ffe6af' : '#ff9680';
          for (let d = -steps; d <= steps; d++) {
            ctx.fillRect(at + 1 - 2 * Math.abs(d) - pad, y + d * 2 - 1 - pad, steps + 2 + 2 * pad, 2 + 2 * pad);
          }
        }
      }
      // 끝이 고정된 공격은 두 모서리에 꺾쇠를 찍어 진행 중인 눈금과 실제 사거리 끝을 구분한다.
      if (!rounded) {
        const arm = Math.min(10, r - 2);
        ctx.save();
        ctx.translate(x + length, side * r);
        ctx.scale(-1, -side);
        ctx.fillStyle = '#733638';
        ctx.fillRect(0, 0, arm, 4);
        ctx.fillRect(0, 0, 4, arm);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fillRect(1, 1, arm - 2, 2);
        ctx.fillRect(1, 1, 2, arm - 2);
        ctx.restore();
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

  // 지나갈 수 있는 잔해는 높이 솟은 바위 대신 낮은 돌조각과 작은 그림자로 남긴다.
  function drawRubble(ctx) {
    for (const [x, y, w, h] of [[-13, -6, 8, 5], [-2, -10, 4, 2], [5, -6, 7, 4], [-6, 1, 4, 3],
      [1, 4, 6, 4], [-12, 10, 7, 3], [1, 12, 4, 2], [11, 7, 3, 2]]) {
      const cut = Math.floor(w / 3);
      ctx.fillStyle = '#49313866';
      ctx.fillRect(x - 1, y, w + 3, 2);
      ctx.fillStyle = '#6e4640';
      ctx.fillRect(x, y - h + 2, w, h - 1);
      ctx.fillRect(x + cut, y - h, w - cut, h);
      ctx.fillStyle = '#bc805e';
      ctx.fillRect(x, y - h + 2, w - 2, h - 2);
      ctx.fillRect(x + cut, y - h + 1, w - cut - 1, h - 1);
      ctx.fillStyle = '#f0c395';
      ctx.fillRect(x + cut, y - h, w - cut - 1, 1);
    }
  }

  // 봉쇄된 한 칸 안에만 모서리를 찍는다. 충돌 전 주황색 원은 피해 범위라 크기가 다르다.
  function markBlockedTile(ctx, tile) {
    const edge = -tile / 2;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#543237';
      ctx.fillRect(edge, edge, 10, 4);
      ctx.fillRect(edge, edge, 4, 10);
      ctx.fillStyle = '#ffa962';
      ctx.fillRect(edge + 1, edge + 1, 8, 2);
      ctx.fillRect(edge + 1, edge + 1, 2, 8);
      ctx.fillStyle = '#ffe2a4';
      ctx.fillRect(edge + 1, edge + 1, 3, 3);
      ctx.rotate(Math.PI / 2);
    }
  }

  const pointColor = p => p.owner === 'ally' ? '#8fe9ff' : p.owner === 'enemy' ? '#ff9482' : '#ffe5a3';

  FT.extend(FT.Renderer, class {
    // 협곡의 바위와 숲의 나무가 거점 이름을 가리므로 지형을 모두 그린 뒤에 올린다.
    drawPointLabels(ctx) {
      ctx.save();
      for (const p of this.b.points) this.pointLabel(ctx, p, pointColor(p));
      ctx.restore();
    }

    drawField(ctx) {
      ctx.save();
      for (const p of this.b.points) {
        const color = pointColor(p);
        ctx.fillStyle = color + '1a';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 5]);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, 7); ctx.stroke(); ctx.fill();
        ctx.setLineDash([]);
        ctx.strokeStyle = p.meter > 0 ? '#74d8ff' : '#ff846c';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, -Math.PI / 2, -Math.PI / 2 + Math.abs(p.meter) * Math.PI * 2); ctx.stroke();
        if (this.b.def.mapKind !== 'canyon' && this.b.def.mapKind !== 'forest') this.pointLabel(ctx, p, color);
      }
      const f = this.b.rockfall;
      if (f && f.wait > 0) {
        const progress = FT.clamp(1 - f.wait / f.dur, 0, 1);
        ctx.fillStyle = '#ff912840';
        ctx.strokeStyle = f.ours ? '#8fe9ff' : '#573529'; // 우리 벼랑목에서 떨어지는 바위는 거점과 같은 하늘색을 두른다
        ctx.lineWidth = f.ours ? 6 : 4;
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
        ctx.translate(f.x, f.y);
        if (f.block) {
          ctx.drawImage(this.terrain.sprites.rock[1], -22, -27);
          markBlockedTile(ctx, this.b.map.tile);
          // 전투 틱을 뺄 때 남는 오차로 정수 초에서 한 초 더 표시하지 않는다.
          const seconds = Math.max(1, Math.ceil(f.life - 1e-8));
          ctx.fillStyle = '#382932e6';
          ctx.fillRect(-23, -41, 46, 17);
          ctx.fillRect(-25, -39, 50, 13);
          this.label(ctx, '봉쇄 ' + seconds + '초', 0, -33, 10, '#ffda96');
        } else {
          ctx.globalAlpha = Math.min(1, f.life * 2);
          drawRubble(ctx);
        }
      }
      ctx.restore();
    }

    // 병사와 지형에 가리지 않게 효과를 그린 뒤 낙석 시간을 표시한다.
    drawFallWarning(ctx, f) {
      const x = f.x - this.view.x, y = f.y - this.view.y, r = f.radius;
      if (x < -r || x > this.viewW + r || y < -r || y > this.viewH + r) return;
      const scale = this.viewH / this.screenH, u = this.b.controlled;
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
      this.drawPincer(ctx);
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

    // 보스 기술과 자신에게 닿는 화약통의 예고.
    // 1차 예고의 좌표와 잘린 돌진 거리를 그대로 써서 병사들 위에 윤곽만 다시 찍는다.
    drawDangerRims(ctx) {
      if (!this.dangerRims || this.eye) return;
      ctx.save();
      for (const { path, matrix, urgent, keg } of this.dangerRims) {
        ctx.setTransform(matrix);
        if (keg) {
          drawFuseRing(ctx, keg, this.b.controlled, urgent);
          continue;
        }
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#491a29ae';
        ctx.stroke(path);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = urgent ? '#ffefad' : '#ff8061';
        ctx.stroke(path);
      }
      ctx.restore();
    }

    drawTelegraphs(ctx) {
      this.dangerRims = null;
      // 바닥 예고와 같은 시점에 조작 표식도 갱신한다. 병사 교체와 예고 종료 뒤에는 남기지 않는다.
      this.leadWarning = null;
      this.leadWait = Infinity;
      this.imminent = false;
      this.drawHorns(ctx);
      if (this.b.status !== 'playing') return;
      const { controlled: lead, rockfall } = this.b;
      if (rockfall?.wait > 0 && FT.dist(lead, rockfall) <= rockfall.radius) {
        this.leadWarning = 'rock';
        this.leadWait = rockfall.wait;
      }
      for (const t of visibleWarnings(this.b)) {
        if (t.owner.dead || !t.owner.cast || t.owner.cast.wait <= 0) continue;
        const wait = t.owner.cast.wait, urgent = wait <= FT.CONFIG.cues.urgent;
        const p = FT.clamp(1 - wait / t.dur, 0, 1);
        ctx.save();
        // 돌진과 내려찍기는 시전 중 밀려난 보스의 실제 위치와 조작 병사의 반경으로 판정한다.
        // 추적 망치, 포격, 충격파, 파열은 시전 때 고정된 영역을 그대로 쓴다.
        let hit = false;
        const rim = t.owner.type?.boss ? new Path2D() : null;
        const move = t.owner.cast.name;
        const origin = move === 'charge' || move === 'slam' ? t.owner : t;
        ctx.translate(origin.x, origin.y);
        ctx.fillStyle = urgent ? 'rgba(240, 85, 55, .28)' : 'rgba(230, 65, 50, .20)';
        ctx.strokeStyle = urgent ? '#ffedb5' : '#ff8b70';
        ctx.lineWidth = urgent ? 3 : 2;
        if (t.kind === 'circle') {
          const r = move === 'slam' ? t.r + this.b.controlled.r / 2 : t.r;
          hit = FT.dist(lead, origin) <= r;
          rim?.arc(0, 0, r, 0, Math.PI * 2);
          circleWarning(ctx, r, p);
        } else if (move === 'charge') {
          // 첫 이동부터 끝 지점까지의 원형 충돌 범위를 잇는다. 장애물에 부딪히면 도중에 멈춘다.
          const r = t.width / 2 + this.b.controlled.r;
          const step = t.owner.type.moves.charge.speed * FT.CONFIG.step;
          const { reach, inside } = chargeReach(this.b.map, t, step, lead, r);
          hit = inside;
          if (reach > 0) {
            const first = Math.min(reach, step);
            ctx.rotate(t.angle);
            rim?.roundRect(first - r, -r, reach - first + 2 * r, 2 * r, r);
            lineWarning(ctx, first - r, reach - first + 2 * r, r, true, p, reach < t.len);
          }
        } else {
          const dx = lead.x - t.x, dy = lead.y - t.y, c = Math.cos(t.angle), s = Math.sin(t.angle);
          const along = dx * c + dy * s;
          hit = along >= 0 && along <= t.len && Math.abs(dy * c - dx * s) <= t.width / 2;
          ctx.rotate(t.angle);
          rim?.rect(0, -t.width / 2, t.len, t.width);
          lineWarning(ctx, 0, t.len, t.width / 2, false, p);
        }
        const keg = hit && move === 'keg' && t.kind === 'circle' ? t : null;
        if (rim || keg) (this.dangerRims ??= []).push({ path: rim, matrix: ctx.getTransform(), urgent, keg });
        // 먼저 터져도 내 발밑에 닿지 않는 공격은 머리 위 경고를 재촉하지 않는다.
        if (hit && wait < this.leadWait) {
          this.leadWarning = 'boss';
          this.leadWait = wait;
        }
        ctx.restore();
      }
      this.imminent = this.leadWait <= FT.CONFIG.cues.urgent;
    }

    // 발이 (x, y)에 있는 병사의 몸이 이 그림 뒤로 숨는가
    covers(p, x, y) {
      const img = this.terrain.sprites[p.kind][p.v];
      return p.y > y && Math.abs(p.x - x) < img.width / 2 && p.y - img.height + 6 < y - 16;
    }

    drawStandards(ctx) {
      if (this.b.def.mapKind !== 'arena') return;
      for (const p of this.terrain.props) {
        if (p.kind !== 'ruin') continue;
        const x = Math.round(p.x), y = Math.round(p.y);
        const hot = this.b.def.boss === 'bossGordan';
        ctx.fillStyle = '#33263a'; ctx.fillRect(x - 1, y - 54, 3, 54);
        ctx.fillStyle = '#ffd381'; ctx.fillRect(x - 2, y - 56, 5, 5);
        for (let i = 0; i < 20; i += 2) {
          const h = y - 49 + Math.round(Math.sin(i / 4 + (this.calm ? 0 : this.clock * 2)) * 2);
          ctx.fillStyle = hot ? '#932c38' : '#253d72'; ctx.fillRect(x + i, h, 2, 18 - i % 5);
          ctx.fillStyle = hot ? '#ffa348' : '#8ee8fa'; ctx.fillRect(x + i, h, 2, 2);
          if (i >= 6 && i <= 12) ctx.fillRect(x + i, h + 6, 2, 5);
        }
      }
    }

    drawProp(ctx, p) {
      const img = this.terrain.sprites[p.kind][p.v];
      ctx.drawImage(img, Math.round(p.x - img.width / 2), Math.round(p.y - img.height + 6));
    }
  });
})();
