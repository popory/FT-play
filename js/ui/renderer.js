// 월드 그리기. 전투 상태는 읽기만 하고 바꾸지 않는다.
// 여기서는 화면 크기, 카메라, 그리는 순서를 맡는다. 무엇을 어떻게 그리는지는 renderer 폴더에 있다.
(function () {
  const VIEW_H = FT.CONFIG.viewHeight;
  FT.SQUAD_COLOR = { 1: '#63b3f5', 2: '#5fd6a2' };
  FT.ENEMY_COLOR = '#f0605a';

  FT.Renderer = class {
    constructor(canvas, minimap) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.mini = minimap;
      this.miniCtx = minimap.getContext('2d');
      this.debug = false;
      this.shaky = true; // 화면 흔들림 설정
      this.panelElements = [...document.querySelectorAll('#me, #goal, #map, #slot, #bottom')];
      this.panelObserver = new ResizeObserver(() => this.measurePanels());
      for (const el of this.panelElements) this.panelObserver.observe(el);
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    // 정수 배율로 그린 뒤 CSS로 화면에 맞춰 도트 크기를 고르게 유지한다.
    resize() {
      const w = Math.max(320, window.innerWidth), h = Math.max(240, window.innerHeight);
      this.k = FT.clamp(Math.ceil(h * (window.devicePixelRatio || 1) / VIEW_H), 1, 4);
      this.viewW = Math.round(VIEW_H * w / h);
      this.viewH = VIEW_H;
      this.canvas.width = this.viewW * this.k;
      this.canvas.height = this.viewH * this.k;
      this.measurePanels();
    }

    measurePanels() {
      this.panels = this.panelElements.map(el => el.getBoundingClientRect());
    }

    // deaths: 이어하기로 되살린 전투에서 이미 쓰러진 병사들
    setBattle(b, deaths = []) {
      this.b = b;
      this.terrain = FT.buildTerrain(b.map, b.def.roads, b.seed, b.def.mapKind);
      this.fx = [];
      this.corpses = deaths.map(e => this.corpse(e, 9));
      this.pings = [];
      this.dustT = 0;
      this.shake = 0;
      this.clock = 0;
      this.miniT = 0;
      this.cam = { x: b.controlled.x, y: b.controlled.y };
      const m = this.miniBase = FT.Sprites.canvas(this.mini.width, this.mini.height);
      m.getContext('2d').drawImage(this.terrain.ground, 0, 0, m.width, m.height);
    }

    // alpha: 고정 틱 사이 보간 비율, dt: 연출용 시간(일시정지면 0)
    draw(alpha, dt, realDt) {
      const b = this.b, ctx = this.ctx, k = this.k;
      this.clock += dt;
      const c = b.controlled;
      const cx = c.px + (c.x - c.px) * alpha, cy = c.py + (c.y - c.py) * alpha;
      const ease = 1 - Math.exp(-7 * realDt);
      this.cam.x += (cx - this.cam.x) * ease;
      this.cam.y += (cy - this.cam.y) * ease;
      const maxX = b.map.width - this.viewW, maxY = b.map.height - this.viewH;
      let x0 = maxX > 0 ? FT.clamp(this.cam.x - this.viewW / 2, 0, maxX) : maxX / 2;
      let y0 = maxY > 0 ? FT.clamp(this.cam.y - this.viewH / 2, 0, maxY) : maxY / 2;
      this.shake = Math.max(0, this.shake - dt * 18);
      this.dustT -= dt;
      if (dt && this.dustT <= 0 && Math.hypot(c.vx, c.vy) > 40) { this.dustT = c.roll ? 0.03 : 0.16; this.dust(c.x, c.y + 2); }
      if (this.shaky && this.shake > 0) { x0 += (Math.random() - 0.5) * this.shake; y0 += (Math.random() - 0.5) * this.shake; }
      x0 = Math.round(x0 * k) / k; y0 = Math.round(y0 * k) / k;
      this.view = { x: x0, y: y0 };

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#27351f';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.terrain.ground, 0, 0);
      this.drawRipples(ctx);
      this.drawZone(ctx);
      this.drawField(ctx);
      this.drawCorpses(ctx, dt);
      this.drawHoldSpots(ctx);
      this.drawTelegraphs(ctx);

      const seen = (x, y) => x > x0 - 40 && x < x0 + this.viewW + 40 && y > y0 - 20 && y < y0 + this.viewH + 84;
      const list = [];
      for (const u of b.units) {
        const x = u.px + (u.x - u.px) * alpha, y = u.py + (u.y - u.py) * alpha;
        if (u.hidden && u.team === 'enemy') continue;
        if (seen(x, y)) list.push({ u, x, y });
      }
      for (const o of list) this.drawFoot(ctx, o.u, o.x, o.y);
      for (const p of this.terrain.props) if (seen(p.x, p.y)) list.push({ prop: p, y: p.y });
      if (FT.GOALS[b.goal.kind].radius) list.push({ flag: b.goal, y: b.goal.y });
      list.sort((p, q) => p.y - q.y);
      for (const o of list) {
        if (o.flag) this.drawFlag(ctx, o.flag);
        else if (o.u) this.drawUnit(ctx, o.u, o.x, o.y);
        else {
          this.drawProp(ctx, o.prop);
          // 나무 뒤에 들어가도 조작하는 병사를 놓치지 않게 비쳐 보인다. 나무보다 앞에 선 병사는 그 위에 그려진다.
          if (!c.dead && this.covers(o.prop, cx, cy)) {
            ctx.globalAlpha = 0.45;
            this.drawUnit(ctx, c, cx, cy);
            ctx.globalAlpha = 1;
          }
        }
      }
      this.drawProjectiles(ctx, alpha);
      for (const o of list) {
        if (!o.u || o.u === c) continue;
        const top = o.y - 37 * (o.u.type.scale || 1);
        const overlap = Math.abs(o.x - cx) < 23 && top >= cy - 44 && top <= cy + 2;
        if (!overlap || o.u.type.boss || o.u.isHero) this.drawStatus(ctx, o.u, o.x, o.y);
      }
      this.drawFx(ctx, dt);
      if (!c.dead) this.drawStatus(ctx, c, cx, cy);
      this.drawPointer(ctx);
      if (this.debug) for (const o of list) if (o.u) this.drawDebug(ctx, o.u, o.x, o.y);

      this.miniT -= realDt;
      if (this.pings.length) {
        for (const p of this.pings) p.t += dt;
        this.pings = this.pings.filter(p => p.t < 3);
      }
      if (this.miniT <= 0) { this.miniT = this.pings.length ? 0.04 : 0.1; this.drawMinimap(); }
    }
  };
})();
