// 지면에만 기술의 경계를 그려 보스 예고와 병사가 위에 남도록 한다.
(function () {
  // 기본 공격과 별개로 X 기술을 쓸 때 드는 장비다.
  const gear = {
    squire: 'sword', knight: 'sword', chemist: 'orb', monk: 'bare', archer: 'bow',
    thief: 'dagger', geo: 'sprig', ninja: 'dagger', dragon: 'spear', samurai: 'sword',
    dancer: 'bare', black: 'staff', white: 'staff', time: 'orb', summon: 'orb',
    orator: 'bare', mystic: 'censer', mime: 'bare', bard: 'lute', math: 'bare'
  };
  FT.extend(FT.Renderer, class {
    jobMotion() {
      const { jobReady, time, def } = this.b, id = def.jobId, job = FT.JOBS[id];
      const t = time - (jobReady - FT.gearCooldown(job.cd, this.b.hero?.member?.gear));
      const windup = id === 'dragon' ? job.duration : 0.1;
      if (t >= windup + 0.23) return null;
      const done = t >= windup;
      return { t, windup, done, frame: !done ? 4 : t < windup + 0.13 ? 5 : 7, weapon: gear[id] };
    }

    drawJobField(ctx) {
      const f = this.b.jobField;
      if (!f) return;
      const p = f.center, j = FT.JOBS[f.id];
      ctx.save();
      ctx.strokeStyle = { black: '#ff953b', time: '#ae94ff', dancer: '#ffc2d0', knight: '#98e7ff' }[f.id] || '#fff2a7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (f.trail) {
        for (const a of f.trail) ctx.lineTo(a.x, a.y);
        ctx.lineWidth = 7;
        ctx.globalAlpha = 0.75;
      } else if (f.id === 'archer') {
        const dx = Math.sin(f.angle) * j.radius, dy = Math.cos(f.angle) * j.radius;
        ctx.moveTo(p.x - dx, p.y + dy);
        ctx.lineTo(p.x + dx, p.y - dy);
      } else {
        ctx.setLineDash([7, 4]);
        ctx.arc(p.x, p.y, j.radius || 18, 0, Math.PI * 2);
        if (f.id === 'black') { ctx.lineWidth = j.width; ctx.globalAlpha = 0.65; }
      }
      ctx.stroke();
      ctx.restore();
    }

    drawStone(ctx, u, x, y) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(Math.cos(u.facing) < 0 ? -1 : 1, 1);
      ctx.fillStyle = '#25233a';
      ctx.fillRect(-13, -20, 26, 15);
      ctx.fillRect(-9, -24, 17, 7);
      for (const side of [-1, 1]) {
        const leg = side * 7, lift = Math.round(Math.sin(u.walked * 0.2) * side);
        ctx.fillRect(leg - 4, -7 + lift, 8, 7);
        ctx.fillStyle = '#72768a';
        ctx.fillRect(leg - 3, -8 + lift, 6, 6);
        ctx.fillStyle = '#25233a';
      }
      ctx.fillStyle = u.flash ? '#ffffff' : '#999db0';
      ctx.fillRect(-11, -18, 22, 11);
      ctx.fillRect(-7, -22, 13, 6);
      ctx.fillStyle = '#49485f';
      ctx.fillRect(-6, -16, 18, 6);
      ctx.fillStyle = '#6dffed';
      ctx.fillRect(-2, -15, 3, 3);
      ctx.fillRect(6, -15, 3, 3);
      ctx.restore();
    }
  });
})();
