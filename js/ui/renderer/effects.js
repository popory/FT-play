// 화면 효과 그리기. 새 효과는 DRAW에 항목을 더하면 된다.
(function () {
  const ring = (ctx, x, y, rx, ry = rx) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); };

  // 명령과 적장의 방어력 상태는 색과 반사광을 나눠 찍어 모양으로도 구분한다.
  const symbols = {
    note: [
      '      +      ',
      '      ++     ',
      '      +##    ',
      '      +###   ',
      '      ## ##  ',
      '      ##  #  ',
      '      ##     ',
      '   +++##     ',
      '  +#####     ',
      '  #####      ',
      '   ###       '
    ],
    pair: [
      '          ++ ',
      '       +++## ',
      '    +++##### ',
      '    ###   ## ',
      '    ##    ## ',
      '    ##    ## ',
      '    ##  ++## ',
      '    ## +#### ',
      '  ++##  ###  ',
      ' +####       ',
      '  ###        '
    ],
    broken: [
      '+++++++  ++++',
      '+####+  +####',
      '+###+  +#####',
      '+##+  +######',
      '+##    ######',
      '+####+  #####',
      ' +##+  ######',
      ' +#+  ###### ',
      '  +  ######  ',
      '    #####    ',
      '      #      '
    ],
    charge: [
      '      +      ',
      '     +++     ',
      '    +++##    ',
      '   +++####   ',
      '  +++######  ',
      ' ++######### ',
      '+############',
      '    +####    ',
      '    +####    ',
      '    +####    ',
      '    #####    '
    ],
    gather: [
      ' #         # ',
      ' +#       #+ ',
      ' +##     ##+ ',
      ' +###   ###+ ',
      ' +#### ####+ ',
      ' +###   ###+ ',
      ' +##     ##+ ',
      ' +#       #+ ',
      ' #         # '
    ],
    hold: [
      ' +++++++++++ ',
      ' +########## ',
      ' +####+##### ',
      ' +###+++#### ',
      ' +####+##### ',
      ' +########## ',
      '  +########  ',
      '  +########  ',
      '   +######   ',
      '    +####    ',
      '      #      '
    ],
    retreat: [
      '++         ++',
      '##++     ++##',
      '####++ ++####',
      '  ####+####  ',
      '    #####    ',
      '++    #    ++',
      '##++     ++##',
      '####++ ++####',
      '  ####+####  ',
      '    #####    ',
      '      #      '
    ]
  };
  const emblems = new Map();
  function emblem(name, color) {
    const key = name + color;
    if (!emblems.has(key)) {
      const img = FT.Sprites.canvas(15, 13), g = img.getContext('2d');
      const rows = symbols[name], top = (img.height - rows.length) / 2;
      // 외곽선을 먼저 둘러 밝은 풀밭과 어두운 물가에서 같은 색으로 읽히게 한다.
      for (const edge of [true, false]) {
        rows.forEach((row, y) => {
          for (let x = 0; x < row.length; x++) {
            if (row[x] === ' ') continue;
            if (edge) {
              g.fillStyle = '#26213a';
              g.fillRect(x, y + top - 1, 3, 3);
            } else {
              g.fillStyle = row[x] === '+' ? '#fff5d6' : color;
              g.fillRect(x + 1, y + top, 1, 1);
            }
          }
        });
      }
      emblems.set(key, img);
    }
    return emblems.get(key);
  }

  // 앞줄의 얼굴과 겹칠 때만 옆으로 뺀다. 표식이 흔들리지 않도록 처음 정한 쪽을 유지한다.
  function markOffset(b, u, y) {
    const side = u.x < b.controlled.x ? -20 : 20;
    for (const dx of [0, side, -side]) {
      const blocked = b.allies.some(a => !a.dead && a !== u &&
        Math.abs(a.x - u.x - dx) < 18 && y > a.y - (a === b.controlled || a.isHero ? 58 : 40) && y < a.y + 4);
      if (!blocked) return dx;
    }
    return 0;
  }

  // 음표와 반격 문구, 피해·치유 숫자는 처음 뜰 때만 빈 칸을 찾는다. 같은 속도로 떠올라 앞선 숫자를 따라잡지 않는다.
  const slots = [[0, 0], [0, 1], [1, 0], [-1, 0], [1, 1], [-1, 1], [0, 2], [1, 2], [-1, 2],
    [0, 3], [1, 3], [-1, 3], [2, 1], [-2, 1], [2, 2], [-2, 2], [2, 3], [-2, 3],
    [0, 4], [1, 4], [-1, 4], [2, 4], [-2, 4]];
  const rise = f => Math.round(f.t * 20);
  function numberSpot(r, f, text, counter, note) {
    const lead = r.b.controlled, side = f.x < lead.x ? -1 : 1;
    const half = note ? (note === 'pair' ? 7 : 5)
      : counter ? 19 : Math.ceil(text.length * (f.flank || f.important ? 4.5 : 4)) + 2;
    const step = Math.max(24, half * 2 + 2);
    // 체력, 명령과 위험 표시는 숫자가 떠오르는 동안에도 가리지 않도록 위쪽에 여백을 둔다.
    const nearbyUnits = r.b.units.filter(u => !u.dead && !(u.hidden && u.team === 'enemy') &&
      Math.abs(u.x - f.x) < 110 && Math.abs(u.y - f.y) < 180);
    const marks = r.fx.filter(a => a.kind === 'mark' && !a.unit.dead && a.t < a.dur);
    // 위쪽 여백이 모자라면 발밑에서 시작한다. 화면 밖의 피격은 안으로 끌어오지 않는다.
    // 반격 문구는 피해 숫자보다 17픽셀 위에서 시작한다. 아래로 옮길 때는 같은 발밑을 기준으로 삼는다.
    const offset = counter ? 17 : 0;
    // 음표는 체력 막대 위에서 시작하며 가장 긴 음표가 끝까지 떠오를 여백을 둔다.
    const lift = note ? 32 : 15, margin = note ? 36 : 26;
    const below = f.y - lift < r.view.y + margin;
    if (f.y + offset + 34 < r.view.y || f.x < r.view.x || f.x > r.view.x + r.viewW) return { x: f.x, y: f.y - lift, half };
    const nearby = r.fx.filter(a => a !== f && a.spot && a.t < a.dur && Math.abs(a.x - f.x) < 100 && Math.abs(a.y - f.y) < 150);
    let best, cost = Infinity;
    for (const [column, row] of slots) {
      const x = Math.round(f.x) + column * side * step;
      const y = Math.round(f.y) + (below ? 68 + offset + row * 17 : -lift - row * 17);
      // 조작 캐릭터의 금색 표식을 피하고, 빈자리가 없으면 겹침이 가장 적은 곳을 택한다.
      let score = 0;
      if (y < r.view.y + margin || y > r.view.y + r.viewH - 10 ||
          x - half < r.view.x || x + half > r.view.x + r.viewW) score += 20;
      for (const u of nearbyUnits) {
        const scale = u.type.scale || 1;
        if (Math.abs(x - u.x) >= half + 14 * scale) continue;
        const priority = u === lead || u.team === 'ally' && u.hp <= u.type.hp * FT.CONFIG.cues.critical;
        if (y > u.y - 37 * scale - (priority ? 27 : 9) && y < u.y + lift) score += priority ? 8 : 2;
      }
      for (const m of marks) {
        const u = m.unit, top = u.y - Math.round(37 * (u.type.scale || 1)) - (u.isHero ? 23 : 9);
        const dx = m.offset ??= markOffset(r.b, u, top - 3);
        if (Math.abs(x - u.x - dx) < half + 13 && y > top - 23 && y < top + lift + 11) score += 6;
      }
      for (const a of nearby) {
        if (Math.abs(x - a.spot.x) < half + a.spot.half && Math.abs(y - rise(f) - a.spot.y + rise(a)) < 16) score += 4;
      }
      if (score < cost) { best = { x, y, half }; cost = score; }
      if (!score) break;
    }
    return best;
  }

  // 직접 타격은 네 갈래, 측후면은 긴 두 갈래와 짧은 두 갈래, 반격은 금빛 여덟 갈래다.
  const impacts = new Map();
  function impactFrame(radius, angle, frame) {
    const size = radius * 2 + 1, tile = FT.Sprites.canvas(size, size), g = tile.getContext('2d');
    const counter = radius === 22, flank = radius === 13;
    const edge = counter ? '#db854c' : flank ? '#d77756' : '#b87e60';
    const body = counter ? '#ffcb63' : flank ? '#ffad73' : '#ffdb9c';
    const light = '#fff4ce';
    const progress = frame / 5;
    // 첫 섬광 뒤에는 가운데를 비우고 불꽃 끝만 남겨 맞은 병사가 보이게 한다.
    const outer = Math.round(radius * (frame === 0 ? 0.74 : 1));
    const inner = Math.round(radius * progress * 0.8);
    const rays = counter ? 8 : 4;
    const core = [];
    for (let i = 0; i < rays; i++) {
      const a = angle + i * Math.PI * 2 / rays;
      const dx = Math.cos(a), dy = Math.sin(a);
      const short = (counter || flank) && i % 2;
      const tip = Math.round(outer * (short ? 0.63 : 1));
      const start = Math.round(inner * (short ? 0.63 : 1));
      for (let d = start; d <= tip; d++) {
        const x = radius + Math.round(dx * d), y = radius + Math.round(dy * d);
        const thick = d < tip * 0.7 && frame < 4;
        if (thick) {
          g.fillStyle = edge;
          g.fillRect(x - 1, y - 1, 3, 3);
        }
        core.push([x, y, d < tip * 0.7 ? light : body]);
      }
    }
    // 이웃한 도트의 테두리가 반사광을 덮지 않게 밝은 선을 마지막에 잇는다.
    for (const [x, y, color] of core) {
      g.fillStyle = color;
      g.fillRect(x, y, 1, 1);
    }
    if (frame < 2) {
      g.fillStyle = light;
      g.fillRect(radius - 2, radius - 1, 5, 3);
      g.fillRect(radius - 1, radius - 2, 3, 5);
    }
    return tile;
  }

  function impact(ctx, f, p) {
    const frame = Math.min(5, Math.floor(p * 6));
    // 측후면만 두 축의 길이가 다르다. 돌려도 같은 모양은 한 장을 공유한다.
    const turn = Math.round(f.spin * 8 / Math.PI) % (f.r === 13 ? 8 : 4);
    const key = (f.r * 8 + turn) * 6 + frame;
    if (!impacts.has(key)) impacts.set(key, impactFrame(f.r, turn * Math.PI / 8, frame));
    ctx.drawImage(impacts.get(key), Math.round(f.x) - f.r, Math.round(f.y) - f.r);
  }

  // 조작 전환 때 얼굴을 가로지르지 않도록 고리 앞쪽만 남기고 양옆에 금빛 날개를 찍는다.
  const wings = [];
  const feather = [
    '...........111',
    '........111441',
    '.....11144431.',
    '...114443331..',
    '..14433322111.',
    '.14332234431..',
    '14323433321...',
    '.132322111....',
    '..1334431.....',
    '...12221......',
    '....111.......'
  ];
  const gold = ['', '#50374a', '#c67c40', '#ffcf68', '#fff3bd'];

  function wingFrame(frame) {
    const d = 19 + Math.round(24 * (1 - frame / 13) ** 2);
    const half = d + 13;
    const img = FT.Sprites.canvas(half * 2 + 1, 26), g = img.getContext('2d');
    g.translate(half, 6);
    for (const side of [-1, 1]) {
      g.save();
      if (side < 0) g.translate(1, 0);
      g.scale(side, 1);
      // 앞쪽 호는 발밑의 상시 표시 바깥에서 끊고 날개 쪽으로 갈수록 밝게 한다.
      for (let x = 5; x < d; x++) {
        if (x === 9 || x === 10) continue;
        const y = Math.round(4 + d * 0.32 * Math.sqrt(1 - (x / d) ** 2));
        g.fillStyle = gold[2];
        g.fillRect(x, y + 1, 1, 1);
        g.fillStyle = gold[x < d - 6 ? 3 : 4];
        g.fillRect(x, y, 1, 1);
      }
      feather.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const color = gold[row[x]];
          if (!color) continue;
          g.fillStyle = color;
          g.fillRect(d + x, y - 5, 1, 1);
        }
      });
      g.restore();
    }
    return img;
  }

  // 같은 푸른 계열이라도 회피는 세 갈래 물결로, 보호막은 여섯 모서리로 구분한다.
  const dodgeBlue = '#9fe3ff', wardBlue = '#9fd0ff';
  const ripples = new Map();

  // 약초와 노래는 발동 순간의 원 안에서 판정한다. 바닥의 경계를 고정하고 빛만 따라 돌린다.
  const herbs = '#a9ec72', song = '#ff9ac0';
  const supportWave = f => f.color === herbs || f.color === song;
  // 큰 기술이 병사와 보스의 위험 경계를 덮지 않도록 먼저 그린다.
  const technique = f => f.kind === 'special' || f.kind === 'unitSkill' || f.kind === 'jobSkill';
  const groundKinds = new Set(['unitSkill', 'jobSkill', 'special', 'flare', 'mirage', 'dust', 'blast', 'meteor', 'rain', 'radiance', 'cuts', 'streak', 'scrape']);
  const groundSprite = f => groundKinds.has(f.kind) || (f.kind === 'wave' && (f.order || f.ground));
  const groundEffect = f => groundSprite(f) || (f.kind === 'wave' &&
    (f.color === dodgeBlue || f.color === wardBlue || supportWave(f)));
  const ranges = new Map();

  // 신기루는 회피한 자리에서 즉시 적을 멈춘다. 실제 반경에 끊어진 호와 망토 문양의 별을 한 번만 찍어 둔다.
  function mirageRing(r) {
    const half = Math.ceil(r) + 10, img = FT.Sprites.canvas(half * 2 + 1, half * 2 + 1);
    const g = img.getContext('2d');
    g.translate(half, half);
    const step = Math.PI / 4, dots = Math.ceil(r * step);
    for (let i = 0; i < 8; i++) {
      const a = i * step;
      for (let j = 10; j < dots - 9; j++) {
        const t = a + j / dots * step, x = Math.cos(t), y = Math.sin(t);
        const dx = Math.round(x * r), dy = Math.round(y * r);
        g.fillStyle = '#594872';
        g.fillRect(dx - 1, dy, 3, 2);
        g.fillStyle = j < dots / 3 ? '#f2e1ff' : '#c6a9ec';
        g.fillRect(dx - 1, dy - 1, 3, 2);
        // 양쪽 끝이 가늘어지는 안쪽 초승달.
        const bend = Math.sin(j / dots * Math.PI);
        if (bend < 0.54) continue;
        g.fillStyle = '#ac90d9';
        g.fillRect(Math.round(x * (r - 6 * bend)), Math.round(y * (r - 6 * bend)), 2, 2);
      }
      const x = Math.round(r * Math.cos(a)), y = Math.round(r * Math.sin(a));
      for (let k = -8; k <= 8; k++) {
        const w = [6, 4, 2, 2, 1, 1, 0, 0, 0][Math.abs(k)];
        g.fillStyle = '#655183';
        g.fillRect(x - w - 1, y + k, w * 2 + 3, 2);
        g.fillStyle = Math.abs(k) < 3 ? '#fff1d0' : '#ebd5ff';
        g.fillRect(x - w, y + k, w * 2 + 1, 1);
      }
    }
    return img;
  }

  function supportRing(f) {
    const size = Math.ceil(f.r) + 5, img = FT.Sprites.canvas(2 * size + 1, 2 * size + 1);
    const g = img.getContext('2d'), heal = f.color === herbs;
    g.translate(size, size);
    const shade = heal ? '#325f50' : '#69445f', light = heal ? '#edffbd' : '#ffe6e3';
    // 원주를 네 등분해 위아래와 좌우에 같은 간격으로 짧은 선을 찍는다.
    const dashes = Math.max(1, Math.round(f.r * Math.PI / 28));
    const steps = dashes * 20;
    for (const edge of [true, false]) {
      g.fillStyle = edge ? shade : f.color;
      for (let i = 0; i < steps * 4; i++) {
        if (i % 20 >= 12) continue;
        const a = i * Math.PI / (2 * steps);
        const x = Math.round(Math.cos(a) * f.r), y = Math.round(Math.sin(a) * f.r);
        g.fillRect(x, y + (edge ? 1 : 0), 2, 2);
      }
    }
    // 치유는 십자, 노래는 마름모로 표시해 색 없이도 구분한다.
    const r = Math.round(f.r);
    for (const [x, y] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
      for (let i = -4; i <= 4; i++) {
        const w = heal ? (Math.abs(i) < 3 ? 4 : 2) : 4 - Math.abs(i);
        g.fillStyle = shade;
        g.fillRect(x - w, y + i, 2 * w + 1, 1);
        if (Math.abs(i) === 4) continue;
        const inner = heal ? (Math.abs(i) < 2 ? 3 : 1) : w - 1;
        g.fillStyle = Math.abs(i) < 2 ? light : f.color;
        g.fillRect(x - inner, y + i, 2 * inner + 1, 1);
      }
    }
    return img;
  }

  function drawSupport(ctx, f, p) {
    const key = f.color + '/' + f.r;
    if (!ranges.has(key)) ranges.set(key, supportRing(f));
    const img = ranges.get(key), half = (img.width - 1) / 2;
    const x = Math.round(f.x), y = Math.round(f.y);
    ctx.globalAlpha = 0.82 * (1 - p ** 3);
    ctx.drawImage(img, x - half, y - half);
    const a = p * Math.PI / 2;
    const dx = Math.round(f.r * Math.cos(a)), dy = Math.round(f.r * Math.sin(a));
    const ink = ctx.fillStyle;
    ctx.fillStyle = '#fff9d6';
    for (const [u, v] of [[dx, dy], [-dy, dx], [-dx, -dy], [dy, -dx]]) {
      ctx.fillRect(x + u - 2, y + v, 5, 1);
      ctx.fillRect(x + u, y + v - 2, 1, 5);
    }
    ctx.fillStyle = ink;
  }

  function rippleFrame(f, frame) {
    const ward = f.color === wardBlue;
    const p = frame / 11, size = f.r + 5;
    const tile = FT.Sprites.canvas(size * 2 + 1, size * 2 + 1), g = tile.getContext('2d');
    g.translate(size, size);
    const rx = f.r * (ward ? 0.5 + 0.5 * (1 - (1 - p) ** 3) : 0.24 + 0.76 * p);
    const ry = rx * (ward ? 0.79 : 0.62);
    const shade = ward ? '#496899' : '#39758e', light = '#efffff';
    // 어두운 윤곽을 먼저 완성해 진행 방향과 관계없이 밝은 픽셀이 남게 한다.
    const edge = [], face = [];
    const dot = (x, y, color, n = 1) => {
      (color === shade ? edge : face).push([x, y, color, n]);
    };
    const paint = ([x, y, color, n]) => {
      g.fillStyle = color;
      g.fillRect(Math.round(x), Math.round(y), n, n);
    };

    if (ward) {
      // 모서리는 고정하고 가장자리를 따라 빛이 한 바퀴 돈다.
      const corner = i => [rx * Math.cos(i * Math.PI / 3), ry * Math.sin(i * Math.PI / 3)];
      for (let i = 0; i < 6; i++) {
        const [x, y] = corner(i), [endX, endY] = corner(i + 1);
        const steps = Math.ceil(Math.max(Math.abs(endX - x), Math.abs(endY - y)));
        for (let j = 0; j < steps; j++) {
          const t = j / steps, px = x + (endX - x) * t, py = y + (endY - y) * t;
          const lit = (i + t + 6 - p * 6) % 3 < 0.7;
          dot(px, py, shade, 3);
          dot(px, py, lit ? light : f.color, 2);
          if (t > 0.18 && t < 0.82) dot(px * 0.83, py * 0.83, '#c1e3ffab');
        }
        dot(x - 2, y - 2, shade, 5);
        dot(x - 1, y - 1, light, 3);
      }
    } else {
      // 바깥쪽 호의 앞머리만 반짝이고 꼬리는 가늘게 풀린다.
      for (let i = 0; i < 3; i++) {
        const start = i * Math.PI * 2 / 3 + p * 1.45;
        const arc = 1.82 - 0.7 * p;
        const steps = Math.ceil(rx * arc * 1.5);
        for (let j = 0; j <= steps; j++) {
          const t = j / steps, a = start + t * arc;
          const x = rx * Math.cos(a), y = ry * Math.sin(a);
          dot(x, y, shade, t < 0.28 ? 1 : 2);
          if (t > 0.12) dot(x, y - 1, t > 0.68 ? light : f.color, t > 0.5 ? 2 : 1);
          if (t > 0.34 && t < 0.72) dot(x * 0.81, y * 0.81, f.color);
          if (j === steps) {
            const ray = 2 + (frame + i) % 3;
            for (let d = -ray; d <= ray; d++) {
              dot(x, y + d, f.color);
              dot(x + d, y, f.color);
            }
            dot(x - 1, y - 1, light, 3);
          }
        }
      }
    }
    edge.forEach(paint);
    face.forEach(paint);
    return tile;
  }

  // 땅에 닿아 납작해진 먼지가 두 갈래로 부풀었다가 작은 흙먼지로 흩어진다.
  const dustFrames = [
    ['.........', '.........', '...22....', '..21112..', '..00000..'],
    ['.........', '...22....', '..2111.2.', '.2111111.', '.0011000.'],
    ['..22.....', '.2111.22.', '.1111211.', '211111110', '00110000.'],
    ['.22...2..', '211..211.', '1111.1102', '.011..10.', '0..0.....'],
    ['.2.....2.', '11....21.', '.10.2..0.', '...1....0', '0........'],
    ['2.......2', '..1......', '.....2...', '.......1.', '.........']
  ];
  const dustTiles = [];
  function dustTile(frame) {
    const tile = FT.Sprites.canvas(9, 5), g = tile.getContext('2d');
    const colors = ['#98745c', '#d5b98a', '#ffebbc'];
    dustFrames[frame].forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '.') continue;
        g.fillStyle = colors[row[x]];
        g.fillRect(x, y, 1, 1);
      }
    });
    return tile;
  }

  // 효과 종류별 그리기. p는 0에서 1까지 지나간 정도, r은 렌더러다. 투명도는 1 - p²으로 맞춰진 채 넘어온다.
  const DRAW = FT.DrawFx = {
    num(ctx, f, p, r) {
      const color = f.color || (f.marked ? '#ffb25e' : f.team === 'ally' ? '#ff9989' : f.flank ? '#ffda86' : f.important ? '#fff5d2' : '#f2efdf');
      if (f.team && !f.important && !f.flank && !f.marked) ctx.globalAlpha *= 0.82 * (1 - p * p);
      if (f.flank && !r.calm) ctx.globalAlpha = Math.min(1, ctx.globalAlpha * 1.2);
      const text = f.text + (f.flank ? '!' : '');
      const counter = f.text === '반격!';
      const note = text === '♪' ? 'note' : text === '♫' ? 'pair' : null;
      if (note || counter || f.team || f.text.startsWith('+')) {
        const spot = f.spot ??= numberSpot(r, f, text, counter, note);
        const y = spot.y - rise(f);
        if (note) ctx.drawImage(emblem(note, color), Math.round(spot.x) - 7, Math.round(y) - 6);
        else {
          const size = f.flank && !r.calm && p < 0.16 ? 15 : f.flank || f.important ? 13 : f.team ? 10 : 11;
          r.label(ctx, text, spot.x, y, size, color);
        }
      } else {
        r.label(ctx, text, f.x, f.y - 16 * (1 - (1 - p) ** 2), 10, color);
      }
    },
    shout(ctx, f, p, r) {
      const up = f.unit === r.b.controlled ? 62 : 46; // 조작 캐릭터는 머리 위 화살표보다 높이 띄운다
      let y = f.unit.y - up - p * 6;
      // 유인에 걸린 적이 대장 곁에 있으면 대장의 머리 위 표식을 피한다.
      const lead = r.b.controlled;
      if (f.avoidLead && Math.abs(f.unit.x - lead.x) < 48 && y < lead.y + 10) y = Math.min(y, lead.y - 74 - p * 6);
      r.label(ctx, f.text, f.unit.x, y, 11, f.bad ? '#ff8a7a' : '#fff3c4');
    },
    spark(ctx, f, p, r, dt) {
      f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 220 * dt;
      ctx.fillStyle = f.color;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), 2, 2);
    },
    dust(ctx, f, p) {
      const frame = Math.floor(p * dustFrames.length);
      const tile = dustTiles[frame] ??= dustTile(frame);
      const w = Math.round(f.r * 4), h = Math.round(w * tile.height / tile.width);
      ctx.globalAlpha = 0.6 * (1 - p);
      ctx.drawImage(tile, Math.round(f.x - w / 2), Math.round(f.y - p * 5 - h / 2), w, h);
    },
    impact,
    slash,
    spin,
    blast,
    // 회피 때는 양쪽으로 열리는 푸른 깃, 반격 때는 금빛 교차 검격.
    riposte(ctx, f, p) {
      ctx.save();
      ctx.translate(Math.round(f.x), Math.round(f.y));
      const spread = 1 - (1 - p) ** 3;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        if (f.strike) {
          ctx.rotate(-Math.PI / 4);
          const span = Math.round(10 + 25 * spread);
          ctx.fillStyle = '#e97832';
          ctx.fillRect(-span, -2, span * 2, 5);
          ctx.fillStyle = '#fff6b0';
          ctx.fillRect(-span, -1, span * 2, 2);
        } else {
          ctx.translate(Math.round(9 + spread * 21), 0);
          for (let j = -4; j <= 4; j++) {
            const x = -Math.abs(j) * 2;
            ctx.fillStyle = '#147eaa';
            ctx.fillRect(x - 3, j * 3, 6, 4);
            ctx.fillStyle = '#baffff';
            ctx.fillRect(x, j * 3, 3, 3);
          }
        }
        ctx.restore();
      }
      ctx.restore();
    },
    mirage(ctx, f, p) {
      const key = 'mirage/' + f.r;
      if (!ranges.has(key)) ranges.set(key, mirageRing(f.r));
      const img = ranges.get(key), half = (img.width - 1) / 2;
      const x = Math.round(f.x), y = Math.round(f.y);
      ctx.drawImage(img, x - half, y - half);
      if (f.still) return;
      // 잔광만 별에서 다음 별로 흐른다. 경계와 중심은 움직이지 않는다.
      for (let i = 0; i < 8; i++) {
        const a = (i + p) * Math.PI / 4;
        for (let n = 0; n < 3; n++) {
          const t = a - n * 0.045, size = 4 - n;
          ctx.fillStyle = n ? '#ecd8ff' : '#fff7dc';
          ctx.fillRect(x + Math.round(f.r * Math.cos(t) - size / 2), y + Math.round(f.r * Math.sin(t) - size / 2), size, size);
        }
      }
    },
    wave(ctx, f, p) {
      const r = f.r * (0.1 + p * 0.9);
      ctx.globalAlpha *= 0.7;
      ctx.strokeStyle = f.color; ctx.lineWidth = 3 * (1 - p) + 0.5;
      ring(ctx, f.x, f.y, r, r * 0.62); ctx.stroke();
    },
    ping(ctx, f, p, r, dt, cx, cy) {
      const frame = Math.min(13, Math.floor(p * 14));
      const img = wings[frame] ??= wingFrame(frame);
      ctx.drawImage(img, Math.round(cx) - (img.width - 1) / 2, Math.round(cy) - 6);
    },
    beam(ctx, f, p) {
      const frame = Math.min(11, Math.floor(p * 12));
      const img = beams[frame] ??= beamFrame(frame);
      ctx.drawImage(img, Math.round(f.unit.x) - 20, Math.round(f.unit.y) - 86);
    },
    mark(ctx, f, p, r) {
      const u = f.unit, name = r.b.orders[u.squad].name;
      const shift = Math.round(9 * (1 - p) ** 2);
      const lift = name === 'retreat' ? shift : name === 'charge' ? 9 - shift : 3;
      const y = u.y - Math.round(37 * (u.type.scale || 1)) - (u.isHero ? 23 : 9) - lift;
      const dx = f.offset ??= markOffset(r.b, u, y);
      const left = Math.round(u.x) + dx, top = Math.round(y);
      if (dx) {
        const step = Math.sign(dx);
        for (let i = 1; i <= 2; i++) {
          const x = left - step * (4 + 3 * i), y0 = top + 4 + 3 * i;
          ctx.fillStyle = '#26213a'; ctx.fillRect(x - 1, y0 - 1, 4, 4);
          ctx.fillStyle = f.color; ctx.fillRect(x, y0, 2, 2);
        }
      }
      const icon = emblem(name, f.color);
      if (name === 'gather') {
        // 양쪽 화살촉이 병사 머리 위에서 맞물린다.
        const gap = Math.round(shift / 2);
        ctx.drawImage(icon, 0, 0, 7, 13, left - 7 - gap, top - 6, 7, 13);
        ctx.drawImage(icon, 7, 0, 8, 13, left + gap, top - 6, 8, 13);
      } else {
        ctx.drawImage(icon, left - 7, top - 6);
        if (name === 'hold') {
          // 방패 양옆으로 버팀목이 내려온다.
          for (const side of [-1, 1]) {
            const x = left + 9 * side, h = 10 - shift;
            ctx.fillStyle = '#26213a'; ctx.fillRect(x - 2, top - 6, 4, h + 2);
            ctx.fillStyle = f.color; ctx.fillRect(x - 1, top - 5, 2, h);
          }
        }
      }
    }
  };

  // 소환과 강화가 한꺼번에 일어나도 병사마다 같은 빛줄기를 다시 만들지 않는다.
  const beams = [];
  function beamFrame(frame) {
    const img = FT.Sprites.canvas(41, 97), g = img.getContext('2d');
    g.translate(20, 86);
    // 발밑의 체류 시간 고리를 읽을 수 있게 바깥에만 잘린 타원을 그린다.
    for (let x = -16; x <= 16; x++) {
      const y = Math.round(8 * Math.sqrt(1 - (x / 16) ** 2));
      if (Math.abs(x) < 4 || Math.abs(x) === 11) continue;
      g.fillStyle = '#c98838';
      g.fillRect(x, 2 + y, 1, 1);
      g.fillStyle = '#ffe290';
      g.fillRect(x, 1 + y, 1, 1);
      if (Math.abs(x) > 12) g.fillRect(x, 1 - y, 1, 1);
    }
    // 얼굴과 몸통을 비우고 양쪽 빛줄기에서 밝은 조각이 번갈아 올라간다.
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const x = sign * (12 + i * 4);
        const delay = (sign > 0 ? 2 : 0) + i * 3;
        const top = -80 + delay * 6 + frame * 3;
        g.fillStyle = '#ffdb7940';
        g.fillRect(x - 1, top, 3, -top);
        g.fillStyle = '#ffe6a580';
        g.fillRect(x, top + 6, 1, -top - 6);
        const age = frame + delay;
        if (age > 13) continue;
        const y = -6 - age * 4;
        g.fillStyle = '#ffd064';
        g.fillRect(x - 1, y - 1, 3, 3);
        g.fillStyle = '#fff7d6';
        const size = age < 2 || age > 10 ? 1 : 2;
        g.fillRect(x, y - size - 1, 1, size * 2 + 3);
        g.fillRect(x - size, y, size * 2 + 1, 1);
      }
    }
    return img;
  }

  // 공격 방향만 돌려 쓰도록 오른쪽을 향한 도트 궤적을 만든다.
  const trails = new Map();
  const blades = {
    ally: ['#476c96', '#79cced', '#eefbff'],
    enemy: ['#994e53', '#f38d67', '#fff0bf']
  };

  // 회전베기와 보스의 원형 타격은 가운데를 비우고 가장자리만 그린다.
  const sweeps = new Map();
  function sweepFrame(r, slam, frame) {
    const img = FT.Sprites.canvas(2 * r + 1, 2 * r + 1), g = img.getContext('2d');
    const [shade, body, light] = slam ? blades.enemy : blades.ally;
    // 회전할 때 바깥 도트가 반경을 넘지 않도록 칼날 쪽에 두 칸 여백을 둔다.
    const p = frame / 11, size = Math.round(r * (1 - 0.34 * (1 - p) ** 2)) - (slam ? 0 : 2);
    g.translate(r, r);
    // 두께가 다른 호를 겹쳐 칼등과 날을 나누고 충격파에는 갈라진 틈을 둔다.
    function arc(start, length, radius, width, color) {
      g.fillStyle = color;
      const steps = Math.ceil(radius * length * 1.5);
      for (let i = 0; i <= steps; i++) {
        const a = start + length * i / steps, t = i / steps;
        const d = Math.sin(Math.PI * t) * width * (slam ? 1 : 0.25 + t);
        const x = Math.cos(a), y = Math.sin(a);
        for (let j = 0; j < d; j++) {
          g.fillRect(Math.round(x * (radius - j)), Math.round(y * (radius - j)), 1, 1);
        }
      }
    }
    if (!slam) {
      const width = 9 - 6 * p;
      arc(0, 4.7, size, width + 2, shade);
      arc(0.2, 4.45, size - 1, width, body);
      arc(1.5, 3.1, size - 1, width * 0.42, light);
      arc(1.35, 2.35, size - 12, 2, body);
      arc(3.98, 0.58, size - 8, 1, light);
    } else {
      // 타격 지점은 고정하고 충격으로 솟은 돌조각만 포물선을 따라 바깥으로 퍼진다.
      const count = r > 80 ? 12 : 8, step = Math.PI * 2 / count;
      for (let i = 0; i < count; i++) {
        const a = step * i, len = step * (0.9 - p * 0.5);
        const edge = size - (i % 3) * 2;
        arc(a, len, edge, 9 - p * 6, shade);
        arc(a, len, edge - 1, 6 - p * 4, body);
        arc(a + len * 0.2, len * 0.6, edge - 1, 2, light);
        const spread = size - 8 - (i % 3) * 3;
        const x = Math.round(Math.cos(a) * spread);
        const y = Math.round(Math.sin(a) * spread - 4 * p * (1 - p) * (6 + i % 4));
        const w = 2 + i % 2;
        g.fillStyle = '#734546'; g.fillRect(x - w, y - 1, 2 * w + 1, w + 1);
        g.fillRect(x - w + 1, y - 2, 2 * w - 1, w + 3);
        g.fillStyle = '#de885a'; g.fillRect(x - w + 1, y - 2, 2 * w - 1, w + 1);
        g.fillStyle = light; g.fillRect(x - w + 1, y - 2, w, 1);
        g.fillStyle = body; g.fillRect(x + w + 1, y + (i % 2 ? -3 : 3), 2, 2);
      }
    }
    return img;
  }

  function spin(ctx, f, p) {
    // events.js는 짧은 회전베기와 긴 지면 타격을 같은 효과로 보내며 재생 길이가 다르다.
    const slam = f.dur === 0.45, r = Math.round(f.r), frame = Math.min(11, Math.floor(p * 12));
    const key = [slam, r, frame].join('/');
    if (!sweeps.has(key)) sweeps.set(key, sweepFrame(r, slam, frame));
    ctx.save();
    ctx.translate(Math.round(f.x), Math.round(f.y));
    if (!slam) {
      ctx.rotate(p * 9);
      ctx.fillStyle = '#ffe180';
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillRect(r - 6, -3, 8, 2);
        ctx.fillRect(r - 3, -6, 2, 8);
      }
    }
    ctx.drawImage(sweeps.get(key), -r, -r);
    ctx.restore();
  }

  function spearTrail(g, r, p, [shade, body, light]) {
    const tip = Math.round(r * (0.8 + p * 0.3)), start = Math.round(r * 0.5);
    const length = tip - start;
    g.fillStyle = shade;
    g.fillRect(start, 0, length - 2, 2);
    g.fillStyle = body;
    g.fillRect(start + 2, -1, length - 4, 2);
    g.fillRect(start + 3, 3, 5, 1);
    g.fillRect(start - 1, -3, 7, 1);
    // 양쪽 날을 엇갈리게 깎아 창끝이 향하는 쪽을 드러낸다.
    for (let y = -3; y <= 3; y++) {
      const d = Math.abs(y);
      g.fillStyle = y < 0 ? light : y > 1 ? shade : body;
      g.fillRect(tip - 10 + d, y, 11 - d * 3, 1);
    }
    g.fillStyle = light;
    g.fillRect(start + 5, 0, length - 5, 1);
  }

  function swordTrail(g, r, arc, wide, p, [shade, body, light]) {
    const end = r * Math.sin(arc / 2);
    // 초승달의 뒤쪽은 가늘게 빼고 앞쪽에 밝은 날과 짧은 잔상을 남긴다.
    for (let y = -Math.floor(end); y <= end; y++) {
      const t = (y / end + 1) / 2;
      const edge = Math.round(Math.sqrt(r * r - y * y));
      const width = Math.round((wide ? 8 : 4) * (1 - p * 0.55) * Math.sin(Math.PI * t) * (0.6 + t));
      const x = edge - width;
      g.fillStyle = shade;
      g.fillRect(x, y, width + 1, 1);
      g.fillStyle = body;
      if (width) g.fillRect(x + 1, y, width, 1);
      if (wide && t > 0.25 && t < 0.7) g.fillRect(x - 3, y, 1, 1);
      if (t > 0.18 && t < 0.94) {
        g.fillStyle = light;
        g.fillRect(edge - (width > 4 ? 1 : 0), y, width > 4 ? 2 : 1, 1);
      }
    }
  }

  function slash(ctx, f, p) {
    const wide = f.thrust ? 0 : f.wide || 0;
    const frame = Math.min(7, Math.floor(p * 8)), phase = (frame + 0.5) / 8;
    const r = Math.round(f.r * (f.thrust || wide ? 1 : 0.85));
    const arc = wide ? wide * Math.min(0.85, phase * 1.8) : 0.8;
    const key = [f.team, f.thrust, r, wide, frame].join('/');
    let img = trails.get(key);
    if (!img) {
      const h = f.thrust ? 4 : Math.ceil(r * Math.sin(arc / 2)) + 1;
      img = FT.Sprites.canvas(Math.ceil(r * 1.1) + 1, h * 2 + 1);
      const g = img.getContext('2d');
      g.translate(0, h);
      if (f.thrust) spearTrail(g, r, phase, blades[f.team]);
      else swordTrail(g, r, arc, wide, phase, blades[f.team]);
      trails.set(key, img);
    }
    // 그림은 여덟 장을 돌려 쓰되, 회전 각도는 프레임 사이에서도 이어진다.
    const turn = wide ? wide * (Math.min(1, p * 1.8) - 0.5) - arc / 2 : -0.5 + p * 1.2;
    ctx.save();
    ctx.translate(Math.round(f.x), Math.round(f.y));
    ctx.rotate(f.angle + (f.thrust ? 0 : turn));
    if (f.mine && f.weapon === 'gauntlet') {
      ctx.fillStyle = '#ffac42';
      ctx.fillRect(r - 12, -2, 19, 4);
      ctx.fillRect(r - 3, -9, 4, 18);
      ctx.fillStyle = '#fffde9';
      ctx.fillRect(r - 4, -3, 6, 6);
    } else {
      ctx.drawImage(img, 0, -Math.floor(img.height / 2));
      if (f.mine && f.weapon === 'kunai') {
        ctx.rotate(-turn * 2);
        ctx.drawImage(img, 0, -Math.floor(img.height / 2));
      } else if (f.mine && f.weapon === 'spear') {
        ctx.fillStyle = '#affaff';
        ctx.fillRect(r * 0.4, -3, r * 0.55, 1);
        ctx.fillRect(r * 0.4, 2, r * 0.55, 1);
      } else if (f.mine && !f.thrust) {
        ctx.beginPath(); ctx.arc(0, 0, r - 3, -arc * 0.5, arc * 0.5);
        ctx.strokeStyle = f.weapon === 'greatsword' ? '#ffe199' : '#bafff8';
        ctx.lineWidth = f.weapon === 'greatsword' ? 3 : 1.5; ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 불덩이와 불씨 항아리는 터지는 순간 전체 범위에 피해를 준다. 가장자리를 먼저 밝히고 중심은 비운다.
  const bursts = new Map();
  const flame = [
    '....1..',
    '...12..',
    '.1.12..',
    '.21221.',
    '1223212',
    '1233321',
    '1234321',
    '.12221.'
  ];
  const heat = ['', '#bd5744', '#ed8644', '#ffbf5f', '#fff1ad'];

  function burstFrame(r, frame) {
    const img = FT.Sprites.canvas(r * 2 + 1, r * 2 + 1), g = img.getContext('2d');
    g.translate(r, r);
    // 고리가 불꽃 사이에서 끊어지며 사라진다. 화면에 남는 동안 반경은 변하지 않는다.
    const limit = Math.round(r / Math.SQRT2);
    for (let y = -limit; y <= limit; y++) {
      const x = Math.round(Math.sqrt(r * r - y * y));
      for (const a of [-1, 1]) {
        if (frame > 1 && (y + r + (a > 0 ? 3 : 0)) % 10 < frame) continue;
        g.fillStyle = heat[1];
        g.fillRect(a * x, y, 1, 1);
        g.fillRect(y, a * x, 1, 1);
        g.fillStyle = heat[frame < 2 ? 4 : 3];
        g.fillRect(a * (x - 1), y, 1, 1);
        g.fillRect(y, a * (x - 1), 1, 1);
      }
    }
    // 번갈아 솟는 불길은 끝부터 흩어지고, 남은 불씨는 위로 떠오른다.
    const count = Math.round(r / 5);
    for (let i = 0; i < count; i++) {
      const angle = (i + 0.2 + 0.12 * Math.sin(i * 4)) * Math.PI * 2 / count;
      const age = frame + i % 3;
      const d = r * (0.51 + Math.min(frame, 3) * 0.09 + (i % 3) * 0.039);
      const x = Math.round(Math.cos(angle) * d), y = Math.round(Math.sin(angle) * d);
      const size = age < 4 && i % 3 === 1 ? 2 : 1;
      for (let row = 0; row < flame.length; row++) {
        for (let col = 0; col < flame[row].length; col++) {
          const color = heat[flame[row][col]];
          if (!color || (age > 4 && (row + col * 3 + i) % 5 < age - 4)) continue;
          g.fillStyle = color;
          const sway = row < 4 ? (age % 3 - 1) : 0;
          const dx = (col - 3 + sway) * (i % 2 ? -1 : 1);
          g.fillRect(x + dx * size, y + (row - 4) * size - Math.max(0, age - 3), size, size);
        }
      }
    }
    return img;
  }

  function blast(ctx, f, p) {
    const r = Math.round(f.r), frame = Math.min(7, Math.floor(p * 8));
    const key = r * 8 + frame;
    if (!bursts.has(key)) bursts.set(key, burstFrame(r, frame));
    // 불씨는 지면에서 4픽셀 위로 띄웠으므로 범위 표시는 지면으로 내린다.
    ctx.drawImage(bursts.get(key), Math.round(f.x) - r, Math.round(f.y) + 4 - r);
  }


  FT.extend(FT.Renderer, class {
    // 위험 예고와 병사, 반격 시간 다섯 칸은 이 효과보다 앞에 그린다.
    // 시간 갱신과 만료 처리는 다른 효과와 함께 drawFx에서 한 번만 한다.
    drawBlueWaves(ctx, dt) {
      // 배속에서도 잔광이 한 프레임 만에 지나가지 않게 한다. 멈춤과 감속은 그대로 따른다.
      this.drawBossLight?.(ctx, this.flareDt);
      this.drawSpotlight?.(ctx);
      for (const f of this.fx) {
        if (!groundEffect(f)) continue;
        if (technique(f) && this.calm) continue;
        const p = (f.t + (f.kind === 'flare' || f.kind === 'mirage' || technique(f) ? this.flareDt : dt)) / f.dur;
        if (p >= 1) continue;
        // 기술 본체와 지면 효과는 뒤에, 튀는 불씨와 피해 숫자는 앞에 남긴다.
        if (groundSprite(f)) {
          ctx.globalAlpha = 1 - p * p;
          DRAW[f.kind](ctx, f, p);
          ctx.globalAlpha = 1;
          continue;
        }
        if (supportWave(f)) { drawSupport(ctx, f, p); continue; }
        const frame = Math.floor(p * 12), key = [f.color, f.r, frame].join('/');
        if (!ripples.has(key)) ripples.set(key, rippleFrame(f, frame));
        const img = ripples.get(key), half = (img.width - 1) / 2;
        ctx.globalAlpha = 0.94 * (1 - p ** 3);
        ctx.drawImage(img, Math.round(f.x) - half, Math.round(f.y) - half);
      }
      ctx.globalAlpha = 1;
    }

    drawFx(ctx, dt, cx, cy) {
      // 일시정지 중 연달아 지시해도 각 병사에게는 마지막 명령 표식만 남긴다.
      let marks, latest;
      for (const f of this.fx) {
        if (f.kind === 'ping') latest = f;
        if (f.kind !== 'mark') continue;
        if (!marks) marks = new Map();
        marks.set(f.unit, f);
      }
      if (marks) this.fx = this.fx.filter(f => f.kind !== 'mark' ||
        (!f.unit.dead && f.unit !== this.b.controlled && marks.get(f.unit) === f));
      // 일시정지 중에는 시간이 흐르지 않으므로 이전 병사의 전환 고리는 즉시 지운다.
      if (latest) {
        const current = latest.unit === this.b.controlled && !latest.unit.dead;
        this.fx = this.fx.filter(f => f.kind !== 'ping' || (current && f === latest));
      }
      for (const f of this.fx) {
        // 빠른 전투에서도 지시 표시는 읽을 수 있도록 실제 경과 시간을 쓴다. 정지 중에는 유지한다.
        if (f.kind === 'bossLight' || f.kind === 'jobArt') { f.t += this.flareDt; continue; }
        if (f.kind === 'flare' || f.kind === 'mirage' || f.kind === 'riposte' || technique(f)) f.t += this.flareDt;
        else f.t += f.kind === 'mark' && dt > 0 ? Math.min(dt, this.commandDt) : dt;
        if (groundEffect(f) || f.kind === 'mark') continue;
        const p = Math.min(1, f.t / f.dur);
        ctx.globalAlpha = 1 - p * p;
        DRAW[f.kind](ctx, f, p, this, dt, cx, cy);
      }
      // 피해 숫자가 뒤늦게 생겨도 마지막 지시가 읽히게 한다.
      if (marks) for (const f of marks.values()) {
        if (f.unit.dead || f.unit === this.b.controlled || f.t >= f.dur) continue;
        const p = f.t / f.dur;
        ctx.globalAlpha = 1 - p ** 4;
        DRAW.mark(ctx, f, p, this);
      }
      ctx.globalAlpha = 1;
      // 왕관과 기절 글자를 피해 체력 막대 왼쪽에 둔다. 아군 조작 표식이 가까우면 왕관 위를 쓴다.
      if (this.b.goal.kind === 'slay' && FT.GOALS.slay.armorDown(this.b)) {
        const t = this.b.targets[0], scale = t.type.scale || 1, lead = this.b.controlled;
        const top = Math.round(t.y - 37 * scale);
        const clear = (x, y) => Math.abs(x - lead.x) > 20 || y < lead.y - 63 || y > lead.y + 12;
        const x = Math.round(t.x - 10 * scale) - 12, center = Math.round(t.x);
        if (clear(x, top)) ctx.drawImage(emblem('broken', '#f6ae57'), x - 7, top - 6);
        else if (clear(center, top - 24)) ctx.drawImage(emblem('broken', '#f6ae57'), center - 7, top - 30);
      }
      if (this.b.rockfall?.wait > 0) this.drawFallWarning(ctx, this.b.rockfall);
      if (dt) this.fx = this.fx.filter(f => f.t < f.dur);
    }
  });
})();
