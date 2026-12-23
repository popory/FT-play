// 맵 바닥을 한 번만 그려 두고 재사용한다. 나무와 바위는 유닛과 앞뒤가 겹치므로 따로 돌려준다.
(function () {
  const T = FT.TILE;

  // roads: 흙길을 이루는 점 목록들(칸 단위). mapgen.js가 실제로 지나갈 수 있는 길로 만든다.
  FT.buildTerrain = function (map, roads, seed) {
    const rng = FT.makeRng(seed);
    const t = map.tile;
    const ground = FT.Sprites.canvas(map.width, map.height);
    const g = ground.getContext('2d');
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

    const { patterns, props: sprites, bank, meadow, flowers } = FT.Sprites.terrain(g);
    const sceneryRng = FT.makeRng(seed ^ 0x4782);
    // 풀밭을 반사해 이어 붙이고 작은 꽃무리를 흩뿌린다.
    const w = meadow.naturalWidth, h = meadow.naturalHeight;
    for (let y = 0; y < map.height; y += h) {
      for (let x = 0; x < map.width; x += w) {
        g.save();
        g.translate(x + w / 2, y + h / 2);
        g.scale(sceneryRng() < 0.5 ? -1 : 1, sceneryRng() < 0.5 ? -1 : 1);
        g.drawImage(meadow, -w / 2, -h / 2);
        g.restore();
      }
    }
    for (let i = 0; i < 45; i++) {
      const x = sceneryRng() * map.width, y = sceneryRng() * map.height;
      const gradient = g.createRadialGradient(x, y, 0, x, y, 60 + sceneryRng() * 140);
      gradient.addColorStop(0, i % 2 ? '#21495238' : '#ffe26b26');
      gradient.addColorStop(1, 'transparent');
      R(x - 200, y - 200, 400, 400, gradient);
    }

    // 인접한 언덕은 이어 붙이고 노출된 모서리만 둥글게 깎는다.
    const hills = new Path2D();
    const high = (c, r) => map.at(c, r) === T.HILL;
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        const x = c * t, y = r * t;
        if (map.at(c, r) === T.FOREST) {
          g.fillStyle = patterns.grove;
          g.beginPath();
          g.ellipse(x + t / 2, y + t / 2, t * 0.78, t * 0.7, 0, 0, 7);
          g.fill();
        }
        if (!high(c, r)) continue;
        const n = !high(c, r - 1), s = !high(c, r + 1), west = !high(c - 1, r), east = !high(c + 1, r);
        const radius = 9 + Math.floor(sceneryRng() * 7);
        hills.roundRect(x, y, t, t, [n && west ? radius : 0, n && east ? radius : 0,
          s && east ? radius : 0, s && west ? radius : 0]);
      }
    }
    for (const [dy, color] of [[5, '#293e343d'], [1, '#556538'], [-2, '#7d8241'], [-5, '#b3bd5b'], [-7, '#d6dc80'], [-9, patterns.hill]]) {
      g.save();
      g.translate(0, dy);
      g.fillStyle = color;
      g.fill(hills);
      g.restore();
    }

    g.lineJoin = g.lineCap = 'round';
    for (const [w, c] of [[38, '#859351'], [34, '#af864f'], [30, patterns.road]]) { // 겹치는 곳에 경계가 생기지 않게 색깔별로 모두 그린다
      g.strokeStyle = c; g.lineWidth = w;
      for (const points of roads) {
        // 칸 단위로 꺾이는 길을 부드러운 곡선으로 잇는다.
        const p = points.filter((_, i) => i % 3 === 0 || i === points.length - 1).map(([x, y]) => [x * t, y * t]);
        g.beginPath();
        g.moveTo(...p[0]);
        for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
        g.lineTo(...p[p.length - 1]);
        g.stroke();
      }
    }
    const onRoad = new Set(roads.flat().map(([x, y]) => Math.floor(y) * map.cols + Math.floor(x)));

    const wet = (c, r) => { const v = map.at(c, r); return v === T.WATER || v === T.BRIDGE; };
    // 물가 그림의 윗변을 땅 쪽으로 돌려 각 방향에 맞춘다.
    const shore = (c, r) => c >= 0 && c < map.cols && r >= 0 && r < map.rows && !wet(c, r);
    function drawBank(x, y, quarter) {
      g.save();
      g.translate(x + t / 2, y + t / 2);
      g.rotate(quarter * Math.PI / 2);
      g.drawImage(bank, -t / 2, -t / 2, t, 12);
      g.restore();
    }
    const props = [], ripples = [];
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        const x = c * t, y = r * t, v = map.at(c, r);
        if (wet(c, r)) {
          R(x, y, t, t, patterns.water);
          if (shore(c, r - 1)) drawBank(x, y, 0);
          if (shore(c + 1, r)) drawBank(x, y, 1);
          if (shore(c, r + 1)) drawBank(x, y, 2);
          if (shore(c - 1, r)) drawBank(x, y, 3);
          if (v === T.WATER) for (let k = 0; k < 2; k++) ripples.push({ x: x + 6 + rng() * 16, y: y + 5 + rng() * 22, p: rng() * 6 });
        }
        if (v === T.TREE) props.push({ kind: 'tree', x: x + t / 2, y: y + t - 5, v: Math.floor(rng() * 3) });
        if (v === T.FOREST && !onRoad.has(r * map.cols + c)) {
          for (let k = 0; k < 2; k++) props.push({ kind: 'bush', x: x + 4 + rng() * (t - 8), y: y + 6 + k * 14 + rng() * 10, v: Math.floor(rng() * 2) });
        }
        if (v === T.GRASS && !onRoad.has(r * map.cols + c) && sceneryRng() < 0.034) {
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
          const variant = Math.floor(sceneryRng() * sprites[kind].length);
          props.push({ kind, x: x + t / 2, y: y + t - 4, v: variant });
        }
      }
    }
    // 다리 널판은 강 위에 덮는다.
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        if (map.at(c, r) !== T.BRIDGE) continue;
        const x = c * t, y = r * t;
        const first = map.at(c - 1, r) !== T.BRIDGE, last = map.at(c + 1, r) !== T.BRIDGE;
        const x0 = first ? x - 6 : x, w = t + (first ? 6 : 0) + (last ? 6 : 0);
        R(x0, y, w, t, patterns.bridge);
        if (map.at(c, r - 1) !== T.BRIDGE) { R(x0, y - 4, w, 5, '#6b4a2b'); R(x0, y - 4, w, 1, '#8f6840'); }
        if (map.at(c, r + 1) !== T.BRIDGE) { R(x0, y + t - 2, w, 5, '#6b4a2b'); R(x0, y + t - 2, w, 1, '#8f6840'); }
      }
    }
    props.sort((a, b) => a.y - b.y);
    return { ground, props, ripples, sprites };
  };
})();
