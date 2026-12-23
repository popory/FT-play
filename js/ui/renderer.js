// 월드 그리기. 전투 상태는 읽기만 하고 바꾸지 않는다.
(function () {
  const VIEW_H = FT.CONFIG.viewHeight;
  const SQUAD_COLOR = FT.SQUAD_COLOR = { 1: '#63b3f5', 2: '#5fd6a2' };
  const ENEMY_COLOR = '#f0605a';
  const FONT = '"Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

  const corpse = e => ({ x: e.x, y: e.y, typeId: e.unit.typeId, scale: e.unit.type.scale || 1, flip: Math.cos(e.unit.facing) < 0, team: e.unit.team, t: 0 });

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
      this.corpses = deaths.map(e => ({ ...corpse(e), t: 9 }));
      this.pings = [];
      this.dustT = 0;
      this.shake = 0;
      this.clock = 0;
      this.miniT = 0;
      this.cam = { x: b.controlled.x, y: b.controlled.y };
      const m = this.miniBase = FT.Sprites.canvas(this.mini.width, this.mini.height);
      m.getContext('2d').drawImage(this.terrain.ground, 0, 0, m.width, m.height);
    }

    consume(events) {
      for (const e of events) {
        if (e.type === 'hit') {
          this.fx.push({ kind: 'num', x: e.x + (Math.random() - 0.5) * 12, y: e.y - 34, text: String(e.amount), t: 0, dur: 0.75, flank: e.flank, team: e.team });
          for (let i = 0; i < (e.mine || e.flank ? 7 : 4); i++) this.spark(e.x, e.y - 8, e.team === 'ally' ? '#ff9b8a' : '#ffe08a');
          if (e.mine || e.flank) this.fx.push({ kind: 'impact', x: e.x, y: e.y - 9, r: e.flank ? 13 : 10, spin: Math.random() * 3, t: 0, dur: 0.12 });
          if (e.controlled) this.shake = Math.max(this.shake, 3);
        } else if (e.type === 'slash') this.fx.push({ kind: 'slash', x: e.x, y: e.y - 6, angle: e.angle, r: e.range + (e.wide ? 10 : 4), t: 0, dur: e.wide ? 0.18 : 0.14, team: e.team, thrust: e.thrust, wide: e.wide });
        else if (e.type === 'roll') for (let i = 0; i < 7; i++) this.dust(e.x, e.y + 2);
        else if (e.type === 'dodge') {
          this.fx.push({ kind: 'shout', unit: e.unit, text: '회피!', t: 0, dur: 0.8 });
          this.fx.push({ kind: 'wave', x: e.x, y: e.y, r: 46, color: '#9fe3ff', t: 0, dur: 0.35 });
        } else if (e.type === 'counter') {
          this.fx.push({ kind: 'impact', x: e.x, y: e.y - 9, r: 22, spin: Math.random() * 3, t: 0, dur: 0.18 });
          for (let i = 0; i < 12; i++) this.spark(e.x, e.y - 8, i % 2 ? '#ffffff' : '#ffd95a');
          this.shake = Math.max(this.shake, 6);
        }
        else if (e.type === 'slam') {
          this.fx.push({ kind: 'spin', x: e.x, y: e.y, r: e.radius, t: 0, dur: 0.45 });
          for (let i = 0; i < 40; i++) this.spark(e.x + (Math.random() - 0.5) * e.radius * 1.6, e.y + (Math.random() - 0.5) * e.radius * 1.6, '#c9b57a');
          this.shake = 10;
        } else if (e.type === 'crash') {
          for (let i = 0; i < 24; i++) this.spark(e.x, e.y - 8, '#b8bcc2');
          this.fx.push({ kind: 'shout', unit: e.unit, text: '쿵!', t: 0, dur: 1 });
          this.shake = 8;
        }
        else if (e.type === 'heal') this.fx.push({ kind: 'num', x: e.x, y: e.y - 31, text: `+${e.amount}`, t: 0, dur: 0.9, color: '#9dff8a' });
        else if (e.type === 'blast') {
          this.fx.push({ kind: 'blast', x: e.x, y: e.y - 4, r: e.radius, t: 0, dur: 0.32 });
          for (let i = 0; i < 9; i++) this.spark(e.x, e.y - 6, i % 2 ? '#ffb347' : '#ff7a3d');
        }
        else if (e.type === 'spin') { this.fx.push({ kind: 'spin', x: e.x, y: e.y - 4, r: e.radius, t: 0, dur: 0.35 }); this.shake = 5; }
        else if (e.type === 'death') {
          this.corpses.push(corpse(e));
          for (let i = 0; i < (e.unit.type.scale ? 34 : 9); i++) this.spark(e.x, e.y - 8, e.unit.type.scale && i % 2 ? '#ffd95a' : '#e8e2d2');
          for (let i = 0; i < 4; i++) this.dust(e.x, e.y);
          if (e.unit.type.boss) this.shake = 12;
          if (e.unit.summoned) this.fx.push({ kind: 'shout', unit: e.unit, text: '지원병 쓰러짐', t: 0, dur: 1.3 });
          else if (e.unit.team === 'ally') this.fx.push({ kind: 'shout', unit: e.unit, text: `${e.unit.name} 전사`, t: 0, dur: 2, bad: true });
        } else if (e.type === 'shout') this.fx.push({ kind: 'shout', unit: e.unit, text: e.text, t: 0, dur: 1.3 });
        else if (e.type === 'rally') {
          // 부대 전체가 한꺼번에 기세를 얻으면 글자가 겹쳐 싸움을 가리므로, 가까이에서 이미 외쳤으면 불꽃만 낸다.
          if (!this.fx.some(f => f.rally && FT.dist(f.unit, e.unit) < 90)) this.fx.push({ kind: 'shout', rally: true, unit: e.unit, text: '기세!', t: 0, dur: 1.1 });
          for (let i = 0; i < 6; i++) this.spark(e.unit.x, e.unit.y - 6, '#ffb347');
        }
        else if (e.type === 'control') this.fx.push({ kind: 'ping', unit: e.unit, t: 0, dur: 0.45 });
        else if (e.type === 'order') this.showOrder(e.target ? [e.target] : [1, 2], e.name);
        else if (e.type === 'rotate') { this.showOrder([e.out], 'retreat'); if (e.swapped) this.showOrder([e.next], 'charge'); }
        else if (e.type === 'summon') { // 빛줄기와 함께 나타난다
          for (const u of e.units) {
            this.fx.push({ kind: 'beam', unit: u, t: 0, dur: 0.6 });
            for (let i = 0; i < 12; i++) this.spark(u.x, u.y - 8, i % 3 ? '#ffd95a' : '#ffffff');
            for (let i = 0; i < 3; i++) this.dust(u.x, u.y);
          }
          this.fx.push({ kind: 'shout', unit: e.units[0], text: e.count === 3 ? '모두 왔다!' : '도우러 왔다!', t: 0, dur: 1.4 });
          if (e.count === 3) this.fx.push({ kind: 'wave', x: e.units[0].x, y: e.units[0].y, r: 150, color: '#ffd95a', t: 0, dur: 0.6 });
        }
        else if (e.type === 'leave') {
          this.fx.push({ kind: 'beam', unit: e.unit, t: 0, dur: 0.5 });
          if (!this.fx.some(f => f.leave && FT.dist(f.unit, e.unit) < 120)) this.fx.push({ kind: 'shout', leave: true, unit: e.unit, text: '이만 돌아간다!', t: 0, dur: 1.3 });
        }
        else if (e.type === 'arrive') this.pings.push({ x: e.x, y: e.y, t: 0 });
        else if (e.type === 'end' && e.status === 'won') {
          FT.shuffle(Math.random, this.b.livingAllies()).slice(0, 3).forEach((u, i) => this.fx.push({ kind: 'shout', unit: u, text: ['이겼다!', '해냈어!', '만세!'][i], t: 0, dur: 2.2 }));
        }
      }
    }

    // 명령이 퍼져 나가는 고리와, 명령을 받은 병사 머리 위의 표시
    showOrder(squads, name) {
      const c = this.b.controlled, color = squads.length > 1 ? '#ffd95a' : SQUAD_COLOR[squads[0]];
      this.fx.push({ kind: 'wave', x: c.x, y: c.y, r: 190, color, t: 0, dur: 0.5 });
      for (const u of this.b.allies) {
        if (!u.dead && u !== c && squads.includes(u.squad)) this.fx.push({ kind: 'mark', unit: u, dir: name === 'retreat' ? 1 : -1, still: name === 'hold', color: SQUAD_COLOR[u.squad], t: 0, dur: 0.6 });
      }
    }

    dust(x, y) {
      this.fx.push({ kind: 'dust', x: x + (Math.random() - 0.5) * 12, y: y + (Math.random() - 0.5) * 5, r: 2 + Math.random() * 2, t: 0, dur: 0.45 });
    }

    spark(x, y, color) {
      const a = Math.random() * Math.PI * 2, s = 30 + Math.random() * 70;
      this.fx.push({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, color, t: 0, dur: 0.3 + Math.random() * 0.2 });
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
      this.drawCorpses(ctx, dt);
      this.drawHoldSpots(ctx);
      this.drawTelegraphs(ctx);

      const seen = (x, y) => x > x0 - 40 && x < x0 + this.viewW + 40 && y > y0 - 20 && y < y0 + this.viewH + 84;
      const list = [];
      for (const u of b.units) {
        const x = u.px + (u.x - u.px) * alpha, y = u.py + (u.y - u.py) * alpha;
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

    // 지켜야 할 곳이나 도착해야 할 곳의 범위
    drawZone(ctx) {
      const b = this.b, z = b.goal, goal = FT.GOALS[z.kind];
      if (!goal.radius) return;
      const lost = b.capture > 0;
      ctx.fillStyle = lost ? 'rgba(240, 96, 90, .16)' : 'rgba(255, 217, 90, .10)';
      ctx.strokeStyle = lost ? ENEMY_COLOR : '#ffd95a';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -this.clock * 14;
      ctx.beginPath(); ctx.arc(z.x, z.y, goal.radius, 0, 7); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      if (lost) { // 빼앗긴 정도를 굵은 호로 보여준다
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(z.x, z.y, goal.radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, b.capture / FT.CONFIG.goals.defend.captureTime)); ctx.stroke();
      }
    }

    drawFlag(ctx, z) {
      const x = Math.round(z.x), y = Math.round(z.y), wave = Math.round(Math.sin(this.clock * 4));
      ctx.fillStyle = 'rgba(15,20,10,.35)';
      ctx.beginPath(); ctx.ellipse(x, y, 9, 4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#1c1622'; ctx.fillRect(x - 2, y - 49, 5, 50);
      ctx.fillStyle = '#8a5a33'; ctx.fillRect(x - 1, y - 48, 3, 48);
      ctx.fillStyle = '#1c1622'; ctx.fillRect(x + 2, y - 48, 27, 19);
      ctx.fillStyle = z.kind === 'defend' ? '#3f86d6' : '#f2c14e';
      ctx.fillRect(x + 2, y - 47, 13, 17); ctx.fillRect(x + 15, y - 47 + wave, 13, 17);
      ctx.fillStyle = '#fff6dc'; ctx.fillRect(x + 9, y - 42, 10, 3); ctx.fillRect(x + 12, y - 45, 4, 10);
    }

    // 보스 기술 예고. 안쪽이 다 차면 맞는다.
    drawTelegraphs(ctx) {
      if (this.b.status !== 'playing') return;
      for (const t of this.b.telegraphs) {
        const p = Math.min(1, t.t / t.dur);
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.fillStyle = 'rgba(230, 50, 40, .22)';
        ctx.strokeStyle = 'rgba(255, 90, 70, .9)';
        ctx.lineWidth = 2;
        if (t.kind === 'circle') {
          ctx.beginPath(); ctx.arc(0, 0, t.r, 0, 7); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, t.r * p, 0, 7); ctx.fill();
        } else {
          ctx.rotate(t.angle);
          ctx.fillRect(0, -t.width / 2, t.len, t.width); ctx.strokeRect(0, -t.width / 2, t.len, t.width);
          ctx.fillRect(0, -t.width / 2, t.len * p, t.width);
        }
        ctx.restore();
      }
    }

    // 목표가 화면 밖에 있으면 가장자리에 방향을 표시한다.
    drawPointer(ctx) {
      const b = this.b, goal = FT.GOALS[b.goal.kind], t = goal.focus && goal.focus(b);
      if (!t) return;
      const v = this.view, cx = v.x + this.viewW / 2, cy = v.y + this.viewH / 2;
      const dx = t.x - cx, dy = t.y - cy;
      const scale = this.viewH / window.innerHeight;
      const blocked = (x, y, margin) => this.panels.some(box =>
        x >= box.left * scale - margin && x <= box.right * scale + margin &&
        y >= box.top * scale - margin && y <= box.bottom * scale + margin);
      const hw = this.viewW / 2, hh = this.viewH / 2;
      if (Math.abs(dx) < hw - 10 && Math.abs(dy) < hh - 10 && !blocked(dx + hw, dy + hh, 5)) return;
      // 패널이 커져도 화살표와 글자가 드러나는 가장 바깥 지점을 고른다.
      const a = Math.atan2(dy, dx), ux = Math.cos(a), uy = Math.sin(a);
      let k = Math.min((hw - 24) / Math.abs(ux), (hh - 24) / Math.abs(uy));
      while (k > 50 && (blocked(hw + ux * k, hh + uy * k, 20) ||
        blocked(hw + ux * (k - 24), hh + uy * (k - 18), 14))) k -= 6;
      const x = cx + ux * k, y = cy + uy * k;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.fillStyle = '#1c1622';
      ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-9, -12); ctx.lineTo(-4, 0); ctx.lineTo(-9, 12); ctx.fill();
      ctx.fillStyle = b.goal.kind === 'slay' ? ENEMY_COLOR : '#ffd95a';
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8); ctx.fill();
      ctx.restore();
      this.label(ctx, b.goal.kind === 'slay' ? '적장' : b.goal.kind === 'defend' ? '군기' : '목표', x - Math.cos(a) * 24, y - Math.sin(a) * 18, 10, '#fff3c4');
    }

    drawRipples(ctx) {
      ctx.fillStyle = '#9fd0e8';
      for (const r of this.terrain.ripples) {
        const s = Math.sin(this.clock * 1.6 + r.p);
        if (s > 0.2) { ctx.globalAlpha = (s - 0.2) * 0.7; ctx.fillRect(Math.round(r.x), Math.round(r.y), 6, 1); }
      }
      ctx.globalAlpha = 1;
    }

    drawCorpses(ctx, dt) {
      const S = FT.Sprites;
      for (const c of this.corpses) {
        c.t += dt;
        const fall = Math.min(1, c.t / 0.25);
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate((c.flip ? -1 : 1) * fall * Math.PI / 2);
        ctx.scale(c.scale, c.scale);
        ctx.globalAlpha = c.team === 'ally' ? 0.8 : Math.max(0.25, 0.8 - c.t * 0.05);
        ctx.drawImage(S.get(c.typeId, 'down', 0, ''), -S.footX, -S.footY + 8, S.drawSize, S.drawSize);
        ctx.restore();
      }
    }

    drawHoldSpots(ctx) {
      for (const s of [1, 2]) {
        const o = this.b.orders[s];
        if (o.name !== 'hold') continue;
        ctx.strokeStyle = SQUAD_COLOR[s];
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.7;
        for (const [u, p] of o.spots) {
          if (u.dead || u === this.b.controlled) continue;
          ctx.strokeRect(p.x - 7, p.y - 4, 14, 8);
        }
        ctx.globalAlpha = 1;
      }
    }

    drawFoot(ctx, u, x, y) {
      const mine = u === this.b.controlled;
      ctx.fillStyle = 'rgba(15,20,10,.35)';
      ctx.beginPath(); ctx.ellipse(x, y + 1, u.r + 1, (u.r + 1) * 0.5, 0, 0, 7); ctx.fill();
      if (this.b.time < u.rallyUntil) { // 기세가 오른 병사는 발밑이 타오른다
        ctx.fillStyle = `rgba(255, 160, 50, ${0.45 + Math.sin(this.clock * 12) * 0.15})`;
        ctx.beginPath(); ctx.ellipse(x, y + 1, u.r + 5, (u.r + 5) * 0.52, 0, 0, 7); ctx.fill();
      }
      if (this.b.time < u.counterUntil) { // 회피에 성공해 반격할 수 있는 동안
        ctx.fillStyle = `rgba(150, 228, 255, ${0.5 + Math.sin(this.clock * 20) * 0.2})`;
        ctx.beginPath(); ctx.ellipse(x, y + 1, u.r + 7, (u.r + 7) * 0.52, 0, 0, 7); ctx.fill();
      }
      ctx.lineWidth = mine ? 2 : 1.5;
      ctx.strokeStyle = mine ? '#ffd95a' : u.team === 'ally' ? SQUAD_COLOR[u.squad] : ENEMY_COLOR;
      if (u.type.boss || mine) {
        ctx.save();
        const r = u.r + (mine ? 6 : 8);
        ctx.translate(x, y + 1);
        ctx.scale(1, 0.52);
        ctx.strokeStyle = mine ? '#fff1a0' : u.typeId === 'bossVarg' ? '#81ebff' : '#ff8747';
        ctx.lineWidth = mine ? 1.5 : 2.5;
        ctx.setLineDash([r * Math.PI / 6, r * Math.PI / 12]);
        ctx.lineDashOffset = -this.clock * 7;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      const grow = mine ? 3 + Math.sin(this.clock * 6) : 1;
      let left = 7;
      if (u.summoned) { // 지원병의 발밑 고리는 돌아갈 때까지 남은 시간만큼 줄어든다
        ctx.globalAlpha = 0.3;
        ctx.beginPath(); ctx.ellipse(x, y + 1, u.r + grow, (u.r + grow) * 0.52, 0, 0, 7); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#fff3c4';
        left = Math.PI * 2 * FT.clamp((u.leaveAt - this.b.time) / FT.CONFIG.slot.summon.stay, 0, 1);
      }
      ctx.beginPath(); ctx.ellipse(x, y + 1, u.r + grow, (u.r + grow) * 0.52, 0, -Math.PI / 2, left - Math.PI / 2); ctx.stroke();
    }

    drawUnit(ctx, u, x, y) {
      const S = FT.Sprites;
      const deg = u.spin > 0 ? u.facing + u.spin / 0.35 * Math.PI * 4 : u.facing;
      const cos = Math.cos(deg), sin = Math.sin(deg);
      const dir = Math.abs(cos) > 0.7 ? 'right' : sin > 0 ? 'down' : 'up';
      const flip = dir === 'right' && cos < 0;
      const moving = Math.hypot(u.x - u.px, u.y - u.py) > 0.25;
      const frame = S.pose(u, moving, this.clock);
      const style = u === this.b.controlled ? 'gold' : u.isHero ? 'hero'
        : u.type.boss ? (u.typeId === 'bossVarg' ? 'frost' : 'fire') : '';
      const cheer = this.b.status === 'won' && u.team === 'ally' ? Math.abs(Math.sin(this.clock * 13 + u.id)) * 6 : 0; // 이기면 모두 뛰며 기뻐한다
      const bob = cheer || (frame === 1 || frame === 2 ? 0.6 : 0);
      const scale = u.type.scale || 1;

      if (u.roll) { // 몸을 말아 한 바퀴 돈다. 무기는 잠시 보이지 않는다
        const turn = Math.min(1, u.roll.t / u.type.roll.time) * Math.PI * 2 * (u.roll.x < 0 ? -1 : 1), lift = 13 * scale;
        ctx.save();
        ctx.translate(x, y - lift + 3);
        ctx.rotate(turn);
        ctx.scale(flip ? -scale : scale, scale * 0.86);
        ctx.drawImage(S.get(u.typeId, dir, frame, style), -S.footX, -S.footY + lift / scale, S.drawSize, S.drawSize);
        ctx.restore();
        return;
      }
      const weaponBehind = dir === 'up';
      if (weaponBehind) this.drawWeapon(ctx, u, x, y - bob, scale);
      ctx.save();
      ctx.translate(Math.round(x * this.k) / this.k, Math.round((y - bob) * this.k) / this.k);
      ctx.scale(flip ? -scale : scale, scale);
      ctx.drawImage(S.get(u.typeId, dir, frame, style), -S.footX, -S.footY, S.drawSize, S.drawSize);
      if (u.flash > 0.05) {
        ctx.globalAlpha = 0.9;
        ctx.drawImage(S.get(u.typeId, dir, frame, 'flash'), -S.footX, -S.footY, S.drawSize, S.drawSize);
      }
      ctx.restore();
      if (!weaponBehind) this.drawWeapon(ctx, u, x, y - bob, scale);
    }

    drawWeapon(ctx, u, x, y, scale) {
      const name = u.typeId === 'bossVarg' ? 'varg' : u.typeId === 'bossGordan' ? 'gordan' : u.type.weapon;
      const img = FT.Sprites.weapon(name);
      const s = u.swing;
      ctx.save();
      const reach = s ? (s.done ? 3 : -2) : 0;
      ctx.translate(x + Math.cos(u.facing) * reach * scale, y + (Math.sin(u.facing) * reach - 9) * scale);
      ctx.scale(scale, scale);
      if (u.type.weapon === 'staff' || u.type.weapon === 'censer') { // 세워 들었다가 쓸 때 앞으로 뻗는다
        ctx.translate(Math.cos(u.facing) < 0 ? -9 : 9, s ? -5 : 0);
        ctx.rotate(-Math.PI / 2 + (s ? Math.cos(u.facing) * 0.5 : 0));
        ctx.drawImage(img, -9, -7);
      } else if (u.type.weapon === 'bow') {
        ctx.rotate(u.facing);
        ctx.drawImage(img, s && !s.done ? 0 : 2, -7);
      } else if (u.type.weapon === 'spear') { // 휘두르지 않고 찌른다
        ctx.rotate(u.facing);
        ctx.drawImage(img, s ? (s.done ? 10 : -7 * Math.min(1, s.t / s.windup)) - 2 : -4, -7);
      } else {
        const side = Math.cos(u.facing) < 0 ? -1 : 1;
        let off = -0.9;                                     // 평소에는 비스듬히 든다
        if (u.spin > 0) off = u.spin / 0.35 * Math.PI * 4;
        else if (s) off = s.done ? 0.9 : -1.9 * Math.min(1, s.t / s.windup) - 0.3;
        ctx.rotate(u.facing + off * side);
        if (side < 0) ctx.scale(1, -1);
        ctx.drawImage(img, 5, -Math.floor(img.height / 2));
      }
      ctx.restore();
    }

    // 발이 (x, y)에 있는 병사의 몸이 이 그림 뒤로 숨는가
    covers(p, x, y) {
      const img = this.terrain.sprites[p.kind][p.v];
      return p.y > y && Math.abs(p.x - x) < img.width / 2 && p.y - img.height + 6 < y - 16;
    }

    drawProp(ctx, p) {
      const img = this.terrain.sprites[p.kind][p.v];
      ctx.drawImage(img, Math.round(p.x - img.width / 2), Math.round(p.y - img.height + 6));
    }

    drawProjectiles(ctx, alpha) {
      const img = FT.Sprites.weapon('arrow');
      for (const p of this.b.projectiles) {
        if (p.blast) { // 불덩이
          const x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha - 8;
          ctx.fillStyle = '#ff7a3d'; ctx.beginPath(); ctx.arc(x, y, 5.5 + Math.sin(this.clock * 30), 0, 7); ctx.fill();
          ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(x, y, 2.8, 0, 7); ctx.fill();
          continue;
        }
        ctx.save();
        ctx.translate(p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha - 8);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.frost ? 'rgba(150, 225, 255, .55)' : 'rgba(255, 246, 220, .28)'; // 날아온 자국
        ctx.fillRect(-22, -0.5, 16, 1);
        ctx.drawImage(img, -9, -7);
        ctx.restore();
      }
    }

    // 머리 위 체력·피로 막대와 상태 표시
    drawStatus(ctx, u, x, y) {
      const mine = u === this.b.controlled, ally = u.team === 'ally';
      const scale = u.type.scale || 1, big = scale > 1;
      const top = y - Math.round(37 * scale);
      const hp = u.hp / u.type.hp;
      if (hp < 1 || mine || u.isHero || u.type.boss || (ally && u.fatigue > 45)) {
        const w = Math.round(20 * scale);
        ctx.fillStyle = '#17131c';
        ctx.fillRect(x - w / 2 - 1, top - 1, w + 2, ally ? 6 : 4);
        ctx.fillStyle = !ally ? ENEMY_COLOR : hp > 0.4 ? '#7fd957' : hp > 0.2 ? '#f2b441' : '#ff5b4d';
        ctx.fillRect(x - w / 2, top, w * hp, 2);
        if (ally) {
          ctx.fillStyle = u.fatigue >= 80 ? '#c77dff' : u.fatigue >= 50 ? '#e0a3ff' : '#7a6a8c';
          ctx.fillRect(x - w / 2, top + 3, w * u.fatigue / 100, 1);
        }
      }
      const compact = !mine && !u.type.boss && !u.isHero;
      let bx = x + (big ? 3 + 10 * scale : 13);
      const step = compact ? 11 : 22;
      if (u.stun > 0) { this.badge(ctx, bx, top, '기절', '#ffe890', compact); bx += step; }
      if (u.chill > 0) { this.badge(ctx, bx, top, '서리', '#94edff', compact); bx += step; }
      if (u.surrounded) { this.badge(ctx, bx, top, '포위', ally ? '#ff7a79' : '#ffcb65', compact); bx += step; }
      if (u.fatigue >= 80) this.badge(ctx, bx, top, '탈진', '#daabff', compact);
      if (u.resting && ally && u.state === 'rest' && (u.fatigue > 0 || hp < FT.CONFIG.rest.rear.hpCap)) { // 회복 중
        const p = (this.clock * 1.2 + u.id * 0.37) % 1;
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = '#b8ff9e';
        ctx.fillRect(x + 12, top + 6 - p * 12, 5, 1); ctx.fillRect(x + 14, top + 4 - p * 12, 1, 5);
        ctx.globalAlpha = 1;
      }
      if (mine) {
        // 금빛 쌍날 표식은 피해 숫자보다 나중에 그려 난전에서도 보이게 한다.
        const y0 = top - 9 + Math.sin(this.clock * 5) * 1.25;
        ctx.save();
        ctx.translate(x, y0);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#201737';
        ctx.fillStyle = '#ffcf43';
        ctx.beginPath();
        ctx.moveTo(-10, -4); ctx.lineTo(0, -1); ctx.lineTo(10, -4);
        ctx.lineTo(0, 6); ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.fillStyle = '#fff8bf';
        ctx.fillRect(-2, -5, 4, 4);
        ctx.restore();
      } else if (u.isHero || u.type.boss) {
        const color = u.isHero ? '#85ecff' : u.typeId === 'bossVarg' ? '#7ee9fc' : '#ffb04b';
        const cy = top - 8;
        ctx.fillStyle = color;
        ctx.strokeStyle = '#1b142b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 5, cy + 4); ctx.lineTo(x - 7, cy - 3); ctx.lineTo(x - 2, cy);
        ctx.lineTo(x, cy - 5); ctx.lineTo(x + 2, cy); ctx.lineTo(x + 7, cy - 3);
        ctx.lineTo(x + 5, cy + 4); ctx.closePath(); ctx.stroke(); ctx.fill();
      }
    }

    // 병력이 몰릴 때 같은 경고가 여러 줄 겹치지 않게 일반 병사는 기호로 표시한다.
    badge(ctx, x, y, text, color, compact) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.fillStyle = '#0d1628';
      ctx.strokeStyle = color;
      if (compact) {
        ctx.fillRect(0, -4, 9, 9);
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        if (text === '포위') {
          ctx.moveTo(1, -2); ctx.lineTo(3, 0.5); ctx.lineTo(1, 3);
          ctx.moveTo(8, -2); ctx.lineTo(6, 0.5); ctx.lineTo(8, 3);
        } else if (text === '서리') {
          ctx.moveTo(4.5, -3); ctx.lineTo(4.5, 4);
          ctx.moveTo(1, -1.5); ctx.lineTo(8, 2.5);
          ctx.moveTo(1, 2.5); ctx.lineTo(8, -1.5);
        } else if (text === '기절') {
          ctx.moveTo(1, 0.5); ctx.lineTo(3.5, -0.5); ctx.lineTo(4.5, -3); ctx.lineTo(5.5, -0.5);
          ctx.lineTo(8, 0.5); ctx.lineTo(5.5, 1.5); ctx.lineTo(4.5, 4); ctx.lineTo(3.5, 1.5);
          ctx.closePath();
        } else {
          ctx.moveTo(2, -2.5); ctx.lineTo(7, -2.5); ctx.lineTo(2, 3.5); ctx.lineTo(7, 3.5);
          ctx.closePath();
        }
        ctx.stroke();
      } else {
        ctx.fillRect(0, -5, 21, 11);
        ctx.fillStyle = color;
        ctx.fillRect(0, 5, 21, 1);
        ctx.font = `bold 8px ${FONT}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, 10.5, 1);
      }
      ctx.restore();
    }

    label(ctx, text, x, y, size, color) {
      ctx.font = `bold ${size}px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(20,14,24,.9)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    }

    drawFx(ctx, dt) {
      for (const f of this.fx) {
        f.t += dt;
        const p = Math.min(1, f.t / f.dur);
        ctx.globalAlpha = 1 - p * p;
        if (f.kind === 'num') {
          const color = f.color || (f.team === 'ally' ? '#ff8a7a' : f.flank ? '#ffd95a' : '#ffffff');
          this.label(ctx, f.text + (f.flank ? '!' : ''), f.x, f.y - 16 * (1 - (1 - p) ** 2), f.flank ? 13 : 10, color);
        } else if (f.kind === 'spark') {
          f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 220 * dt;
          ctx.fillStyle = f.color;
          ctx.fillRect(Math.round(f.x), Math.round(f.y), 2, 2);
        } else if (f.kind === 'dust') {
          ctx.globalAlpha = 0.35 * (1 - p);
          ctx.fillStyle = '#d8cfa8';
          ctx.beginPath(); ctx.arc(f.x, f.y - p * 5, f.r * (1 + p), 0, 7); ctx.fill();
        } else if (f.kind === 'impact') { // 베인 자리에서 번쩍이는 네 갈래 빛
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          for (let i = 0; i < 8; i++) { const a = f.spin + i * Math.PI / 4, r = i % 2 ? 2.5 : f.r * (1 - p * 0.4); ctx.lineTo(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r); }
          ctx.fill();
        } else if (f.kind === 'wave') {
          ctx.globalAlpha *= 0.7;
          ctx.strokeStyle = f.color; ctx.lineWidth = 3 * (1 - p) + 0.5;
          ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.1 + p * 0.9), f.r * (0.1 + p * 0.9) * 0.62, 0, 0, 7); ctx.stroke();
        } else if (f.kind === 'beam') {
          const w = 18 * (1 - p) + 1;
          ctx.fillStyle = '#ffe9a0';
          ctx.globalAlpha *= 0.55;
          ctx.fillRect(f.unit.x - w / 2, f.unit.y - 86, w, 88);
          ctx.beginPath(); ctx.ellipse(f.unit.x, f.unit.y + 1, 16, 8, 0, 0, 7); ctx.fill();
        } else if (f.kind === 'mark') {
          const x = f.unit.x, y = f.unit.y - 45 + (f.still ? 0 : f.dir * p * 8), d = f.dir * 4;
          ctx.fillStyle = f.color;
          ctx.beginPath(); ctx.moveTo(x - 6, y - d); ctx.lineTo(x + 6, y - d); ctx.lineTo(x, y + d); ctx.fill();
        } else if (f.kind === 'slash' && f.thrust) {
          ctx.strokeStyle = f.team === 'ally' ? '#eaf4ff' : '#ffd0bf';
          ctx.lineWidth = 2.5 * (1 - p) + 0.5;
          const c = Math.cos(f.angle), s = Math.sin(f.angle);
          ctx.beginPath(); ctx.moveTo(f.x + c * f.r * 0.5, f.y + s * f.r * 0.5); ctx.lineTo(f.x + c * f.r * (0.8 + p * 0.3), f.y + s * f.r * (0.8 + p * 0.3)); ctx.stroke();
        } else if (f.kind === 'slash' && f.wide) { // 영웅의 베기는 함께 베이는 범위를 초승달로 보여준다
          const half = f.wide / 2, to = f.angle - half + f.wide * Math.min(1, p * 1.8), from = Math.max(f.angle - half, to - f.wide * 0.85);
          ctx.fillStyle = '#eaf4ff';
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, from, to);
          ctx.arc(f.x + Math.cos(f.angle) * 2, f.y + Math.sin(f.angle) * 2, f.r * (0.66 + p * 0.25), to, from, true);
          ctx.fill();
        } else if (f.kind === 'slash') {
          const a = f.angle - 0.9 + p * 1.2;
          ctx.strokeStyle = f.team === 'ally' ? '#eaf4ff' : '#ffd0bf';
          ctx.lineWidth = 3 * (1 - p) + 0.5;
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 0.85, a, a + 0.8); ctx.stroke();
        } else if (f.kind === 'blast') {
          ctx.fillStyle = '#ff9b3d';
          ctx.globalAlpha *= 0.5;
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.4 + p * 0.6), 0, 7); ctx.fill();
          ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 3 * (1 - p) + 0.5; ctx.stroke();
        } else if (f.kind === 'spin') {
          ctx.strokeStyle = '#fff3c4';
          ctx.lineWidth = 7 * (1 - p) + 1;
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.45 + p * 0.55), p * 9, p * 9 + 4.6); ctx.stroke();
        } else if (f.kind === 'ping') {
          ctx.strokeStyle = '#ffd95a'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(f.unit.x, f.unit.y, 44 * (1 - p) + 12, 24 * (1 - p) + 7, 0, 0, 7); ctx.stroke();
        } else if (f.kind === 'shout') {
          const up = f.unit === this.b.controlled ? 62 : 46; // 조작 캐릭터는 머리 위 화살표보다 높이 띄운다
          this.label(ctx, f.text, f.unit.x, f.unit.y - up - p * 6, 11, f.bad ? '#ff8a7a' : '#fff3c4');
        }
      }
      ctx.globalAlpha = 1;
      if (dt) this.fx = this.fx.filter(f => f.t < f.dur);
    }

    drawDebug(ctx, u, x, y) {
      const state = u === this.b.controlled ? '조작' : FT.STATE_NAMES[u.state];
      this.label(ctx, `${state} ${Math.round(u.fatigue)}`, x, y + 12, 8, '#d7f5ff');
      if (u.target && !u.target.dead) {
        ctx.strokeStyle = u.team === 'ally' ? 'rgba(120,200,255,.5)' : 'rgba(255,120,110,.5)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(u.target.x, u.target.y); ctx.stroke();
      }
    }

    drawMinimap() {
      const g = this.miniCtx, b = this.b;
      const s = this.mini.width / b.map.width;
      g.drawImage(this.miniBase, 0, 0);
      g.fillStyle = 'rgba(15,12,20,.25)';
      g.fillRect(0, 0, this.mini.width, this.mini.height);
      if (FT.GOALS[b.goal.kind].radius) {
        g.strokeStyle = '#ffd95a'; g.lineWidth = 3;
        g.beginPath(); g.arc(b.goal.x * s, b.goal.y * s, FT.GOALS[b.goal.kind].radius * s, 0, 7); g.stroke();
      }
      for (const u of b.units) {
        const mine = u === b.controlled;
        const r = u.isTarget ? 7 : mine ? 4 : u.type.scale ? 4 : 3;
        g.fillStyle = '#17131c';
        g.fillRect(u.x * s - r - 1, u.y * s - r - 1, r * 2 + 2, r * 2 + 2);
        g.fillStyle = mine ? '#ffd95a' : u.team === 'ally' ? SQUAD_COLOR[u.squad] : ENEMY_COLOR;
        g.fillRect(u.x * s - r, u.y * s - r, r * 2, r * 2);
      }
      for (const p of this.pings) { // 증원이 나타난 곳
        const k = p.t % 1;
        g.globalAlpha = 1 - k;
        g.strokeStyle = '#ff5b4d'; g.lineWidth = 4;
        g.beginPath(); g.arc(p.x * s, p.y * s, 6 + k * 34, 0, 7); g.stroke();
      }
      g.globalAlpha = 1;
      g.strokeStyle = 'rgba(255,255,255,.8)';
      g.lineWidth = 2;
      g.strokeRect(this.view.x * s, this.view.y * s, this.viewW * s, this.viewH * s);
    }
  };
})();
