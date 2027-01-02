// 길잡이: 화면 밖의 목표를 가리키는 화살표와 미니맵.
(function () {
  const { SQUAD_COLOR, ENEMY_COLOR } = FT;

  // 전장 깃발과 같은 방패와 꺾쇠를 쓴다. 축소한 미니맵에서도 윤곽이 남도록 굵은 도트로 만든다.
  const badges = {};
  const TARGET_RADIUS = 7, CROWN_GAP = TARGET_RADIUS + 9;
  const LEAD_COLORS = ['#211c30', '#d88537', '#ffd35a', '#fff8bf'];
  function goalBadge(kind) {
    if (badges[kind]) return badges[kind];
    if (kind === 'slay') {
      // 병력이 모인 곳에서도 붉은 위치 표식과 구분되는 적장의 금관.
      return makeBadge(kind, ['#211c30', '#ba553d', '#ffbf60', '#fff0ba'], [
        '    000    ',
        '00  030  00',
        '03003230030',
        '03203230230',
        ' 032222230 ',
        ' 021111120 ',
        ' 022232220 ',
        ' 000000000 '
      ]);
    }
    // 돌파 지점은 어느 방향에 있든 깃발 자체가 다른 쪽을 가리키지 않도록 한다.
    if (kind === 'flag') {
      return makeBadge(kind, ['#211c30', '#ab593b', '#ffcd59', '#fff6dd'], [
        ' 0         ',
        '0300000    ',
        '02033300000',
        '01022201220',
        '01022221220',
        '01011101110',
        '01000000000',
        '010        ',
        '010        ',
        '010        ',
        ' 0         '
      ]);
    }
    const defend = kind === 'defend';
    const colors = ['#211c30', defend ? '#34649b' : '#ae5728', defend ? '#8ddaff' : '#ffcd59', '#fff6dd'];
    const rows = defend ? [
      '00000000000',
      '02222222220',
      '02333333310',
      '02311211310',
      '02311211310',
      '02311211310',
      ' 023121310 ',
      ' 023323310 ',
      '  0223210  ',
      '   02210   ',
      '    000    '
    ] : [
      '00000000000',
      '02222222220',
      '02233211220',
      '02213311220',
      '02211331220',
      '02211133220',
      '02211331220',
      '02213311220',
      '02233211220',
      '01111111110',
      '00000000000'
    ];
    return makeBadge(kind, colors, rows);
  }

  function makeBadge(kind, colors, rows, unit = 3) {
    const img = FT.Sprites.canvas(rows[0].length * unit, rows.length * unit), g = img.getContext('2d');
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === ' ') continue;
        g.fillStyle = colors[row[x]];
        g.fillRect(x * unit, y * unit, unit, unit);
      }
    });
    badges[kind] = img;
    return img;
  }

  const pointers = {
    slay: { text: '적장', color: ENEMY_COLOR, light: '#ffaf8a' },
    defend: { text: '군기', color: '#66bcea', light: '#d5f5ff' },
    breakthrough: { text: '목표', color: '#ffd95a', light: '#fff2b1' }
  };

  function pointerHead(kind) {
    const key = kind + 'Arrow', style = pointers[kind];
    return badges[key] || makeBadge(key, ['#211c30', style.color, style.light], [
      '000     ',
      '0220    ',
      ' 0220   ',
      ' 022220 ',
      '  022220',
      '  011110',
      ' 011110 ',
      ' 0110   ',
      '0110    ',
      '000     '
    ], 2);
  }

  // 도착 순간에만 빈 곳을 고른다. 이후 병력이 움직이더라도 표식이 자리를 옮기지 않는다.
  const arrivalSpots = new WeakMap();
  function arrivalSpot(b, p, x, y, scale, img, map) {
    if (arrivalSpots.has(p)) return arrivalSpots.get(p);
    const w = map.width, h = map.height;
    const horizontal = Math.min(y, h - y) <= Math.min(x, w - x);
    const sx = x < w / 2 ? 1 : -1, sy = y < h / 2 ? 1 : -1;
    const across = [[sx, 0], [-sx, 0]], along = [[0, sy], [0, -sy]];
    const options = horizontal ? across.concat(along) : along.concat(across);
    // 모서리에서는 가로와 세로 후보가 겹친다. 가까운 자리가 모두 차면 한 칸 더 떨어진다.
    options.push([sx, 0, 43], [0, sy, 43]);
    let best, fewest = Infinity;
    for (const [dx, dy, gap = 17] of options) {
      const wantedX = Math.round(x + dx * (img.width / 2 + gap) - img.width / 2);
      const wantedY = Math.round(y + dy * (img.height / 2 + gap) - img.height / 2);
      const left = FT.clamp(wantedX, 6, w - img.width - 6);
      const top = FT.clamp(wantedY, 6, h - img.height - 6);
      if ((dx && wantedX !== left) || (dy && wantedY !== top)) continue;
      let count = 0;
      for (const u of b.units) {
        if (u.hidden && u.team === 'enemy') continue;
        const margin = u.isTarget ? 10 : 6;
        if (u.x * scale > left - margin && u.x * scale < left + img.width + margin &&
            u.y * scale > top - margin && u.y * scale < top + img.height + margin) count++;
      }
      if (count < fewest) {
        best = { left, top, dx, dy };
        fewest = count;
      }
      if (!count) break;
    }
    arrivalSpots.set(p, best);
    return best;
  }

  // 붉은 고리가 옅어져도 증원 지점을 찾도록 도트 느낌표를 함께 남긴다.
  function drawArrival(g, b, p, scale) {
    const img = badges.arrival || makeBadge('arrival', ['#241c30', '#a13c43', '#ff9462', '#fff3c4'], [
      '  0000000  ',
      ' 022222220 ',
      '02111111120',
      '02113331120',
      '02113331120',
      '02113331120',
      '02113331120',
      '02113331120',
      '02111111120',
      '02113331120',
      '02113331120',
      ' 022222220 ',
      '  0000000  '
    ]);
    const x = Math.round(p.x * scale), y = Math.round(p.y * scale);
    const { left, top, dx, dy } = arrivalSpot(b, p, x, y, scale, img, g.canvas);
    const k = p.t % 1;
    g.save();
    g.globalAlpha = 1 - k;
    g.beginPath();
    g.arc(x, y, 8 + k * 32, 0, Math.PI * 2);
    g.lineWidth = 8; g.strokeStyle = '#402439'; g.stroke();
    g.lineWidth = 4; g.strokeStyle = '#ff8064'; g.stroke();
    g.globalAlpha = 1;
    g.beginPath();
    g.moveTo(x + dx * 7, y + dy * 7);
    g.lineTo(left + img.width / 2, top + img.height / 2);
    g.lineWidth = 9; g.strokeStyle = '#241c30'; g.stroke();
    g.lineWidth = 5; g.strokeStyle = '#ff9462'; g.stroke();
    g.drawImage(img, left, top);
    g.restore();
  }

  // 비어서 멈춘 거점과 양쪽이 맞붙은 거점을 구분한다. 고리 안은 점령량과 병력에 남겨 둔다.
  const clashShape = [
    '000   ',
    '0220  ',
    '01220 ',
    ' 01220',
    '  0120',
    ' 01220',
    '01220 ',
    '0220  ',
    '000   '
  ];
  function drawMiniClash(g, p, points, scale) {
    const blue = badges.clashBlue || makeBadge('clashBlue', ['#211e31', '#72bde4', '#b9eeff'], clashShape);
    const red = badges.clashRed || makeBadge('clashRed', ['#211e31', '#ef9278', '#ffd3af'], clashShape);
    const x = Math.round(p.x * scale), y = Math.round(p.y * scale);
    const gap = Math.round(p.radius * scale) + 4, reach = gap + blue.width;
    // 나란히 붙은 고지에서는 두 쌍이 겹치지 않게 위아래에서 가리킨다.
    const close = points.some(q => q !== p && Math.abs(q.x - p.x) * scale < reach * 2 &&
      Math.abs(q.y - p.y) * scale < gap * 2);
    g.save();
    g.translate(x, y);
    if (close && y >= reach && y + reach <= g.canvas.height) g.rotate(Math.PI / 2);
    g.drawImage(blue, -reach, -Math.floor(blue.height / 2));
    g.scale(-1, 1);
    g.drawImage(red, -reach, -Math.floor(red.height / 2));
    g.restore();
  }

  // 지형 원본은 그대로 두고 실제 낙석 판정만 덧그린다. 통과 가능한 잔해는 생략한다.
  function drawMiniFall(g, f, scale) {
    const x = Math.round(f.x * scale), y = Math.round(f.y * scale);
    if (f.wait > 0) {
      const radius = f.radius * scale, start = -Math.PI / 2;
      const progress = FT.clamp(1 - f.wait / f.dur, 0, 1);
      g.beginPath();
      g.arc(x, y, radius, 0, Math.PI * 2);
      g.strokeStyle = '#482739';
      g.lineWidth = 7;
      g.stroke();
      g.strokeStyle = '#f28a49';
      g.lineWidth = 4;
      g.stroke();
      g.beginPath();
      g.arc(x, y, radius, start, start + Math.PI * 2 * progress);
      g.strokeStyle = '#ffe4a3';
      g.stroke();
    } else if (f.block) {
      const img = badges.block || makeBadge('block', ['#302438', '#ef9250', '#ffe4a3'], [
        '000 000',
        '0220220',
        '0022200',
        ' 01210 ',
        '0011100',
        '0110110',
        '000 000'
      ]);
      g.drawImage(img, x - Math.floor(img.width / 2), y - Math.floor(img.height / 2));
    }
  }

  // 전장의 금빛 쌍날을 조작 병사의 점에 맞춘다. 지도 가장자리에서는 안쪽에서 점을 가리킨다.
  function drawMiniLead(g, u, scale, target) {
    const img = badges.lead || makeBadge('lead', LEAD_COLORS, [
      '000  00  000',
      '032003300230',
      ' 0322332230 ',
      '  01222210  ',
      '   012210   ',
      '    0110    ',
      '     00     '
    ]);
    const x = Math.round(u.x * scale), y = Math.round(u.y * scale);
    const half = img.width / 2, gap = 8, { width, height } = g.canvas;
    let left, top, w = img.width, h = img.height;
    g.save();
    g.translate(x, y);
    if (x >= half && x <= width - half) {
      // 적장과 맞붙으면 금관이 있는 위쪽을 비워 둔다.
      const near = target && Math.abs(target.x * scale - x) < half && Math.abs(target.y * scale - y) < half;
      const crownAbove = near && Math.round(target.y * scale) >= CROWN_GAP + goalBadge('slay').height;
      const below = y < h + gap || (crownAbove && y + h + gap <= height);
      if (below) g.scale(1, -1);
      left = x - half;
      top = below ? y + gap : y - h - gap;
      g.drawImage(img, -half, -img.height - gap);
    } else if (y >= half && y <= height - half) {
      g.rotate(x < half ? Math.PI / 2 : -Math.PI / 2);
      w = img.height;
      h = img.width;
      left = x < half ? x + gap : x - gap - w;
      top = y - half;
      g.drawImage(img, -half, -img.height - gap);
    } else {
      // 모서리에서는 대각선 도트를 뒤집어 네 방향에 쓴다.
      const corner = badges.corner || makeBadge('corner', LEAD_COLORS, [
        '000000000',
        '012222230',
        '02222300 ',
        '022230   ',
        '022330   ',
        '02300    ',
        '020      ',
        '030      ',
        '00       '
      ]);
      g.scale(x < half ? 1 : -1, y < half ? 1 : -1);
      g.drawImage(corner, 6, 6);
      w = corner.width;
      h = corner.height;
      left = x < half ? x + 6 : x - 6 - w;
      top = y < half ? y + 6 : y - 6 - h;
    }
    g.restore();
    // 위치 점과 그 테두리까지 금관을 피할 영역에 포함한다.
    return {
      left: Math.min(left, x - 5), right: Math.max(left + w, x + 5),
      top: Math.min(top, y - 5), bottom: Math.max(top + h, y + 5),
      x: left, y: top, w, h
    };
  }

  // 평소에는 위나 아래에 금관을 둔다. 조작 병사의 날개와 겹칠 때만 옆으로 비킨다.
  function drawMiniCrown(g, target, scale, wing) {
    const img = goalBadge('slay'), { width, height } = g.canvas;
    const x = Math.round(target.x * scale), y = Math.round(target.y * scale);
    let left = FT.clamp(x - Math.floor(img.width / 2), 0, width - img.width);
    const above = y >= CROWN_GAP + img.height;
    let top = above ? y - CROWN_GAP - img.height : y + CROWN_GAP;
    let side = false, start = above ? y - CROWN_GAP : y + TARGET_RADIUS;
    let length = CROWN_GAP - TARGET_RADIUS;
    if (wing && left < wing.right && left + img.width > wing.left && top < wing.bottom && top + img.height > wing.top) {
      // 가장자리에서는 날개를 지나 지도 안쪽으로 연결선을 늘린다.
      const right = Math.max(x + CROWN_GAP, wing.right + 3);
      const end = Math.min(x - CROWN_GAP, wing.left - 3);
      const toRight = end < img.width || (right + img.width <= width && right - x <= x - end);
      side = true;
      left = toRight ? right : end - img.width;
      top = FT.clamp(y - Math.floor(img.height / 2), 0, height - img.height);
      start = toRight ? x + TARGET_RADIUS : end;
      length = toRight ? right - start : x - TARGET_RADIUS - start;
      // 연결선은 실제 날개 그림을 가리지 않게 그린다.
      g.save();
      g.beginPath();
      g.rect(0, 0, width, height);
      g.rect(wing.x, wing.y, wing.w, wing.h);
      g.clip('evenodd');
    }
    for (const [r, color] of [[4, '#211c30'], [2, '#ffbf60']]) {
      g.fillStyle = color;
      if (side) g.fillRect(start, y - r, length, r * 2);
      else g.fillRect(x - r, start, r * 2, length);
    }
    if (side) g.restore();
    g.drawImage(img, left, top);
  }

  FT.extend(FT.Renderer, class {
    // 화면 밖이나 정보창 뒤의 목표와 신호는 가장자리, 화면 안의 심장과 피리는 영웅과 대장 곁에서 빈자리를 찾는다.
    // 신호를 그릴 때만 전장 알림과 이미 그린 표시의 자리까지 피한다.
    edgeSpot(t, cues) {
      const b = this.b;
      const v = this.view, w = this.viewW, h = this.viewH, scale = h / this.screenH;
      const panels = cues?.panels ?? this.panels;
      const panel = (x, y, m) => panels.some(p => p.width && p.height &&
        x >= p.left * scale - m && x <= p.right * scale + m &&
        y >= p.top * scale - m && y <= p.bottom * scale + m);
      const tx = t.x - v.x, ty = t.y - v.y;
      const visible = tx > 10 && tx < w - 10 && ty > 10 && ty < h - 10 && !panel(tx, ty, 5);
      const hero = t.kind === 'hero';
      if (visible && (!cues || !t.left || (!hero && t.kind !== 'horn'))) return;

      // 전장 끝이나 조작 교대 중에는 병사와 화면 중심이 다르다.
      const cx = b.controlled.x - v.x, cy = b.controlled.y - v.y;
      const clear = (x, y, m) => x >= m && x <= w - m && y >= m && y <= h - m &&
        !panel(x, y, m) && (!cues || cues.taken.every(p => Math.abs(p.x - x) >= m + p.r || Math.abs(p.y - y) >= m + p.r)) &&
        (Math.abs(x - cx) > 18 + m || y < cy - 55 - m || y > cy + 7 + m);

      if (visible) {
        // 심장은 영웅의 왕관 위, 피리는 대사의 윗줄부터 살핀다. 둘 다 조작 병사와 위급한 아군의 체력을 피한다.
        const unitScale = hero ? b.hero.type.scale || 1 : FT.UNIT_TYPES.captain.scale;
        const above = ty - Math.round(37 * unitScale) - (hero ? 38 : 29);
        const spots = [[tx, above], [tx, ty + (hero ? 28 : 24)]];
        // 영웅의 위아래가 모두 가리면 옆에 붙이고, 멀리 떨어진 빈칸에는 그리지 않는다.
        if (hero) spots.push([tx + 32, ty - 13], [tx - 32, ty - 13]);
        let crowded;
        for (const [x, y] of spots) {
          if (!clear(x, y, 19)) continue;
          if (b.allies.some(u => !u.dead && u.hp <= u.type.hp * FT.CONFIG.cues.critical &&
            Math.abs(u.x - v.x - x) < 28 && Math.abs(u.y - Math.round(37 * (u.type.scale || 1)) - v.y - y) < 23)) continue;
          const spot = { x, y, local: true, below: y > ty, side: Math.sign(tx - x) };
          // 다른 병사를 덮지 않는 칸을 우선한다. 보이지 않는 적의 위치가 신호에 드러나서는 안 된다.
          if (!hero || !b.units.some(u => {
            if (u === b.hero || u.dead || u.hidden) return false;
            const size = u.type.scale || 1, dy = u.y - v.y - y;
            return Math.abs(u.x - v.x - x) < 12 + 12 * size && dy > -15 && dy < 16 + 32 * size;
          })) return spot;
          crowded ??= spot;
        }
        return crowded;
      }

      const dx = tx - cx, dy = ty - cy, distance = Math.hypot(dx, dy);
      if (!distance) return;
      const ux = dx / distance, uy = dy / distance, a = Math.atan2(dy, dx);
      // 대각선에서도 글자가 문양의 가로 또는 세로 경계 밖에 오도록 거리를 정한다.
      const gap = Math.min(27 / Math.abs(ux), 22 / Math.abs(uy));
      // 신호의 이름은 목표와 달리 항상 수평으로 붙는다. 위쪽 화살촉이면 아래에 놓인 이름까지 피한다.
      const shift = uy < -0.5 ? 5 : 0;
      const fits = cues ? (x, y) => clear(x, y + shift, cues.r) :
        (x, y) => clear(x, y, 23) && clear(x - ux * gap, y - uy * gap, 15);
      // 병사와 목표를 잇는 선에서 가장 바깥 자리를 찾고, 좁으면 방향을 유지한 채 옆으로 비킨다.
      const locate = (ox, oy, limit, min) => {
        const edgeX = ux ? ((ux > 0 ? w - 28 : 28) - ox) / ux : Infinity;
        const edgeY = uy ? ((uy > 0 ? h - 28 : 28) - oy) / uy : Infinity;
        for (let d = Math.min(limit, edgeX, edgeY); d >= min; d -= 8) {
          const x = ox + ux * d, y = oy + uy * d;
          if (fits(x, y)) return { x, y, d };
        }
      };
      let spot;
      if (cx >= 0 && cx <= w && cy >= 0 && cy <= h) {
        let near, best = -Infinity;
        for (const offset of [0, 24, -24, 48, -48, 72, -72, 96, -96]) {
          const candidate = locate(cx - offset * uy, cy + offset * ux, distance, -48);
          if (!candidate) continue;
          if (candidate.d >= 0) {
            if (!cues) { spot = candidate; break; }
            // 같은 방향의 신호는 난전 한가운데까지 물리지 않고 가장자리 옆 칸을 먼저 쓴다.
            const score = candidate.d - Math.abs(offset) * 0.5;
            if (score > best) { spot = candidate; best = score; }
            continue;
          }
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
      // 문양과 이름이 병사를 가리면 가장자리를 따라 가까운 빈칸부터 찾는다.
      if (cues && spot) {
        const { footY, drawSize } = FT.Sprites;
        const covered = (x, y, iconOnly = false) => b.units.some(u => {
          if (u.dead || u.hidden || u === b.controlled) return false;
          const size = u.type.scale || 1, dy = u.y - v.y - y;
          const top = shift ? 20 : iconOnly ? 10 : 24;
          const bottom = shift && !iconOnly ? 30 : Math.max(16, 25 * uy);
          return Math.abs(u.x - v.x - x) < cues.r + 12 * size &&
            dy > -top - (drawSize - footY) * size && dy < bottom + footY * size;
        });
        if (covered(spot.x, spot.y)) {
          const vertical = Math.min(spot.x, w - spot.x) <= Math.min(spot.y, h - spot.y);
          let spare;
          const vacant = (x, y) => {
            if (!fits(x, y)) return;
            if (!covered(x, y)) return { x, y };
            // 이름까지 놓을 곳이 없는 난전에서도 문양과 막대는 병사를 피한다.
            if (!spare && !covered(x, y, true)) spare = { x, y };
          };
          let next;
          for (const d of [15, 30, 48, 72, 96]) {
            const x = vertical ? 0 : d, y = vertical ? d : 0;
            next = vacant(spot.x + x, spot.y + y) || vacant(spot.x - x, spot.y - y);
            if (next) break;
          }
          // 옆이 막혔으면 한 칸 안쪽까지 살피되 경고를 없애지는 않는다.
          if (!next && spot.d >= cues.r * 2) next = vacant(spot.x - ux * cues.r * 2, spot.y - uy * cues.r * 2);
          spot = next || spare || spot;
        }
      }
      return spot && { x: spot.x, y: spot.y, ux, uy, a, gap, shift };
    }

    // 목표가 화면 밖에 있으면 가장자리에 방향을 표시한다.
    drawPointer(ctx) {
      const b = this.b, v = this.view, goal = FT.GOALS[b.goal.kind], t = goal.focus && goal.focus(b);
      const spot = this.pointerSpot = t && this.edgeSpot(t);
      if (!spot) return;
      const { ux, uy, a, gap } = spot, x = v.x + spot.x, y = v.y + spot.y;
      const kind = b.goal.kind, style = pointers[kind];
      // 문양과 글자는 세워 두고 화살촉만 조작 병사에서 목표로 향하게 한다.
      const img = goalBadge(kind === 'breakthrough' ? 'flag' : kind);
      const bw = img.width * 2 / 3, bh = img.height * 2 / 3;
      ctx.drawImage(img, Math.round(x - ux * 2 - bw / 2), Math.round(y - uy * 2 - bh / 2), bw, bh);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.drawImage(pointerHead(kind), 7, -10);
      ctx.restore();
      this.label(ctx, style.text, x - ux * gap, y - uy * gap, 11, '#fff3c4');
    }

    drawMiniGoal(g, s) {
      const b = this.b, z = b.goal, r = FT.GOALS[z.kind].radius * s;
      const x = z.x * s, y = z.y * s, defend = z.kind === 'defend';
      const ring = (color, width, amount = 1) => {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath(); g.arc(x, y, r, -Math.PI / 2, Math.PI * (2 * amount - 0.5)); g.stroke();
      };
      ring('#211c30', 9);
      ring(defend ? '#8ddaff' : '#ffdc72', 5);
      // 군기를 빼앗긴 만큼만 전장과 같은 방향으로 채운다. 수복 때는 같은 호가 줄어든다.
      if (defend && b.capture > 0) ring('#ff7863', 6, Math.min(1, b.capture / FT.CONFIG.goals.defend.captureTime));
      // 지형 거점을 가리지 않는 쪽에 문양을 둔다. 병사가 이동해도 자리는 바뀌지 않는다.
      const img = goalBadge(z.kind), size = img.width, gap = r + 4;
      const cx = x - size / 2, cy = y - size / 2;
      const spaces = [[cx, y - gap - size], [cx, y + gap], [x - gap - size, cy], [x + gap, cy]];
      for (const [dx, dy] of spaces) {
        const left = Math.round(dx), top = Math.round(dy);
        if (left < 1 || top < 1 || left + size >= this.mini.width || top + size >= this.mini.height) continue;
        const blocked = b.points.some(p => {
          const px = p.x * s, py = p.y * s;
          const nearX = FT.clamp(px, left, left + size), nearY = FT.clamp(py, top, top + size);
          return Math.hypot(px - nearX, py - nearY) < p.radius * s + 4;
        });
        if (!blocked) {
          g.drawImage(img, left, top);
          break;
        }
      }
    }

    drawMinimap() {
      const g = this.miniCtx, b = this.b;
      const s = this.mini.width / b.map.width;
      g.drawImage(this.miniBase, 0, 0);
      g.fillStyle = 'rgba(15,12,20,.25)';
      g.fillRect(0, 0, this.mini.width, this.mini.height);
      // 주변 병력과 목표는 날개 앞에, 정확한 위치를 나타내는 금색 점은 맨 위에 그린다.
      const lead = b.units.includes(b.controlled) ? b.controlled : null;
      const target = b.units.find(u => u.isTarget && !u.dead && !u.hidden);
      if (b.rockfall) drawMiniFall(g, b.rockfall, s);
      for (const p of b.points) if (p.contested) drawMiniClash(g, p, b.points, s);
      const wing = lead && drawMiniLead(g, lead, s, target);
      for (const p of this.pings) drawArrival(g, b, p, s);
      // 금관보다 주변 병력과 거점의 점령 상태를 앞에 그린다.
      if (target) drawMiniCrown(g, target, s, wing);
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
      if (FT.GOALS[b.goal.kind].radius) this.drawMiniGoal(g, s);
      // 병력이 겹쳐도 적장과 조작 병사의 표식이 묻히지 않게 그리는 순서를 나눈다.
      const drawMarker = u => {
        if (u.hidden && u.team === 'enemy') return;
        const mine = u === b.controlled;
        const r = u.isTarget ? TARGET_RADIUS : mine ? 4 : u.type.scale ? 4 : 3;
        const x = Math.round(u.x * s), y = Math.round(u.y * s);
        g.fillStyle = '#17131c';
        g.fillRect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2);
        g.fillStyle = mine ? '#ffd95a' : u.team === 'ally' ? SQUAD_COLOR[u.squad] : FT.Loot.is(u) ? '#ffc24a' : ENEMY_COLOR;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      };
      for (const u of b.units) {
        if (!u.isTarget && u !== b.controlled) drawMarker(u);
      }
      for (const u of b.units) {
        if (u.isTarget && u !== b.controlled) drawMarker(u);
      }
      g.strokeStyle = 'rgba(255,255,255,.8)';
      g.lineWidth = 2;
      g.strokeRect(this.view.x * s, this.view.y * s, this.viewW * s, this.viewH * s);
      if (lead) drawMarker(lead);
    }
  });
})();
