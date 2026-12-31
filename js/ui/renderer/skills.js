// 로웬이 아닌 영웅의 스킬 연출. 피해는 스킬을 쓴 순간에 들어가므로, 모두 첫 장면부터 범위를 또렷하게 보여 준다.
(function () {
  const GOLDEN = 2.39996; // 원 안에 고르게 흩뿌리는 각도

  // 도트가 뭉개지지 않게 한 칸씩 찍는 선. 가운데가 두껍고 양 끝이 가늘다.
  function blade(ctx, x0, y0, x1, y1, width, color) {
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    ctx.fillStyle = color;
    for (let i = 0; i <= n; i++) {
      const t = i / n, w = Math.max(1, Math.round(width * Math.sin(Math.PI * t)));
      ctx.fillRect(Math.round(x0 + (x1 - x0) * t - w / 2), Math.round(y0 + (y1 - y0) * t - w / 2), w, w);
    }
  }
  const spot = (f, i, n) => {
    const a = i * GOLDEN, d = f.r * 0.92 * Math.sqrt((i + 0.5) / n);
    return [Math.round(f.x + Math.cos(a) * d), Math.round(f.y + Math.sin(a) * d)];
  };

  // 피해와 둔화는 첫 순간에 적용된다. 떨어지는 화살과 별개로 실제 반경에 서리를 남긴다.
  const frostRims = new Map();
  const crystal = [
    '....o....',
    '...o+o...',
    'oo.o+o.oo',
    'o++o+o++o',
    '.oo+#+oo.',
    '..o###o..',
    '.oo+#+oo.',
    'o++o+o++o',
    'oo.o+o.oo',
    '...o+o...',
    '....o....'
  ];
  function frostRim(radius) {
    const mid = Math.ceil(radius) + 6;
    const tile = FT.Sprites.canvas(mid * 2 + 1, mid * 2 + 1), g = tile.getContext('2d');
    const dot = (x, y, w, h, color) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    };
    // 네 방향의 얼음 결정 사이에 끊어진 호를 찍어 붉은 공격 예고와 구별한다.
    const count = Math.round(radius / 12) * 4;
    for (let i = 0; i < count; i++) {
      const a = i * 2 * Math.PI / count;
      const x = mid + Math.round(radius * Math.cos(a)), y = mid + Math.round(radius * Math.sin(a));
      if (i % (count / 4) === 0) {
        const colors = { o: '#406589', '+': '#a9e2ff', '#': '#f4ffff' };
        crystal.forEach((row, dy) => {
          for (let dx = 0; dx < row.length; dx++) {
            if (row[dx] !== '.') dot(x + dx - 4, y + dy - 5, 1, 1, colors[row[dx]]);
          }
        });
        continue;
      }
      for (let j = -4; j <= 4; j++) {
        const t = a + j / radius;
        const px = mid + Math.round(radius * Math.cos(t)), py = mid + Math.round(radius * Math.sin(t));
        dot(px, py + 1, 2, 2, '#436786');
        dot(px, py, 2, 1, Math.abs(j) < 2 ? '#e0fcff' : '#8accec');
      }
    }
    frostRims.set(radius, tile);
    return tile;
  }

  // 녹스가 착지한 순간의 피해 범위. 네 개의 짧은 칼날과 휘어진 잔광만 남겨 위험 예고와 구분한다.
  const shadowRims = new Map();
  function shadowRim(radius) {
    const mid = Math.ceil(radius) + 2;
    const tile = FT.Sprites.canvas(mid * 2 + 1, mid * 2 + 1), g = tile.getContext('2d');
    const colors = ['#493962', '#9273bd', '#c9aff1', '#f5eaff'];
    const tip = [
      '   000   ',
      ' 00133200',
      '011232110',
      ' 0023200 ',
      '   030   ',
      '   020   ',
      '    0    '
    ];
    for (let side = 0; side < 4; side++) {
      g.setTransform(1, 0, 0, 1, mid + 0.5, mid + 0.5);
      g.rotate(side * Math.PI / 2);
      g.translate(-0.5, -0.5);
      // 긴 호는 한쪽으로 가늘어지고 다음 칼날과의 사이에는 여백을 둔다.
      for (let i = -12; i <= 44; i++) {
        if ((i > 27 && i < 32) || (i > 38 && i < 43)) continue;
        const a = i / radius;
        const x = Math.round(radius * Math.sin(a)), y = -Math.round(radius * Math.cos(a));
        g.fillStyle = colors[0];
        g.fillRect(x, y, 2, i < 22 ? 3 : 2);
        g.fillStyle = colors[i < 10 ? 2 : 1];
        g.fillRect(x, y, 2, i < 10 ? 2 : 1);
      }
      tip.forEach((row, dy) => {
        for (let dx = 0; dx < row.length; dx++) {
          if (row[dx] === ' ') continue;
          g.fillStyle = colors[row[dx]];
          g.fillRect(dx - 4, dy - radius - 1, 1, 1);
        }
      });
    }
    shadowRims.set(radius, tile);
    return tile;
  }

  FT.extend(FT.DrawFx, {
    // 하늘에서 비스듬히 내리꽂힌 불꼬리. 위쪽부터 사라진다.
    meteor(ctx, f, p) {
      const from = p * p;
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5, d = 8 + 26 * p;
        ctx.fillStyle = i % 2 ? '#ffca57' : '#fffad0';
        ctx.fillRect(f.x + d * Math.cos(a), f.y + d * Math.sin(a) - 12 * p, 3, 4);
      }
      for (const [width, color, shift] of [[22, '#c8452e', 0], [14, '#ff8a3d', 3], [6, '#fff0b0', 5]]) {
        blade(ctx, f.x + 86 * (1 - from), f.y - 190 * (1 - from), f.x + shift, f.y - shift, width * (1 - p * 0.6), color);
      }
    },
    // 범위를 채우며 차례로 꽂히는 화살. 꽂힌 자리에는 서리 자국이 남는다.
    rain(ctx, f, p) {
      const rim = frostRims.get(f.r) || frostRim(f.r), mid = (rim.width - 1) / 2;
      ctx.drawImage(rim, Math.round(f.x) - mid, Math.round(f.y) - mid);
      const n = 22;
      for (let i = 0; i < n; i++) {
        const [x, y] = spot(f, i, n), t = p * 1.7 - (i % 7) * 0.1;
        if (t < 0) continue;
        const up = Math.round(Math.max(0, 1 - t * 2.4) * 120);
        ctx.fillStyle = '#5d7fa5'; ctx.fillRect(x + Math.round(up * 0.25), y - up - 15, 2, 15);
        ctx.fillStyle = '#f4fbff'; ctx.fillRect(x + Math.round(up * 0.25), y - up - 17, 2, 5);
        if (up) {
          const tip = x + Math.round(up * 0.25);
          ctx.fillStyle = '#81eaff';
          ctx.fillRect(tip - 2, y - up - 3, 6, 2);
          ctx.fillRect(tip - 1, y - up - 18, 4, 4);
          continue;
        }
        ctx.fillStyle = '#a7e4ff';
        ctx.fillRect(x - 3, y, 8, 1); ctx.fillRect(x, y - 1, 2, 3);
      }
    },
    // 땅에서 솟는 금빛 기둥이 안에서 밖으로 번진다.
    radiance(ctx, f, p) {
      const n = 15;
      for (let i = 0; i < n; i++) {
        const [x, y] = spot(f, i, n), t = p * 1.5 - i / n * 0.5;
        if (t < 0) continue;
        const h = Math.round(46 * Math.min(1, t * 4) * (1 - Math.min(1, t) ** 3));
        if (h < 2) continue;
        ctx.fillStyle = '#e8a83d'; ctx.fillRect(x - 3, y - h, 6, h);
        ctx.fillStyle = '#ffe28a'; ctx.fillRect(x - 2, y - h - 2, 4, h + 2);
        ctx.fillStyle = '#fffbe2'; ctx.fillRect(x - 1, y - h - 3, 2, h);
      }
    },
    // 엇갈려 지나가는 칼자국 여섯
    cuts(ctx, f, p) {
      const rim = shadowRims.get(f.r) || shadowRim(f.r), mid = (rim.width - 1) / 2;
      ctx.drawImage(rim, Math.round(f.x) - mid, Math.round(f.y) - mid);
      // 중심에서 비켜난 칼자국은 반지름 대신 원 안의 현 길이에 맞춘다.
      const d = f.r * 0.69;
      blade(ctx, f.x - d, f.y + d, f.x + d, f.y - d, 11 * (1 - p), '#36215c');
      blade(ctx, f.x - d, f.y + d, f.x + d, f.y - d, 4 * (1 - p), '#ffedff');
      const offset = f.r * 0.2, limit = Math.sqrt(f.r * f.r - offset * offset) - 2;
      for (let i = 0; i < 6; i++) {
        const t = p * 2 - i * 0.16;
        if (t < 0 || t > 1.2) continue;
        const a = i * 0.11 - 1.08, reach = limit * (0.72 + (i % 3) * 0.14), head = Math.min(1, t * 2.2) * 2 - 1, tail = Math.max(0, t - 0.35) * 2.2 - 1;
        if (tail >= head) continue;
        const cx = f.x - Math.sin(a) * offset, cy = f.y + Math.cos(a) * offset, x = Math.cos(a) * reach, y = Math.sin(a) * reach;
        blade(ctx, cx + x * tail, cy + y * tail, cx + x * head, cy + y * head, 7, '#6b4bb0');
        blade(ctx, cx + x * tail, cy + y * tail, cx + x * head, cy + y * head, 3, '#efe4ff');
      }
    },
    // 사라진 자리에서 나타난 자리까지 이어지는 그림자
    streak(ctx, f, p) {
      const x = f.x + (f.tx - f.x) * Math.min(1, p * 1.4), y = f.y + (f.ty - f.y) * Math.min(1, p * 1.4);
      blade(ctx, x, y - 10, f.tx, f.ty - 10, 9, '#3a2a68');
      blade(ctx, x, y - 10, f.tx, f.ty - 10, 3, '#b79bf2');
    }
  });

  // 영웅마다 스킬이 터지는 모습
  FT.SkillShow = {
    flame(r, e) {
      r.addFx('blast', 0.45, { x: e.x, y: e.y - 4, r: e.radius });
      r.addFx('meteor', 0.42, { x: e.x, y: e.y - 6 });
      r.sparks(26, e.x, e.y - 8, i => (i % 3 ? '#ff9a45' : '#fff0b0'));
      r.shake = 7;
    },
    ranger(r, e) {
      r.addFx('rain', 0.6, { x: e.x, y: e.y, r: e.radius });
      r.sparks(10, e.x, e.y - 6, '#a7e4ff');
      r.shake = 4;
    },
    paladin(r, e) {
      r.addFx('wave', 0.45, { x: e.x, y: e.y, r: e.radius, color: '#ffdf8c', ground: true });
      r.addFx('radiance', 0.6, { x: e.x, y: e.y + 4, r: e.radius });
      r.shake = 5;
    },
    assassin(r, e) {
      r.addFx('cuts', 0.42, { x: e.x, y: e.y, r: e.radius });
      r.shake = 4;
    }
  };
})();
