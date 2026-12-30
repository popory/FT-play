// 전장 전체에는 속성의 빛만 드리우고, 두 번째로 터지는 도트와 이펙트의 중심은 실제 타격점에 둔다.
(function () {
  const { cos, sin, round, PI } = Math;
  const clamp = t => FT.clamp(t, 0, 1);

  // 중심은 희고 양 끝은 가늘게 사라지는 검기. 반대 방향으로 뻗는 가는 선이 뒤따른다.
  function blade(g, angle, span, width, color, t) {
    if (t <= 0 || t >= 1) return;
    g.save();
    g.rotate(angle);
    const length = span * (1 - (1 - t) ** 5);
    const edge = g.createLinearGradient(-length, 0, length, 0);
    edge.addColorStop(0, color[1] + '00');
    edge.addColorStop(0.24, color[1]);
    edge.addColorStop(0.5, color[3]);
    edge.addColorStop(0.76, color[2]);
    edge.addColorStop(1, color[2] + '00');
    const peak = width * sin(PI * Math.sqrt(t));
    g.globalAlpha *= 1 - t * t;
    g.fillStyle = edge;
    for (let y = -round(peak); y <= round(peak); y++) {
      const d = round(length * (1 - Math.abs(y) / (peak + 1)) ** 2);
      g.fillRect(-d, y, 2 * d, 1);
    }
    g.fillStyle = color[3];
    g.fillRect(-length * 0.58, -1, length * 1.16, 2);
    g.fillRect(-length * t, -peak - 2, length * 0.42, 1);
    g.fillRect(length * (t - 0.45), peak + 2, length * 0.45, 1);
    g.restore();
  }

  // 가는 빛줄기를 여러 겹 쌓는다. 바닥에 가까울수록 밝고 멀어지면 공기 속에 녹는다.
  function shaft(g, x, y, h, w, color) {
    if (h < 1 || w < 0.5) return;
    const light = g.createLinearGradient(0, y, 0, y - h);
    light.addColorStop(0, color[3]);
    light.addColorStop(0.28, color[2] + 'bd');
    light.addColorStop(1, color[1] + '00');
    g.fillStyle = light;
    for (const k of [-1, 1]) {
      g.fillRect(round(x + k * (w + 4)), y - h, 1, h);
      g.fillRect(round(x + k * (w + 9)), y - h * 0.76, 2, h * 0.76);
    }
    g.fillRect(round(x - w), y - h, round(2 * w), h);
  }

  // 강화 기술의 두 번째 빛은 낱개로 흩어진다. 새 공격 범위처럼 보이는 온전한 원은 남기지 않는다.
  function burst(g, t, color) {
    if (t <= 0 || t >= 1) return;
    const d = 23 + 53 * (1 - (1 - t) ** 3);
    g.save();
    g.globalAlpha *= 1 - t * t;
    for (let i = 0; i < 24; i++) {
      const a = i * PI / 12 + t * 0.32;
      const r = d * (i % 2 ? 1 : 0.8);
      const x = round(cos(a) * r), y = round(sin(a) * r);
      const side = round(1 + (i % 3 + 2) * (1 - t));
      g.fillStyle = color[1];
      for (let j = -side; j <= side; j++) {
        const w = side - Math.abs(j);
        g.fillRect(x - w, y + j, 2 * w + 1, 1);
      }
      g.fillStyle = color[3];
      g.fillRect(x - 1, y - side, 2, side + 1);
      if (i % 3 === 0) g.fillRect(x - side, y, side * 2 + 1, 1);
    }
    g.restore();
  }

  FT.extend(FT.DrawFx, {
    skillLight(g, f, p, c) {
      const finale = f.id === 'finish';
      const second = f.echo || finale ? 0 : FT.CONFIG.flare.echoBurst / f.dur;
      const t = clamp((p - second) / (1 - second));
      const extra = f.echo || finale || (f.empowered && !f.twice);
      const pulse = sin(PI * Math.sqrt(p));
      const bloom = extra ? sin(PI * Math.sqrt(t)) : 0;
      g.save();
      g.scale(f.scale, f.scale);
      if (extra) burst(g, t, c);
      switch (f.id) {
        case 'hero':
          blade(g, -0.19, 183, 13, c, p);
          if (extra) blade(g, 0.44, 235, 19, c, t);
          break;
        case 'assassin':
          blade(g, -0.83, 142, 8, c, p);
          blade(g, 0.83, 149, 8, c, (p - 0.1) * 1.1);
          if (extra) blade(g, 0, 206, 14, c, t);
          break;
        case 'flame':
          g.rotate(0.42);
          shaft(g, 0, 0, 258, 11 * pulse, c);
          for (const s of [-1, 1]) shaft(g, 34 * s, 5, 150, 7 * bloom, c);
          break;
        case 'ranger':
          g.rotate(0.24);
          for (let i = -3; i <= 3; i++) {
            const fall = clamp(2.1 * p - Math.abs(i) * 0.25);
            shaft(g, 17 * i, -round(115 * (1 - fall) ** 2), 164, 3 * sin(PI * fall) + 4 * bloom, c);
          }
          break;
        case 'paladin':
          shaft(g, 0, 0, 370, 16 * pulse, c);
          blade(g, 0, 127, 6, c, p);
          for (const s of [-1, 1]) shaft(g, 43 * s, 11, 274, 6 * bloom, c);
          break;
        case 'finish':
          shaft(g, 0, 0, 405, 23 * pulse, c);
          blade(g, -0.09, 326, 17, c, p);
          break;
      }
      g.restore();
    }
  });
})();
