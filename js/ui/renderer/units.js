// 병사와 무기, 쓰러진 병사, 화살.
(function () {
  const { SQUAD_COLOR, ENEMY_COLOR } = FT;
  const UPRIGHT = ['staff', 'censer', 'sprig', 'orb', 'lantern'];

  // 수호사가 여러 명을 지킬 때도 얼굴과 무기가 비치도록 양옆에만 수정 조각을 찍는다.
  const wardFrames = new Map();
  function wardFrame(r) {
    if (wardFrames.has(r)) return wardFrames.get(r);
    const img = FT.Sprites.canvas(48, 48), g = img.getContext('2d');
    g.translate(24, 24);
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      for (let i = -18; i <= 18; i++) {
        const d = Math.abs(i);
        const x = r - Math.max(0, d - 8) - Math.max(0, d - 15);
        if (x < 1) continue;
        const width = d > 13 ? 2 : d > 5 ? 4 : 3;
        g.fillStyle = '#529de94d';
        g.fillRect(x - width, i, width, 1);
        g.fillStyle = '#395986bb';
        g.fillRect(x, i, 1, 1);
        g.fillStyle = d === 8 || d === 15 ? '#fffae2' : i < 0 ? '#c1f5ff' : '#91d5ff';
        g.fillRect(x - 2, i, 2, 1);
        if (d > 3 && d <= 11) {
          g.fillStyle = '#99dbffc9';
          g.fillRect(x - width, i, 1, 1);
        }
      }
      // 양쪽 모서리에 작은 빛을 남긴다. 시간이 지나도 번쩍이지 않는다.
      const y = side < 0 ? -8 : 8;
      g.fillStyle = '#ebfcff';
      g.fillRect(r - 3, y, 5, 1);
      g.fillRect(r - 1, y - 2, 1, 5);
      g.restore();
    }
    wardFrames.set(r, img);
    return img;
  }

  // 전직 시 영웅 외형과 직업 무기를 따로 고른다. 쓰러진 뒤에도 출전한 모습으로 남는다.
  function spriteId(u, def) {
    return u.isHero ? FT.Sprites.actor(u.typeId, def) : u.typeId;
  }

  FT.extend(FT.Renderer, class {
    // e: 쓰러졌다는 이벤트, t: 쓰러진 뒤로 지난 시간
    corpse(e, t = 0) {
      const u = e.unit;
      return { x: e.x, y: e.y, typeId: spriteId(u, this.b.def), scale: u.type.scale || 1, flip: Math.cos(u.facing) < 0, team: u.team, t };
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

    drawFoot(ctx, u, x, y) {
      const mine = u === this.b.controlled;
      ctx.fillStyle = 'rgba(15,20,10,.35)';
      ctx.beginPath(); ctx.ellipse(x, y + 1, u.r + 1, (u.r + 1) * 0.5, 0, 0, 7); ctx.fill();
      if (this.b.time < u.rallyUntil) { // 기세가 오른 병사는 발밑이 타오른다
        ctx.fillStyle = `rgba(255, 160, 50, ${0.45 + Math.sin(this.clock * 12) * 0.15})`;
        ctx.beginPath(); ctx.ellipse(x, y + 1, u.r + 5, (u.r + 5) * 0.52, 0, 0, 7); ctx.fill();
      }
      if (this.b.time < u.songUntil) { // 노래를 듣는 동안
        ctx.fillStyle = `rgba(255, 120, 170, ${0.32 + Math.sin(this.clock * 6 + u.id) * 0.1})`;
        ctx.beginPath(); ctx.ellipse(x, y + 1, u.r + 4, (u.r + 4) * 0.52, 0, 0, 7); ctx.fill();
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
        ctx.strokeStyle = u.spirit ? '#7ff0c4' : '#fff3c4';
        left = Math.PI * 2 * this.b.stayLeft(u);
      }
      ctx.beginPath(); ctx.ellipse(x, y + 1, u.r + grow, (u.r + grow) * 0.52, 0, -Math.PI / 2, left - Math.PI / 2); ctx.stroke();

      // 지시를 따를 병사에게만 부대색으로 끊긴 도트 테두리를 찍는다. 지원병의 남은 시간 고리는 비운다.
      if (!mine && !u.dead && !u.spirit && u.team === 'ally' && (!this.b.orderTarget || this.b.orderTarget === u.squad)) {
        const mid = Math.round(x), base = Math.round(y) + 1, d = Math.round(u.r) + 4;
        for (const side of [-1, 1]) {
          const edge = mid + side * d;
          ctx.fillStyle = '#223044';
          ctx.fillRect(edge - 2, base - 3, 5, 7);
          ctx.fillRect(edge - 2 * side - 2, base + 2, 5, 4);
          ctx.fillRect(edge - 5 * side - 3, base + 4, 7, 4);
          ctx.fillStyle = SQUAD_COLOR[u.squad];
          ctx.fillRect(edge - 1, base - 2, 3, 5);
          ctx.fillRect(edge - 2 * side - 1, base + 2, 3, 3);
          ctx.fillRect(edge - 5 * side - 2, base + 5, 5, 2);
          ctx.fillStyle = u.squad === 1 ? '#cceaff' : '#c5f5dc';
          ctx.fillRect(edge - 1, base - 2, 2, 2);
        }
      }
    }

    drawUnit(ctx, u, x, y) {
      if (u.stone) return this.drawStone(ctx, u, x, y);
      const S = FT.Sprites;
      const deg = u.spin > 0 ? u.facing + u.spin / 0.35 * Math.PI * 4 : u.facing;
      const cos = Math.cos(deg), sin = Math.sin(deg);
      const dir = Math.abs(cos) > 0.7 ? 'right' : sin > 0 ? 'down' : 'up';
      const flip = dir === 'right' && cos < 0;
      const moving = Math.hypot(u.x - u.px, u.y - u.py) > 0.25;
      const id = spriteId(u, this.b.def);
      const action = u.isHero && this.b.jobReady > 0 && !u.roll && !u.flash && !u.spin && !u.cast
        ? this.jobMotion() : null;
      const frame = action ? action.frame : S.pose(u, moving, this.clock);
      const style = u === this.b.controlled ? 'gold' : this.marked(u) ? 'mark' : u.spirit ? 'spirit' : u.isHero ? 'hero'
        : u.type.boss ? (u.typeId === 'bossVarg' ? 'frost' : 'fire') : '';
      const cheer = this.b.status === 'won' && u.team === 'ally' ? Math.abs(Math.sin(this.clock * 13 + u.id)) * 6 : 0; // 이기면 모두 뛰며 기뻐한다
      const bob = cheer || (u.spirit ? 3 + Math.sin(this.clock * 4 + u.id) * 1.5 : 0) || (frame === 1 || frame === 2 ? 0.6 : 0);
      const scale = u.type.scale || 1;

      if (u.isHero && this.b.jobField?.id === 'dragon') {
        y -= 32 * Math.sin(Math.PI * (this.b.jobField.until - this.b.time) / FT.JOBS.dragon.duration);
      }
      if (u.isHero && this.b.def.skin && (moving || frame === 5 || u.roll)) {
        this.drawSkinTrail(ctx, u, x, y, frame === 5);
      }
      if (u.roll) { // 몸을 말아 한 바퀴 돈다. 무기는 잠시 보이지 않는다
        const turn = Math.min(1, u.roll.t / u.type.roll.time) * Math.PI * 2 * (u.roll.x < 0 ? -1 : 1), lift = 13 * scale;
        ctx.save();
        ctx.translate(x, y - lift + 3);
        ctx.rotate(turn);
        ctx.scale(flip ? -scale : scale, scale * 0.86);
        ctx.drawImage(S.get(id, dir, frame, style), -S.footX, -S.footY + lift / scale, S.drawSize, S.drawSize);
        ctx.restore();
        return;
      }
      const attack = u.type.attackProfile;
      if (attack && u.swing && !action && !u.flash && !u.spin) {
        const s = u.swing, progress = s.t / s.windup;
        const weight = progress < 1 ? -Math.sin(progress * Math.PI) : Math.max(0, 1 - (s.t - s.windup) / 0.16);
        const step = weight * scale * (attack.shot ? -1.5 : attack.thrust ? 4 : 2);
        const angle = s.angle ?? u.facing;
        x += Math.cos(angle) * step;
        y += Math.sin(angle) * step;
        if (attack.motion === 'pick' || attack.motion === 'chop') y -= 3 * scale * Math.sin(Math.min(1, progress) * Math.PI);
      }
      if (u.type.boss) this.drawBossCrest(ctx, u, x, y);
      const weaponBehind = dir === 'up';
      if (weaponBehind) this.drawWeapon(ctx, u, x, y - bob, scale, action);
      ctx.save();
      ctx.translate(Math.round(x * this.k) / this.k, Math.round((y - bob) * this.k) / this.k);
      ctx.scale(flip ? -scale : scale, scale);
      ctx.drawImage(S.get(id, dir, frame, style), -S.footX, -S.footY, S.drawSize, S.drawSize);
      if (u.flash > 0.05) {
        ctx.globalAlpha = 0.9;
        ctx.drawImage(S.get(id, dir, frame, 'flash'), -S.footX, -S.footY, S.drawSize, S.drawSize);
      }
      ctx.restore();
      if (!weaponBehind) this.drawWeapon(ctx, u, x, y - bob, scale, action);
      if (u.guard?.left && this.b.time < u.guard.until) this.drawWard(ctx, u, x, y, u.guard);
      else if (u.ward && this.b.time < u.ward.until) this.drawWard(ctx, u, x, y, u.ward);
    }

    // 보호막은 남은 만큼 짙다.
    drawWard(ctx, u, x, y, shield) {
      const left = shield.left / (shield.by ? shield.by.type.atk : Math.round(u.type.hp * FT.GROWTH.mastery.vitality.shield));
      if (shield.by?.typeId === 'warden') {
        const img = wardFrame(Math.min(21, Math.round(u.r) + 7));
        ctx.save();
        ctx.globalAlpha *= 0.45 + Math.min(1, left) * 0.55;
        ctx.drawImage(img, Math.round(x * this.k) / this.k - 24, Math.round(y * this.k) / this.k - 35);
        ctx.restore();
        return;
      }
      ctx.fillStyle = `rgba(110, 180, 255, ${0.1 + left * 0.12})`;
      ctx.strokeStyle = `rgba(190, 225, 255, ${0.4 + left * 0.5})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(x, y - 11, u.r + 7, 19, 0, 0, 7); ctx.fill(); ctx.stroke();
    }

    drawWeapon(ctx, u, x, y, scale, action) {
      if (u.type.attackProfile && !action && !u.spin) return this.drawBasicWeapon(ctx, u, x, y, scale);
      const name = u.typeId === 'bossVarg' ? 'varg' : u.typeId === 'bossGordan' ? 'gordan' : action?.weapon || (u.spin ? FT.UNIT_TYPES[u.typeId].weapon : u.type.weapon);
      if (name === 'bare') return;
      if (name === 'falcon') return this.drawFalcon(ctx, u, x, y, scale);
      const img = FT.Sprites.weapon(name);
      const s = action || u.swing;
      ctx.save();
      const reach = s ? (s.done ? 3 : -2) : 0;
      ctx.translate(x + Math.cos(u.facing) * reach * scale, y + (Math.sin(u.facing) * reach - 9) * scale);
      ctx.scale(scale, scale);
      if (UPRIGHT.includes(name)) { // 세워 들었다가 쓸 때 앞으로 뻗는다
        ctx.translate(Math.cos(u.facing) < 0 ? -9 : 9, s ? -5 : 0);
        ctx.rotate(-Math.PI / 2 + (s ? Math.cos(u.facing) * 0.5 : 0));
        ctx.drawImage(img, -9, -7);
      } else if (name === 'lute') { // 몸 앞에 비스듬히 안고 켠다
        const side = Math.cos(u.facing) < 0 ? -1 : 1;
        ctx.scale(side, 1);
        ctx.rotate(-0.55 + (s ? Math.sin(s.t * 26) * 0.14 : 0));
        ctx.drawImage(img, -7, -5);
      } else if (name === 'bow') {
        ctx.rotate(u.facing);
        ctx.drawImage(img, s && !s.done ? 0 : 2, -7);
      } else if (name === 'spear') { // 휘두르지 않고 찌른다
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
        if (u.enraged || u.typeId === 'bossVarg' && u.phase >= 2) {
          ctx.fillStyle = u.enraged ? '#ff7731' : '#86e8ff';
          ctx.fillRect(img.width, -4, 3, 8);
          ctx.fillStyle = '#fff8cf';
          ctx.fillRect(img.width - 2, -1, 5, 2);
        }
      }
      ctx.restore();
    }

    drawProjectiles(ctx, alpha) {
      const img = FT.Sprites.weapon('arrow');
      for (const p of this.b.projectiles) {
        if (p.shot === 'soul') { this.drawSoulBolt(ctx, p, alpha); continue; }
        if (p.shot && p.shot !== 'arrow') {
          this.drawJobShot(ctx, p, alpha);
          continue;
        }
        if (p.blast) { // 불덩이
          const x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha - 8;
          ctx.fillStyle = '#ff7a3d'; ctx.beginPath(); ctx.arc(x, y, 5.5 + Math.sin(this.clock * 30), 0, 7); ctx.fill();
          ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(x, y, 2.8, 0, 7); ctx.fill();
          continue;
        }
        ctx.save();
        ctx.translate(p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha - 8);
        ctx.rotate(p.angle);
        if (p.team === 'ally' && p.owner?.spirit) {
          // 혼령이 쏜 화살에만 몸과 같은 청록색 자국을 남긴다. 밝은 눈밭에서도 보이도록 테두리를 두른다.
          ctx.fillStyle = '#244442';
          ctx.fillRect(-23, -1, 3, 3);
          ctx.fillRect(-18, -2, 11, 4);
          ctx.fillStyle = '#7ff0c4';
          ctx.fillRect(-22, 0, 1, 1);
          ctx.fillRect(-17, -1, 9, 2);
          if (p.frost) {
            ctx.fillStyle = '#afe6ff';
            ctx.fillRect(-14, -1, 6, 2);
          }
        } else {
          ctx.fillStyle = p.frost ? 'rgba(150, 225, 255, .55)' : 'rgba(255, 246, 220, .28)'; // 날아온 자국
          ctx.fillRect(-22, -0.5, 16, 1);
        }
        ctx.drawImage(img, -9, -7);
        ctx.restore();
      }
    }
  });
})();
