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
      const b = this.b;
      if (b.jobField) {
        ctx.save();
        FT.JobArt.field(ctx, b.jobField, this.calm ? 0 : this.clock, b.time, b.projectiles, b.def.jobLook);
        ctx.restore();
      }
      for (const f of this.fx) if (f.kind === 'jobArt' && f.t < f.dur) {
        ctx.save();
        FT.JobArt.instant(ctx, f, this.calm ? 0.55 : f.t / f.dur);
        ctx.restore();
      }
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
