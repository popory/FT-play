// 장면 무대의 소품: 종, 썰매, 종틀, 눈 덮인 자리, 책상, 그리고 눈과 비와 안개. 모두 배경 그림의 픽셀 크기로 그린다.
(function () {
  const { canvas } = FT.Sprites;
  const noise = (a, b = 0) => (FT.hash(a, b) % 1000) / 1000;
  const box = (g, color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };

  // 종의 반너비를 위에서부터 적는다. 어깨가 둥글고 아래로 벌어진다.
  const BELL = [3, 5, 6, 7, 8, 8, 9, 9, 9, 9, 10, 10, 10, 11, 11, 12, 13, 14, 15];
  const BRASS = ['#6b3d20', '#8f5a2a', '#b98038', '#e2ad4c', '#ffe08a', '#fff3bf', '#f0c060', '#c48c3e', '#96602c', '#6b3d20'];
  let bell;
  function bellImage() {
    if (bell) return bell;
    bell = canvas(34, 28);
    const g = bell.getContext('2d'), mid = 17;
    box(g, '#19152b', mid - 3, 0, 6, 4);
    box(g, '#96602c', mid - 2, 1, 4, 3);
    BELL.forEach((w, i) => box(g, '#19152b', mid - w - 1, 3 + i, 2 * w + 2, 2));
    BELL.forEach((w, i) => {
      for (let x = -w; x < w; x++) box(g, BRASS[Math.floor((x + w) / (2 * w) * BRASS.length)], mid + x, 3 + i, 1, 1);
    });
    for (const [y, w] of [[8, 8], [17, 12]]) { box(g, '#6b3d2099', mid - w, y, 2 * w, 1); box(g, '#fff3bf66', mid - w, y + 1, 2 * w, 1); }
    box(g, '#19152b', mid - 16, 21, 32, 2);
    box(g, '#19152b', mid - 3, 22, 6, 5);
    box(g, '#c48c3e', mid - 2, 22, 4, 4);
    return bell;
  }

  FT.SceneProps = {
    noise,

    // (x, y)는 종이 매달린 자리다. swing은 기운 각도.
    bell(g, x, y, swing) {
      g.save();
      g.translate(Math.round(x), Math.round(y));
      g.rotate(swing);
      g.drawImage(bellImage(), -17, 0);
      g.restore();
    },
    // 종을 싣고 온 썰매. x는 가운데, y는 바닥.
    sled(g, x, y, swing) {
      box(g, '#0a0a1e55', x - 30, y - 1, 60, 4);
      for (const side of [-1, 1]) {
        box(g, '#19152b', x + side * 17 - 3, y - 41, 6, 34);
        box(g, '#7a5034', x + side * 17 - 2, y - 40, 4, 33);
      }
      box(g, '#19152b', x - 23, y - 44, 46, 6);
      box(g, '#8f6240', x - 22, y - 43, 44, 4);
      box(g, '#b58456', x - 22, y - 43, 44, 1);
      this.bell(g, x, y - 39, swing);
      box(g, '#19152b', x - 29, y - 11, 58, 7);
      box(g, '#7a5034', x - 28, y - 10, 56, 5);
      box(g, '#a4744a', x - 28, y - 10, 56, 1);
      box(g, '#19152b', x - 33, y - 4, 68, 4);
      box(g, '#5c3c2c', x - 32, y - 3, 66, 2);
      box(g, '#19152b', x + 33, y - 9, 4, 7);
    },
    // 들판에 세운 종틀
    frame(g, x, y, swing) {
      box(g, '#0a0a1e55', x - 30, y - 1, 60, 4);
      for (const side of [-1, 1]) {
        box(g, '#19152b', x + side * 24 - 4, y - 62, 8, 62);
        box(g, '#6b4630', x + side * 24 - 3, y - 61, 6, 60);
        box(g, '#95683f', x + side * 24 - 3, y - 61, 2, 60);
      }
      box(g, '#19152b', x - 33, y - 66, 66, 8);
      box(g, '#7a5034', x - 32, y - 65, 64, 6);
      box(g, '#b58456', x - 32, y - 65, 64, 2);
      this.bell(g, x, y - 58, swing);
    },
    // 눈이 덮은 자리
    mound(g, x, y, alpha) {
      g.globalAlpha = alpha;
      [[13, '#8fa6c8'], [12, '#cbdaee'], [9, '#e8f0fa'], [5, '#ffffff']].forEach(([w, color], i) => box(g, color, x - w, y - 1 - i, 2 * w, 1));
      g.globalAlpha = 1;
    },
    // 관문 앞에 솟은 땅. 말뚝은 로웬이 빗장을 썰어 세운 것이다.
    graves(g, w, snowy, stakes) {
      const turf = snowy ? ['#a9bad4', '#cfdcee', '#e9f0fa', '#ffffff'] : ['#4a4a3a', '#5f6845', '#76804f', '#8f985f'];
      for (const [row, y] of [[0, 193], [1, 200], [2, 218], [3, 226]]) for (let x = 14 + row * 19 % 40; x < w; x += 46) {
        const px = Math.round(x + noise(x, row) * 14), wide = 10 + row, tall = 6 + (row >> 1);
        if (row < 2 && Math.abs(px - 334) < 74) continue; // 문으로 드나드는 길은 비워 둔다
        if (row > 1 && Math.abs(px - 334) < 40) continue;
        box(g, '#1b1a2255', px - wide - 1, y + 1, 2 * wide + 4, 2);
        for (let i = 0; i < tall; i++) {
          const half = Math.round(wide * Math.sqrt(1 - (i / tall) ** 2)), color = turf[Math.min(3, Math.floor(i / tall * 4))];
          box(g, color, px - half, y - i, 2 * half, 1);
          box(g, turf[3], px - half + 2, y - i, Math.round(half * 0.7), 1); // 왼쪽 위에서 오는 빛
        }
        if (!stakes) continue;
        box(g, '#19152b', px - 3, y - 20, 6, 15);
        box(g, '#8f6240', px - 2, y - 19, 4, 13);
        box(g, '#c4945f', px - 2, y - 19, 1, 13);
      }
    },
    // 등불이나 불에서 번지는 빛
    glow(g, x, y, r, color, alpha) {
      const light = g.createRadialGradient(x, y, 0, x, y, r);
      light.addColorStop(0, color);
      light.addColorStop(1, 'transparent');
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = alpha;
      g.fillStyle = light;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
      g.restore();
    },
    // 종소리가 퍼지는 고리
    wave(g, x, y, t) {
      g.strokeStyle = `rgba(255, 226, 150, ${0.55 * (1 - t)})`;
      g.lineWidth = 1.5;
      for (const lag of [0, 14]) {
        const r = 12 + t * 110 - lag;
        if (r > 0) { g.beginPath(); g.ellipse(x, y, r, r * 0.62, 0, 0, 7); g.stroke(); }
      }
    },

    // 기록관의 책상. 종이는 화면 글자로 위에 놓는다.
    desk(w, h) {
      const c = canvas(w, h), g = c.getContext('2d');
      const wood = ['#2e1d20', '#332021', '#312020', '#2b1b1f'], BOARD = 34;
      for (let y = 0; y < h; y++) {
        const board = Math.floor(y / BOARD);
        box(g, wood[board % 4], 0, y, w, 1);
        // 나뭇결은 길고 옅게 흐른다
        for (let i = 0; i < 3; i++) {
          const long = 30 + noise(y, i) * 120;
          box(g, noise(y, i + 9) > 0.5 ? '#46302a30' : '#17101630', Math.floor(noise(y, i + 20) * (w + long) - long), y, Math.floor(long), 1);
        }
        if (y % BOARD === 0) box(g, '#170f16', 0, y, w, 1);
        if (y % BOARD === 1) box(g, '#4c302866', 0, y, w, 1);
      }
      return c;
    },
    candle(g, x, y, time) {
      const lick = Math.round(Math.sin(time * 9) + Math.sin(time * 5.3) * 0.7);
      box(g, '#19152b', x - 11, y - 3, 22, 5);
      box(g, '#8f5a2a', x - 10, y - 2, 20, 3);
      box(g, '#e8d9b8', x - 4, y - 24, 8, 21);
      box(g, '#fff6dc', x - 4, y - 24, 3, 21);
      box(g, '#19152b', x, y - 27, 1, 3);
      box(g, '#ff9a3c', x - 2, y - 35 - lick, 5, 9 + lick);
      box(g, '#ffe08a', x - 1, y - 33, 3, 6);
      this.glow(g, x, y - 30, 130 + lick * 4, '#ff9e4a', 0.5);
    },

    // 날씨는 시각만으로 자리를 정하므로 따로 기억할 것이 없다.
    snow(g, w, h, time, drift) {
      for (let i = 0; i < w * h / 700; i++) {
        const size = noise(i, 1) > 0.72 ? 2 : 1, fall = 16 + noise(i, 2) * 22;
        const x = (noise(i, 3) * w + Math.sin(time * 0.9 + i) * 7 + time * 7 - drift + 9e4 * w) % w;
        box(g, size > 1 ? '#ffffff' : '#dce8f6cc', Math.floor(x), Math.floor((noise(i, 4) * h + time * fall) % h), size, size);
      }
    },
    rain(g, w, h, time, drift) {
      for (let i = 0; i < w * h / 520; i++) {
        const y = (noise(i, 4) * h + time * (260 + noise(i, 2) * 120)) % h;
        const x = (noise(i, 3) * w - y * 0.22 - drift + 9e4 * w) % w;
        box(g, noise(i, 1) > 0.5 ? '#c4d6f088' : '#9fb4d866', Math.floor(x), Math.floor(y), 1, 6);
      }
    },
    fog(g, w, h, time, drift) {
      for (let i = 0; i < 9; i++) {
        const wide = 120 + noise(i, 5) * 110, x = (noise(i, 6) * (w + 2 * wide) + time * (3 + noise(i, 7) * 6) - drift * 0.6 + 9e3 * (w + 2 * wide)) % (w + 2 * wide) - wide;
        const y = h * (0.42 + noise(i, 8) * 0.55);
        g.save();
        g.translate(x, y);
        g.scale(1, 0.2);
        const puff = g.createRadialGradient(0, 0, 0, 0, 0, wide);
        puff.addColorStop(0, 'rgba(226, 232, 244, .3)');
        puff.addColorStop(1, 'rgba(226, 232, 244, 0)');
        g.fillStyle = puff;
        g.fillRect(-wide, -wide, 2 * wide, 2 * wide);
        g.restore();
      }
    }
  };
})();
