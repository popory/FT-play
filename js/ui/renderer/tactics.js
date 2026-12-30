// 제 방법으로 싸우는 병과의 연출: 하늘의 매, 바닥의 덫, 당기는 사슬, 되살아난 혼령. 규칙은 js/sim/combat/tactics.js에 있다.
(function () {
  const INK = '#19152b', SOUL = '#7ff0c4';
  const PALETTE = { k: INK, a: '#5a3d2c', b: '#946540', c: '#b98a55', w: '#f3e6c8', y: '#f2b441', s: '#5d5a6b', S: '#a9a7b6', T: '#f1f0f4', r: '#d9774a', g: '#4cbf96', G: '#d8ffe6', o: SOUL, h: '#70b6d1', H: '#abedff' };
  const tiles = new Map();
  function tile(name, rows) {
    if (tiles.has(name)) return tiles.get(name);
    const img = FT.Sprites.canvas(rows[0].length, rows.length), g = img.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '.') return;
      g.fillStyle = PALETTE[c];
      g.fillRect(x, y, 1, 1);
    }));
    tiles.set(name, img);
    return img;
  }

  // 날갯짓: 위, 가운데, 아래. 모두 오른쪽을 본다.
  const WINGS = [[
    '....kk................',
    '....kbkk..............',
    '....kabbkk............',
    '.....kabbbk...........',
    '.....kaabbbk..........',
    '......kaabbbk.kkk.....',
    '.kk....kaabbbkbbbk....',
    'kaakk..kaabbbbbwkwk...',
    'kaaabbbbbbbbbbbwwwyyk.',
    '.kkaabbbbcccwwwwwkkk..',
    '...kkccccwwwwwkk......',
    '......kkkkkkkk........',
    '......................',
    '......................',
    '......................',
    '......................'
  ], [
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '..............kkk.....',
    '.kkkkkkk.....kbbbk....',
    'kabbbbbbkkkkkbbwkwk...',
    'kaaabbbbbbbbbbbwwwyyk.',
    '.kkaaaaabbbcwwwwwkkk..',
    '...kkcckkkkwwwkk......',
    '......kk..kkkk........',
    '......................',
    '......................',
    '......................',
    '......................'
  ], [
    '......................',
    '......................',
    '......................',
    '......................',
    '......................',
    '..............kkk.....',
    '.kk....kkkkkkkbbbk....',
    'kaakkkkbbbbbbbbwkwk...',
    'kaaabbbbbbbbbbbwwwyyk.',
    '.kkaabbbabbbcwwwwkkk..',
    '...kkccabbbbwwwkk.....',
    '.....kkabbbbkkk.......',
    '.....kaabbbk..........',
    '....kaabbkk...........',
    '....kabkk.............',
    '....kkk...............'
  ]];
  // 발밑에 벌어진 덫과 다물린 덫
  const OPEN = [
    '....kk..kk..kk....',
    '..kkTkkkTkkkTkkk..',
    '.kSSTSSSTSSSTSSSk.',
    'kTSkkkkkkkkkkkkSTk',
    'kSSkkkkrrrrkkkkSSk',
    'kTskkkkrrrrkkkksTk',
    '.kTsskTkkTkkTssTk.',
    '..kkssTssTssTskk..',
    '....kkkkkkkkkk....'
  ];
  // 사냥터의 덫은 아군 거점과 같은 하늘색 쇠테와 금빛 발판으로 구분한다.
  const SNARE = [
    '....kk..kk..kk....',
    '..kkTkkkTkkkTkkk..',
    '.kHHTHHHTHHHTHHHk.',
    'khSkkkkkkkkkkkkShk',
    'khSkkkkywwykkkkShk',
    'kHSkkkkyyyykkkkSHk',
    '.khskHTkkTHkksShk.',
    '..kkShHhhHhhHSkk..',
    '....kkkkkkkkkk....'
  ];
  const SHUT = [
    '...kk..............kk...',
    '..kTTkk..........kkTTk..',
    '.kTSSTTk........kTTSSTk.',
    '.kTSkkkTk......kTkkkSTk.',
    'kTSSTTk.k......k.kTTSSTk',
    'kTSkkkTk........kTkkkSTk',
    'kSSSTTk..kk..kk..kTTSSSk',
    'kSSkkkk.kTTkkTTk.kkkkSSk',
    '.kSSSkkkTTTkkTTTkkkSSSk.',
    '.kssSSSSSSSrrSSSSSSSssk.',
    '..kkssssssrrrrsssssskk..',
    '....kkkkkkkkkkkkkkkk....'
  ];
  const WISPS = [
    ['..k..', '.kok.', '.koGk', 'kogGk', 'kgGGk', '.kgk.'],
    ['..k..', '.kok.', 'kGok.', 'kGgok', 'kGGgk', '.kgk.']
  ];

  // 네 귀를 한 칸씩 깎은 도트 덩어리
  function blob(ctx, x, y, size, color) {
    const h = size >> 1;
    ctx.fillStyle = color;
    ctx.fillRect(x - h, y - h + 1, size, size - 2);
    ctx.fillRect(x - h + 1, y - h, size - 2, size);
  }

  // 고리를 엇갈려 이은 사슬
  function links(ctx, x0, y0, x1, y1) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 4));
    const at = i => [Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)];
    ctx.fillStyle = INK;
    for (let i = 0; i <= n; i++) { const [x, y] = at(i); ctx.fillRect(x - 2, y - 2, 5, 5); }
    for (let i = 0; i <= n; i++) {
      const [x, y] = at(i);
      ctx.fillStyle = i % 2 ? PALETTE.S : PALETTE.T;
      if (i % 2) ctx.fillRect(x - 1, y - 1, 3, 3); else ctx.fillRect(x - 1, y, 3, 1);
    }
  }

  Object.assign(FT.DrawFx, {
    // 던진 갈고리는 닿은 적을 따라 끌려오고, 적이 비틀거리는 동안 팽팽하게 남는다.
    tether(ctx, f, p) {
      if (f.unit.dead) f.dur = Math.min(f.dur, Math.max(0.4, f.t));
      const side = Math.cos(f.from.facing) < 0 ? -1 : 1;
      const x0 = f.from.x + side * 8, y0 = f.from.y - 11, x1 = f.unit.x, y1 = f.unit.y - 11;
      ctx.globalAlpha = p < 0.8 ? 1 : (1 - p) / 0.2;
      links(ctx, x0, y0, x1, y1);
      const img = FT.Sprites.weapon('hook');
      ctx.save();
      ctx.translate(Math.round(x1), Math.round(y1));
      ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
      ctx.drawImage(img, 11, 0, 9, 15, -5, -7, 9, 15);
      ctx.restore();
    },
    // 끌려온 적의 발이 땅을 긁은 두 줄. 비틀거리는 동안 길어지고 천천히 지워진다.
    scrape(ctx, f, p) {
      if (f.t <= f.hold && !f.unit.dead || f.tx === undefined) { f.tx = f.unit.x; f.ty = f.unit.y; }
      const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy);
      if (d < 12) return;
      // 흙이 파인 자리는 길이와 높이가 고르지 않다. 군데군데 밀려난 흙만 밝다.
      ctx.globalAlpha = 0.8 * (1 - p ** 3);
      for (const side of [-5, 5]) for (let i = 0, n = side > 0 ? 2 : 0; i < d - 6; i += 7, n++) {
        const x = Math.round(f.x + dx * i / d - dy / d * side * 0.8), y = Math.round(f.y + dy * i / d + dx / d * side * 0.6) + 2 + n % 2;
        const w = 3 + n * 5 % 4;
        ctx.fillStyle = '#5a4028'; ctx.fillRect(x - 2, y, w, 2);
        if (n % 3) { ctx.fillStyle = '#d8bb86'; ctx.fillRect(x - 2 + n % 2, y - 1, 2, 1); }
      }
    },
    // 다물린 덫이 튀어 올랐다가, 묶인 적의 발목을 풀릴 때까지 물고 있는다.
    snap(ctx, f, p) {
      const u = f.unit;
      if (u?.dead) f.dur = Math.min(f.dur, Math.max(0.4, f.t));
      const at = u || f, w = Math.round(24 * (u?.type.scale || 1)), h = w >> 1, img = tile('shut', SHUT);
      const lift = Math.round(6 * Math.sin(Math.min(1, f.t / 0.18) * Math.PI)), shake = f.t < 0.35 ? Math.round(Math.sin(f.t * 60)) : 0;
      const x = Math.round(at.x) + shake, y = Math.round(at.y) - lift;
      ctx.globalAlpha = p < 0.88 ? 1 : (1 - p) / 0.12;
      ctx.drawImage(img, x - h, y - h + 4, w, h);
      if (u && f.t % 0.45 < 0.12) { // 쇠가 번쩍인다
        const gx = x + (Math.floor(f.t / 0.45) % 2 ? h - 3 : 2 - h);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx, y - h + 3, 1, 5); ctx.fillRect(gx - 2, y - h + 5, 5, 1);
      }
    },
    // 혼이 바닥에서 돌며 솟는다.
    soul(ctx, f, p) {
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2 + p * 5, r = 15 * (1 - p * 0.6), h = 34 * p * (0.6 + i % 3 * 0.2);
        const x = Math.round(f.x + Math.cos(a) * r), y = Math.round(f.y + Math.sin(a) * r * 0.5 - h);
        blob(ctx, x, y, 7, INK);
        blob(ctx, x, y, 5, i % 3 ? SOUL : PALETTE.G);
      }
    }
  });

  FT.extend(FT.Renderer, class {
    drawTraps(ctx) {
      const b = this.b, img = tile('open', OPEN);
      for (const p of b.traps) {
        const thrown = (b.time - p.from) / 0.25;
        if (thrown < 1) { // 손에서 바닥으로 날아가는 동안
          const x = p.px + (p.x - p.px) * thrown, y = p.py + (p.y - p.py) * thrown - 10 * (1 - thrown) - 14 * Math.sin(thrown * Math.PI);
          ctx.drawImage(FT.Sprites.weapon('trap'), Math.round(x) - 8, Math.round(y) - 7);
          continue;
        }
        const left = p.until - b.time;
        // 벌어지기 전에는 흐리고, 사라지기 전 2초 동안 깜박인다.
        ctx.globalAlpha = b.time < p.ready ? 0.6 : left < 2 && left % 0.4 < 0.16 ? 0.35 : 1;
        ctx.drawImage(p.site ? tile('snare', SNARE) : img, Math.round(p.x) - 9, Math.round(p.y) - 4);
        if (b.time >= p.ready && (this.clock * 0.8 + p.from) % 1.6 < 0.12) { // 이빨이 가끔 번쩍인다
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(p.x) - 7, Math.round(p.y) - 6, 1, 3);
          ctx.fillRect(Math.round(p.x) - 8, Math.round(p.y) - 5, 3, 1);
        }
      }
      ctx.globalAlpha = 1;
      this.drawGraves(ctx);
    }

    // 수풀에 가린 사냥터 덫은 작동할 때 이빨이 보이게 하되 병사나 깃발은 덮지 않는다.
    revealSnares(ctx, list) {
      for (const p of this.b.traps) {
        if (!p.site || this.b.time < p.ready) continue;
        let covered = false, occupied = false;
        for (const o of list) {
          if (o.prop) {
            const img = this.terrain.sprites[o.prop.kind][o.prop.v];
            if (Math.abs(o.prop.x - p.x) < img.width / 2 + 9 && o.y >= p.y - 10 && o.y - img.height < p.y) covered = true;
          } else if (Math.abs((o.flag || o).x - p.x) < 28 && o.y > p.y - 10 && o.y < p.y + 52) {
            occupied = true;
            break;
          }
        }
        if (covered && !occupied) ctx.drawImage(tile('snare', SNARE), Math.round(p.x) - 9, Math.round(p.y) - 4);
      }
    }

    // 강령술사가 부를 수 있는 혼은 쓰러진 자리에서 일렁인다.
    drawGraves(ctx) {
      const b = this.b, callers = b.graves.length ? b.livingAllies().filter(u => u.type.tactic === 'raise') : [];
      if (!callers.length) return;
      const time = Math.max(...callers.map(u => u.type.graveTime));
      for (const g of b.graves) {
        const age = b.time - g.at;
        if (age > time || age < 0.3) continue;
        const sway = Math.round(Math.sin(this.clock * 4 + g.x)), img = tile('wisp' + (Math.floor(this.clock * 5 + g.x) & 1), WISPS[Math.floor(this.clock * 5 + g.x) & 1]);
        ctx.globalAlpha = Math.min(0.85, (time - age) / 2);
        ctx.drawImage(img, Math.round(g.x) - 2 + sway, Math.round(g.y) - 15 + Math.round(Math.sin(this.clock * 3 + g.y) * 2));
      }
      ctx.globalAlpha = 1;
    }

    // 매는 병사들의 머리 위로 날다가 덮칠 때만 내려온다.
    drawBirds(ctx, alpha) {
      for (const p of this.b.birds) {
        const x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha;
        const to = p.back ? p.owner : p.target, far = Math.min(1, Math.hypot(to.x - x, to.y - y) / 46);
        const from = Math.min(1, Math.hypot(p.owner.x - x, p.owner.y - y) / 46);
        const height = 13 + 27 * Math.min(far, p.back ? 1 : from);
        ctx.fillStyle = 'rgba(15, 20, 10, .3)';
        ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y) + 1, 7, 3, 0, 0, 7); ctx.fill();
        const beat = p.back || far > 0.4 ? [0, 1, 2, 1][Math.floor(this.clock * 14) & 3] : 0; // 덮치는 순간에는 날개를 세운다
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y - height));
        const flip = Math.cos(p.angle) < 0;
        ctx.scale(flip ? -1 : 1, 1);
        ctx.rotate(Math.sin(p.angle) * 0.45);
        ctx.fillStyle = 'rgba(255, 246, 220, .5)'; // 가른 바람
        for (const [bx, by, w] of [[-27, -1, 13], [-24, 3, 9], [-22, -5, 7]]) ctx.fillRect(bx, by, w, 1);
        ctx.drawImage(tile('wing' + beat, WINGS[beat]), -11, -8);
        ctx.restore();
      }
    }

    // 매는 날아간 동안 주인의 손에 없다.
    drawFalcon(ctx, u, x, y, scale) {
      if (this.b.birds.some(p => p.owner === u)) return;
      const side = Math.cos(u.facing) < 0 ? -1 : 1, ready = u.swing && !u.swing.done;
      ctx.save();
      ctx.translate(Math.round(x + side * 11 * scale), Math.round(y - (ready ? 17 : 13) * scale));
      ctx.scale(side * scale, scale);
      ctx.drawImage(FT.Sprites.weapon('falcon'), -10, -8);
      ctx.restore();
    }

    drawSoulBolt(ctx, p, alpha) {
      const x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha - 9;
      for (let i = 4; i >= 0; i--) {
        const s = 7 - i, tx = Math.round(x - Math.cos(p.angle) * i * 4), ty = Math.round(y - Math.sin(p.angle) * i * 4 + Math.sin(this.clock * 24 + i) * i * 0.5);
        ctx.globalAlpha = 1 - i * 0.17;
        blob(ctx, tx, ty, s + 2, INK);
        blob(ctx, tx, ty, s, i ? PALETTE.g : SOUL);
        if (!i) blob(ctx, tx, ty, 3, PALETTE.G);
      }
      ctx.globalAlpha = 1;
    }

    // 표적이 된 적은 체력 막대 왼쪽에 매 발톱 자국을 단다. 사나워진 적의 화살표가 있으면 그 옆에 둔다.
    drawMarked(ctx, u, x, top) {
      if (!(u.markUntil > this.b.time)) return;
      const cx = Math.round(x) - (u.rousedUntil > this.b.time ? 30 : 18), cy = Math.round(top) - 4;
      ctx.fillStyle = INK;
      ctx.fillRect(cx - 5, cy - 1, 11, 12);
      ctx.fillStyle = '#ffb25e';
      for (const dx of [-3, 0, 3]) for (let i = 0; i < 8; i++) ctx.fillRect(cx + dx + (i < 3 ? 1 : i > 5 ? -1 : 0), cy + 1 + i, i > 1 && i < 6 ? 2 : 1, 1);
    }
  });
})();
