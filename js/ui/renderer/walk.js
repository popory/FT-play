// 마우스와 터치로 누른 곳의 표시. 땅을 누르면 금빛 꺾쇠가 그 자리로 모이고, 적을 누르면 붉은 꺾쇠가 발밑을 따라다닌다.
(function () {
  // 네 귀퉁이의 꺾쇠. 바깥의 어두운 도트로 풀밭과 길 어디에서도 보이게 한다.
  function brackets(ctx, x, y, w, h, color) {
    for (const [ox, oy, sx, sy] of [[-w, -h, 1, 1], [w, -h, -1, 1], [-w, h, 1, -1], [w, h, -1, -1]]) {
      const px = Math.round(x + ox), py = Math.round(y + oy);
      const bar = (width, height, m) => ctx.fillRect(sx > 0 ? px - m : px - width - m, sy > 0 ? py - m : py - height - m, width + 2 * m, height + 2 * m);
      ctx.fillStyle = '#19243b'; bar(7, 2, 1); bar(2, 5, 1);
      ctx.fillStyle = color; bar(7, 2, 0); bar(2, 5, 0);
    }
  }

  // 금빛 꺾쇠 안에 밝은 윗면과 호박색 아랫면이 있는 작은 마름모를 찍는다.
  function waypoint(ctx, x, y) {
    const cx = Math.round(x), cy = Math.round(y);
    ctx.fillStyle = '#19243b';
    ctx.fillRect(cx - 1, cy - 4, 2, 8);
    ctx.fillRect(cx - 3, cy - 3, 6, 6);
    ctx.fillRect(cx - 4, cy - 1, 8, 2);
    ctx.fillStyle = '#ffdb8b';
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
    ctx.fillRect(cx - 3, cy - 1, 6, 2);
    ctx.fillStyle = '#fff6cd';
    ctx.fillRect(cx - 1, cy - 3, 2, 3);
    ctx.fillStyle = '#dd873e';
    ctx.fillRect(cx - 1, cy + 1, 2, 2);
  }

  FT.extend(FT.Renderer, class {
    // 땅에 붙은 표시라서 병사보다 먼저 그린다.
    drawWalk(ctx, alpha) {
      const w = this.b.walk, prev = this.walkMark;
      if (!w || this.b.controlled.dead || w.foe && (w.foe.dead || w.foe.hidden)) {
        this.walkMark = null;
        return;
      }
      // 마우스는 클릭할 때마다 모은다. 터치로 끌 때는 목적지가 계속 바뀌므로 반복하지 않는다.
      const clicked = !this.b.guided && !w.foe && w !== prev;
      if (!prev || clicked || w.foe !== prev.foe || this.clock < this.walkFrom) this.walkFrom = this.clock;
      this.walkMark = w;
      const age = this.clock - this.walkFrom, open = Math.max(0, 1 - age / 0.18) * 9;
      const { foe } = w;
      if (foe) {
        const s = foe.type.scale || 1;
        brackets(ctx, foe.px + (foe.x - foe.px) * alpha, foe.py + (foe.y - foe.py) * alpha + 1, 15 * s + open, 8 * s + open * 0.6, '#ff8064');
        return;
      }
      brackets(ctx, w.x, w.y + 3, 11 + open, 7 + open * 0.6, '#ffdb8b');
      waypoint(ctx, w.x, w.y + 3);
    }
  });
})();
