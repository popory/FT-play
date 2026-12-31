// 지형의 큰 색면, 석판과 깨진 종의 부조는 전장 입장 때 한 번만 굽는다.
(function () {
  const { PI, cos, sin, round } = Math;
  function disc(g, x, y, r, c) {
    g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 2 * PI); g.fill();
  }
  function bell(g, x, y, hot) {
    g.save();
    g.translate(x, y); g.scale(1, 0.8); g.globalAlpha = 0.68;
    const edge = hot ? '#ecae6980' : '#cdedf789', dark = '#22294478';
    for (const [r, c, w] of [[151, dark, 7], [148, edge, 3], [129, dark, 4], [126, edge, 2]]) {
      g.beginPath(); g.arc(0, 0, r, 0, 2 * PI);
      g.lineWidth = w; g.strokeStyle = c; g.stroke();
    }
    for (let i = 0; i < 32; i++) {
      g.rotate(PI / 16);
      g.fillStyle = i % 4 ? edge : dark;
      g.fillRect(-3, 132, 6, 10);
      if (!(i % 4)) {
        g.beginPath(); g.moveTo(-9, 155); g.lineTo(0, 181); g.lineTo(9, 155); g.fill();
      }
    }
    const body = new Path2D('M-68 41L-53 19L-46 -31Q-44 -63 -12 -68L-12 -79Q0 -98 12 -79L12 -68Q44 -63 46 -31L53 19L68 41Z M-75 52H75 M-19 65Q0 95 19 65');
    for (const [c, dy] of [[dark, 4], [edge, -4]]) {
      g.translate(0, dy); g.strokeStyle = c; g.lineWidth = 7; g.stroke(body);
    }
    g.strokeStyle = dark; g.lineWidth = 4;
    g.stroke(new Path2D('M94 -147L73 -92L26 -68L34 -44L-3 -17L17 2L-25 49L-15 70L-49 108L-80 108L-106 151 M-25 49L-57 38L-78 15 M26 -68L21 -103L-14 -119'));
    g.restore();
  }

  FT.landscape = function (g, map, kind, boss, seed) {
    const rng = FT.makeRng(seed ^ 0x419a), { width: w, height: h, tile: t } = map, T = FT.TILE;
    const box = (x, y, a, b, c) => { g.fillStyle = c; g.fillRect(round(x), round(y), a, b); };
    g.save();
    if (kind === 'arena') {
      const hot = boss === 'bossGordan';
      box(0, 0, w, h, hot ? '#493644cb' : '#304b62c7');
      const shades = hot ? ['#b0796477', '#af765c5e', '#cc876355'] : ['#9cbac577', '#a6b9c368', '#8eb1c457'];
      for (let y = 0; y < h; y += 32) for (let x = (y % 64 ? -32 : 0); x < w; x += 64) {
        const chipped = rng() < 0.08;
        if (chipped) {
          box(x, y, 63, 31, shades[0]);
          g.strokeStyle = '#21263f66'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(x + 18, y); g.lineTo(x + 24, y + 11);
          g.lineTo(x + 20, y + 14); g.lineTo(x + 39, y + 31); g.stroke();
        }
        box(x, y, 63, 31, shades[Math.floor(rng() * 3)]);
        box(x + 2, y, 60, 1, '#fff3ce42');
        box(x, y + 28, 62, 3, '#17263b29');
        for (let k = 0; k < 5; k++) box(x + rng() * 55, y + rng() * 28, 2 + round(rng() * 7), 2, '#27314622');
      }
      for (let i = 0; i < 35; i++) {
        const x = rng() * w, y = rng() * h, r = 36 + 146 * rng();
        const shadow = g.createRadialGradient(x, y, 0, x, y, r);
        shadow.addColorStop(0, i % 2 ? '#11153257' : hot ? '#ffc47647' : '#95dfff45');
        shadow.addColorStop(1, 'transparent');
        box(x - r, y - r, 2 * r, 2 * r, shadow);
      }
      bell(g, w / 2, h / 2, hot);
      for (let i = 0; i < 65; i++) {
        const x = rng() * w, y = rng() * h;
        for (let k = 0; k < 6; k++) {
          const a = x + 12 * cos(i * k), b = y + 8 * sin(i + k);
          box(a, b, 6, 4, '#21213477'); box(a, b, 5, 1, hot ? '#f8b482' : '#b7d3de');
        }
      }
      // 지면의 잔해만 그려 길을 막는 물체와 구분한다.
      for (const x of [w * 0.23, w * 0.77]) for (const y of [74, h - 74]) {
        for (let i = 0; i < 17; i++) {
          if (i % 6 === 3) continue;
          const a = i * PI / 16, u = x + cos(a) * 100, v = y + sin(a) * (y < h / 2 ? -48 : 48);
          box(u - 9, v, 18, 18, '#2428436b'); box(u - 8, v, 14, 13, '#d4cfbe60');
        }
      }
    } else if (kind === 'forest') {
      for (let i = 0; i < 70; i++) {
        const x = rng() * w, y = rng() * h;
        for (let k = 0; k < 6; k++) disc(g, x + cos(k) * 30, y + sin(k) * 22, 22 + rng() * 26, '#00394b14');
      }
      for (let i = 0; i < 27; i++) {
        const x = rng() * w, y = rng() * h;
        for (let k = 0; k < 26; k++) box(x - k * 4, y + k * 6, i % 2 ? 15 : 35, 6, '#fcffac18');
      }
    }
    for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
      const cell = map.at(c, r), x = c * t, y = r * t;
      if (kind === 'canyon' && cell === T.ROCK) {
        for (let k = 0; k < 10; k++) {
          const a = x - 12 + rng() * 54, b = y + 20 + rng() * 23;
          box(a, b, 8, 4, '#8c483a9a'); box(a, b - 1, 6, 2, '#ffd88e');
        }
      }
      if (kind !== 'arena' && cell === T.HILL && map.at(c, r + 1) !== T.HILL) {
        for (let k = 0; k < t; k += 4) {
          const a = y + t - 9 - round(rng() * 4);
          box(x + k, a, 4, 10, '#965932'); box(x + k, a, 4, 7, '#cc8d4a');
          box(x + k, a, 4, 4, '#97b854'); box(x + k, a - 2, 2, 4, '#deed86');
        }
      }
    }
    g.restore();
  };
})();
