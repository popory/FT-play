// 작전 지도: 전장을 고르고 출전하기 전에 실제 지형과 거점, 처음부터 보이는 적의 위치를 보여준다.
// 전투를 시작했을 때의 미니맵보다 많이 알려주지 않는다. 나중에 오는 무리와 수풀이나 안개에 가려진 적은 그리지 않는다.
(function () {
  const T = FT.TILE, PX = 4; // 지도에서 한 칸의 크기
  const COLOR = {
    [T.GRASS]: ['#6f9150', '#688a4b'], [T.WATER]: ['#3f7fae', '#4a8bb9'], [T.BRIDGE]: ['#c79a5f', '#b3854d'], [T.TREE]: ['#2c5638', '#356341'],
    [T.ROCK]: ['#777480', '#68656f'], [T.FOREST]: ['#477546', '#3e6a40'], [T.HILL]: ['#b5b068', '#ada75f']
  };
  const ROAD = '#a88a5c', ALLY = '#8fd0ff', FOE = '#ff5f52', GOAL = '#ffd95a', POINT = '#fff8e0', DARK = '#17131c';
  const drawn = new WeakMap(); // 후보마다 한 번만 그린다

  const terrain = (g, def) => {
    const at = (c, r) => def.cells[r * def.cols + c];
    const dot = (c, r, color) => { g.fillStyle = color; g.fillRect(c * PX, r * PX, PX, PX); };
    for (let r = 0; r < def.rows; r++) for (let c = 0; c < def.cols; c++) dot(c, r, COLOR[at(c, r)][(c + r) % 2]);
    for (const road of def.roads) {
      for (let i = 1; i < road.length; i++) {
        const [a, b] = [road[i - 1], road[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2) || 1;
        for (let k = 0; k <= n; k++) {
          const c = Math.floor(a[0] + (b[0] - a[0]) * k / n), r = Math.floor(a[1] + (b[1] - a[1]) * k / n);
          if (at(c, r) === T.GRASS) dot(c, r, ROAD);
        }
      }
    }
    // 언덕의 아랫변에 그늘을 넣어 높이가 보이게 한다.
    g.fillStyle = '#7c7843';
    for (let r = 0; r < def.rows - 1; r++) for (let c = 0; c < def.cols; c++) {
      if (at(c, r) === T.HILL && at(c, r + 1) !== T.HILL) g.fillRect(c * PX, r * PX + PX - 1, PX, 1);
    }
  };

  const draw = (run, option) => {
    const def = FT.makeStage(run.seed, option, run.party), field = { def, map: new FT.GameMap(def) };
    FT.Field.setup(field);
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
    canvas.className = 'field-map';
    canvas.width = def.cols * PX; canvas.height = def.rows * PX;
    terrain(g, def);

    const k = canvas.width / 156, s = PX / def.tile; // 넓은 전장을 줄여 보여도 표식의 크기는 같다
    const ring = (x, y, r, color) => {
      for (const [w, c] of [[4, DARK], [2, color]]) {
        g.strokeStyle = c; g.lineWidth = w * k;
        g.beginPath(); g.arc(x * s, y * s, r * s, 0, 7); g.stroke();
      }
    };
    // 촘촘히 선 부대가 테두리에 묻히지 않게, 어두운 바탕을 모두 깐 뒤에 색을 칠한다.
    const mark = (units, size, color) => {
      for (const [d, fill] of [[size + 1, DARK], [size, color]]) {
        g.fillStyle = fill;
        for (const { at: [c, r] } of units) g.fillRect(c * PX - d * k, r * PX - d * k, d * 2 * k, d * 2 * k);
      }
    };

    for (const p of field.points) ring(p.x, p.y, p.radius, POINT);
    const { goal } = def, radius = FT.GOALS[goal.kind].radius;
    if (radius) ring(goal.x, goal.y, radius, GOAL);

    const seen = def.groups.filter(q => q.arriveAt === undefined).flatMap(q => q.units)
      .filter(u => u.target || !def.perils.includes('fog') || def.allies.some(a => Math.hypot(a.at[0] - u.at[0], a.at[1] - u.at[1]) * def.tile <= FT.PERILS.fog.sight))
      .filter(u => u.target || def.mapKind !== 'forest' || field.map.at(Math.floor(u.at[0]), Math.floor(u.at[1])) !== T.FOREST);
    mark(seen.filter(u => !u.target), 1.4, FOE);
    mark(def.allies, 1.4, ALLY);
    mark(seen.filter(u => u.target), 4, FOE);
    if (radius) { // 군기나 목표의 깃발
      const x = goal.x * s, y = goal.y * s;
      g.fillStyle = DARK; g.fillRect(x - 2 * k, y - 10 * k, 11 * k, 13 * k);
      g.fillStyle = GOAL; g.fillRect(x - k, y - 9 * k, 1.5 * k, 11 * k); g.fillRect(x + k, y - 9 * k, 7 * k, 5 * k);
    }

    const label = `${FT.MAP_KINDS[option.map].name} 지도. ` + [
      field.points.length ? `${field.points[0].name} ${field.points.length}곳` : '', seen.length ? `보이는 적 ${seen.length}명` : '보이는 적 없음'
    ].filter(Boolean).join(', ');
    canvas.title = label;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', label);
    return canvas;
  };

  // el 안의 [data-field-map="후보 번호"]를 그 전장의 지도로 바꾼다.
  FT.ScreenParts.fieldMaps = (el, run) => {
    for (const slot of el.querySelectorAll('[data-field-map]')) {
      const option = run.options[slot.dataset.fieldMap];
      if (!drawn.has(option)) drawn.set(option, draw(run, option));
      slot.replaceWith(drawn.get(option));
    }
  };
  const key = (cls, text) => `<span><i class="${cls}"></i>${text}</span>`;
  FT.ScreenParts.mapLegend = options => {
    const has = f => options.some(f);
    const unseen = [has(o => FT.GOALS[o.goal].radius) && '나중에 오는 적', has(o => o.map === 'forest') && '수풀에 숨은 적', has(o => o.perils.includes('fog')) && '안개 속의 적'].filter(Boolean).join(', ');
    return key('ally', '우리 부대') + key('foe', '적') + (has(o => o.goal === 'slay') ? key('chief', '적장') : '') +
      (has(o => ['river', 'canyon', 'forest', 'hills', 'arena'].includes(o.map)) ? key('point', '거점') : '') + (has(o => FT.GOALS[o.goal].radius) ? key('flag', [has(o => o.goal === 'defend') && '군기', has(o => o.goal === 'breakthrough') && '목표 지점'].filter(Boolean).join(', ')) : '') +
      (unseen ? `<span>표시하지 않음: ${unseen}</span>` : '');
  };
})();
