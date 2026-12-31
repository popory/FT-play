// 전투를 생성하지 않고 실제 연출에 미리보기 좌표를 넣는다.
(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let frame;
  const phases = { hero: 'spin', flame: 'meteor', ranger: 'rain', paladin: 'radiance', assassin: 'cuts' };
  FT.extend(FT.Screens, {
    heroPreview(id) {
      const modal = document.getElementById('company'), canvas = modal.querySelector('.hero-scene canvas');
      cancelAnimationFrame(frame);
      if (!modal.open || !canvas) return;
      const g = canvas.getContext('2d'), start = performance.now();
      const render = now => {
        if (!modal.open || !canvas.isConnected) return;
        const p = still.matches ? 0.33 : FT.clamp((now - start) / 1050, 0, 1);
        g.clearRect(0, 0, canvas.width, canvas.height);
        if (p >= 1) return;
        g.save();
        g.globalAlpha = Math.min(1, (1 - p) * 3);
        g.imageSmoothingEnabled = false;
        const fx = { x: 90, y: 81, r: 56, dur: 0.35 };
        if (id === 'flame') FT.DrawFx.blast(g, fx, p);
        FT.DrawFx[phases[id]](g, fx, p);
        g.restore();
        if (!still.matches) frame = requestAnimationFrame(render);
      };
      render(start);
    },

    jobPreviewEffect(g, b, p, technique) {
      const id = b.def.jobId, j = FT.JOBS[id], h = b.hero;
      const from = { x: -35, y: 0 }, to = { x: 38, y: 0 };
      const points = [from, to, { x: 18, y: 23 }];
      const f = { id, x: 0, y: 0, center: { x: 0, y: 0 }, angle: 0.65, from, to, mate: points[2],
        points, speaker: from, bound: true, count: 3, until: j.duration, next: j.interval };
      if (id === 'dancer') f.trail = Array.from({ length: 7 }, (_, i) => ({ x: -42 + i * 14, y: 6 * Math.sin(i) }));
      g.save();
      g.translate(40, 31);
      if (technique) {
        g.scale(0.35, 0.35);
        g.globalAlpha = 1 - p * p;
        FT.DrawFx.jobSkill(g, { id, hero: h.typeId, tx: 27, ty: -6, angle: 0, r: 66,
          points: [to, points[2]], friends: [from] }, p);
        g.restore();
        h.x = h.px = 16; h.y = h.py = 35;
        return;
      }
      const scale = ['time', 'black', 'knight', 'archer', 'bard'].includes(id) ? 22 / j.radius :
        ['dragon', 'mystic', 'samurai'].includes(id) ? 0.36 : 0.58;
      g.scale(scale, scale);
      if (j.duration && id !== 'summon' && (id !== 'dragon' || p < 0.5)) {
        FT.JobArt.field(g, f, p, id === 'dragon' ? p * j.duration * 2 : p * 0.5, [], b.def.jobLook);
      }
      if (id === 'knight') f.x = j.radius;
      if (id === 'geo') f.points = [from, to];
      if (id !== 'dragon' || p >= 0.5) FT.JobArt.instant(g, f, id === 'dragon' ? (p - 0.5) * 2 : p);
      if (id === 'summon') FT.Renderer.prototype.drawStone(g, { facing: 0, walked: 0 }, 23, 3);
      g.restore();
      // 단일 대상 기술의 시전자는 왼쪽에, 자신을 두르는 기술은 중앙에 둔다.
      h.x = h.px = ['knight', 'samurai', 'black', 'time', 'geo', 'dancer'].includes(id) ? 40 : 17;
      h.y = h.py = 34;
    }
  });
})();
