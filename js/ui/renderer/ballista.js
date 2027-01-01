// 결전지의 성벽 쇠뇌: 받침과 활, 장전된 정도, 쏠 수 있을 때의 조준선, 날아가는 화살. 규칙은 js/sim/ballista.js에 있다.
(function () {
  const INK = '#19152b';
  const box = (ctx, x, y, w, h, color) => { ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };

  const canShoot = (b, p) => FT.Ballista.ready(b, p) && FT.Ballista.mark(b, p);

  function bolt(ctx, x) {
    box(ctx, x, -1, 24, 3, '#c98f55');
    // 끝으로 갈수록 좁아지는 쇠촉
    ctx.fillStyle = INK;
    for (let i = 0; i < 5; i++) ctx.fillRect(x + 23 + i * 2, i - 5, 3, 11 - i * 2);
    ctx.fillStyle = '#f1f0f4';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 24 + i * 2, i - 3, 2, 7 - i * 2);
    ctx.fillStyle = '#d9774a';
    ctx.fillRect(x - 1, -4, 5, 2); ctx.fillRect(x - 1, 3, 5, 2);
  }

  FT.extend(FT.Renderer, class {
    drawBallistas(ctx) {
      const b = this.b;
      for (const p of b.points) {
        if (p.load === undefined) continue;
        const boss = b.targets.find(u => !u.dead) || b.targets[0], ours = p.owner === 'ally';
        const angle = p.shot ? Math.atan2(p.shot.unit.y - p.y, p.shot.unit.x - p.x) : boss && ours ? Math.atan2(boss.y - p.y, boss.x - p.x) : b.def.facing;
        const loaded = p.load >= 1 || p.shot && b.time < p.shot.from;
        ctx.save();
        // 조준선이 보이면 지금 보스의 기술을 끊을 수 있다.
        if (b.status === 'playing' && (p.shot || canShoot(b, p))) {
          const to = p.shot ? p.shot.unit : boss;
          for (const [color, width] of [['#19304599', 4], [p.shot ? '#fff3c4' : '#8fe9ff', 2]]) {
            ctx.strokeStyle = color; ctx.lineWidth = width;
            ctx.setLineDash([4, 9]);
            ctx.beginPath(); ctx.moveTo(p.x + Math.cos(angle) * 34, p.y + Math.sin(angle) * 34); ctx.lineTo(to.x, to.y); ctx.stroke();
          }
          ctx.setLineDash([]);
        }
        // 장전된 만큼 고리가 찬다. 곁에 모인 병사에 가려지지 않게 점령 원의 바로 안쪽에 둔다.
        if (ours) {
          const amount = p.shot ? 0 : p.load;
          for (const [color, width, k] of [[INK, 6, 1], ['#54627a', 3, 1], [amount >= 1 ? '#ffd76a' : '#8fe9ff', 3, amount]]) {
            ctx.strokeStyle = color; ctx.lineWidth = width;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.radius - 7, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
          }
        }
        // 화로(망루의 봉화)와 겹치지 않게 아래로 내린다.
        ctx.translate(Math.round(p.x), Math.round(p.y) + (b.has('beacon') ? 24 : 0));
        ctx.fillStyle = 'rgba(15,20,10,.35)';
        ctx.beginPath(); ctx.ellipse(0, 7, 22, 9, 0, 0, 7); ctx.fill();
        box(ctx, -15, 4, 30, 5, '#6b4530'); box(ctx, -4, -4, 8, 14, '#8a5c3c');
        ctx.rotate(angle);
        const pull = loaded ? -8 : 6; // 당긴 시위
        for (const [color, width] of [[INK, 6], ['#a8683f', 3]]) {
          ctx.strokeStyle = color; ctx.lineWidth = width;
          ctx.beginPath(); ctx.moveTo(2, -20); ctx.quadraticCurveTo(16, -10, 12, 0); ctx.quadraticCurveTo(16, 10, 2, 20); ctx.stroke();
        }
        ctx.strokeStyle = '#f3e6c8'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(2, -20); ctx.lineTo(pull, 0); ctx.lineTo(2, 20); ctx.stroke();
        box(ctx, -16, -3, 30, 6, '#8a5c3c');
        if (loaded) bolt(ctx, -8);
        ctx.restore();
      }
    }

    // 병사들 위로 날아가는 화살
    drawBolts(ctx) {
      for (const p of this.b.points) {
        const s = p.shot;
        if (!s || this.b.time < s.from) continue;
        const k = FT.clamp((this.b.time - s.from) / FT.BALLISTA.fly, 0, 1), { unit: u } = s;
        ctx.save();
        ctx.translate(p.x + (u.x - p.x) * k, p.y + (u.y - p.y) * k - 8);
        ctx.rotate(Math.atan2(u.y - p.y, u.x - p.x));
        ctx.fillStyle = '#fff3c466';
        ctx.fillRect(-60, -1, 50, 3);
        bolt(ctx, -15);
        ctx.restore();
      }
    }
  });
})();
