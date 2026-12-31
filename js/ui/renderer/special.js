// 스페셜은 발동 지점과 적중 위치에 남는다. 캐릭터가 자리를 옮겨도 그림은 따라가지 않는다.
(function () {
  const { PI, cos, sin, round, hypot, atan2 } = Math;
  const tau = 2 * PI;
  const palette = {
    hero:        ['#123968', '#1dc3ed', '#8ffff9', '#f4ffff'],
    flame:       ['#962448', '#ff5826', '#ffcb37', '#fffbd0'],
    ranger:      ['#2640a2', '#478bff', '#86eaff', '#f5ffff'],
    paladin:     ['#864517', '#f2a329', '#ffe777', '#fffedd'],
    assassin:    ['#2d134b', '#9241dd', '#fd82ff', '#fff6ff'],
    sword:       ['#134451', '#16baa4', '#90ffe1', '#f4ffed'],
    heavy:       ['#512936', '#e66c32', '#ffc66b', '#fff5cb'],
    archer:      ['#22468b', '#5584e5', '#90d7ff', '#fffde9'],
    spear:       ['#8b2035', '#fd4936', '#ffb044', '#fff3ac'],
    mage:        ['#31247d', '#8750f5', '#91dbff', '#fffcff'],
    cleric:      ['#135a6a', '#21c7a5', '#92ffd1', '#fcffed'],
    herbalist:   ['#285530', '#7fc444', '#ddff75', '#fffee1'],
    bard:        ['#772759', '#ea4d9f', '#ffb9d3', '#fff9e4'],
    warden:      ['#1b367d', '#3b88df', '#59eeff', '#edffff'],
    falconer:    ['#743637', '#e88535', '#ffe37d', '#fffddd'],
    trapper:     ['#154331', '#42984c', '#bef644', '#faffb3'],
    chainer:     ['#302e53', '#8a79c9', '#bed7ff', '#f8f7ff'],
    necromancer: ['#202046', '#126d81', '#49ffbf', '#d7fff9']
  };
  const gold = palette.paladin, rose = palette.bard;
  FT.specialPalette = id => palette[id] || gold;
  const phase = (p, start, end) => FT.clamp((p - start) / (end - start), 0, 1);
  const spread = t => 1 - (1 - t) ** 3;

  function face(g, color, ...coords) {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < coords.length; i += 2) g.lineTo(round(coords[i]), round(coords[i + 1]));
    g.closePath();
    g.fill();
  }

  function thread(g, color, width, ...coords) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    for (let i = 0; i < coords.length; i += 2) g.lineTo(round(coords[i]), round(coords[i + 1]));
    g.stroke();
  }

  function glow(g, x, y, r, c) {
    if (r < 1) return;
    const lamp = g.createRadialGradient(x, y, 0, x, y, r);
    lamp.addColorStop(0, c[3] + 'f4');
    lamp.addColorStop(0.25, c[2] + '92');
    lamp.addColorStop(0.57, c[1] + '67');
    lamp.addColorStop(1, c[0] + '00');
    g.fillStyle = lamp;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  // 끝은 한 칸, 중심은 세 칸으로 좁히는 도트 섬광.
  function star(g, x, y, size, c) {
    const n = round(size);
    if (n < 1) return;
    x = round(x); y = round(y);
    for (let i = 0; i < n; i++) {
      const h = round(n * 0.46 * (1 - i / n) ** 5);
      g.fillStyle = i < n * 0.62 ? c[3] : c[2];
      g.fillRect(x - h, y - i, 2 * h + 1, 1);
      g.fillRect(x - h, y + i, 2 * h + 1, 1);
      g.fillRect(x - i, y - h, 1, 2 * h + 1);
      g.fillRect(x + i, y - h, 1, 2 * h + 1);
    }
  }

  // 긴 조각의 두 면에 다른 색을 넣어 각도와 그림자가 읽히게 한다.
  function facet(g, x, y, a, length, w, c) {
    const u = cos(a), v = sin(a), tx = x + length * u, ty = y + length * v;
    const bx = x - u * length * 0.21, by = y - v * length * 0.21;
    face(g, c[1], bx, by, x + v * w, y - u * w, tx, ty);
    face(g, c[2], bx, by, x - v * w, y + u * w, tx, ty);
    thread(g, c[3], 1, x, y, tx, ty);
  }

  function spray(g, x, y, r, p, c, n) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + 0.21 * p, t = phase(p, i % 5 * 0.035, 0.8 + i % 4 * 0.067);
      if (!t || t >= 1) continue;
      const d = (0.58 + 0.09 * (i % 6)) * r * spread(t);
      const u = x + d * cos(a), v = y + d * sin(a) - 18 * sin(t * PI);
      if (i % 3) facet(g, u, v, a + 0.34, (1 - t) * 17, (1 - t) * 3, c);
      else star(g, u, v, 7 * (1 - t), c);
    }
  }

  // 호를 따라 굵어지는 날과 한 걸음 뒤따라오는 여린 잔상.
  function sweep(g, x, y, r, a, span, w, c, squash = 1) {
    for (let j = 0; j < 3; j++) {
      const path = [];
      for (let i = 0; i <= 64; i++) {
        const t = i / 64, b = a - t * span;
        const d = r - (j === 0 ? w + 6 : 0) - (j === 2 ? 1 : 0);
        path.push(x + d * cos(b), y + d * sin(b) * squash);
      }
      for (let i = 64; i >= 0; i--) {
        const t = i / 64, b = a - t * span;
        const d = r - (j === 0 ? w + 6 : 0) - sin(PI * Math.sqrt(t)) * (j === 1 ? w : w * 0.35);
        path.push(x + d * cos(b), y + d * sin(b) * squash);
      }
      face(g, [c[2], c[1], c[3]][j], ...path);
    }
  }

  // 세 직선기는 막대의 너비와 길이를 실제 반폭과 끝점에 맞춘다.
  function thrust(g, f, p, c) {
    const angle = atan2(f.ty - f.y, f.tx - f.x), d = hypot(f.tx - f.x, f.ty - f.y);
    const t = spread(phase(p, 0, 0.52)), h = f.r, w = h * (1 - p * p), tip = d * (0.58 + 0.42 * t);
    g.save();
    g.translate(f.x, f.y);
    g.rotate(angle);
    face(g, c[1] + '60', 0, 0, 22, -h, d - h, -h, d + 4, 0, d - h, h, 22, h);
    for (let i = 0; i < 12; i++) {
      const v = (i % 2 ? 1 : -1) * w * (0.34 + i * 0.077);
      const u = (0.4 * i + p * 1.4) % 1 * d;
      face(g, i % 3 ? c[2] : c[3], u - 42, v * 0.87, u, v - 1, u + 20, v, u, v + 1);
    }
    if (f.id === 'hero') {
      // 휘장처럼 드리운 양 날개와 금빛 날밑, 유리처럼 패인 검 중앙의 홈.
      const base = 15 + 36 * p;
      for (const side of [-1, 1]) {
        g.save();
        g.scale(1, side);
        face(g, c[1], base, 0, base + 6, w * 0.56, tip - 32, w * 0.45, tip + 18, 0);
        face(g, side > 0 ? c[2] : c[3], base, w * 0.52, tip - 32, w * 0.45, tip + 18, 0, tip - 28, w * 0.18);
        face(g, gold[1], base + 12, 1, base - 5, w, base - 3, 8, base - 15, 0);
        thread(g, gold[3], 2, base - 5, w, base + 7, w * 0.17, base - 4, 0);
        sweep(g, base - 2, 0, h * (1.2 + t), 1.3, 1.29, w * 0.25, c);
        g.restore();
      }
      facet(g, base + 14, 0, 0, tip - base - 13, w * 0.1, gold);
      star(g, base, 0, w * 0.5, gold);
    } else if (f.id === 'archer') {
      sweep(g, 0, 0, 33 * (1 + p), 1.27, 2.54, 4, gold);
      thread(g, c[3], 2, 0, 0, d, 0);
      for (let i = 0; i < 4; i++) {
        const x = tip - 16 * i;
        for (const s of [-1, 1]) thread(g, i ? c[2] : gold[3], i ? 2 : 4, x - 14, s * w, x, 0);
      }
      facet(g, tip - 15, 0, 0, 30, w * 0.75, gold);
      for (let i = 0; i < 6; i++) star(g, d * (i + 0.4) / 6, sin(i * 5 + p * 4) * h, w * 0.64, gold);
    } else {
      face(g, c[1], -20, -3, tip, -5, tip, 5, -20, 3);
      for (const side of [-1, 1]) {
        const line = [];
        for (let i = 0; i <= 28; i++) line.push(tip * i / 28, side * w * sin(i * 0.4 - p * 13));
        thread(g, c[2], 3, ...line);
        thread(g, c[3], 1, ...line);
        facet(g, tip - 49, 0, side * 0.73, w * 1.4, w * 0.33, c);
      }
      facet(g, tip - 34, 0, 0, 47, w * 0.6, c);
    }
    glow(g, tip, 0, 33 * (1 - p), c);
    star(g, tip, 0, 17 * (1 - p), c);
    g.restore();
  }

  // 펼쳐지는 깃을 한 가닥씩 그린다. 매의 날개는 짧게 접으며 내려친다.
  function wings(g, x, y, w, p, c) {
    g.save();
    g.translate(x, y);
    for (let j = 0; j < 2; j++) {
      g.scale(-1, 1);
      for (let i = 0; i < 8; i++) {
        const t = i / 8, v = w * (0.32 + 0.38 * sin(p * PI));
        const dx = w * (1 - t * 0.73), dy = -v + t * w * 0.81;
        face(g, c[1], 0, 0, w * 0.32, -v * 0.69, dx, dy, dx * 0.59, dy + w * 0.1);
        face(g, i % 2 ? c[2] : c[3], w * 0.13, -v * 0.37, dx, dy, dx * 0.61, dy + w * 0.073);
      }
      thread(g, c[3], 3, 0, 0, 0.33 * w, -0.35 * w, w * 0.64, -w * 0.39);
    }
    g.restore();
  }

  function sun(g, x, y, r, p, c) {
    const d = spread(phase(p, 0, 0.56)) * 0.63 + 0.37;
    for (let i = 0; i < 14; i++) {
      const a = i * tau / 14 + p * 2.4, size = r * d * (i % 2 ? 0.84 : 1.14);
      const flame = [];
      for (let j = 0; j < 14; j++) {
        const q = j / 13, t = a + 1.15 * q, h = size * (0.31 + q * 0.69);
        flame.push(x + h * cos(t), y + h * sin(t));
      }
      flame.push(x + size * 0.6 * cos(a + 0.8), y + size * 0.6 * sin(a + 0.8));
      face(g, i % 2 ? c[1] : c[2], ...flame);
      facet(g, x + size * 0.54 * cos(a), y + size * 0.54 * sin(a), a, 0.38 * size, 5, c);
    }
    glow(g, x, y, 1.3 * r * d, c);
    const core = (0.12 + 0.35 * (1 - p)) * r * d;
    for (let i = 0; i < 3; i++) {
      g.fillStyle = c[i + 1];
      g.beginPath();
      g.arc(x, y, core * (1 - i * 0.15), 0, tau);
      g.fill();
    }
    for (let i = 0; i < 4; i++) facet(g, x, y, i * PI / 2, (i % 2 ? 2.1 : 3.4) * core, core * 0.19, gold);
  }

  function sanctuary(g, x, y, r, p, c, wingspan) {
    const rise = spread(phase(p, 0, 0.57)), h = y - (wingspan ? 37 : 19) - 27 * rise;
    const d = r * (0.58 + 0.42 * rise);
    if (wingspan) wings(g, x, h, d * 0.75, p, c);
    for (const s of [-1, 1]) {
      sweep(g, x, y, d, p * tau + s * PI / 2, 2.66, 6, c, 0.6);
      sweep(g, x, h - d * 0.28, d * 0.34, -p * tau + s * PI / 2, 3, 3, gold, 0.25);
    }
    glow(g, x, h, 61, c);
    for (let i = 0; i < 8; i++) facet(g, x, h, i * PI / 4, i % 2 ? 18 : 33, 5, i % 2 ? gold : c);
    star(g, x, h, 21 * (1 - p * 0.6), c);
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4 + p * 0.63, u = x + d * cos(a), v = y + d * sin(a) * 0.6;
      face(g, c[2] + '61', u - 5, v, u, v - d * 0.7, u + 5, v);
      thread(g, c[3], 2, u - 4, v - 7, u + 4, v - 7);
      thread(g, c[3], 2, u, v - 11, u, v - 1);
    }
  }

  function impact(g, x, y, r, p, c) {
    const d = r * (0.3 + 0.7 * spread(phase(p, 0, 0.53)));
    for (let i = 0; i < 13; i++) {
      const a = i * tau / 13, u = d * cos(a), v = d * sin(a);
      const seam = [x, y, x + u * 0.34, y + v * 0.34, x + u * 0.56 + 7, y + v * 0.56 - 6, x + u, y + v];
      thread(g, c[0], 5, ...seam);
      thread(g, c[2], 2, ...seam);
      const bx = x + u, by = y + v - (23 + 9 * (i % 3)) * sin(PI * p);
      face(g, c[0], bx - 9, by, bx - 2, by - 12, bx + 8, by - 7, bx + 4, by + 3);
      face(g, c[2], bx - 9, by, bx - 2, by - 12, bx + 8, by - 7);
    }
    g.save();
    g.translate(x, y - 13 - (1 - phase(p, 0, 0.21)) ** 2 * 118);
    g.rotate(0.27);
    face(g, c[0], -5, -5, -5, -70, 5, -70, 5, -5);
    face(g, c[0], -32, -17, 32, -17, 32, 14, -32, 14);
    g.fillStyle = c[2];
    for (let i = -2; i <= 2; i++) g.fillRect(i * 14 - 2, -14, 4, 25);
    facet(g, 0, 5, -PI / 2, 18, 11, c);
    g.restore();
  }

  function lotus(g, x, y, r, p, c) {
    for (let j = 0; j < 3; j++) {
      const d = r * (0.92 - j * 0.27) * (0.25 + spread(phase(p, 0.07 * j, 0.6)) * 0.75);
      for (let i = 0; i < 8; i++) {
        const a = i * tau / 8 + j * 0.36 + p * 0.72, v = d * cos(a), u = d * sin(a);
        const t = j ? rose : c;
        face(g, t[1], x, y, x + v * 0.55 + u * 0.31, y + u * 0.55 - v * 0.31, x + v, y + u,
          x + v * 0.55 - u * 0.31, y + u * 0.55 + v * 0.31);
        face(g, t[2], x, y, x + v * 0.54 + u * 0.2, y + u * 0.54 - v * 0.2, x + v, y + u);
        thread(g, t[3], 1, x + v * 0.4, y + u * 0.4, x + v, y + u);
      }
    }
    glow(g, x, y, 39, gold);
  }

  function anthem(g, x, y, r, p, c) {
    const note = '   oo /   ooo/   o o/   o  / ooo  /oooo  / oo   '.split('/');
    const d = r * (0.48 + 0.52 * spread(p));
    const pitch = a => y - 28 - 33 * p + 23 * sin(a * 4 + p * tau);
    for (let i = -2; i <= 2; i++) {
      const line = [];
      for (let j = -24; j <= 24; j++) line.push(x + d * j / 24, pitch(j / 24) + 6 * i);
      thread(g, i % 2 ? c[2] : c[3], 1, ...line);
    }
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.22, u = round(x + d * a), v = round(pitch(a) + 5 * sin(i * 3 + p * 5));
      glow(g, u, v, 22, i % 2 ? rose : gold);
      for (let j = 0; j < 2; j++) {
        g.fillStyle = j === 0 ? c[0] : i % 2 ? c[3] : gold[2];
        note.forEach((row, t) => {
          for (let k = 0; k < row.length; k++) if (row[k] === 'o') g.fillRect(u + k * 3 - 9 + j, v + t * 3 - 14 + j, 5 - 2 * j, 5 - 2 * j);
        });
      }
    }
  }

  function thorns(g, x, y, r, p, c) {
    for (let k = 0; k < 2; k++) {
      const ring = [];
      for (let i = 0; i <= 24; i++) {
        const a = i * tau / 24 + k * 0.21 + p * 0.38, d = r * (0.95 + (i % 2 ? 0 : -0.14) - p * 0.38);
        const u = x + d * cos(a), v = y + d * sin(a);
        ring.push(u, v);
        facet(g, u, v, a + PI + (k ? 0.5 : -0.5), 11 + 21 * sin(PI * p), 5, c);
      }
      thread(g, c[0], 7, ...ring);
      thread(g, c[2], 2, ...ring);
    }
  }

  function lightning(g, x, y, u, v, t, c) {
    const bolt = [x, y], phase = Math.floor(t * 12);
    for (let i = 1; i < 10; i++) {
      const a = x + (u - x) * i / 10 + 12 * sin(i * 4 + phase), b = y + (v - y) * i / 10 + 12 * cos(i * 5 + phase);
      if (i % 3 === 0) thread(g, c[2], 2, a, b, a + 17, b - 17, a + 11, b - 18, a + 31, b - 42);
      bolt.push(a, b);
    }
    bolt.push(u, v);
    thread(g, c[1] + '94', 13, ...bolt);
    thread(g, c[1], 7, ...bolt);
    thread(g, c[3], 3, ...bolt);
  }

  function chain(g, x, y, u, v, t, c) {
    const d = hypot(u - x, v - y);
    g.save();
    g.translate(x, y);
    g.rotate(atan2(v - y, u - x));
    for (let i = 0; i < d; i += 8) {
      const x0 = i + 8 - (t * 32 % 8), w = i % 16 ? 3 : 1;
      for (let j = 0; j < 2; j++) {
        g.beginPath();
        g.ellipse(x0, 0, 6, w, 0, 0, tau);
        g.lineWidth = j ? 2 : 4;
        g.strokeStyle = j ? c[2] : c[0];
        g.stroke();
      }
    }
    for (const s of [-1, 1]) thread(g, gold[2], 3, d - 18, s * 7, d + 3, s * 14, d + 15, 0);
    g.restore();
  }

  function shield(g, x, y, t, c) {
    const d = 20 + 8 * sin(PI * t);
    const rim = [];
    for (let i = 0; i <= 6; i++) {
      const a = i * tau / 6;
      const u = x + d * sin(a), v = y - d * cos(a) * 1.24;
      rim.push(u, v);
      if (i > 0) {
        face(g, i % 2 ? c[1] + 'a2' : c[2] + '67', x, y, rim[i * 2 - 2], rim[i * 2 - 1], u, v);
        facet(g, u, v, a - PI / 2, 13 * (1 - t), 4, c);
      }
    }
    thread(g, c[1], 5, ...rim);
    thread(g, c[3], 2, ...rim);
    star(g, x, y - d * 1.24, 8, c);
  }

  // 적중한 자리의 순서를 고정한다. 타격마다 작은 섬광을 먼저 띄우고 긴 궤적만 차례로 잇는다.
  function strikes(g, f, p, c) {
    const points = f.points, n = points.length;
    for (let i = 0; i < n; i++) {
      const { x, y } = points[i];
      const from = points[i - 1] || f, t = phase(p, 0.32 * i / n, 0.8 + 0.2 * i / n);
      glow(g, x, y, 29 * (1 - p), c);
      star(g, x, y, 13 * (1 - p), c);
      if (!t || t >= 1) continue;
      switch (f.id) {
        case 'ranger': {
          const rise = spread(phase(t, 0, 0.42)), h = 127 * (1 - rise);
          for (let j = -1; j <= 1; j++) {
            const a = PI / 2 + 0.26 + 0.12 * j;
            facet(g, x + 0.26 * h - 11 * j, y - h - 15, a + PI, 57 + 34 * (1 - t), j ? 2 : 5, c);
            if (rise > 0.7) facet(g, x + j * 6, y, 1.5 * PI + j * 0.58, (j ? 26 : 53) * sin(PI * t), 6, c);
          }
          if (rise > 0.7) spray(g, x, y, 33, t, c, 8);
          break;
        }
        case 'assassin': {
          const s = i % 2 ? -1 : 1;
          const reach = spread(phase(t, 0, 0.33)) * 61;
          face(g, c[0], from.x, from.y, x + 7, y - 9, x + reach * s, y + 29, x - 7, y + 9);
          thread(g, c[2], 2, from.x, from.y, x, y, x + reach * s, y + 29);
          for (const a of [-0.95, 0.54]) {
            const l = a < 0 ? reach : reach * 0.7;
            facet(g, x, y, a, l, 7 * (1 - t), c);
            facet(g, x, y, a + PI, l, 7 * (1 - t), c);
          }
          sweep(g, x, y, 36, s * (1 - 6 * t), s * 2.3, 10 * (1 - t), c);
          break;
        }
        case 'falconer': {
          const h = 113 * (1 - spread(phase(t, 0, 0.55))), s = i % 2 ? 1 : -1;
          wings(g, x + s * h * 0.4, y - 19 - h, 37, t, c);
          facet(g, x + s * h * 0.4, y - 18 - h, PI / 2 + s * 0.47, 17, 7, c);
          for (let j = -1; j <= 1; j++) facet(g, x - 10 * s + j * 8, y - 14, PI / 2 - s * 0.6, 47, 3, c);
          break;
        }
        case 'chainer':
          chain(g, f.x, f.y, x, y, t, c);
          star(g, x + (f.x - x) * t, y + (f.y - y) * t, 10, gold);
          break;
        case 'mage':
          lightning(g, from.x, from.y, x, y, t, c);
          if (i === 0) lightning(g, x + 27, y - 144, x, y, t, c);
          break;
        case 'necromancer': {
          const lift = (i % 2 ? 45 : 74) * sin(PI * t);
          const a = x + t * (f.x - x), b = y + t * (f.y - y) - lift;
          sweep(g, x, y, 24 + 7 * t, t * tau, 4.6, 8, c, 0.67);
          glow(g, a, b, 29, c);
          face(g, c[0], a - 9, b + 7, a - 7, b - 9, a + 6, b - 10, a + 10, b + 7, a, b + 21);
          face(g, c[2], a - 6, b + 3, a - 4, b - 6, a + 4, b - 6, a + 7, b + 3, a + 2, b + 12);
          g.fillStyle = c[0];
          for (const s of [-1, 1]) g.fillRect(round(a) + 3 * s - 1, round(b) - 2, 2, 4);
          break;
        }
        case 'warden':
          shield(g, x, y - 10, t, c);
          break;
        case 'paladin': case 'herbalist': case 'cleric': case 'bard':
          star(g, x, y - 38 - 22 * t, 9 * sin(PI * t), c);
          break;
      }
    }
  }

  // 한 장을 재사용해 칼날과 문양을 전장 도트의 해상도로 그린다.
  let layer;
  FT.extend(FT.DrawFx, {
    special(ctx, f, p) {
      const { tx: x, ty: y, r, area } = f;
      const c = FT.specialPalette(f.id);
      if (!layer) layer = FT.Sprites.canvas(area.w, area.h);
      if (layer.width < area.w) layer.width = area.w;
      if (layer.height < area.h) layer.height = area.h;
      const g = layer.getContext('2d');
      g.clearRect(0, 0, area.w, area.h);
      g.save();
      g.translate(-area.x, -area.y);
      g.lineJoin = 'round';
      const d = r * (0.5 + 0.5 * spread(phase(p, 0, 0.55)));
      glow(g, x, y, Math.max(47, r * 1.15), c);
      switch (f.id) {
        case 'hero': case 'archer': case 'spear':
          thrust(g, f, p, c);
          break;
        case 'flame':
          sun(g, x, y, r, p, c);
          break;
        case 'paladin': case 'cleric':
          sanctuary(g, x, y, f.id === 'cleric' ? 56 : r, p, c, f.id === 'paladin');
          break;
        case 'sword':
          for (let i = 0; i < 2; i++) {
            const a = spread(p) * tau * 1.6 + i * PI;
            sweep(g, x, y, d, a, 2.79, 16 * (1 - p * p), i ? gold : c);
            star(g, x + d * cos(a), y + d * sin(a), 13 * (1 - p), i ? gold : c);
          }
          break;
        case 'heavy':
          impact(g, x, y, r, p, c);
          break;
        case 'herbalist':
          lotus(g, x, y, r, p, c);
          break;
        case 'bard':
          anthem(g, x, y, r, p, c);
          break;
        case 'trapper':
          thorns(g, x, y, r, p, c);
          break;
        case 'necromancer':
          glow(g, f.x, f.y - 12, 52 * p, c);
          sweep(g, x, y, r, p * tau, 5.5, 9, c, 0.69);
          break;
      }
      spray(g, x, y, Math.max(48, r * 1.19), p, c, 26);
      strikes(g, f, p, c);
      g.restore();
      ctx.drawImage(layer, 0, 0, area.w, area.h, area.x, area.y, area.w, area.h);
    }
  });

  FT.extend(FT.Renderer, class {
    specialFx(e) {
      const { id, x, y, tx, ty, r, points } = e;
      // 날아오는 얼음 화살과 내려찍는 망치를 위해 위쪽에 빈칸을 더 둔다.
      const pad = Math.max(135, r * 1.36);
      let left = Math.min(x - 110, tx - pad), top = Math.min(y - 125, ty - Math.max(pad, 215));
      let right = Math.max(x + 110, tx + pad), bottom = Math.max(y + 110, ty + pad);
      for (const point of points) {
        left = Math.min(left, point.x - 100);
        right = Math.max(right, point.x + 100);
        top = Math.min(top, point.y - (id === 'ranger' ? 246 : 175));
        bottom = Math.max(bottom, point.y + 100);
      }
      const area = { x: Math.floor(left), y: Math.floor(top), w: Math.ceil(right - left) + 1, h: Math.ceil(bottom - top) + 1 };
      this.addFx('special', FT.SPECIAL_RULE.duration, { id, x, y, tx, ty, r, points, area });
    }
  });
})();
