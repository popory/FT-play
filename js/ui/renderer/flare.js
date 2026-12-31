// 검기와 잔광은 전투와 별도로 그린다. 작은 도트 원화를 돌려 쓰고 보스 예고와 병사는 그 위에 남긴다.
(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const settings = FT.CONFIG.flare;
  const tau = 2 * Math.PI, { sin, cos, round } = Math;
  const colors = {
    hero: ['#21577b', '#28b9cc', '#86fbf3', '#ffffef'],
    flame: ['#8d3541', '#ff6336', '#ffbc42', '#fffcc1'],
    ranger: ['#3752a1', '#609bff', '#96ebff', '#ffffff'],
    paladin: ['#ae6129', '#efab34', '#ffe77c', '#ffffeb'],
    assassin: ['#3a246b', '#9551d5', '#ec9eff', '#fff0ff']
  };
  const gold = colors.paladin, blue = colors.hero;
  const frames = new Map();

  function glow(g, x, y, r, c) {
    const halo = g.createRadialGradient(x, y, 0, x, y, r);
    halo.addColorStop(0, c[2] + 'bb');
    halo.addColorStop(0.5, c[1] + '68');
    halo.addColorStop(1, c[1] + '00');
    g.fillStyle = halo;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }

  // 가운데를 밝게 찍고 끝을 한 칸씩 줄인 별빛
  function star(g, x, y, size, c) {
    const s = round(size);
    if (s < 1) return;
    if (s < 2) {
      g.fillStyle = c[3];
      g.fillRect(round(x), round(y), 2, 2);
      return;
    }
    x = round(x); y = round(y);
    g.fillStyle = c[1];
    g.fillRect(x - s, y - 1, s * 2 + 1, 3);
    g.fillRect(x - 1, y - s - 1, 3, s * 2 + 3);
    g.fillStyle = c[2];
    g.fillRect(x - 2, y - 2, 5, 5);
    g.fillStyle = c[3];
    g.fillRect(x - s, y, 2 * s + 1, 1);
    g.fillRect(x, y - s - 1, 1, 2 * s + 3);
    g.fillRect(x - 1, y - 1, 3, 3);
  }

  // 두 면의 색이 다른 결정. 긴 쪽이 진행 방향이다.
  function shard(g, x, y, a, len, w, c) {
    const dx = cos(a), dy = sin(a);
    for (const side of [-1, 1]) {
      g.fillStyle = side < 0 ? c[1] : c[3];
      g.beginPath();
      g.moveTo(round(x - dx * len * 0.32), round(y - dy * len * 0.32));
      g.lineTo(round(x - dy * w * side), round(y + dx * w * side));
      g.lineTo(round(x + dx * len), round(y + dy * len));
      g.fill();
    }
  }

  // 긴 꼬리에서 검 끝까지 점점 두꺼워지는 초승달. 겹친 날마다 밝기와 폭이 다르다.
  function crescent(g, a, length, r, width, c) {
    const n = Math.ceil(Math.abs(length) * r);
    for (let k = 0; k < 4; k++) {
      g.fillStyle = c[k];
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        const t = i / n, angle = a - length * (1 - t);
        g.lineTo(round(cos(angle) * (r - k * 0.6)), round(sin(angle) * (r - k * 0.6)));
      }
      for (let i = n; i >= 0; i--) {
        const t = i / n, angle = a - length * (1 - t);
        const d = r - k * 0.6 - width * (1 - k * 0.24) * sin(Math.PI * t ** 2);
        g.lineTo(round(cos(angle) * d), round(sin(angle) * d));
      }
      g.fill();
    }
  }

  function skill(g, id, p, c) {
    const out = 1 - (1 - p) ** 3, pulse = sin(Math.PI * p);
    glow(g, 0, 0, 87, c);
    // 처음에 터지는 빛은 바깥으로 밀려나고 중간부터는 긴 파편만 남는다.
    if (p < 0.5) {
      const shock = 1 - p * 2;
      g.globalAlpha = shock;
      for (let i = 0; i < 14; i++) {
        const a = i * tau / 14 + 0.15 * sin(i * 4);
        const d = (34 + 36 * out) * (i % 2 ? 0.72 : 1);
        shard(g, cos(a) * d, sin(a) * d, a, 30 * shock, 3, c);
      }
      g.globalAlpha = 1;
    }
    if (id === 'hero' || id === 'assassin') {
      const shadow = id === 'assassin';
      const n = shadow ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const a = i * tau / n + (shadow ? -1 : 1) * (0.3 + 5.5 * out);
        const d = 48 + out * 22;
        const accent = shadow ? c : gold;
        const arc = shadow ? -1.85 : 2.95;
        glow(g, cos(a) * d * 0.8, sin(a) * d * 0.8, 27, c);
        crescent(g, a, arc, d, 21 - 10 * p, c);
        crescent(g, a + 0.18, arc * 0.77, d - 17, 6, accent);
        star(g, cos(a) * d, sin(a) * d, 6 * (1 - p), accent);
      }
    } else {
      // 얼음 기둥은 지면에서 솟고 불씨는 위로 흩어진다. 성광은 네 방향의 금빛 별로 갈라진다.
      const ice = id === 'ranger', fire = id === 'flame';
      const n = ice ? 12 : fire ? 15 : 8;
      for (let i = 0; i < n; i++) {
        const a = tau * i / n, d = 47 + 7 * sin(i * 8);
        const x = cos(a) * d, y = sin(a) * d;
        const h = (12 + (i % 3) * 8) * sin(Math.PI * Math.min(1, p * 1.2 + (i % 3) * 0.08));
        if (ice) {
          shard(g, x, y, -1.57 + cos(a) * 0.6, h + 4, 5, c);
          shard(g, x + 5, y + 3, -1.1, h * 0.65, 3, c);
        } else if (fire) {
          const rise = y - 30 * out, drift = x * (0.6 + 0.7 * out);
          glow(g, drift, rise, 18, c);
          shard(g, drift, rise, -1.57 + x / 130, h, 4, c);
        } else {
          glow(g, x, y, 21, c);
          shard(g, x, y, a, 18, 4, c);
          star(g, x, y, (i % 2 ? 5 : 9) * pulse, c);
        }
      }
    }
    // 잔광은 사거리 바깥에 또 다른 원을 만들지 않고 낱개로 흩어진다.
    for (let i = 0; i < 30; i++) {
      const a = i * 2.39996 + p * (i % 2 ? 0.35 : -0.2);
      const d = 24 + (46 + 28 * (i % 7) / 6) * out;
      const x = cos(a) * d, y = sin(a) * d - (id === 'flame' ? p * 27 : 0);
      if (i % 5 === 0) star(g, x, y, 4 * sin(Math.PI * (p + i % 3 * 0.08)), c);
      else shard(g, x, y, a + 0.45, (5 + i % 6) * (1 - p), 1.7, i % 3 ? c : gold);
    }
  }

  function accent(g, id, p) {
    const out = 1 - (1 - p) ** 3;
    if (id === 'slash' || id === 'thrust') {
      const a = -0.85 + 1.9 * out;
      glow(g, id === 'thrust' ? 42 : cos(a) * 38, id === 'thrust' ? 0 : sin(a) * 38, 19, blue);
      if (id === 'thrust') {
        for (const s of [-1, 1]) shard(g, 24 + 16 * out, s * 3, 0, 27 * (1 - p), 2, blue);
      } else {
        crescent(g, a, 1.85, 44, 14, blue);
        crescent(g, a - 0.12, 1.3, 33, 5, gold);
      }
      return;
    }
    const hit = id === 'hit', dodge = id === 'dodge', c = dodge ? blue : gold;
    const r = hit ? 31 : 50;
    glow(g, 0, 0, r, c);
    if (id === 'counter' || hit) {
      const reach = (hit ? 24 : 52) * (1 - p);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 - 0.28;
        shard(g, cos(a) * r * 0.38, sin(a) * r * 0.38, a, reach, hit ? 2 : 5, c);
      }
    }
    if (dodge) {
      for (let i = 0; i < 3; i++) crescent(g, tau * i / 3 + out * 2, 1.8, 22 + out * 23, 6, c);
    }
    const count = hit ? 7 : 12;
    for (let i = 0; i < count; i++) {
      const a = i * tau / count + 0.34;
      const d = (i % 2 ? 0.57 : 0.84) * r * out;
      const x = cos(a) * d, y = sin(a) * d;
      if (dodge || (!hit && i % 3 === 0)) star(g, x, y, (i % 2 ? 3 : 5) * (1 - p), c);
      else shard(g, x, y, a, r * (0.65 - 0.5 * p), hit ? 2 : 3, c);
    }
  }

  // 가장 강한 한 곳으로만 시선을 모은다. 화면 가장자리에서 시작하는 선은 공격 판정과 무관하다.
  function spotlight(ctx, f, p, view, w, h, fast) {
    const finale = f.id === 'finish', counter = f.id === 'counter';
    const c = f.palette || colors[f.id] || gold;
    const x = round(f.x - view.x), y = round(f.y - view.y);
    if (x < 0 || y < 0 || x > w || y > h) return;
    const power = (1 - p ** 2) ** 2 * (finale || f.empowered ? 1 : counter ? 0.59 : 0.87) * (finale ? 1 : fast ? 0.42 : 0.74);
    ctx.save();
    ctx.translate(f.x, f.y);
    const shade = ctx.createRadialGradient(0, 0, 15, 0, 0, Math.min(w, h) * 0.83);
    shade.addColorStop(0, c[3] + 'cc');
    shade.addColorStop(0.17, c[1] + 'a0');
    shade.addColorStop(0.45, c[0] + 'b8');
    shade.addColorStop(1, '#120f29e2');
    ctx.globalAlpha = power;
    ctx.fillStyle = shade;
    ctx.fillRect(-x - 1, -y - 1, w + 2, h + 2);
    const n = finale ? 48 : 32;
    for (let i = 0; i < n; i++) {
      const a = (i + sin(i * 17) * 0.33) * tau / n;
      const dx = cos(a), dy = sin(a);
      const edge = Math.min((dx > 0 ? w - x : -x) / dx, (dy > 0 ? h - y : -y) / dy);
      if (edge < 112) continue;
      const from = Math.max(75, edge * (0.19 + 0.34 * (i % 5) / 5 + 0.65 * p));
      if (from >= edge) continue;
      const width = (i % 3 === 1 ? 3.6 : 1.4) * (1 - p);
      ctx.fillStyle = i % 3 ? c[3] : c[2];
      ctx.globalAlpha = power * (i % 4 ? 0.62 : 0.98);
      ctx.beginPath();
      ctx.moveTo(dx * from, dy * from);
      ctx.lineTo(dx * (edge + 8) + dy * width, dy * (edge + 8) - dx * width);
      ctx.lineTo(dx * (edge + 8) - dy * width, dy * (edge + 8) + dx * width);
      ctx.fill();
    }
    ctx.restore();
  }

  // 보스가 쓰러진 자리에 솟는 빛기둥과 바깥으로 퍼지는 불꽃
  function finish(g, p) {
    const wave = 1 - (1 - p) ** 3;
    glow(g, 0, 0, 90, gold);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 9;
      const h = (175 - Math.abs(x) * 4) * (1 - p * p);
      const w = (i === 2 ? 14 : 4) * (1 - p);
      const ray = g.createLinearGradient(0, 0, 0, -h);
      ray.addColorStop(0, gold[3]);
      ray.addColorStop(0.5, gold[2] + 'ac');
      ray.addColorStop(1, gold[1] + '00');
      g.fillStyle = ray;
      g.fillRect(round(x - w), -round(h), round(2 * w), round(h));
    }
    for (let i = 0; i < 38; i++) {
      const a = i * 2.39996, d = (45 + (i % 7) * 10) * wave;
      const x = cos(a) * d, y = sin(a) * d - 29 * sin(p * Math.PI);
      if (i % 4 === 0) star(g, x, y, 7 * (1 - p), gold);
      else shard(g, x, y, a, 29 * (1 - p), 3, i % 3 ? gold : colors.flame);
    }
  }

  // 각 그림은 한 번만 만들고 실제 공격 반경과 방향에 맞춰 그린다.
  function frame(id, i) {
    const key = id + i;
    if (frames.has(key)) return frames.get(key);
    const mid = id === 'finish' ? 180 : colors[id] ? 104 : id === 'hit' ? 34 : 64;
    const img = FT.Sprites.canvas(mid * 2, mid * 2), g = img.getContext('2d');
    g.translate(mid, mid);
    const p = (i + 0.5) / settings.frames;
    if (id === 'finish') finish(g, p);
    else if (colors[id]) skill(g, id, p, colors[id]);
    else accent(g, id, p);
    frames.set(key, img);
    return img;
  }

  FT.extend(FT.DrawFx, {
    flare(ctx, f, p) {
      if (still.matches) return;
      const img = frame(f.id, Math.floor(p * settings.frames));
      ctx.save();
      ctx.translate(round(f.x), round(f.y));
      if (f.angle) ctx.rotate(f.angle);
      if (f.echo) ctx.scale(-1, 1);
      if (colors[f.id] || f.id === 'finish') FT.DrawFx.skillLight(ctx, f, p, colors[f.id] || gold);
      const size = round(img.width * f.scale / 2);
      ctx.drawImage(img, -size, -size, size * 2, size * 2);
      ctx.restore();
    }
  });

  FT.extend(FT.Renderer, class {
    // 칼끝이 닿은 순간에만 몸 위로 짧게 번지는 빛. 이름표와 체력 막대는 나중에 그린다.
    drawGlints(ctx) {
      if (still.matches) return;
      for (const f of this.fx) {
        if (f.kind !== 'flare' || !['hit', 'counter', 'finish'].includes(f.id)) continue;
        const p = (f.t + this.flareDt) / (f.dur * settings.glint);
        if (p >= 1) continue;
        const size = f.id === 'hit' ? 1 : f.id === 'counter' ? 1.6 : 2.6;
        const reach = (1 - p * p) * size;
        const a = (f.angle || 0) - 0.27;
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.97;
        ctx.translate(round(f.x), round(f.y));
        for (let i = 0; i < 4; i++) {
          const dir = a + i * tau / 4;
          shard(ctx, 0, 0, dir, (i % 2 ? 14 : 31) * reach, 3 * reach, gold);
        }
        star(ctx, 0, 0, 7 * reach, gold);
        ctx.restore();
      }
    }

    // 일반 시전과 실제 두 번째 타격은 방향을 달리한다. 잔광이 겹쳐도 카메라는 한 번만 움직인다.
    skillFlare(e) {
      if (still.matches || !colors[e.hero]) return;
      const trained = this.b.hero.member?.gear?.skill > 0;
      const empowered = trained || this.b.skills.length > 0;
      const twice = this.b.skills.includes('twice');
      const echo = twice && this.fx.some(f => f.kind === 'flare' && f.id === e.hero && !f.echo);
      this.addFx('flare', empowered ? settings.empowered : settings.skill, {
        id: e.hero, x: e.x, y: e.y, scale: e.radius / 72, empowered, twice, echo
      });
    }

    // 보스 처치 직후에만 연출 시계를 더 늦춘다. 전투 계산과 결과 화면으로 넘어가는 시간은 그대로다.
    prepareFlare(dt) {
      this.calm = still.matches;
      this.focusFx = null;
      if (this.calm || this.eye) return dt;
      for (const f of this.fx) {
        // 스페셜의 긴 궤적은 양 끝 사이를 비춘다. 보스 처치만 이 초점보다 우선한다.
        if (f.kind === 'special') {
          const line = FT.SPECIALS[f.id].shape === 'line';
          this.focusFx = {
            id: 'special', t: f.t, dur: f.dur, palette: FT.specialPalette(f.id), empowered: true,
            x: line ? (f.x + f.tx) / 2 : f.tx, y: line ? (f.y + f.ty) / 2 : f.ty
          };
          continue;
        }
        if (f.kind !== 'flare' || f.echo) continue;
        if (f.id === 'finish') {
          this.focusFx = f;
          if (this.b.status === 'won' && f.t < settings.finishHold) return Math.min(dt, this.commandDt * settings.finishRate);
          break;
        }
        if (this.focusFx?.id !== 'special' && (colors[f.id] || (f.id === 'counter' && !this.focusFx))) this.focusFx = f;
      }
      return dt;
    }

    // 새 시야의 중심은 조작 병사와 타격점 사이에 둔다. 보스의 공격이 시작되면 피할 공간을 우선한다.
    flareCamera(cx, cy) {
      const f = this.focusFx;
      if (!f || !this.shaky || this.b.targets.some(u => !u.dead && u.type.boss && u.cast)) return;
      const w = this.canvas.width / this.k, h = this.canvas.height / this.k;
      if (Math.abs(f.x - cx) > w / 2 || Math.abs(f.y - cy) > h / 2) return;
      const t = (f.t + this.flareDt) / f.dur;
      const smooth = v => v * v * (3 - 2 * v);
      const approach = smooth(Math.min(1, t / (f.id === 'finish' ? 0.11 : 0.19)));
      const release = smooth(FT.clamp((1 - t) / 0.69, 0, 1));
      const k = settings.zoom;
      const amount = f.empowered ? k.empowered : colors[f.id] ? k.skill : k[f.id];
      const gain = amount * approach * release * (w < h ? k.narrow : 1);
      return { zoom: 1 + gain, dx: (f.x - cx) * gain * 2, dy: (f.y - cy) * gain * 2 };
    }

    drawSpotlight(ctx) {
      const f = this.focusFx;
      if (!f) return;
      const p = (f.t + this.flareDt) / (f.dur * settings.focus);
      if (p < 1) spotlight(ctx, f, p, this.view, this.viewW, this.viewH, this.fastEffects);
    }

    flare(id, x, y, scale = 1, angle = 0) {
      if (still.matches) return;
      const dur = colors[id] ? settings.skill : settings[id];
      if (!dur) return;
      if (id === 'hit') {
        let count = 0;
        for (const f of this.fx) {
          if (f.kind !== 'flare' || f.id !== id) continue;
          if (++count >= settings.maxHits || Math.hypot(f.x - x, f.y - y) < settings.spacing) return;
        }
      }
      this.addFx('flare', dur, { id, x, y, scale, angle });
    }
  });
})();
