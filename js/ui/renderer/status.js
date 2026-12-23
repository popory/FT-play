// 병사 머리 위의 체력·피로 막대와 상태 표시, 글자.
(function () {
  const { ENEMY_COLOR } = FT;
  const FONT = 'Galmuri, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

  FT.extend(FT.Renderer, class {
    // 머리 위 체력·피로 막대와 상태 표시
    drawStatus(ctx, u, x, y) {
      const mine = u === this.b.controlled, ally = u.team === 'ally';
      const scale = u.type.scale || 1, big = scale > 1;
      const top = y - Math.round(37 * scale);
      const hp = u.hp / u.type.hp;
      if (ally && FT.service(u.member) >= 4) {
        ctx.save();
        ctx.translate(x - 14, top + 1);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#472d20'; ctx.fillRect(-4, -4, 8, 8);
        ctx.fillStyle = '#ffda7e'; ctx.fillRect(-3, -3, 6, 6);
        ctx.fillStyle = '#99572b'; ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
      if (mine && u.hidden) this.label(ctx, '매복', x, top - 22, 11, '#cbffad');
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

    // 거점 위를 먼저 시도하고 지휘판이나 화면 끝에 걸릴 때만 원 안쪽과 아래쪽을 살핀다.
    pointLabel(ctx, p, color) {
      const x = p.x - this.view.x, y = p.y - this.view.y;
      if (x < -p.radius || x > this.viewW + p.radius || y < -p.radius || y > this.viewH + p.radius) return;
      const text = p.name + (p.owner === 'ally' ? ' · 아군' : p.owner ? ' · 적군' : '');
      const size = 11, scale = this.viewH / window.innerHeight;
      ctx.font = `bold ${size}px ${FONT}`;
      const half = ctx.measureText(text).width / 2 + 5;
      const left = FT.clamp(x, half, this.viewW - half);
      for (const dy of [-p.radius - 9, -p.radius + 13, p.radius + 9, p.radius - 13]) {
        const cy = y + dy;
        if (cy < 10 || cy > this.viewH - 10) continue;
        const blocked = this.panels.some(box => box.width && box.height &&
          left + half > box.left * scale && left - half < box.right * scale &&
          cy + 10 > box.top * scale && cy - 10 < box.bottom * scale);
        if (!blocked) {
          this.label(ctx, text, this.view.x + left, this.view.y + cy, size, color);
          return;
        }
      }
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

    drawDebug(ctx, u, x, y) {
      const state = u === this.b.controlled ? '조작' : FT.STATE_NAMES[u.state];
      this.label(ctx, `${state} ${Math.round(u.fatigue)}`, x, y + 12, 8, '#d7f5ff');
      if (u.target && !u.target.dead) {
        ctx.strokeStyle = u.team === 'ally' ? 'rgba(120,200,255,.5)' : 'rgba(255,120,110,.5)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(u.target.x, u.target.y); ctx.stroke();
      }
    }
  });
})();
