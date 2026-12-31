// 용병 기술은 칼날이 향한 쪽과 실제로 맞은 자리에 짧게 남긴다. 화면 전체 조명은 스페셜에 맡긴다.
(function () {
  const { cos, sin, PI, atan2, hypot, round } = Math;
  const tau = 2 * PI;
  const ease = t => 1 - (1 - t) ** 3;
  const step = (p, delay, length) => FT.clamp((p - delay) / length, 0, 1);
  const colors = {
    spear: ['#044e56', '#0cb873', '#adff79', '#f4ffe3'],
    mage: ['#1a5089', '#3699ea', '#94e8ff', '#efffff'],
    cleric: ['#955b16', '#ffaf31', '#ffe580', '#ffffef'],
    trapper: ['#60371d', '#ae6b2c', '#ffc357', '#ffffcc'],
    necromancer: ['#401354', '#9238d0', '#dc96ff', '#fff2ff']
  };

  function facet(g, color, ...xy) {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < xy.length; i += 2) g.lineTo(round(xy[i]), round(xy[i + 1]));
    g.closePath();
    g.fill();
  }

  function light(g, x, y, c, size) {
    const halo = g.createRadialGradient(x, y, 0, x, y, size);
    halo.addColorStop(0, c[3] + 'db');
    halo.addColorStop(0.36, c[2] + '8c');
    halo.addColorStop(1, c[1] + '00');
    g.fillStyle = halo;
    g.fillRect(x - size, y - size, 2 * size, 2 * size);
  }

  // 끝이 가늘어지는 양면 날. 축 방향의 한 면만 밝게 칠한다.
  function edge(g, x, y, a, len, w, c) {
    const dx = cos(a), dy = sin(a), endX = x + dx * len, endY = y + dy * len;
    for (const s of [-1, 1]) {
      facet(g, s < 0 ? c[1] : c[3], x, y, x + dx * len * 0.24 + dy * w * s,
        y + dy * len * 0.24 - dx * w * s, endX, endY);
    }
  }

  function rim(g, x, y, a, span, d, w, c) {
    for (let i = 0; i <= 64; i++) {
      const t = i / 64, angle = a + t * span, s = round(w * sin(PI * t));
      const u = round(x + d * cos(angle)), v = round(y + d * sin(angle));
      g.fillStyle = c[1];
      g.fillRect(u - s, v - s, 2 * s + 1, 2 * s + 1);
    }
    g.fillStyle = c[3];
    for (let i = 1; i < 64; i++) {
      const angle = a + i * span / 64;
      g.fillRect(round(x + d * cos(angle)) - 1, round(y + d * sin(angle)) - 1, 3, 3);
    }
  }

  // 작은 방패의 윗부분은 수평으로 남겨 대원과 겹쳐도 표식이 보인다.
  function shield(g, x, y, w, c) {
    for (let i = 0; i < 3; i++) {
      const s = w * (1 - i * 0.2);
      facet(g, [c[0], c[2], c[1]][i], x - s, y - s, x + s, y - s, x + s * 0.87, y + 2, x, y + s * 1.28, x - s * 0.87, y + 2);
    }
    edge(g, x, y - w * 0.5, PI / 2, w * 1.27, w * 0.28, c);
  }

  // 선형 기술은 이동하기 전의 좌표와 각도를 기준으로 한다.
  function weapon(g, f, x, y, p, c) {
    const len = hypot(x - f.x, y - f.y), a = atan2(y - f.y, x - f.x);
    const t = ease(p), spark = 1 - p * p;
    g.save();
    g.translate(f.x, f.y - 8);
    if (f.id === 'sword') shield(g, 0, -25 - 9 * t, 9 * spark + 3, c);
    g.rotate(a);
    switch (f.id) {
      case 'sword':
        rim(g, 0, 0, -2.42 + 2.1 * t, 2.24, len + 7, 6 * spark, c);
        edge(g, len - 24, 21, -0.73, 69 * spark, 4, colors.cleric);
        break;
      case 'heavy': {
        const d = len * (0.4 + 0.6 * t);
        for (let i = 0; i < 3; i++) {
          const u = d + i * 17;
          for (const side of [-1, 1]) edge(g, u - 10, side * 21, side * -1.03, 27, (5 - i) * spark, c);
        }
        shield(g, d, 0, 19 - 8 * p, c);
        break;
      }
      case 'archer': {
        const d = len * ease(step(p, 0, 0.58));
        edge(g, 0, 0, 0, len, 2 * spark, c);
        edge(g, d - 28, 0, 0, 36, 6 * spark, c);
        for (const s of [-1, 1]) edge(g, d - 32, s * 5, -s * 0.29, 17, 2, colors.cleric);
        light(g, d, 0, c, 13);
        break;
      }
      case 'spear': {
        const d = (len + 23) * (0.65 + 0.35 * t);
        g.fillStyle = c[0];
        g.fillRect(0, -3, round(d), 6);
        edge(g, 0, 0, 0, d, 2, c);
        for (const s of [-1, 1]) {
          edge(g, 8, s * 12, 0, d * 0.76, 2 * spark, c);
          edge(g, d - 29, 0, 0.33 * s, 26, 6 * spark, c);
        }
        edge(g, d - 37, 0, 0, 48, 7 * spark, c);
        break;
      }
    }
    g.restore();
  }

  function cross(g, x, y, p, c) {
    const rise = round(y - 30 - 20 * p), u = round(x), s = round(9 * (1 - p * p)) + 2;
    light(g, u, rise, c, 22);
    for (let i = 0; i < 2; i++) {
      const h = 3 - i;
      g.fillStyle = i ? c[3] : c[1];
      g.fillRect(u - s + i, rise - h, 2 * (s - i), 2 * h);
      g.fillRect(u - h, rise - s + i, h * 2, 2 * (s - i));
    }
  }

  function aid(g, f, x, y, p, c, index) {
    if (f.id === 'cleric') {
      const t = ease(step(p, 0, 0.71));
      for (let i = 0; i < 21; i++) {
        const q = t * i / 20, w = round(1 + i / 7);
        g.fillStyle = i > 14 ? c[3] : c[2];
        g.fillRect(round(f.x + (x - f.x) * q + (index ? 1 : -1) * 19 * sin(PI * q)),
          round(f.y + (y - f.y) * q - 16 - 45 * sin(PI * q)), w, w);
      }
    } else {
      for (let j = 0; j < 8; j++) {
        const a = j * tau / 8 + 4 * p, d = 13 + 12 * sin(p * PI);
        const u = x + d * cos(a), v = y - 44 * p + d * sin(a);
        facet(g, c[1], u - 5, v, u + 3, v - 9, u + 5, v - 3, u + 2, v + 3);
        edge(g, u, v, -1.12, 11, 2, c);
      }
    }
    cross(g, x, y, p, c);
  }

  // 서리는 아래에서 솟고 장벽은 수직으로 일어선다. 속주의 파동은 박자마다 몸체를 따라 움직인다.
  function field(g, f, p, c) {
    const { tx: x, ty: y, r } = f, t = ease(p), d = r * (0.42 + 0.58 * t);
    if (f.id === 'warden') {
      for (let i = 0; i < 10; i++) {
        const a = i * tau / 10 + 0.12 * p;
        const u = x + d * cos(a), v = y + d * sin(a);
        const h = 17 + 21 * sin(PI * p), w = d * 0.27;
        facet(g, c[1] + '90', u - w, v - h * 0.76, u, v - h, u + w, v - h * 0.76, u + w, v, u, v + 5, u - w, v);
        for (const s of [-1, 1]) edge(g, u, v - h, s < 0 ? 2.8 : 0.34, w, 3, c);
        edge(g, u, v, -PI / 2, h, 3, c);
      }
    } else if (f.id === 'mage') {
      for (let i = 0; i < 12; i++) {
        const a = i * tau / 12, u = x + d * cos(a), v = y + d * sin(a);
        rim(g, x, y, a - 0.18, 0.36, d, 2, c);
        const h = (i % 2 ? 21 : 39) * sin(PI * Math.sqrt(p));
        edge(g, u, v, -PI / 2 + 0.27 * cos(a), h, 7, c);
      }
    } else {
      for (let i = 0; i < 4; i++) {
        const a = i * PI / 2 + p;
        rim(g, x, y, a, 1.14, d * 0.73, 2, c);
        for (let k = 0; k < 7; k++) {
          const b = a + 0.17 * k;
          edge(g, x + cos(b) * d * 0.74, y + sin(b) * d * 0.74, b, 12 + 11 * sin(17 * p + k), 3, c);
        }
      }
    }
  }

  function dive(g, x, y, p, c) {
    const t = ease(step(p, 0, 0.64));
    const u = x - 37 * (1 - t), v = y - 13 - 108 * (1 - t);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) edge(g, u + 3 * s, v, -PI / 2 + s * (0.34 + i * 0.15 + p * 0.32), 35 + i * 3, 5, c);
    }
    edge(g, u, v - 24, 1.27, 37, 9, c);
    for (let k = -1; k <= 1; k++) edge(g, x - 18 + 7 * k, y - 22, 0.91, t * 51, 2.5, c);
  }

  function jaws(g, x, y, p, c) {
    for (const s of [-1, 1]) {
      const d = 39 - 24 * ease(step(p, 0, 0.44));
      for (let i = -2; i <= 2; i++) {
        const v = y + 10 * i;
        edge(g, x + s * (d + 7), v, s < 0 ? 0 : PI, 16, 5, c);
      }
      g.fillStyle = c[0];
      g.fillRect(round(x + s * (d + 7)) - 2, round(y - 22), 5, 44);
      edge(g, x + s * d, y - 31, s < 0 ? 1.1 : 2.04, 47, 6, c);
    }
  }

  function hook(g, f, x, y, p, c) {
    const a = atan2(y - f.y, x - f.x), d = hypot(x - f.x, y - f.y) * ease(step(p, 0, 0.4));
    g.save();
    g.translate(f.x, f.y - 6);
    g.rotate(a);
    for (let i = 3; i < d; i += 7) {
      const u = i + (p * 26) % 7;
      g.strokeStyle = c[1];
      g.lineWidth = 2;
      g.strokeRect(round(u) - 4, -2, 9, 5);
      g.fillStyle = c[3];
      g.fillRect(round(u) - 2, -2, 5, 2);
    }
    for (const s of [-1, 1]) {
      edge(g, d + 11, 0, PI + s * 0.65, 22, 5, c);
      edge(g, d - 8, s * 14, -s * 0.86, 13, 3, c);
    }
    g.restore();
  }

  function ghost(g, x, y, p, c) {
    const h = 22 * sin(p * PI);
    for (let i = -2; i <= 2; i++) {
      const u = x + i * 12, v = y - 11 + Math.abs(i) * 3;
      const dx = 8 * sin(13 * p + i);
      facet(g, c[0], u - 11, v, u + dx, v - 51 - h, u + 11, v - 6, u, v + 10);
      facet(g, c[1], u - 9, v, u + dx, v - 39 - h, u + 8, v - 5, u, v + 8);
      edge(g, u, v + 3, -PI / 2 + dx * 0.03, 30, 5, c);
    }
  }

  FT.extend(FT.DrawFx, {
    unitSkill(g, f, p) {
      const c = colors[f.id] || FT.specialPalette(f.id);
      const radial = f.id === 'warden' || f.id === 'mage' || f.id === 'bard';
      if (radial) field(g, f, p, c);
      for (let i = 0; i < f.points.length; i++) {
        const { x, y } = f.points[i];
        const t = f.id === 'archer' ? step(p, 0.07 * i, 0.85) : p;
        const power = 1 - t * t;
        light(g, x, y - 8, c, 11 + 24 * power);
        if (i < 6) {
          for (let j = 0; j < 9; j++) {
            const b = j * tau / 9 + i + p * 0.41, r = (j % 2 ? 31 : 22) * ease(t);
            edge(g, x + cos(b) * r, y - 8 + sin(b) * r, b, 17 * power, 2 * power, c);
          }
        }
        switch (f.id) {
          case 'sword': case 'heavy': case 'archer': case 'spear':
            weapon(g, f, x, y, t, c);
            break;
          case 'cleric': case 'herbalist':
            aid(g, f, x, y, p, c, i);
            break;
          case 'falconer': dive(g, x, y, p, c); break;
          case 'trapper': jaws(g, x, y, p, c); break;
          case 'chainer': hook(g, f, x, y, p, c); break;
          case 'necromancer': ghost(g, x, y, p, c); break;
          case 'bard':
            for (let j = 0; j < 2; j++) {
              const v = y - 24 - j * 7 - 15 * t;
              edge(g, x - 8, v, -0.54, 9, 2, c);
              edge(g, x + 8, v, PI + 0.54, 9, 2, c);
            }
            break;
        }
      }
    }
  });
})();
