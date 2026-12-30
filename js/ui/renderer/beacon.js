// 망루의 봉화를 가졌을 때 거점에 놓이는 화로. 작은 불씨는 지금 차지하면 불이 오른다는 뜻이고, 연기는 아직 기다려야 한다는 뜻이다.
FT.extend(FT.Renderer, class {
  drawBeacons(ctx) {
    const b = this.b, R = FT.RELICS.beacon;
    if (!b.has('beacon')) return;
    ctx.save();
    for (const p of b.points) {
      const x = Math.round(p.x), y = Math.round(p.y), age = p.beaconAt === undefined ? Infinity : b.time - p.beaconAt;
      const beat = this.calm ? 0 : Math.floor(this.clock * 8) % 3;
      const dot = (dx, dy, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x + dx, y + dy, w, h); };
      if (age < 0.8) { // 북돋는 범위를 한 번 보여 준다
        ctx.globalAlpha = 1 - age / 0.8;
        ctx.strokeStyle = '#ffd58b';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, this.calm ? R.radius : R.radius * Math.min(1, age / 0.4), 0, 7); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // 쇠화로
      dot(-9, -8, 19, 7, '#1c1a28'); dot(-7, -1, 4, 6, '#1c1a28'); dot(4, -1, 4, 6, '#1c1a28');
      dot(-8, -7, 17, 2, '#dde3ee'); dot(-7, -5, 15, 3, '#66738c');
      dot(-6, -1, 2, 5, '#66738c'); dot(5, -1, 2, 5, '#66738c');
      if (age < R.time) {
        // 양 갈래 불꽃 끝과 불티만 흔들고, 가운데 밝은 심지는 화로에 붙여 둔다.
        const tilt = beat - 1;
        dot(-6, -19, 13, 11, '#983c31'); dot(-8, -16, 17, 6, '#983c31');
        dot(-3, -24, 8, 7, '#ba4426'); dot(-4 + tilt, -28, 5, 6, '#ba4426');
        dot(-5 + tilt, -31, 3, 5, '#ce5427'); dot(6, -23 + tilt, 3, 9, '#ce5427');
        dot(-6, -16, 13, 6, '#f47732'); dot(-4, -21, 9, 11, '#f47732');
        dot(-2 + tilt, -26, 4, 7, '#ff9034'); dot(4, -18, 4, 5, '#ff9034');
        dot(-4, -15, 9, 7, '#ffba42'); dot(-2, -20 - tilt, 4, 8, '#ffba42');
        dot(-2, -13, 5, 5, '#fff0ac'); dot(0, -16, 2, 5, '#fff0ac');
        dot(-10 + beat, -22 - beat * 2, 2, 3, '#ffb537'); dot(5 + beat, -31 + beat, 2, 2, '#ffe699');
      } else if (FT.Beacon.ready(b, p)) {
        dot(-4, -12, 9, 5, '#e8682f'); dot(-2, -15 - beat, 5, 7 + beat, '#ffab3d'); dot(-1, -11, 3, 3, '#ffe79a');
      } else {
        dot(-5, -10, 11, 3, '#3b3340');
        dot(-3 + beat, -17, 6, 6, '#72677a'); dot(-2 + beat, -18, 5, 5, '#e9e4ea');
        dot(1 - beat, -24, 5, 5, '#72677a'); dot(2 - beat, -25, 4, 4, '#d3ccd6');
        dot(-2 + beat, -30, 3, 3, '#797687'); dot(-2 + beat, -31, 3, 2, '#dddce6');
      }
    }
    ctx.restore();
  }
});
