// 손잡이 위치와 회전 각도. 대기 → 준비 → 타격 → 여운을 잇고 다시 대기로 돌아간다.
(function () {
  const poses = {
    cut:     [[6, 0, -38], [2, -3, -130], [10, 0, 0], [8, 3, 52]],
    chop:    [[5, 0, -65], [-2, -8, -122], [8, -2, -8], [8, 2, 24]],
    toss:    [[7, 0, -85], [-5, -6, -126], [9, -5, -30], [11, 1, 20]],
    punch:   [[6, -1, -18], [0, 1, -8], [13, -1, 0], [8, -1, -6]],
    draw:    [[9, 0, 12], [11, -1, 0], [12, -1, 0], [8, -1, -9]],
    stab:    [[5, 2, 18], [-1, 3, 30], [13, 0, -10], [11, -2, -30]],
    pick:    [[6, 0, -52], [0, -9, -144], [9, -3, 14], [9, 0, 31]],
    cross:   [[6, 0, -25], [3, -6, -110], [10, -1, 13], [3, 3, 100]],
    lunge:   [[6, 1, -21], [-3, 1, -5], [14, 0, 0], [10, 0, 3]],
    drawCut: [[1, 2, 157], [-2, 3, 165], [10, 0, -5], [5, -6, -73]],
    fan:     [[6, -1, -55], [0, -7, -172], [9, 0, 5], [1, 2, 150]],
    flame:   [[8, 1, -78], [4, -5, -120], [8, -1, -25], [9, 1, -10]],
    light:   [[8, 1, -90], [8, -8, -90], [10, -4, -46], [8, -2, -56]],
    turn:    [[8, 1, -90], [6, -7, 8], [9, -3, 90], [8, -4, 160]],
    orbit:   [[8, 0, -72], [1, -11, -100], [12, -4, -25], [8, 1, 14]],
    read:    [[6, 1, -78], [5, -3, -98], [10, -1, -66], [8, 1, -73]],
    seal:    [[6, 2, -60], [0, -5, -156], [10, -2, -14], [9, 2, 24]],
    reflect: [[7, 1, -72], [2, -4, -123], [11, -1, -76], [6, 0, -92]],
    strum:   [[1, 2, -38], [0, -1, -63], [3, 2, -24], [2, 0, -44]],
    count:   [[5, 0, -32], [4, -2, -64], [8, -1, -8], [5, 1, 4]]
  };
  const grips = { spear: 10, sword: 2, staff: 9, bow: 7, lute: 7, orb: 9 };

  function sample(motion, swing) {
    const frames = poses[motion];
    if (!swing) return frames[0];
    const { t, windup, dur = windup + 0.16 } = swing, contact = t / windup;
    const step = contact < 0.65 ? contact / 0.65 : contact < 1 ? 1 + (contact - 0.65) / 0.35
      : 2 + Math.min(2, 2 * (t - windup) / (dur - windup));
    const i = Math.floor(step), a = frames[i % 4], b = frames[(i + 1) % 4];
    const mix = (1 - Math.cos(Math.PI * (step - i))) / 2;
    const rotation = (motion === 'turn' || motion === 'fan') && i === 3 ? 360 : 0;
    return [a[0] + (b[0] - a[0]) * mix, a[1] + (b[1] - a[1]) * mix,
      a[2] + (b[2] + rotation - a[2]) * mix];
  }

  FT.extend(FT.Renderer, class {
    drawBasicWeapon(ctx, u, x, y, scale) {
      const { weapon, motion, color } = u.type.attackProfile;
      const s = u.swing, img = FT.Sprites.weapon(weapon);
      const [reach, lift, degrees] = sample(motion, s);
      const angle = s?.angle ?? u.facing, side = Math.cos(angle) < 0 ? -1 : 1;
      const grip = grips[weapon] ?? 4;
      ctx.save();
      ctx.translate(x, y - 10 * scale);
      ctx.scale(side * scale, scale);
      ctx.rotate(Math.atan2(Math.sin(angle), Math.abs(Math.cos(angle))));
      if (motion === 'cross' || motion === 'punch') {
        ctx.save();
        ctx.translate(motion === 'cross' ? reach - 3 : 8 - reach / 2, -lift + 3);
        ctx.rotate(-degrees * Math.PI / 180);
        ctx.drawImage(img, -grip, -7);
        ctx.restore();
      }
      ctx.translate(reach, lift);
      ctx.rotate(degrees * Math.PI / 180);
      const thrown = s?.done && (motion === 'toss' || motion === 'seal');
      if (!thrown) ctx.drawImage(img, -grip, weapon === 'lute' ? -5 : -7);
      if (s && !s.done) {
        const charge = Math.min(1, s.t / (s.windup * 0.65));
        if (weapon === 'bow') {
          ctx.strokeStyle = '#fff5d8';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-4, -7);
          ctx.lineTo(-5 - charge * 7, 0);
          ctx.lineTo(-4, 7);
          ctx.stroke();
          ctx.drawImage(FT.Sprites.weapon('arrow'), -5 - charge * 7, -7);
        } else if (color) {
          ctx.fillStyle = color + '55';
          const tip = img.width - grip - 5, radius = 2 + charge * 4;
          ctx.fillRect(tip - radius, -radius, 2 * radius, 2 * radius);
          ctx.fillStyle = color;
          ctx.fillRect(tip - 1, -radius, 2, radius * 2);
          ctx.fillRect(tip - radius, -1, radius * 2, 2);
        }
      }
      ctx.restore();
    }

    drawJobShot(ctx, p, alpha) {
      const color = p.owner.type.attackProfile.color;
      ctx.save();
      ctx.translate(p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha - 8);
      ctx.rotate(p.angle);
      ctx.fillStyle = color + '66';
      ctx.fillRect(-17, -1, 16, 2);
      ctx.fillRect(-9, -2, 9, 4);
      ctx.fillStyle = ctx.strokeStyle = color;
      switch (p.shot) {
        case 'flask': case 'seal':
          ctx.rotate(this.clock * 15);
          ctx.drawImage(FT.Sprites.weapon(p.shot === 'flask' ? 'flask' : 'talisman'), -6, -5, 14, 10);
          break;
        case 'ray':
          ctx.fillRect(-12, -2, 18, 4);
          ctx.fillRect(0, -6, 2, 12);
          ctx.fillStyle = 'white';
          ctx.fillRect(-10, -1, 14, 2);
          break;
        case 'note':
          ctx.rotate(-p.angle + 0.16);
          ctx.fillRect(-4, 1, 6, 4);
          ctx.fillRect(0, -6, 2, 9);
          ctx.fillRect(1, -6, 5, 3);
          break;
        case 'wave':
          ctx.lineWidth = 2;
          for (const r of [4, 8, 12]) {
            ctx.beginPath();
            ctx.arc(-7, 0, r, -0.8, 0.8);
            ctx.stroke();
          }
          break;
        case 'shard': case 'prism':
          ctx.rotate(p.shot === 'prism' ? this.clock * 9 : Math.PI / 4);
          if (p.shot === 'shard') ctx.scale(1.4, 0.7);
          ctx.fillRect(-4, -4, 8, 8);
          ctx.fillStyle = '#fff';
          ctx.fillRect(-2, -2, 4, 4);
          break;
        case 'bead':
          for (const x of [-10, -4, 2]) ctx.fillRect(x, -2, 4, 4);
          break;
        case 'fire': case 'spirit':
          for (let i = 0; i < 3; i++) ctx.fillRect(-6 - i * 3, Math.sin(this.clock * 30 + i) * 3 - 2, 5, 4);
          ctx.beginPath();
          ctx.arc(0, 0, 5, 0, 7);
          ctx.fill();
          ctx.fillStyle = '#fff6ce';
          ctx.fillRect(-2, -2, 5, 5);
          break;
      }
      ctx.restore();
    }
  });
})();
