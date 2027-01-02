// 화면 밖의 위급한 영웅과 호령, 화약통, 우리 낙석, 달아나는 짐꾼을 알린다. 화면 안에서는 위급한 영웅과 호령을 부는 대장을 짚는다.
// 무엇을 알릴지는 js/sim/signals.js가 고르고, 여기서는 그리기만 한다. 목표를 가리키는 길잡이(guide.js)와 자리를 나눠 쓴다.
(function () {
  const MAX = 3; // 동시에 알리는 신호 수
  const DARK = '#211c30';
  // 전장의 예고와 같은 색을 쓴다. 호령은 보라, 화약통은 빨강, 우리 낙석은 하늘색 테두리의 주황, 짐꾼은 금빛, 위급한 영웅은 분홍빛 심장이다.
  const KINDS = {
    hero: { text: '영웅 위급', edge: '#ff8fa8', back: '#7a1838', ink: '#fff1f1', rows: [
      '..##...##..', '.####.####.', '#####.#####', '####.######', '####..#####', '.####.####.', '..##.####..', '...#.###...', '....###....', '.....#.....'] },
    horn: { text: '호령', edge: '#a765c9', back: '#4a2560', ink: '#ffd9ff', rows: [
      '........##.', '......##+#.', '....##+++#.', '..##+++++#.', '##+++++++#.', '..##+++++#.', '..+#.##++#.', '..+#...#+#.', '...##...##.'] },
    keg: { text: '화약통', edge: '#ff6a4d', back: '#6d2430', ink: '#ffe2a0', rows: [
      '........+..', '......+###.', '.....#..+..', '..+++++++..', '.#########.', '.+#++++.++.', '.+#++++.++.', '.+#++++.++.', '.#########.', '..+++++++..'] },
    fall: { text: '우리 낙석', edge: '#8fe9ff', back: '#7a4426', ink: '#ffe4a3', rows: [
      '....#....#.', '.#..#..#...', '.#.....#..#', '....##.....', '...####+...', '..###++++..', '.###+++++..', '.##+++++++.', '..+++++++..', '...+++++...'] },
    loot: { text: '짐꾼', edge: '#e8b64c', back: '#5a3c1e', ink: '#fff0b8', rows: [
      '...##.##...', '....###....', '...+++++...', '...#####...', '..#######..', '.####+####.', '.###+++###.', '.####+####.', '.#########.', '..#######..'] }
  };

  const images = {};
  function badge(kind) {
    if (images[kind]) return images[kind];
    const K = KINDS[kind], img = images[kind] = FT.Sprites.canvas(21, 21), g = img.getContext('2d');
    const plate = (inset, color) => {
      g.fillStyle = color;
      g.fillRect(inset + 2, inset, 17 - inset * 2, 21 - inset * 2);
      g.fillRect(inset, inset + 2, 21 - inset * 2, 17 - inset * 2);
    };
    plate(0, DARK); plate(1, K.edge); plate(3, K.back);
    const top = Math.round((21 - K.rows.length) / 2);
    K.rows.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '.') return;
      g.fillStyle = c === '#' ? K.ink : K.edge;
      g.fillRect(5 + x, top + y, 1, 1);
    }));
    return img;
  }

  // 전장 안과 가장자리에서 같은 문양을 쓴다. 심장 아래는 남은 체력, 나머지는 시간이나 거리다.
  function drawSignal(ctx, s, x, y) {
    ctx.drawImage(badge(s.kind), x - 10, y - 10);
    ctx.fillStyle = DARK;
    ctx.fillRect(x - 11, y + 11, 23, 5);
    ctx.fillStyle = KINDS[s.kind].ink;
    ctx.fillRect(x - 10, y + 12, Math.ceil(21 * s.left), 3);
  }

  FT.extend(FT.Renderer, class {
    drawEdgeCues(ctx) {
      const signals = FT.Signals.list(this.b);
      if (!signals.length) return;
      // 알림은 신호를 놓을 때만 피한다. 카메라가 따라가는 기준은 그대로 둔다.
      const toast = document.querySelector('#toast.show');
      const big = document.querySelector('#banner.show'), panels = [...this.panels];
      if (toast) panels.push(toast.getBoundingClientRect());
      if (big) {
        // 등장 애니메이션이 끝난 크기로 미리 비워 둬서 신호가 따라 움직이지 않게 한다.
        const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = big;
        panels.push({ left, top, width, height, right: left + width, bottom: top + height });
      }
      const v = this.view, p = this.pointerSpot, taken = [];
      if (p) {
        taken.push({ x: p.x, y: p.y, r: 23 });
        taken.push({ x: p.x - p.ux * p.gap, y: p.y - p.uy * p.gap, r: 15 });
      }
      const cues = { panels, taken, r: 26 };
      let shown = 0;
      for (const s of signals) {
        if (shown === MAX && s.kind !== 'horn') continue;
        const spot = this.edgeSpot(s, cues);
        if (!spot) continue;
        if (spot.local) {
          taken.push({ x: spot.x, y: spot.y, r: 19 });
          const x = Math.round(v.x + spot.x), y = Math.round(v.y + spot.y);
          drawSignal(ctx, s, x, y);
          // 짧은 도트 화살촉으로 문양의 주인을 가리킨다.
          ctx.fillStyle = s.kind === 'hero' ? KINDS.hero.edge : '#ffe098';
          for (let i = 0; i < 3; i++) {
            if (spot.side) ctx.fillRect(x + spot.side * (11 + i), y - 2 + i, 1, 5 - i * 2);
            else ctx.fillRect(x - 2 + i, y + (spot.below ? -11 - i : 16 + i), 5 - i * 2, 1);
          }
          continue;
        }
        if (shown === MAX) continue;
        shown++;
        taken.push({ x: spot.x, y: spot.y + spot.shift, r: cues.r });
        this.drawEdgeCue(ctx, s, spot, Math.round(v.x + spot.x), Math.round(v.y + spot.y));
      }
    }

    drawEdgeCue(ctx, s, spot, x, y) {
      const K = KINDS[s.kind], up = spot.shift > 0, tip = 12 + Math.max(0, spot.uy) * 5; // 아래를 가리킬 때는 화살촉을 시간 막대 밖으로 뺀다
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spot.a);
      for (const [r, color] of [[8, DARK], [5, K.edge]]) {
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.moveTo(tip, -r); ctx.lineTo(tip + r, 0); ctx.lineTo(tip, r); ctx.fill();
      }
      ctx.restore();
      drawSignal(ctx, s, x, y);
      // 위를 가리킬 때는 이름을 아래에 써서 화살촉을 가리지 않는다.
      this.label(ctx, K.text, x, up ? y + 23 : y - 17, 10, '#fff3c4');
    }
  });
})();
