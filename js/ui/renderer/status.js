// 병사 머리 위의 체력·피로 막대와 상태 표시, 글자.
(function () {
  const { ENEMY_COLOR } = FT;
  const FONT = 'Galmuri, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

  // 색을 구별하기 어려워도 윤곽이 다른 별빛, 눈송이, 협공 화살표, 모래시계로 읽힌다.
  const marks = {
    기절: ['...#...', '...#...', '..#+#..', '##+++##', '..#+#..', '...#...', '...#...'],
    서리: ['...#...', '#..#..#', '.#.+.#.', '.#+++#.', '.#.+.#.', '#..#..#', '...#...'],
    포위: ['#.....#', '##...##', '.##.##.', '..+.+..', '.##.##.', '##...##', '#.....#'],
    탈진: ['.+++++.', '.#...#.', '..#+#..', '...#...', '..#.#..', '.#.+.#.', '.#####.']
  };
  const badges = new Map();

  function badgeIcon(text, color) {
    const key = text + color;
    if (badges.has(key)) return badges.get(key);
    const tile = FT.Sprites.canvas(11, 11), g = tile.getContext('2d');
    g.fillStyle = '#131b30';
    g.fillRect(1, 0, 9, 11);
    g.fillRect(0, 1, 11, 9);
    g.fillStyle = '#36425b';
    g.fillRect(2, 1, 7, 1);
    g.fillRect(1, 2, 1, 6);
    marks[text].forEach((line, y) => {
      for (let x = 0; x < line.length; x++) {
        if (line[x] === '.') continue;
        g.fillStyle = line[x] === '+' ? '#fff7e4' : color;
        g.fillRect(x + 2, y + 2, 1, 1);
      }
    });
    badges.set(key, tile);
    return tile;
  }

  // 발밑 고리가 짧아지는 마지막 다섯 초만 복귀 화살표와 남은 초를 함께 찍는다.
  const seconds = [
    null,
    ['..##.', '.###.', '..##.', '..##.', '..##.', '..##.', '.####'],
    ['.###.', '##.##', '...##', '..##.', '.##..', '##...', '#####'],
    ['####.', '...##', '...##', '.###.', '...##', '...##', '####.'],
    ['...##', '..###', '.####', '##.##', '#####', '...##', '...##'],
    ['#####', '##...', '##...', '####.', '...##', '...##', '####.']
  ];
  function returnIcon(n) {
    const key = '복귀' + n;
    if (badges.has(key)) return badges.get(key);
    const tile = FT.Sprites.canvas(19, 12), g = tile.getContext('2d');
    g.fillStyle = '#172237';
    g.fillRect(1, 0, 17, 11);
    g.fillRect(0, 1, 19, 9);
    g.fillRect(8, 11, 3, 1);
    const arrow = ['......##', '..#...##', '.##...##', '########', '.######.', '..#.....'];
    const ink = n === 1 ? '#ffbf77' : '#93e1d8';
    for (const [rows, left, color] of [[arrow, 2, ink], [seconds[n], 12, '#fff4ce']]) {
      g.fillStyle = color;
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) if (row[x] === '#') g.fillRect(left + x, y + 2, 1, 1);
      });
    }
    badges.set(key, tile);
    return tile;
  }

  // 점령이 멈춘 거점에서 양쪽 병력이 맞붙었을 때만 두 검을 교차한다.
  function clashIcon() {
    if (badges.has('경합')) return badges.get('경합');
    const tile = FT.Sprites.canvas(15, 15), g = tile.getContext('2d');
    const palette = { k: '#211e31', b: '#72bde4', r: '#ef9278', w: '#fff1d6', y: '#f5c368' };
    const rows = [
      'kkkk.......kkkk',
      'kwwbk.....krwwk',
      'kwwwbk...krwwwk',
      'kbwwwbk.krwwwrk',
      '.kbwwwwkrwwwrk.',
      '..kbwwwkwwwrk..',
      '...kbwkwwwrk...',
      '....kkwwwkk....',
      '.kkkkrwwkwbkkk.',
      '.kykrwwkkwbkyk.',
      '.kwykrk.kbkywk.',
      '..kyywk.kwyyk..',
      '.kykkyk.kykkyk.',
      '.kwk.k...k.kwk.',
      '..k.........k..'
    ];
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '.') continue;
        g.fillStyle = palette[row[x]];
        g.fillRect(x, y, 1, 1);
      }
    });
    badges.set('경합', tile);
    return tile;
  }

  FT.extend(FT.Renderer, class {
    // 머리 위 체력·피로 막대와 상태 표시
    drawStatus(ctx, u, x, y) {
      const mine = u === this.b.controlled, ally = u.team === 'ally';
      const scale = u.type.scale || 1, big = scale > 1;
      const top = y - Math.round(37 * scale);
      const hp = u.hp / u.type.hp;
      const veteran = ally && FT.service(u.member) >= 4;
      this.drawRoused(ctx, u, x, top);
      this.drawMarked(ctx, u, x, top);
      this.drawBaited(ctx, u, x, top);
      this.drawOath(ctx, u, x, top);
      this.drawSack(ctx, u, x, top);
      if (veteran) {
        ctx.save();
        ctx.translate(x - 14, top + 1);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#472d20'; ctx.fillRect(-4, -4, 8, 8);
        ctx.fillStyle = '#ffda7e'; ctx.fillRect(-3, -3, 6, 6);
        ctx.fillStyle = '#99572b'; ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
      if (mine && u.hidden) this.label(ctx, '매복', x, top - 22, 11, '#cbffad');
      const showBars = this.barLevel(u); // 난전에서는 지금 봐야 할 병사만 보인다(focus.js)
      if (showBars) {
        ctx.globalAlpha = showBars;
        const w = Math.round(20 * scale), row = Math.round(top);
        const critical = hp > 0 && hp <= FT.CONFIG.cues.critical;
        const emphasis = mine || ally && critical;
        let left = Math.round(x - w / 2);
        // 위급한 아군이 조작 캐릭터 바로 앞에 서면 체력 막대만 가까운 옆으로 뺀다.
        const lead = this.b.controlled;
        if (!mine && emphasis && Math.abs(x - lead.x) < 25 && row > lead.y - 55 && row < lead.y + 5) {
          const right = lead.x + 16, outside = right + w >= this.view.x + this.viewW;
          left = Math.round(outside || x < lead.x && lead.x - 16 - w >= this.view.x ? lead.x - 16 - w : right);
        }
        // 움직일 때도 살아 있는 병사의 마지막 한 칸과 다친 병사의 빈칸을 남긴다.
        const life = hp <= 0 ? 0 : hp >= 1 ? w : FT.clamp(Math.round(w * hp), 1, w - 1);
        if (emphasis) {
          ctx.fillStyle = mine ? '#ffe29b' : '#ffb09a';
          ctx.fillRect(left - 2, row - 3, w + 4, 9);
        }
        ctx.fillStyle = '#17131c';
        ctx.fillRect(left - 1, row - (emphasis ? 2 : 1), w + 2, emphasis ? 7 : ally ? 6 : 4);
        ctx.fillStyle = !ally ? ENEMY_COLOR : hp > 0.4 ? '#7fd957' : critical ? '#ff7365' : '#f2b441';
        ctx.fillRect(left, row - (emphasis ? 1 : 0), life, emphasis ? 3 : 2);
        if (ally) {
          ctx.fillStyle = u.fatigue >= FT.CONFIG.fatigue.exhausted ? '#c77dff' : u.fatigue >= FT.CONFIG.fatigue.tired ? '#e0a3ff' : '#7a6a8c';
          ctx.fillRect(left, row + 3, w * u.fatigue / 100, 1);
          // 아군의 붉은 체력과 적군을 구분한다. 빈 쪽에만 그려 피로 막대는 가리지 않는다.
          if (critical) {
            const cx = left + w - 4;
            ctx.fillStyle = '#17131c';
            ctx.fillRect(cx - 2, row - 2, 5, 1);
            ctx.fillRect(cx - 1, row - 3, 3, 1);
            ctx.fillStyle = '#ffefbf';
            ctx.fillRect(cx - 2, row, 5, 1);
            ctx.fillRect(cx, row - 2, 1, 5);
          }
        }
        ctx.globalAlpha = 1;
      }
      if (u.summoned && !u.spirit && ally && !u.dead && this.b.status === 'playing') {
        const left = u.leaveAt - this.b.time;
        // 틱 누적 오차로 숫자가 한 초 커지지 않게 하고, 실제 복귀 전에는 0을 표시하지 않는다.
        const n = Math.max(1, Math.ceil(left - 1e-8));
        if (left > 0 && n < seconds.length && x >= this.view.x && x < this.view.x + this.viewW) {
          const icon = returnIcon(n), lead = this.b.controlled;
          const row = Math.round(top) - (showBars ? 16 : 8);
          // 위가 좁거나 조작 병사를 가릴 때만 발밑 고리 아래에 둔다.
          const below = y > lead.y && Math.abs(x - lead.x) < 23 && row < lead.y + 6;
          const py = below || row < this.view.y ? Math.round(y) + 10 : row;
          const px = FT.clamp(x - icon.width / 2, this.view.x, this.view.x + this.viewW - icon.width);
          ctx.drawImage(icon, Math.round(px), py);
        }
      }
      const all = this.showsState(u), chilled = all && u.chill > 0, surrounded = all && u.surrounded;
      const exhausted = all && u.fatigue >= FT.CONFIG.fatigue.exhausted;
      const count = Number(u.stun > 0) + Number(chilled) + Number(!!surrounded) + Number(exhausted);
      if (count && x >= this.view.x && x < this.view.x + this.viewW) {
        const compact = !mine && !u.type.boss && !u.isHero;
        const step = compact ? 12 : 22, width = step * count - 1;
        const gap = big ? 3 + 10 * scale : 13;
        // 오른쪽 끝에서는 표식 순서를 유지한 채 훈장이나 우두머리 방패 바깥으로 옮긴다.
        let bx = x + gap;
        if (bx + width > this.view.x + this.viewW - 1) {
          const extra = u.type.boss ? 18 : veteran ? 8 : 0;
          bx = x - gap - extra - width;
        }
        if (u.stun > 0) { this.badge(ctx, bx, top, '기절', '#ffe890', compact); bx += step; }
        if (chilled) { this.badge(ctx, bx, top, '서리', '#94edff', compact); bx += step; }
        if (surrounded) { this.badge(ctx, bx, top, '포위', ally ? '#ff7a79' : '#ffcb65', compact); bx += step; }
        if (exhausted) this.badge(ctx, bx, top, '탈진', '#daabff', compact);
      }
      if (u.resting && ally && u.state === 'rest' && (u.fatigue > 0 || hp < FT.CONFIG.rest.rear.hpCap)) { // 회복 중
        const p = (this.clock * 1.2 + u.id * 0.37) % 1;
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = '#b8ff9e';
        ctx.fillRect(x + 12, top + 6 - p * 12, 5, 1); ctx.fillRect(x + 14, top + 4 - p * 12, 1, 5);
        ctx.globalAlpha = 1;
      }
      if (mine && this.leadWarning) {
        // 금빛 양 날개는 남기고 가운데를 고정된 도트 느낌표로 바꾼다. 체력과 매복 글자 사이에 맞춘다.
        const cx = Math.round(x), cy = Math.round(top) - 9;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = '#291d32';
        ctx.fillRect(-6, -7, 12, 13);
        ctx.fillRect(-7, -5, 14, 9);
        ctx.fillRect(-3, 6, 6, 1);
        // 위험이 다가올수록 금빛 깃이 바깥부터 줄어든다. 마지막에는 한 쌍만 남긴다.
        const feathers = Math.min(3, Math.max(1, Math.ceil(this.leadWait / FT.CONFIG.cues.urgent) - 1));
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.scale(side, 1);
          for (let i = 0; i < feathers; i++) {
            const dx = 6 + i * 4, dy = -2 - i;
            ctx.fillStyle = '#291d32';
            ctx.fillRect(dx - 1, dy - 1, 5, 7);
            ctx.fillStyle = '#e7994c';
            ctx.fillRect(dx, dy, 3, 4);
            ctx.fillRect(dx, dy + 4, 2, 1);
            ctx.fillStyle = '#ffe39b';
            ctx.fillRect(dx, dy, 3, 2);
          }
          ctx.restore();
        }
        // 발동 직전에는 깜박임 없이 양옆에 밝은 경고선을 더한다.
        if (this.imminent) {
          for (const side of [-1, 1]) {
            ctx.fillStyle = '#432538';
            ctx.fillRect(side * 14 - 2, -6, 5, 10);
            ctx.fillStyle = '#ffe79e';
            ctx.fillRect(side * 14 - 1, -5, 3, 8);
          }
        }
        ctx.fillStyle = this.leadWarning === 'rock' ? '#ed9b47' : this.imminent ? '#ffca77' : '#e86d62';
        ctx.fillRect(-4, -6, 8, 11);
        ctx.fillRect(-5, -4, 10, 7);
        ctx.fillRect(-2, 5, 4, 1);
        ctx.fillStyle = '#592639';
        ctx.fillRect(-3, -5, 6, 9);
        ctx.fillStyle = '#fff5cf';
        ctx.fillRect(-1, -4, 2, 4);
        ctx.fillRect(-1, 1, 2, 2);
        ctx.restore();
      } else if (mine) {
        // 금빛 쌍날 표식은 피해 숫자보다 나중에 그려 난전에서도 보이게 한다.
        const y0 = top - 9 + Math.sin(this.clock * 5) * 1.25;
        ctx.save();
        ctx.translate(x, y0);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#201737';
        ctx.fillStyle = '#ffcf43';
        ctx.beginPath();
        ctx.moveTo(-10, -4); ctx.lineTo(0, -1); ctx.lineTo(10, -4);
        ctx.lineTo(0, 6); ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.fillStyle = '#fff8bf';
        ctx.fillRect(-2, -5, 4, 4);
        ctx.restore();
      } else if (u.isHero || u.type.boss) {
        const color = u.isHero ? '#85ecff' : u.typeId === 'bossVarg' ? '#7ee9fc' : '#ffb04b';
        const cy = top - 8;
        ctx.fillStyle = color;
        ctx.strokeStyle = '#1b142b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 5, cy + 4); ctx.lineTo(x - 7, cy - 3); ctx.lineTo(x - 2, cy);
        ctx.lineTo(x, cy - 5); ctx.lineTo(x + 2, cy); ctx.lineTo(x + 7, cy - 3);
        ctx.lineTo(x + 5, cy + 4); ctx.closePath(); ctx.stroke(); ctx.fill();
      }
    }

    // 병력이 몰릴 때 같은 경고가 여러 줄 겹치지 않게 일반 병사는 기호로 표시한다.
    badge(ctx, x, y, text, color, compact) {
      if (compact) {
        ctx.drawImage(badgeIcon(text, color), Math.round(x), Math.round(y) - 5);
        return;
      }
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.fillStyle = '#131b30';
      ctx.fillRect(1, -6, 19, 13);
      ctx.fillRect(0, -5, 21, 11);
      ctx.fillStyle = color;
      ctx.fillRect(2, 6, 17, 1);
      ctx.font = `bold 9px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 10.5, 0);
      ctx.restore();
    }


    // 거점 위를 먼저 시도하고 지휘판이나 화면 끝에 걸릴 때만 원 안쪽과 아래쪽을 살핀다.
    pointLabel(ctx, p, color) {
      const x = p.x - this.view.x, y = p.y - this.view.y;
      if (x < -p.radius || x > this.viewW + p.radius || y < -p.radius || y > this.viewH + p.radius) return;
      const text = p.name + (p.owner === 'ally' ? ' · 아군' : p.owner ? ' · 적군' : '');
      const size = 11, scale = this.viewH / this.screenH;
      ctx.font = `bold ${size}px ${FONT}`;
      const width = ctx.measureText(text).width;
      const icon = p.contested ? clashIcon() : null;
      const gap = icon ? icon.width + 3 : 0;
      const tag = icon ? ctx.measureText('경합').width : 0;
      // 경합까지 놓을 자리가 없을 때도 거점 이름과 소유 진영은 남긴다.
      for (const extra of icon ? [gap + 3 + tag, gap, 0] : [0]) {
        const half = (width + extra) / 2 + 5;
        const left = FT.clamp(x, half, this.viewW - half);
        for (const dy of [-p.radius - 9, -p.radius + 13, p.radius + 9, p.radius - 13]) {
          const cy = y + dy;
          if (cy < 10 || cy > this.viewH - 10) continue;
          const blocked = this.panels.some(box => box.width && box.height &&
            left + half > box.left * scale && left - half < box.right * scale &&
            cy + 10 > box.top * scale && cy - 10 < box.bottom * scale);
          if (blocked) continue;
          const tx = this.view.x + left - extra / 2, ty = this.view.y + cy;
          this.label(ctx, text, tx, ty, size, color);
          if (extra) {
            const ix = tx + width / 2 + 3;
            ctx.drawImage(icon, Math.round(ix), Math.round(ty) - 7);
            if (extra > gap) this.label(ctx, '경합', ix + gap + tag / 2, ty, size, '#ffe5a3');
          }
          return;
        }
      }
    }

    label(ctx, text, x, y, size, color) {
      ctx.font = `bold ${size}px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(20,14,24,.9)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    }

    drawDebug(ctx, u, x, y) {
      const state = u === this.b.controlled ? '조작' : FT.STATE_NAMES[u.state];
      this.label(ctx, `${state} ${Math.round(u.fatigue)}`, x, y + 12, 8, '#d7f5ff');
      if (u.target && !u.target.dead) {
        ctx.strokeStyle = u.team === 'ally' ? 'rgba(120,200,255,.5)' : 'rgba(255,120,110,.5)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(u.target.x, u.target.y); ctx.stroke();
      }
    }
  });
})();
