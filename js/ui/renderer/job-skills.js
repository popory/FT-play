// 직업 기술은 적이 있는 쪽으로 뻗고 이동 후에도 처음 맞힌 자리에 남는다.
// 한 번 더 발동할 때는 같은 표적에 짧고 작은 메아리를 그린다.
(function () {
  const { sin, cos, round, PI } = Math;
  const tau = 2 * PI;
  const tone = {
    squire: ['#155294', '#56e2ff'], knight: ['#224b93', '#8fcfff'], chemist: ['#037c74', '#affb65'],
    monk: ['#a33919', '#ffb92e'], archer: ['#128179', '#73fbc4'], thief: ['#8a2164', '#f969b1'],
    geo: ['#805537', '#b6dc57'], ninja: ['#552c9c', '#c397ff'], dragon: ['#8c2538', '#ff682d'],
    samurai: ['#8f2344', '#ff767c'], dancer: ['#d3386b', '#ffadd3'], black: ['#430e41', '#ff6734'],
    white: ['#c38a32', '#fff393'], time: ['#562798', '#d0adff'], summon: ['#096c69', '#5fffc0'],
    orator: ['#9e4a1c', '#ffc04c'], mystic: ['#a32d37', '#ffe16a'], mime: ['#6252a7', '#a9faff'],
    bard: ['#aa3586', '#fe9bec'], math: ['#2351a9', '#8ffaff']
  };
  const paper = '#ffffec', ink = '#1d142e';
  const phase = (p, delay, span) => FT.clamp((p - delay) / span, 0, 1);
  const out = t => 1 - (1 - t) ** 3;

  function path(g, color, width, ...xy) {
    g.beginPath();
    for (let i = 0; i < xy.length; i += 2) g.lineTo(round(xy[i]), round(xy[i + 1]));
    if (width) {
      g.lineWidth = width;
      g.strokeStyle = color;
      g.stroke();
    } else {
      g.fillStyle = color;
      g.fill();
    }
  }

  function glow(g, x, y, d, c) {
    const halo = g.createRadialGradient(x, y, 0, x, y, d);
    halo.addColorStop(0, paper + 'cf');
    halo.addColorStop(0.36, c[1] + '99');
    halo.addColorStop(1, c[0] + '00');
    g.fillStyle = halo;
    g.fillRect(x - d, y - d, 2 * d, 2 * d);
  }

  // 투명한 색면 위에 한 줄로 선명한 날을 남긴다.
  function ray(g, x, y, a, d, w, c) {
    const dx = cos(a), dy = sin(a), v = x + d * dx, b = y + d * dy;
    for (const s of [-1, 1]) {
      path(g, s < 0 ? c[0] : c[1], 0, x, y, x + d * dx * 0.28 + dy * s * w, y + d * dy * 0.28 - dx * s * w, v, b);
    }
    path(g, paper, 1, x, y, v, b);
  }

  function gleam(g, x, y, n, c) {
    x = round(x); y = round(y);
    const w = round(n);
    g.fillStyle = c[1];
    g.fillRect(x - w, y - 1, 2 * w + 1, 3);
    g.fillRect(x - 1, y - w, 3, 2 * w + 1);
    g.fillStyle = paper;
    g.fillRect(x - w, y, 2 * w + 1, 1);
    g.fillRect(x, y - w, 1, 2 * w + 1);
  }

  // 무기 도트의 방향은 고정하고 바람과 잔상만 이동시킨다.
  function gear(g, name, x, y, a, scale, c) {
    const image = FT.Sprites.weapon(name);
    if (!image) return;
    glow(g, x, y, image.width * scale * 0.84, c);
    g.save();
    g.translate(round(x), round(y));
    g.rotate(a);
    g.scale(scale, scale);
    g.drawImage(image, -round(image.width / 2), -round(image.height / 2));
    g.restore();
  }

  function spikes(g, x, y, r, p, c, n) {
    for (let i = 0; i < n; i++) {
      const a = tau * i / n, d = r * (0.2 + out(p) * (0.43 + i % 3 * 0.19));
      ray(g, x + d * cos(a), y + d * sin(a), a, 25 * (1 - p), 4 * (1 - p), c);
    }
  }

  // 무기의 끝은 같은 방향을 유지한다. 수평 참격의 잔상이 길어질 때 세로 폭은 좁아진다.
  function strike(g, f, p, r, c) {
    const t = out(p), reach = r * (0.48 + 0.58 * t), w = 1 - p * p;
    g.save();
    g.translate(f.tx, f.ty - 9);
    g.rotate(f.angle);
    switch (f.id) {
      case 'squire':
        for (const s of [-1, 1]) {
          ray(g, -r * 0.48, s * r * 0.52, -s * 0.59, reach * 1.87, 11 * w, c);
          ray(g, r * 0.26, s * r * 0.56, -s * 0.7, reach * 0.69, 5 * w, tone.white);
        }
        gear(g, 'sword', reach * 0.62, 0, -0.59, 2, c);
        break;
      case 'monk':
        for (let i = -2; i <= 2; i++) {
          ray(g, -19, i * 8, i * 0.33, reach * 1.22, 6, c);
          if (Math.abs(i) < 2) {
            const d = i === 0 ? 0.61 : 0.25;
            gear(g, 'gauntlet', reach * d, i * 24, 0.14 * i, i ? 1 : 2, c);
          }
        }
        spikes(g, reach, 0, 24, p, c, 11);
        break;
      case 'thief':
        for (const s of [-1, 1]) {
          ray(g, -r, 26 * s, -0.17 * s, 2 * reach, 7, c);
          gear(g, 'dagger', reach * 0.65, 11 * s, -0.35 * s, 1.8, c);
        }
        gleam(g, reach, 0, w * 17, tone.white);
        break;
      case 'dragon':
        for (const side of [-1, 1]) {
          for (let i = 0; i < 5; i++) {
            const x = (0.53 - i * 0.24) * reach;
            path(g, i % 2 ? c[1] : tone.white[1], 0, x + 18, 0, x - 14, side * (19 + 11 * t), x - 9, 0);
          }
          ray(g, reach - 33, side * 3, side * 0.67, 41, 8, c);
        }
        ray(g, -reach, 0, 0, 2.36 * reach, 8 * w, c);
        gear(g, 'spear', reach * 0.55, 0, 0, 3, c);
        break;
      case 'samurai':
        for (let i = -1; i <= 1; i++) {
          const len = reach * (i ? 1.05 : 1.75), y = i * 6;
          path(g, i ? c[1] : paper, 0, -len, y + 9, -3, y - 5 * w, len, y - 9, 3, y + 5 * w);
        }
        gear(g, 'katana', reach * 0.6, -12, -0.09, 2, c);
        gleam(g, reach * 1.11, -6, 24 * w, c);
        break;
      case 'orator':
        for (let i = 0; i < 4; i++) {
          const d = reach * (0.49 + i * 0.22), line = [];
          for (let k = -20; k <= 20; k++) line.push(d * cos(k * 0.062), d * sin(k * 0.062));
          path(g, c[0], 6, ...line);
          path(g, c[1], 4, ...line);
          path(g, paper, 1, ...line);
        }
        gear(g, 'scroll', 21, -27, 0, 1.6, c);
        break;
    }
    g.restore();
  }

  function sentry(g, x, y, r, p, c) {
    const k = out(p);
    for (let i = -3; i <= 3; i++) {
      const u = x + i * r * 0.29, h = (64 - Math.abs(i) * 8) * k, v = y + 8 - Math.abs(i) * 4;
      const w = r * 0.13;
      path(g, c[0] + 'c4', 0, u - w, v, u - w, v - h, u, v - h - 9, u + w, v - h, u + w, v);
      path(g, c[1], 3, u - w, v - h, u, v - h - 9, u + w, v - h);
      ray(g, u, v - h, PI / 2, h, 4, c);
    }
    gear(g, 'greatsword', x, y - 30 - 84 * (1 - out(phase(p, 0, 0.34))), PI / 2, 3, c);
  }

  function rain(g, x, y, r, p, c) {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39996, d = r * Math.sqrt((i + 1) / 16);
      const u = x + cos(a) * d, v = y + sin(a) * d;
      const t = phase(p, 0.035 * (i % 8), 0.32), h = (1 - t) * 102;
      if (!t) continue;
      const dx = u + h * 0.37, dy = v - h;
      ray(g, dx, dy, -1.22, 24 + h * 0.64, 2.7, c);
      if (i % 3 === 0) gear(g, 'arrow', dx + 4, dy - 9, 1.92, 1.35, c);
      if (t === 1) gleam(g, u, v, 5 * (1 - p), c);
    }
  }

  function roots(g, x, y, r, p, c) {
    const t = out(p);
    for (let i = -4; i <= 4; i++) {
      const u = x + i * r * 0.23, v = y + sin(i * 3.7) * 29, h = t * (83 - Math.abs(i) * 11);
      const tip = u + i * 5;
      path(g, c[0], 0, u - 12, v + 5, u + 3, v - h * 0.54, tip, v - h, u + 13, v - 3);
      path(g, c[1], 0, u, v, tip, v - h, u + 11, v - 4);
      ray(g, u, v - h * 0.4, i % 2 ? -0.5 : -2.64, 21 * t, 4, c);
      path(g, paper, 1, u, v - 12, tip, v - h);
    }
    gear(g, 'pick', x - 19, y - 32, 0.66, 1.5, c);
  }

  function shuriken(g, x, y, d, c) {
    glow(g, x, y, d * 1.59, c);
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + 0.38, u = d * cos(a), v = d * sin(a);
      path(g, ink, 0, x + v * 0.4, y - u * 0.4, x + u, y + v, x - v * 0.2, y + u * 0.2);
      path(g, c[1], 0, x, y, x + u * 0.89, y + v * 0.89, x + v * 0.31, y - u * 0.31);
    }
    gleam(g, x, y, 4, c);
  }

  function dance(g, x, y, r, p, c) {
    for (const s of [-1, 1]) gear(g, 'fan', x + s * r * 0.48, y - 28, s * 0.68 - PI / 2, 2.4, c);
    for (let i = 0; i < 17; i++) {
      const a = i * 2.39996, d = r * (i % 2 ? 1 : 0.75) * out(p);
      const u = x + d * cos(a) + p * 15, v = y + d * sin(a) - 28 * sin(PI * p);
      const w = i % 3 ? 6 : 9;
      path(g, c[1], 0, u - w, v, u, v - w, u + 1, v - 3, u + w, v - 4, u + 2, v + 5);
      path(g, paper, 1, u, v + 4, u - 4, v);
    }
  }

  function ashes(g, x, y, r, p, c) {
    for (let i = 0; i < 14; i++) {
      const a = i * tau / 14, d = r * out(p) * 0.73, u = x + d * cos(a), v = y + d * sin(a);
      const h = 33 + 17 * sin(11 * p + i * 4);
      const tilt = 15 * cos(i * 2.3);
      path(g, c[0], 0, u - 11, v, u + tilt, v - h, u + 12, v, u, v + 6);
      ray(g, u, v + 2, -PI / 2 + tilt * 0.02, h * 0.78, 6, c);
    }
    const d = 12 + r * sin(p * PI) * 0.28;
    glow(g, x, y - 12, 2.1 * d, c);
    for (let i = 0; i < 3; i++) {
      g.fillStyle = [c[1], paper, ink][i];
      g.beginPath();
      g.arc(x, y - 12, d - i * 3, 0, tau);
      g.fill();
    }
    spikes(g, x, y - 12, r, p, c, 11);
  }

  function shards(g, x, y, r, p, c) {
    for (let i = 0; i < 12; i++) {
      const a = i * PI / 6, u = cos(a), v = sin(a);
      const d = r * (0.4 + 0.57 * out(p)), a0 = i % 2 ? 11 : 24;
      ray(g, x + d * u, y + d * v, a + PI, a0, 3, c);
      if (i % 3 === 0) {
        const k = [x, y, x + d * 0.37 * u, y + d * 0.37 * v, x + d * 0.48 * u + 11, y + d * 0.48 * v - 9, x + d * u, y + d * v];
        path(g, c[0], 4, ...k);
        path(g, c[1], 2, ...k);
      }
    }
    gear(g, 'hourglass', x, y - 39, 0, 3, c);
    for (let i = 0; i < 9; i++) gleam(g, x + 6 + 7 * cos(i * 5), y - 23 + (i * 5 + p * 62) % 33, 2, tone.white);
  }

  function thunder(g, x, y, p, c, bonus) {
    const bolt = [x, y];
    for (let i = 1; i < 11; i++) {
      const rnd = sin(i * 4 + Math.floor(p * 5));
      bolt.push(x + 13 * rnd + 2 * i, y - i * (bonus ? 14 : 7));
    }
    path(g, c[0] + 'a0', bonus ? 12 : 7, ...bolt);
    path(g, c[1], bonus ? 7 : 4, ...bolt);
    path(g, paper, 2, ...bolt);
    if (bonus) {
      spikes(g, x, y, 31, p, c, 7);
      gleam(g, x, y - 56, 13, tone.white);
    }
  }

  function charm(g, id, x, y, r, p, c) {
    const t = out(p), lift = 26 + 38 * t;
    if (id === 'white') {
      for (let i = 0; i < 8; i++) ray(g, x, y - lift, i * PI / 4, (i % 2 ? 0.38 : 0.79) * r * t, 7, c);
      gleam(g, x, y - lift, 25, c);
      glow(g, x, y - lift, 53, c);
    } else if (id === 'chemist') {
      gear(g, 'flask', x - 9, y - lift, -0.84, 2, c);
      for (let i = 0; i < 16; i++) {
        const s = i % 2 ? 1 : -1;
        const u = x + s * t * (17 + 4 * i), v = y + (i % 4 - 2) * 8 - (23 + i * 3) * sin(p * PI);
        glow(g, u, v, 11, c);
        ray(g, u, v, -PI / 2 - s * 0.35, 14, 4, c);
      }
    } else if (id === 'summon') {
      for (const s of [-1, 1]) {
        const a = x + s * (25 + r * 0.32 * t), b = y - lift * 0.63;
        glow(g, a, b, 34, c);
        path(g, c[1], 0, a, b + 14, a - 17, b - 1, a - 19, b - 25, a - 4, b - 15,
          a + 4, b - 15, a + 19, b - 25, a + 17, b - 1);
        for (const k of [-1, 1]) path(g, c[0], 3, a + k * 4, b - 1, a + k * 11, b - 6);
        gleam(g, a, b - 11, 5, c);
        ray(g, a, b + 11, 1.57 + s * 0.5, 36, 5, c);
      }
    } else if (id === 'mystic') {
      const star = [];
      for (let i = 0; i <= 5; i++) {
        const a = i * tau * 2 / 5 - PI / 2;
        star.push(x + r * t * cos(a), y + r * t * sin(a));
      }
      path(g, c[0], 5, ...star);
      path(g, c[1], 2, ...star);
      gear(g, 'talisman', x, y - lift * 0.76, PI / 2, 2.5, c);
    } else if (id === 'mime') {
      const d = r * (0.36 + 0.46 * t);
      for (const s of [-1, 1]) {
        gear(g, 'mirror', x + s * d, y - 35, -1.57 - s * 0.26, 2, c);
        ray(g, x + s * d, y - 35, s < 0 ? 0.36 : PI - 0.36, 1.9 * d, 7, s < 0 ? c : tone.dancer);
      }
    } else if (id === 'bard') {
      gear(g, 'lute', x, y - lift * 0.69, -0.56, 2, c);
      for (let i = 0; i < 7; i++) {
        const u = round(x + (i - 3) * r * 0.32 * t);
        const v = round(y + 17 * sin(i * 2 + p * 5) - 49 * p);
        path(g, c[1], 2, u, v + 8, u, v - 35);
        glow(g, u, v, 13, c);
        g.fillStyle = paper;
        g.fillRect(u - 6, v, 7, 4);
        g.fillRect(u, v - 12, 5, 3);
      }
    }
  }


  // 같은 직업에서도 베인 자리에는 영웅 고유의 색과 궤적이 남는다.
  function trace(g, hero, x, y, p, scale) {
    const c = FT.specialPalette(hero), d = scale * (1 - p * p);
    glow(g, x, y, 18 * d + 4, c);
    if (hero === 'flame') {
      for (const k of [-1, 0, 1]) ray(g, x + k * 8, y, -1.31 + k * 0.24, d * (k ? 27 : 41), 6 * d, c);
    } else if (hero === 'ranger') {
      for (let k = 0; k < 6; k++) ray(g, x, y, k * PI / 3 + PI / 6, d * 25, 4 * d, c);
    } else if (hero === 'paladin') {
      ray(g, x, y + 10, -PI / 2, d * 64, 4 * d, c);
      gleam(g, x, y - 27, d * 8, c);
    } else if (hero === 'assassin') {
      for (const k of [-1, 1]) ray(g, x - k * d * 18, y + d * 19, k > 0 ? -0.83 : -2.31, d * 51, 5 * d, c);
    } else {
      spikes(g, x, y, 23 * scale, p, c, 5);
    }
  }

  FT.extend(FT.DrawFx, {
    jobSkill(g, f, p) {
      const { id, tx: x, ty: y, angle, points, friends, repeat } = f;
      const c = tone[id], r = f.r * (repeat ? 0.74 : 1), t = out(p);
      g.save();
      if (repeat) g.globalAlpha *= 0.65;
      g.lineJoin = 'round';
      glow(g, x, y, r * (1 - 0.34 * p), c);
      switch (id) {
        case 'squire': case 'monk': case 'thief': case 'dragon': case 'samurai': case 'orator':
          strike(g, f, p, r, c);
          break;
        case 'knight': sentry(g, x, y, r, p, c); break;
        case 'archer': rain(g, x, y, r, p, c); break;
        case 'geo': roots(g, x, y, r, p, c); break;
        case 'ninja':
          for (let i = -2; i <= 2; i++) {
            const a = angle + i * 0.71;
            const u = x + r * t * cos(a), v = y + r * t * sin(a);
            ray(g, u, v, a + PI, r * 0.68, 4, c);
            shuriken(g, u, v, 16 + 6 * (1 - p), c);
          }
          break;
        case 'dancer': dance(g, x, y, r, p, c); break;
        case 'black': ashes(g, x, y, r, p, c); break;
        case 'time': shards(g, x, y, r, p, c); break;
        case 'math':
          if (!points.length) thunder(g, x, y, p, c, true);
          break;
        default: charm(g, id, x, y, r, p, c);
      }
      for (let i = 0; i < points.length; i++) {
        const target = points[i];
        if (id === 'math') thunder(g, target.x, target.y, p, c, i % 2 === 1);
        if (id === 'mystic') gear(g, 'talisman', target.x, target.y - 28 - 12 * t, 1.1, 1, c);
        gleam(g, target.x, target.y - 7, 11 * (1 - p), c);
        if (i < 5) trace(g, f.hero, target.x, target.y - 7, p, repeat ? 0.55 : 1);
      }
      for (const friend of friends) {
        const u = friend.x, v = friend.y - 32 - 14 * t;
        glow(g, u, v, 16, c);
        if (id === 'summon' || id === 'knight') {
          path(g, c[1], 3, u - 11, v, u - 9, v + 12, u, v + 18, u + 9, v + 12, u + 11, v);
        } else if (id === 'mime') {
          path(g, c[1], 1, x, y, u, v);
        }
        gleam(g, u, v, 8 * (1 - p), c);
      }
      g.restore();
    }
  });
})();
