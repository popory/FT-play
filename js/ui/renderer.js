// 월드 그리기. 전투 상태는 읽기만 하고 바꾸지 않는다.
// 여기서는 화면 크기, 카메라, 그리는 순서를 맡는다. 무엇을 어떻게 그리는지는 renderer 폴더에 있다.
(function () {
  const VIEW_H = FT.CONFIG.viewHeight;
  FT.SQUAD_COLOR = { 1: '#63b3f5', 2: '#5fd6a2' };
  FT.ENEMY_COLOR = '#f0605a';

  // 화살 뒤의 짧은 잔상에 적은 겹화살촉, 아군은 깃, 서리는 눈송이를 얹는다.
  const trails = {};
  function arrowTrail(kind) {
    if (trails[kind]) return trails[kind];
    const enemy = kind === 'enemy', frost = kind === 'frost';
    const rows = enemy ? [
      '.##....##...', '#++#..#++#..', '.#++#..#++#.', '..#**#..#**#',
      '..#**#..#**#', '.#++#..#++#.', '#++#..#++#..', '.##....##...'
    ] : frost ? [
      '.....#......', '..#.#*#.#...', '.#*##*##*#..', '..#*****#...',
      '.#++***++#..', '..#*****#...', '.#*##*##*#..', '..#.#*#.#...', '.....#......'
    ] : [
      '...#####....', '...#***+#...', '....#++++#..', '.....#****#.',
      '....#++++#..', '...#***+#...', '...#####....'
    ];
    const img = FT.Sprites.canvas(12, rows.length), g = img.getContext('2d');
    const ink = { '#': enemy ? '#572f3b' : '#203956', '+': enemy ? '#f6836d' : '#68b5dc',
      '*': enemy ? '#ffdf9b' : frost ? '#ecffff' : '#b9e5f2' };
    rows.forEach((row, y) => [...row].forEach((dot, x) => {
      if (!ink[dot]) return;
      g.fillStyle = ink[dot];
      g.fillRect(x, y, 1, 1);
    }));
    return trails[kind] = img;
  }

  FT.Renderer = class {
    constructor(canvas, minimap) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.mini = minimap;
      this.miniCtx = minimap.getContext('2d');
      this.debug = false;
      this.shaky = true; // 화면 흔들림 설정
      this.full = false; // 숫자와 막대를 모두 보는 설정(renderer/focus.js)
      this.eye = null;   // 전장 위의 장면이 비추는 곳. 이때는 조작 캐릭터 대신 여기를 따라가고 병사들의 표시를 지운다
      this.panelElements = [...document.querySelectorAll('#me, #goal, #map, #slot, #bottom')];
      this.panelObserver = new ResizeObserver(() => this.measurePanels());
      for (const el of this.panelElements) this.panelObserver.observe(el);
      this.resize();
      window.addEventListener('resize', () => this.resize());
      // 휴대폰의 주소창이 나타나고 사라질 때는 resize가 늦거나 오지 않기도 한다.
      new ResizeObserver(() => { if (canvas.clientWidth && (canvas.clientWidth !== this.screenW || canvas.clientHeight !== this.screenH)) this.resize(); }).observe(canvas);
    }

    // 정수 배율로 그린 뒤 CSS로 화면에 맞춰 도트 크기를 고르게 유지한다.
    resize() {
      // 창이 아니라 캔버스가 실제로 차지한 크기로 정한다. 둘이 다르면 그림이 늘어나 병사가 정보창 뒤로 밀린다.
      this.measurePanels();
      const w = Math.max(320, this.screenW), h = Math.max(240, this.screenH);
      this.k = FT.clamp(Math.ceil(h * (window.devicePixelRatio || 1) / VIEW_H), 1, 4);
      this.viewW = Math.round(VIEW_H * w / h);
      this.viewH = VIEW_H;
      this.canvas.width = this.viewW * this.k;
      this.canvas.height = this.viewH * this.k;
    }

    // 화면의 한 점을 전장 좌표로 바꾼다. scale은 화면 1px에 해당하는 전장의 거리다.
    toField(x, y) {
      const box = this.canvas.getBoundingClientRect(), scale = this.viewH / box.height;
      return { x: this.view.x + (x - box.left) * this.viewW / box.width, y: this.view.y + (y - box.top) * scale, scale };
    }

    measurePanels() {
      this.screenW = this.canvas.clientWidth || window.innerWidth; this.screenH = this.canvas.clientHeight || window.innerHeight;
      this.panels = this.panelElements.map(el => el.getBoundingClientRect());
    }

    // 전장 끝에서만 시야를 더 열어 조작 병사의 머리 표식과 발밑을 지휘판 밖에 둔다.
    followEdge(x, y) {
      const h = this.viewH, scale = h / this.screenH;
      let top = 58, bottom = h - 18;
      for (let i = 0; i < this.panels.length; i++) {
        const box = this.panels[i];
        if (!box.width || !box.height) continue;
        // 정보창 옆으로 걸을 때 카메라 높이가 한 번에 튀지 않게 여유를 서서히 줄인다.
        const gap = Math.max(box.left * scale - x, x - box.right * scale, 0);
        const weight = FT.clamp((144 - gap) / 110, 0, 1);
        if (this.panelElements[i].id === 'bottom') {
          bottom = Math.min(bottom, h - 18 - ((this.screenH - box.top) * scale + 16) * weight);
        } else {
          top = Math.max(top, 58 + (box.bottom * scale + 16) * weight);
        }
      }
      // 가로로 눕힌 작은 창에서는 남은 공간 중앙에 병사와 표식을 함께 맞춘다.
      return top > bottom ? (top + bottom) / 2 : FT.clamp(y, top, bottom);
    }

    // 길과 강의 색만 남긴 성긴 도트로 전장 밖을 어둡게 구분한다.
    drawBorder(ctx, y) {
      const { width, height } = this.b.map;
      const upper = y < 0, edge = upper ? 0 : height;
      const depth = upper ? -y : y + this.viewH - height;
      if (depth <= 0) return;
      ctx.save();
      ctx.translate(0, 2 * edge);
      ctx.scale(1, -1);
      ctx.drawImage(this.miniBase, 0, 0, width, height);
      if (!upper) {
        ctx.translate(0, height);
        ctx.scale(1, -1);
      }
      ctx.fillStyle = '#14273bbd';
      ctx.fillRect(0, 0, width, depth);
      ctx.fillStyle = '#16212ceb';
      ctx.fillRect(0, 0, width, 4);
      ctx.fillStyle = '#e4cd887d';
      ctx.fillRect(0, 0, width, 1);
      ctx.restore();
    }

    // deaths: 이어하기로 되살린 전투에서 이미 쓰러진 병사들
    setBattle(b, deaths = []) {
      this.b = b;
      this.terrain = FT.buildTerrain(b.map, b.def.roads, b.seed, b.def.mapKind, b.def.boss);
      this.fx = [];
      this.corpses = deaths.filter(e => !e.unit.spirit).map(e => this.corpse(e, 9));
      this.pings = [];
      this.struck = new Map(); // 적이 마지막으로 맞은 전투 시각
      this.dustT = 0;
      this.shake = 0;
      this.clock = 0;
      this.miniT = 0;
      this.cam = { x: b.controlled.x, y: b.controlled.y };
      const m = this.miniBase = FT.Sprites.canvas(this.mini.width, this.mini.height);
      m.getContext('2d').drawImage(this.terrain.ground, 0, 0, m.width, m.height);
    }

    // alpha: 고정 틱 사이 보간 비율, dt: 연출용 시간(일시정지면 0), speed: 배속. 카메라도 그만큼 빨리 따라간다
    draw(alpha, dt, realDt, speed = 1) {
      const b = this.b, ctx = this.ctx;
      this.commandDt = realDt ?? dt;
      this.fastEffects = speed >= 3;
      dt = this.prepareFlare?.(dt) ?? dt;
      this.clock += dt;
      this.flareDt = Math.min(dt, this.commandDt * FT.CONFIG.flare.speedLimit);
      const c = this.eye || b.controlled;
      const cx = c.px + (c.x - c.px) * alpha, cy = c.py + (c.y - c.py) * alpha;
      const ease = 1 - Math.exp(-7 * realDt * speed);
      this.cam.x += (cx - this.cam.x) * ease;
      this.cam.y += (cy - this.cam.y) * ease;
      // 이번 장면의 실제 시야를 클릭·터치 변환과 미니맵도 함께 사용한다. 캔버스 자체는 늘리지 않는다.
      const shot = this.flareCamera?.(cx, cy);
      const k = this.k * (shot?.zoom ?? 1);
      this.viewW = this.canvas.width / k;
      this.viewH = this.canvas.height / k;
      const maxX = b.map.width - this.viewW, maxY = b.map.height - this.viewH;
      let x0 = maxX > 0 ? FT.clamp(this.cam.x + (shot?.dx ?? 0) - this.viewW / 2, 0, maxX) : maxX / 2;
      let y0 = maxY > 0 ? FT.clamp(this.cam.y + (shot?.dy ?? 0) - this.viewH / 2, 0, maxY) : maxY / 2;
      // 카메라가 늦더라도 조작 병사는 언제나 화면 안, 정보창 밖에 둔다. 먼 병사로 바꾸면 그 병사가 보이는 곳까지는 바로 옮기고 나머지는 천천히 따라간다.
      x0 = cx - FT.clamp(cx - x0, 24, this.viewW - 24);
      y0 = cy - this.followEdge(cx - x0, cy - y0);
      this.shake = Math.max(0, this.shake - dt * 18);
      this.dustT -= dt;
      if (dt && this.dustT <= 0 && Math.hypot(c.vx, c.vy) > 40) { this.dustT = c.roll ? 0.03 : 0.16; this.dust(c.x, c.y + 2); }
      if (this.shaky && this.shake > 0 && dt > 0 && !this.calm) { x0 += (Math.random() - 0.5) * this.shake; y0 += (Math.random() - 0.5) * this.shake; }
      x0 = Math.round(x0 * k) / k; y0 = Math.round(y0 * k) / k;
      this.view = { x: x0, y: y0 };

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#27351f';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
      ctx.imageSmoothingEnabled = false;
      this.drawBorder(ctx, y0);
      ctx.drawImage(this.terrain.ground, 0, 0);
      this.drawRipples(ctx);
      this.drawZone(ctx);
      this.drawCover(ctx, alpha);
      this.drawField(ctx);
      this.drawCurrent(ctx);
      this.drawBallistas(ctx);
      this.drawBeacons(ctx);
      this.drawCorpses(ctx, dt);
      this.drawHoldSpots(ctx);
      this.drawBlueWaves(ctx, dt);
      this.drawStandards(ctx);
      this.drawJobField(ctx);
      this.drawTraps(ctx);
      this.drawTelegraphs(ctx);
      this.drawKegs(ctx);
      this.drawWalk(ctx, alpha);

      const seen = (x, y) => x > x0 - 40 && x < x0 + this.viewW + 40 && y > y0 - 20 && y < y0 + this.viewH + 84;
      const list = [];
      for (const u of b.units) {
        const x = u.px + (u.x - u.px) * alpha, y = u.py + (u.y - u.py) * alpha;
        if (u.hidden && u.team === 'enemy') continue;
        if (seen(x, y)) list.push({ u, x, y });
      }
      for (const o of list) if (!o.u.adrift) this.drawFoot(ctx, o.u, o.x, o.y);
      this.drawDownhill(ctx, list);
      for (const p of this.terrain.props) if (seen(p.x, p.y)) list.push({ prop: p, y: p.y });
      if (FT.GOALS[b.goal.kind].radius) list.push({ flag: b.goal, y: b.goal.y });
      list.sort((p, q) => p.y - q.y);
      // 앞에 그려진 병사와 지형에 가려진 부분만 한 번 비쳐 보인다.
      let lead = -1;
      for (let i = 0; i < list.length; i++) {
        const o = list[i];
        this.drawObject(ctx, o);
        if (o.u === c) lead = i;
      }
      if (lead >= 0 && !c.dead) this.revealLead(ctx, list, lead);
      if (b.def.mapKind === 'forest' && b.traps.length) this.revealSnares(ctx, list);
      if (b.def.mapKind === 'canyon' || b.def.mapKind === 'forest') this.drawPointLabels(ctx);
      this.drawArrowTrails(ctx, alpha);
      this.drawProjectiles(ctx, alpha);
      this.drawBolts(ctx);
      this.drawBirds(ctx, alpha);
      this.drawFuses(ctx, alpha);
      this.drawFog(ctx, dt);
      this.drawWeather(ctx);
      this.drawGlints?.(ctx);
      const urgent = [];
      for (const o of list) {
        if (o.u?.isHero) this.drawCounter(ctx, o.u, o.x, o.y);
        if (!o.u || o.u === c || this.eye) continue;
        const top = o.y - 37 * (o.u.type.scale || 1);
        const overlap = Math.abs(o.x - cx) < 23 && top >= cy - 44 && top <= cy + 2;
        if (o.u.team === 'ally' && o.u.hp > 0 && o.u.hp <= o.u.type.hp * FT.CONFIG.cues.critical) {
          urgent.push(o);
        } else if (!overlap || o.u.type.boss || o.u.isHero) this.drawStatus(ctx, o.u, o.x, o.y);
      }
      this.drawFx(ctx, dt, cx, cy);
      // 위급한 아군 체력은 숫자 위에, 조작 캐릭터는 그보다 위에 둔다.
      for (const o of urgent) this.drawStatus(ctx, o.u, o.x, o.y);
      this.drawDangerRims(ctx);
      if (!c.dead) this.drawStatus(ctx, c, cx, cy);
      if (!this.eye) { this.drawPointer(ctx); this.drawEdgeCues?.(ctx); }
      if (this.debug) for (const o of list) if (o.u) this.drawDebug(ctx, o.u, o.x, o.y);

      this.miniT -= realDt;
      if (this.pings.length) {
        for (const p of this.pings) p.t += dt;
        this.pings = this.pings.filter(p => p.t < 3);
      }
      if (this.miniT <= 0) { this.miniT = this.pings.length ? 0.04 : 0.1; this.drawMinimap(); }
    }
  };

  FT.extend(FT.Renderer, class {
    // 영웅 발밑의 푸른 빛을 따라 반격이 남은 시간을 다섯 칸으로 표시한다.
    drawCounter(ctx, u, x, y) {
      const left = u.counterUntil - this.b.time;
      if (u.dead || !(left > 0)) return;
      const lit = Math.ceil(5 * left / u.type.roll.window);
      const cx = Math.round(x), cy = Math.round(y) + 12;
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const dx = i - 2, px = cx + dx * 5, py = cy - Math.abs(dx);
        ctx.fillStyle = '#19243b';
        ctx.fillRect(px - 3, py - 2, 6, 5);
        ctx.fillStyle = i < lit ? '#70d7ef' : '#475871';
        ctx.fillRect(px - 2, py - 1, 4, 3);
        if (i < lit) {
          ctx.fillStyle = '#e0fcff';
          ctx.fillRect(px - 1, py - 1, 2, 1);
        }
      }
      ctx.restore();
    }

    // 본체와 같은 보간 위치에서 회전하되 화살과 상태 표시보다 먼저 그린다.
    drawArrowTrails(ctx, alpha) {
      for (const p of this.b.projectiles) {
        if (p.blast || p.shot === 'soul') continue;
        const x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha - 8;
        const img = arrowTrail(p.team === 'enemy' ? 'enemy' : p.frost ? 'frost' : 'ally');
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.angle);
        ctx.drawImage(img, -22, -Math.floor(img.height / 2));
        ctx.restore();
      }
    }

    drawObject(ctx, o) {
      if (o.flag) this.drawFlag(ctx, o.flag);
      else if (o.u?.adrift) this.drawAdrift(ctx, o.u, o.x, o.y);
      else if (o.u) this.drawUnit(ctx, o.u, o.x, o.y);
      else this.drawProp(ctx, o.prop);
    }

    revealLead(ctx, list, index) {
      const lead = list[index], k = this.k;
      // 실제 화면과 같은 픽셀 격자로 몸과 무기 주변만 잘라 쓴다.
      const size = 96; // 창을 위로 찌른 끝까지 여유를 둔다.
      const left = Math.round(lead.x * k) / k - size / 2;
      const top = Math.round(lead.y * k) / k - size / 2 - 12;
      let mask;
      for (let i = index + 1; i < list.length; i++) {
        const o = list[i];
        if (o.u) {
          const scale = o.u.type.scale || 1;
          if (o.y - lead.y > FT.Sprites.drawSize * scale || Math.abs(o.x - lead.x) > FT.Sprites.footX * (scale + 1)) continue;
        } else if (o.flag) {
          if (o.y - lead.y > size || Math.abs(o.flag.x - lead.x) > size / 2) continue;
        } else if (!this.covers(o.prop, lead.x, lead.y)) continue;
        if (!mask) mask = this.localLayer('coverMask', size, left, top);
        this.drawObject(mask, o);
      }
      if (!mask) return;
      const body = this.localLayer('leadLayer', size, left, top);
      this.drawObject(body, lead);
      // 여러 물체가 겹쳐도 투명도가 누적되지 않도록 합친 모양으로 한 번만 자른다.
      mask.setTransform(1, 0, 0, 1, 0, 0);
      mask.globalCompositeOperation = 'source-in';
      mask.drawImage(body.canvas, 0, 0);
      mask.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.globalAlpha = 0.68;
      ctx.drawImage(mask.canvas, left, top, size, size);
      ctx.restore();
    }

    localLayer(key, size, left, top) {
      const k = this.k, pixels = size * k;
      if (this[key]?.canvas.width !== pixels) {
        this[key] = FT.Sprites.canvas(pixels, pixels).getContext('2d');
      }
      const g = this[key];
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, size, size);
      g.translate(-left, -top);
      g.imageSmoothingEnabled = false;
      return g;
    }
  });
})();
