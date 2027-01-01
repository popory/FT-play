// 직업 기술의 지면과 순간 효과. 보스 예고, 병사, 체력 막대보다 먼저 그린다.
(function () {
  const { sin, cos, PI, round } = Math, tau = 2 * PI;
  const gold = '#ffdd7c', ice = '#a3f8ff', pearl = '#fffce2', plum = '#33294c', mint = '#72ffbf';
  function dot(g, x, y, c, w = 3, h = w) {
    g.fillStyle = c;
    g.fillRect(round(x - w / 2), round(y - h / 2), w, h);
  }
  function line(g, x, y, a, b, c, w = 2) {
    g.strokeStyle = c; g.lineWidth = w;
    g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke();
  }
  function ring(g, x, y, r, c, w = 2, start = 0, end = tau) {
    g.strokeStyle = c; g.lineWidth = w;
    g.beginPath(); g.arc(x, y, r, start, end); g.stroke();
  }
  function star(g, x, y, c, s = 5) {
    dot(g, x, y, c, s * 2, 2); dot(g, x, y, c, 2, s * 2);
    dot(g, x, y, pearl, 3);
  }
  function shield(g, x, y, c) {
    dot(g, x, y, plum, 14, 12); dot(g, x, y + 6, plum, 8, 4);
    dot(g, x, y, c, 10, 9); dot(g, x, y + 5, c, 6, 3);
    dot(g, x - 2, y - 1, pearl, 2, 6);
  }
  function seal(g, x, y) {
    dot(g, x, y, plum, 11, 18); dot(g, x, y, gold, 9, 16);
    dot(g, x, y - 4, '#ae3744', 7, 2); dot(g, x, y + 1, '#ae3744', 2, 9);
    dot(g, x, y, '#ae3744', 5, 2);
  }
  function notes(g, x, y, c) {
    dot(g, x, y, plum, 9, 6); dot(g, x, y, c, 7, 4);
    dot(g, x + 3, y - 5, c, 2, 10); dot(g, x + 5, y - 10, c, 6, 3);
  }

  // 자취는 뒤에만 늘어난다. 새 지점이 생길 때만 띠의 면과 바깥쪽 점을 다시 계산한다.
  const silkShapes = new WeakMap();
  function silkShape(trail, radius) {
    const cached = silkShapes.get(trail);
    if (cached && cached.length === trail.length && cached.radius === radius) return cached;
    const path = new Path2D(), dots = [], inner = (radius - 1) ** 2;
    for (const a of trail) {
      path.moveTo(a.x + radius, a.y);
      path.arc(a.x, a.y, radius, 0, tau);
      for (let i = 0; i < 16; i++) {
        const x = a.x + cos(i * tau / 16) * radius, y = a.y + sin(i * tau / 16) * radius;
        if (!trail.some(b => (b.x - x) ** 2 + (b.y - y) ** 2 < inner)) dots.push({ x, y });
      }
    }
    const shape = { path, dots, radius, length: trail.length };
    silkShapes.set(trail, shape);
    return shape;
  }

  function field(g, f, t, now, shots, look) {
    const j = FT.JOBS[f.id], { x, y } = f.center, r = j.radius;
    if (f.id === 'mystic' && f.center.hidden) return;
    if (f.id === 'dancer') {
      const { path, dots } = silkShape(f.trail, f.silkRadius ?? r);
      g.fillStyle = '#ff9fc24a'; g.fill(path);
      for (const point of dots) dot(g, point.x, point.y, '#ffccdf');
      const head = f.trail[0];
      star(g, head.x, head.y, '#ff99c7', 7);
      for (let i = 1; i < f.trail.length; i++) {
        const a = f.trail[i - 1], b = f.trail[i];
        line(g, a.x, a.y, b.x, b.y, '#a3316588', 8);
        line(g, a.x, a.y, b.x, b.y, '#ffccdf', 4);
        if (i % 3 === 0) star(g, b.x, b.y, pearl, 3);
      }
      return;
    }
    if (f.id === 'time') for (const a of shots) if (a.team === 'enemy' && FT.dist(a, f.center) <= r) {
      for (let k = 1; k < 4; k++) dot(g, a.x - a.vx * 0.018 * k, a.y - a.vy * 0.018 * k, '#dabfff', 5 - k);
    }
    g.translate(x, y);
    if (f.id === 'black') {
      const heat = t ? Math.max(0, 1 - (now + j.interval - f.next) * 4) : 0;
      ring(g, 0, 0, r, '#69233680', j.width * 2);
      for (const sign of [-1, 1]) {
        ring(g, 0, 0, r + sign * (j.width - 1), '#60303a', 2);
        ring(g, 0, 0, r + sign * (j.width - 3), heat > 0.4 ? '#ffefa5' : '#ff8842', 2);
      }
      for (let i = 0; i < 56; i++) {
        const a = i * tau / 56, d = r + sin(7 * i + t * 2) * 10;
        const h = 6 + round(3 * sin(t * 9 + i * 2) + heat * 6), u = d * cos(a), v = d * sin(a);
        dot(g, u, v, '#db4a21', 7, h);
        dot(g, u - 1, v - 2, '#ffab33', 4, h);
        dot(g, u, v, '#fff592', 2, 4);
        if (i % 3 === 0) dot(g, u + 2, v - h - 3, gold, 2);
      }
    } else if (f.id === 'time') {
      ring(g, 0, 0, r - 5, '#512d8377', 10);
      ring(g, 0, 0, r, '#dfc4ff');
      for (let i = 0; i < 60; i++) {
        const a = tau * i / 60, d = r - (i % 5 ? 5 : 15);
        line(g, cos(a) * d, sin(a) * d, cos(a) * r, sin(a) * r, i % 5 ? '#c6adff' : pearl, i % 5 ? 1 : 3);
      }
      const a = t * 0.75 - PI / 2;
      line(g, 0, 0, cos(a) * (r - 12), sin(a) * (r - 12), '#eedfff88', 2);
      star(g, cos(a) * (r - 10), sin(a) * (r - 10), '#ae93ff', 7);
    } else if (f.id === 'archer') {
      g.rotate(f.angle);
      line(g, 0, -r, 0, r, '#51312b', 4); line(g, 0, -r, 0, r, gold);
      for (const v of [-r, r]) {
        dot(g, 0, v, plum, 6, 12); dot(g, 0, v - 2, pearl, 2, 9);
        dot(g, 0, v - 7, '#fa9941', 8, 4);
      }
      star(g, 0, r * sin(t * 3), pearl, 4);
    } else if (f.id === 'ninja') {
      g.globalAlpha = 0.55;
      const id = 'job-' + (FT.JOB_IDS.indexOf('ninja') * 2 + (look === 1 ? 1 : 0));
      g.drawImage(FT.Sprites.get(id, 'right', 0), -18, -32, 36, 36);
      g.globalAlpha = 1;
      ring(g, 0, 0, 16, ice, 2, -PI / 2, tau * (f.until - now) / j.duration - PI / 2);
      for (let i = 0; i < 5; i++) dot(g, sin(i * 4) * 14, -((t * 16 + i * 7) % 34), ice, 2);
    } else if (f.id === 'samurai') {
      ring(g, 0, 0, 21, '#fff6d4', 2, 0.2, PI - 0.2);
      star(g, -15, -11, gold, 5 + 2 * cos(t * 6));
    } else if (f.id === 'dragon') {
      ring(g, 0, 0, r, '#eaffff');
      const left = Math.max(0, (f.until - now) / j.duration);
      ring(g, 0, 0, left * r, '#44608488', 6);
      for (let i = 0; i < 4; i++) {
        g.rotate(PI / 2); line(g, r, 0, r - 14, 0, ice, 4);
      }
      line(g, 0, -70 * left, 0, 0, '#353556', 4); star(g, 0, 0, ice, 7);
    } else {
      const c = f.id === 'mystic' ? gold : f.id === 'knight' ? ice : '#ffb3e4';
      ring(g, 0, 0, r - 3, plum + '66', 6);
      ring(g, 0, 0, r, c);
      if (f.id === 'mystic') seal(g, -19, -24 + 2 * sin(t * 3));
      for (let i = 0; i < 6; i++) {
        const a = i * PI / 3 + t * 0.21, u = r * cos(a), v = r * sin(a);
        if (f.id === 'knight') shield(g, u, v, c);
        else if (f.id === 'bard') notes(g, u, v, c);
        else dot(g, u, v, c, 5);
      }
    }
  }

  function instant(g, f, p) {
    const { x, y, from, to, id } = f;
    const q = 1 - (1 - p) ** 3, h = sin(p * PI);
    const trail = (a, b, c) => {
      line(g, a.x, a.y, b.x, b.y, plum + '88', 6);
      line(g, a.x, a.y, b.x, b.y, c);
      star(g, a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q, pearl, 6);
    };
    g.globalAlpha = Math.min(1, (1 - p) * 3);
    const color = { monk: '#ffad42', chemist: mint, white: gold, summon: ice, dragon: '#83deff', samurai: '#ff7b9b', math: '#ffcc62' }[id];
    if (color) {
      const size = 20 + h * 19;
      const light = g.createRadialGradient(x, y, 0, x, y, size);
      light.addColorStop(0, color + '99'); light.addColorStop(1, color + '00');
      g.fillStyle = light; g.fillRect(x - size, y - size, size * 2, size * 2);
    }
    switch (id) {
      case 'squire':
        for (const [a, b] of [[from, f], [f.mate, to]]) {
          if (!a || FT.dist(a, b) < 1) continue;
          for (const side of [-1, 1]) line(g, a.x, a.y + side * 9, b.x, b.y, '#ffe2a7', 3);
          star(g, b.x, b.y, gold);
        }
        break;
      case 'knight':
        shield(g, x, y, ice);
        for (let i = -2; i <= 2; i++) {
          const a = f.angle + i * 0.5;
          dot(g, x + cos(a) * q * 26, y + sin(a) * q * 26, pearl, 3, 6);
        }
        break;
      case 'chemist': {
        const k = Math.min(1, p * 2);
        if (k < 1) {
          const u = from.x + (x - from.x) * k, v = from.y + (y - from.y) * k - sin(PI * k) * 50;
          g.translate(u, v - 10); g.rotate(k * tau);
          g.drawImage(FT.Sprites.weapon('flask'), -16, -8, 32, 16);
        } else for (const a of f.points) {
          ring(g, a.x, a.y, 13 + h * 7, mint);
          for (let i = 0; i < 5; i++) dot(g, a.x + 17 * sin(i * 5), a.y - 24 * (p - 0.5) + 9 * cos(i * 5), mint, 4);
        }
        break;
      }
      case 'monk': {
        const a = Math.atan2(y - from.y, x - from.x), j = FT.JOBS.monk;
        for (let i = 0; i < f.count; i++) if (p >= i * 0.16) {
          const u = x - 13 + i * 12, v = y + (i % 2 ? -21 : 1);
          star(g, u, v, '#ff9a39', 10); ring(g, u, v, 9, pearl, 2, a - 1, a + 1);
        }
        if (p > 0.32) ring(g, from.x, from.y, j.reach * q, gold, 4, a - j.arc, a + j.arc);
        break;
      }
      case 'archer':
        if (f.bound) for (const side of [-1, 1]) ring(g, x + side * 5, y, 9, gold, 3);
        star(g, x, y, pearl); break;
      case 'thief':
        for (const d of [-1, 1]) {
          line(g, x + d * q * 18, y - 18, x + d * q * 30, y - 8, '#794022', 4);
          line(g, x + d * q * 18, y - 19, x + d * q * 30, y - 9, gold);
        }
        star(g, x, y - 14, pearl, 8); break;
      case 'geo':
        if (f.wet) {
          for (let i = 0; i < 3; i++) {
            const r = Math.max(0, q * FT.JOBS.geo.radius - i * 16);
            ring(g, x, y, r, '#1899b5', 7); ring(g, x, y, r, ice);
          }
        } else for (const a of f.points) for (const d of [-1, 1]) {
          ring(g, a.x, a.y, 15, '#1d603a', 4);
          const u = a.x + d * 14;
          line(g, u, a.y, u + d * 5, a.y - q * 24, '#23643a', 5);
          dot(g, u + d * 6, a.y - q * 23, '#bcf76a', 9, 5);
          dot(g, u - d * 3, a.y - q * 14, '#7cce49', 7, 4);
        }
        break;
      case 'ninja': trail(from, f, ice); ring(g, x, y, 23 * (1 - p), ice); break;
      case 'dragon':
        line(g, x, y - 140 * (1 - p), x, y, '#64c6ff', 10);
        line(g, x, y - 140 * (1 - p), x, y, pearl, 4);
        for (let i = 0; i < 12; i++) {
          const a = i * tau / 12, r = FT.JOBS.dragon.radius * q;
          line(g, x, y, x + cos(a) * r, y + sin(a) * r, '#47354a', 3);
          dot(g, x + cos(a) * r, y + sin(a) * r - h * 18, ice, 4, 6);
        }
        break;
      case 'samurai':
        g.translate(x, y); g.rotate(f.angle);
        ring(g, 0, 0, FT.JOBS.samurai.radius * q, '#dc5867', 7, -PI / 2, PI / 2);
        ring(g, 0, 0, FT.JOBS.samurai.radius * q, pearl, 3, -PI / 2, PI / 2);
        line(g, 0, 15, FT.JOBS.samurai.radius, -18, pearl, 3); break;
      case 'white':
        if (to) trail(f, to, gold);
        for (const a of [f, to]) if (a) {
          ring(g, a.x, a.y, 19, gold); star(g, a.x - 15, a.y - 25 * q, mint, 7);
        }
        break;
      case 'time': // 붙들린 화살마다 시곗바늘이 거꾸로 돈다
        ring(g, x, y, FT.JOBS.time.radius * (1 - q), '#dfc4ff', 3);
        for (const a of f.points) {
          ring(g, a.x, a.y - 8, 11, '#ae93ff', 2, -PI / 2 - tau * q, -PI / 2);
          star(g, a.x, a.y - 8, '#dabfff', 3 + 4 * h);
        }
        break;
      case 'summon':
        for (let i = 0; i < 9; i++) {
          const a = i * tau / 9, r = 38 - q * 25;
          dot(g, x + r * cos(a), y + r * sin(a) - h * 18, '#474360', 10, 10);
          dot(g, x + r * cos(a), y + r * sin(a) - h * 18 - 2, '#bbbed3', 8, 5);
        }
        ring(g, x, y, 22, mint); break;
      case 'orator':
        trail(from, f, gold);
        for (let i = 1; i < 4; i++) {
          const a = Math.atan2(y - f.speaker.y, x - f.speaker.x);
          ring(g, f.speaker.x, f.speaker.y, i * 13 * q, pearl, 2, a - 0.5, a + 0.5);
        }
        dot(g, x - 15, y - 15, gold, 2, 30); dot(g, x - 8, y - 26, '#da4455', 14, 8); break;
      case 'mystic':
        trail(f, to, ice); shield(g, to.x - 17, to.y, ice);
        g.translate(x - 19, y - 24); g.rotate(p * PI); seal(g, 0, 0); break;
      case 'mime':
        g.translate(x, y); g.rotate(Math.atan2(to.y - y, to.x - x));
        if (f.ranged) g.drawImage(FT.Sprites.weapon('arrow'), 8 + q * 32, -8, 32, 16);
        else ring(g, 0, 0, 28 + 12 * q, '#ffdbff', 5, -1.2, 1.2);
        star(g, 29, 0, '#eeb0ff', 6); break;
      case 'bard':
        for (const a of f.points) {
          if (f.finish) ring(g, a.x, a.y, 12 + 8 * q, mint);
          notes(g, a.x - 16, a.y - 24 * q, f.finish ? mint : '#ffb5da');
        }
        break;
      case 'math':
        for (let i = -1; i < 2; i++) {
          const height = (i ? 21 : 39) * h, u = x + i * 13;
          dot(g, u, y - height / 2, '#46354c', 14, height);
          dot(g, u - 3, y - height / 2, '#97879c', 6, height);
          dot(g, u, y - height, gold, 12, 3);
        }
        dot(g, x - 23, y - 25, plum, 19, 16);
        g.textAlign = 'center'; g.fillStyle = gold; g.font = 'bold 11px Galmuri, sans-serif';
        g.fillText(f.count, x - 23, y - 21); break;
    }
  }

  FT.JobArt = { field, instant };
})();
