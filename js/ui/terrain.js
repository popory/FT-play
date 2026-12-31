// 맵 바닥을 한 번만 그려 두고 재사용한다. 나무와 바위는 유닛과 앞뒤가 겹치므로 따로 돌려준다.
(function () {
  // 언덕 위의 길은 줄눈을 엇갈리게 놓고 돌의 윗면에 빛과 작은 이끼를 찍는다.
  function paving(g) {
    const img = FT.Sprites.canvas(64, 32), p = img.getContext('2d');
    const stone = ['#c6ad76', '#cfb880', '#bfa671', '#c6b580'];
    const rows = [[18, 13, 20, 13], [10, 17, 12, 16, 9], [14, 19, 15, 16], [8, 15, 18, 12, 11]];
    p.fillStyle = '#8e7951';
    p.fillRect(0, 0, img.width, img.height);
    rows.forEach((widths, row) => {
      let x = row % 2 ? -5 : 0;
      const y = row * 8;
      widths.forEach((w, i) => {
        // 양쪽 가장자리에 걸친 돌은 반대편에도 이어 그린다.
        for (const a of x < 0 ? [x, x + img.width] : [x]) {
          p.fillStyle = '#a28b5e';
          p.fillRect(a + 1, y, w - 1, 7);
          p.fillStyle = stone[(i + row * 3) % stone.length];
          p.fillRect(a + 1, y + 1, w - 2, 5);
          p.fillRect(a + 2, y, w - 4, 7);
          p.fillStyle = '#e7d598';
          p.fillRect(a + 2, y, w - 5, 1);
          p.fillRect(a + 1, y + 1, 1, 2);
          if (w > 14) p.fillRect(a + 4, y + 2, 3, 1);
          p.fillStyle = '#a68e60';
          p.fillRect(a + w - 5, y + (w % 3) + 2, 2, 1);
          if ((row + i) % 4 === 0) {
            p.fillStyle = '#83914e';
            p.fillRect(a, y + 5, 3, 3);
            p.fillStyle = '#bdc876';
            p.fillRect(a + 1, y + 5, 2, 1);
          }
        }
        x += w;
      });
    });
    return g.createPattern(img, 'repeat');
  }

  const T = FT.TILE;

  // roads: 흙길을 이루는 점 목록들(칸 단위). mapgen.js가 실제로 지나갈 수 있는 길로 만든다.
  FT.buildTerrain = function (map, roads, seed, mapKind, boss) {
    const rng = FT.makeRng(seed);
    const t = map.tile;
    const ground = FT.Sprites.canvas(map.width, map.height);
    const g = ground.getContext('2d');
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

    const { patterns, props: sprites, meadow, flowers } = FT.Sprites.terrain(g);
    const sceneryRng = FT.makeRng(seed ^ 0x4782);
    // 풀밭을 반사해 이어 붙이고 작은 꽃무리를 흩뿌린다.
    const w = 384, h = 384;
    g.imageSmoothingQuality = 'high';
    for (let y = 0; y < map.height; y += h) {
      for (let x = 0; x < map.width; x += w) {
        g.save();
        g.translate(x + w / 2, y + h / 2);
        g.scale(x / w % 2 ? -1 : 1, y / h % 2 ? -1 : 1);
        g.drawImage(meadow, -w / 2, -h / 2, w, h);
        g.restore();
      }
    }
    const light = { forest: '#00766362', canyon: '#dc743582', hills: '#cbef4024', river: '#38999f20' };
    if (light[mapKind]) R(0, 0, map.width, map.height, light[mapKind]);
    for (let i = 0; i < 45; i++) {
      const x = sceneryRng() * map.width, y = sceneryRng() * map.height;
      const gradient = g.createRadialGradient(x, y, 0, x, y, 60 + sceneryRng() * 140);
      gradient.addColorStop(0, i % 2 ? '#21495238' : '#ffe26b26');
      gradient.addColorStop(1, 'transparent');
      R(x - 200, y - 200, 400, 400, gradient);
    }

    // 인접한 언덕은 이어 붙이고 노출된 모서리만 둥글게 깎는다.
    const hills = new Path2D(), groves = new Path2D(), highGround = new Path2D();
    const high = (c, r) => map.at(c, r) === T.HILL;
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        const x = c * t, y = r * t;
        if (map.at(c, r) === T.FOREST) {
          groves.moveTo(x + t * 1.25, y + t / 2);
          groves.ellipse(x + t / 2, y + t / 2, t * 0.75, t * 0.7, 0, 0, Math.PI * 2);
        }
        if (!high(c, r)) continue;
        highGround.rect(x, y, t, t);
        const n = !high(c, r - 1), s = !high(c, r + 1), west = !high(c - 1, r), east = !high(c + 1, r);
        const radius = 9 + Math.floor(sceneryRng() * 7);
        hills.roundRect(x, y, t, t, [n && west ? radius : 0, n && east ? radius : 0,
          s && east ? radius : 0, s && west ? radius : 0]);
      }
    }
    g.save();
    g.globalAlpha = 0.62;
    g.fillStyle = patterns.grove;
    g.shadowBlur = 12;
    g.shadowColor = '#153c31';
    g.fill(groves);
    g.restore();
    for (const [dy, color] of [[5, '#293e343d'], [1, '#556538'], [-2, '#7d8241'], [-5, '#b3bd5b'], [-7, '#d6dc80'], [-9, patterns.hill]]) {
      g.save();
      g.translate(0, dy);
      g.fillStyle = color;
      g.fill(hills);
      g.restore();
    }

    FT.landscape(g, map, mapKind, boss, seed);

    // 흙길과 돌길은 같은 곡선을 쓴다. 갈림길에서도 가장자리가 끊어지지 않도록 한 색씩 그린다.
    const paths = roads.map(points => {
      const p = points.filter((_, i) => i % 3 === 0 || i === points.length - 1).map(([x, y]) => [x * t, y * t]);
      const path = new Path2D();
      path.moveTo(...p[0]);
      for (let i = 1; i < p.length - 1; i++) path.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
      path.lineTo(...p[p.length - 1]);
      return path;
    });
    function paintRoad(layers) {
      for (const [width, color] of layers) {
        g.strokeStyle = color; g.lineWidth = width;
        for (const path of paths) g.stroke(path);
      }
    }
    g.lineJoin = g.lineCap = 'round';
    if (mapKind === 'arena') paintRoad([[36, '#1c263e55'], [31, '#f8ddae38'], [26, '#38334933']]);
    else paintRoad([[38, '#859351'], [34, '#af864f'], [30, patterns.road]]);
    // 둥글게 깎은 그림자가 아니라 사거리 보너스를 받는 칸에 맞춘다.
    g.save();
    g.clip(highGround);
    if (mapKind !== 'arena') paintRoad([[34, '#90834e'], [31, '#dfc880'], [28, paving(g)]]);
    g.restore();
    const onRoad = new Set(roads.flat().map(([x, y]) => Math.floor(y) * map.cols + Math.floor(x)));

    const wet = (c, r) => { const v = map.at(c, r); return v === T.WATER || v === T.BRIDGE; };
    // 강의 양쪽 둑을 실제 물 칸을 따라 잇고, 굽이에서만 살짝 둥글린다.
    function river() {
      const detail = FT.makeRng(seed ^ 0x2fa9);
      const banks = [[], []];
      for (let r = 0; r < map.rows; r++) {
        let a = 0, b = map.cols - 1;
        while (a < map.cols && !wet(a, r)) a++;
        while (b >= 0 && !wet(b, r)) b--;
        if (a > b) return;
        banks[0].push(a * t);
        banks[1].push((b + 1) * t);
      }
      const path = new Path2D(), tufts = [];
      banks.forEach((edge, side) => {
        const dir = side ? -1 : 1;
        if (side) edge.reverse();
        const y = d => side ? map.height - d : d;
        if (side) path.lineTo(edge[0], map.height + t);
        else path.moveTo(edge[0], -t);
        edge.forEach((x, i) => {
          const d = i * t, prev = edge[i - 1];
          if (i && x !== prev) {
            const bend = Math.sign(x - prev) * 9;
            path.quadraticCurveTo(prev, y(d), prev + bend, y(d));
            path.lineTo(x - bend, y(d));
            path.quadraticCurveTo(x, y(d), x, y(d + 9));
          }
          const mid = y(d + t / 2);
          path.quadraticCurveTo(x + detail() * 10 - 5, mid, x, y(d + t - 9));
          if (detail() < 0.55) tufts.push([x, mid + Math.floor(detail() * 14) - 7, dir]);
        });
        path.lineTo(edge[edge.length - 1], y(map.height + t));
      });
      path.closePath();
      g.fillStyle = patterns.water;
      g.fill(path);
      g.save();
      g.clip(path);
      for (const [size, color] of [[25, '#70d5c535'], [15, '#83dec369'], [9, '#d4f4c7b5'], [6, '#766344'], [4, '#b8a15f'], [2, '#adb75a']]) {
        g.lineWidth = size;
        g.strokeStyle = color;
        g.stroke(path);
      }
      g.restore();
      g.lineWidth = 3;
      g.strokeStyle = '#8a9248';
      g.stroke(path);
      for (const [x, y, dir] of tufts) {
        // 물가에 자갈과 갈대를 무리 지어 놓는다.
        for (let i = 0; i < 4; i++) {
          const a = x + dir * Math.floor(detail() * 9), b = y + Math.floor(detail() * 16) - 8;
          const size = 2 + Math.floor(detail() * 5);
          R(a - 1, b + 1, size + 2, 2, '#c9f4db91');
          R(a, b - 1, size, 3, '#576955');
          R(a + 1, b - 2, size - 1, 2, '#bbb78c');
        }
        for (let i = 0; i < 12; i++) {
          const a = x - dir * Math.floor(detail() * 8), b = y + Math.floor(detail() * 15) - 7;
          const h = 4 + Math.floor(detail() * 8);
          R(a, b - h, 2, h, '#486b41');
          R(a, b - h, 1, h - 2, '#b5c75d');
          if (i % 4 === 0) R(a, b - h - 2, 2, 4, '#976439');
        }
      }
    }
    if (mapKind === 'river') river();
    const props = [], ripples = [];
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        const x = c * t, y = r * t, v = map.at(c, r);
        if (v === T.WATER) {
          for (let k = 0; k < 2; k++) ripples.push({ x: x + 6 + rng() * 16, y: y + 5 + rng() * 22, p: rng() * 6 });
        }
        if (v === T.TREE) props.push({ kind: 'tree', x: x + t / 2, y: y + t - 5, v: Math.floor(rng() * 3) });
        if (v === T.FOREST && !onRoad.has(r * map.cols + c)) {
          const count = rng() < 0.32 ? 2 : 1;
          for (let i = 0; i < count; i++) {
            const v = rng() < 0.77 ? 2 + Math.floor(rng() * 2) : Math.floor(rng() * 2);
            props.push({ kind: 'bush', x: x + 3 + rng() * (t - 6), y: y + 8 + rng() * 23, v });
          }
        }
        if (v === T.GRASS && !onRoad.has(r * map.cols + c) && mapKind !== 'arena' && sceneryRng() < (mapKind === 'canyon' ? 0.006 : 0.018)) {
          const flower = flowers[Math.floor(sceneryRng() * flowers.length)];
          const count = 1 + Math.floor(sceneryRng() * 3);
          for (let j = 0; j < count; j++) {
            g.drawImage(flower, x - 8 + Math.floor(sceneryRng() * 19), y - 6 + Math.floor(sceneryRng() * 18));
          }
        }
        if (v === T.ROCK) {
          // 높이 있는 장식은 원래 막힌 칸에만 두고, 옆으로 이어진 바위는 울타리로 바꾼다.
          const next = map.at(c + 1, r) === T.ROCK;
          const last = map.at(c - 1, r) === T.ROCK;
          let start = c;
          while (start > 0 && map.at(start - 1, r) === T.ROCK) start--;
          const row = (r + start + Math.floor(start / 3) + (seed >>> 1)) % 5;
          let kind = 'rock';
          if (row === 0 && (last || next)) kind = 'fence';
          else if (!last && row === 1) kind = 'ruin';
          else if (!next && row === 3) kind = 'pennant';
          if (mapKind === 'canyon' && (next || last)) {
            // 사암 능선은 바닥을 이어 주고 높이와 방향이 다른 바위를 겹친다.
            const dust = g.createRadialGradient(x + 16, y + 16, 9, x + 16, y + 16, 30);
            dust.addColorStop(0, '#875338bd');
            dust.addColorStop(1, '#87533800');
            R(x - 14, y - 14, 60, 60, dust);
            if (kind !== 'rock' && sceneryRng() < 0.13) {
              props.push({ kind, x: x + t / 2, y: y + t - 2, v: 0 });
            }
            kind = 'cliff';
          }
          if (mapKind === 'arena' && row % 2 === 0) kind = 'ruin';
          const variant = Math.floor(sceneryRng() * sprites[kind].length);
          const jitter = kind === 'cliff' ? Math.round(sceneryRng() * 10 - 5) : 0;
          props.push({ kind, x: x + t / 2 + jitter, y: y + t - 4, v: variant });
        }
      }
    }
    // 양쪽 입구에만 청록 지붕과 호박색 등불을 얹는다. 물결을 비워 둔 기존 난간 높이에 맞춘다.
    const lamp = [
      '     ###     ',
      '    #aba#    ',
      '  ##abbbc##  ',
      ' #abbbcccca# ',
      '#############',
      '  #defffed#  ',
      '  #efgggfe#  ',
      '  #efgggfe#  ',
      '  #efgggfe#  ',
      '  #defffed#  ',
      '  #########  ',
      '   #hihij#   ',
      '   #hiiij#   ',
      '  ##hhhhh##  ',
      '  #jiiiiij#  ',
      '  #########  '
    ];
    const ink = { '#': '#46363a', a: '#b1cbbb', b: '#669799', c: '#40626c', d: '#aa623b',
      e: '#e7974e', f: '#ffd077', g: '#fff2b2', h: '#ce9861', i: '#99603e', j: '#704733' };

    function railing(x, y, w) {
      R(x, y, w, 6, '#432f2299');
      R(x, y - 2, w, 5, '#705132');
      R(x, y - 2, w, 1, '#e3b477');
      const span = w / 3;
      // 늘어진 밧줄의 밝은 면과 꼬임을 정수 픽셀로 그린다.
      for (let i = 0; i < w; i++) {
        const u = i % span / span;
        const top = y - 10 + Math.round(16 * u * (1 - u));
        R(x + i, top, 1, 3, '#584036');
        R(x + i, top + 1, 1, 1, i % 4 ? '#d5aa72' : '#a77a52');
      }
      for (let i = 0; i <= 3; i++) {
        const a = Math.round(x + i * span);
        if (i === 0 || i === 3) {
          lamp.forEach((row, dy) => {
            for (let dx = 0; dx < row.length; dx++) {
              const color = ink[row[dx]];
              if (color) R(a + dx - 6, y + dy - 12, 1, 1, color);
            }
          });
          continue;
        }
        R(a - 4, y - 12, 8, 16, '#513a2c');
        R(a - 3, y - 11, 5, 13, '#9a6239');
        R(a - 3, y - 11, 6, 3, '#ecbc75');
        R(a - 4, y - 6, 8, 2, '#c19b65');
      }
    }
    // 가로로 이어진 다리 한 줄을 한 번에 그리고 양쪽 끝에만 난간을 얹는다.
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        if (map.at(c, r) !== T.BRIDGE) continue;
        const first = c;
        while (c + 1 < map.cols && map.at(c + 1, r) === T.BRIDGE) c++;
        const x = first * t - 6, y = r * t, w = (c - first + 1) * t + 12;
        if (map.at(first, r + 1) === T.WATER) {
          R(x + 6, y + t, w - 12, 12, '#12335866');
          for (let i = 9; i < w - 14; i += 9) {
            R(x + i, y + t + 10 + i % 5, 6, 2, '#c2ffefdb');
            R(x + i + 2, y + t + 15 + i % 3, 3, 1, '#faffff');
          }
        }
        R(x, y, w, t, patterns.bridge);
        if (map.at(first, r - 1) !== T.BRIDGE) railing(x, y, w);
        if (map.at(first, r + 1) !== T.BRIDGE) railing(x, y + t, w);
      }
    }
    for (const p of props) {
      if (p.kind === 'bush') {
        g.fillStyle = '#102f345c';
        g.beginPath();
        g.ellipse(p.x, p.y, sprites.bush[p.v].width * 0.48, 4, 0, 0, Math.PI * 2);
        g.fill();
        continue;
      }
      const tree = p.kind === 'tree';
      g.fillStyle = '#1e363843';
      g.beginPath();
      g.ellipse(p.x + (tree ? 7 : 3), p.y - 2, tree ? 28 : 17, tree ? 9 : 5, -0.1, 0, Math.PI * 2);
      g.fill();
    }
    props.sort((a, b) => a.y - b.y);
    return { ground, props, ripples, sprites };
  };
})();
