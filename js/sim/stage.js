// 런 시드에서 스테이지 후보를 만들고, 고른 후보로 전투 정의(맵, 아군과 적의 배치, 승리 조건)를 만든다.
(function () {
  const C = FT.CONFIG.run;
  FT.LAST_STAGE = FT.STAGES.length;

  // n번째 스테이지의 후보 1~3개. 시드와 n만으로 정해지며, 앞에서 무엇을 골랐는지는 영향을 주지 않는다.
  // 후보끼리는 승리 조건, 지형, 적 부대, 난도, 보상, 악조건이 모두 다르다. 첫 스테이지와 보스는 하나로 고정이다.
  // allowed는 이 원정에 나올 수 있는 악조건이다. foes는 나올 수 있는 추가 병과다.
  FT.stageOptions = function (seed, n, allowed = Object.keys(FT.PERILS), foes = FT.EXTRA_FOES) {
    const spec = FT.STAGES[n - 1];
    const extra = Object.fromEntries(Object.entries(spec.extra || {}).filter(([t]) => foes.includes(t)));
    let porter = -1; // 약탈 짐꾼이 나오는 후보. 다른 추첨을 모두 마친 뒤에 정해 나머지 구성이 바뀌지 않게 한다
    const done = list => list.map((o, index) => ({
      perils: [], ...o, extra: index === porter ? { ...extra, raiderPorter: 1 } : extra, n, index, level: spec.level || 1, enemies: FT.enemyCount(n, o.goal, o.tier),
      captains: o.boss ? 0 : Math.max(spec.captains, o.goal === 'slay' ? 1 : 0) + ((o.perils || []).includes('elite') ? FT.PERILS.elite.captains : 0),
      gold: Math.round((C.gold + C.goldPerStage * n) * FT.TIERS[o.tier].gold / 5) * 5
    }));
    if (spec.boss) return done([{ goal: 'slay', map: 'arena', boss: spec.boss, theme: 'mixed', tier: 'boss', reward: 'relic' }]);
    if (n === 1) return done([{ goal: 'annihilate', map: 'river', theme: 'mixed', tier: 'normal', reward: 'relic' }]);
    const rng = FT.makeRng(FT.hash(seed, n, 5));
    const goals = FT.shuffle(rng, n <= 4 ? ['slay', 'defend', 'breakthrough'] : ['annihilate', 'slay', 'defend', 'breakthrough']);
    const maps = FT.shuffle(rng, ['river', 'canyon', 'forest', 'hills']);
    const themes = FT.shuffle(rng, Object.keys(FT.THEMES).filter(k => !FT.THEMES[k].main || spec.mix[FT.THEMES[k].main]));
    const rewards = FT.shuffle(rng, Object.keys(FT.REWARD_KINDS));
    const tiers = rng() < 0.6 ? ['normal', 'hard', 'deadly'] : ['normal', rng() < 0.6 ? 'hard' : 'deadly'];
    // 악조건은 고를 것이 많은 위험한 곳부터 나눠 준다.
    const left = FT.shuffle(rng, allowed), perils = [];
    for (let i = tiers.length - 1; i >= 0; i--) {
      perils[i] = FT.TIERS[tiers[i]].perils.map(when => left.splice(left.findIndex(id => {
        const p = FT.PERILS[id];
        return (when === 'any' || p.when === when) && !(p.except || []).includes(goals[i]);
      }), 1)[0]);
    }
    if (foes.includes('raiderPorter') && rng() < FT.LOOT.chance) porter = Math.floor(rng() * tiers.length);
    return done(tiers.map((tier, i) => ({ goal: goals[i], map: maps[i], theme: themes[i % themes.length], tier, reward: rewards[i], perils: perils[i] })));
  };

  // 후보의 적 구성: { 병과: 수 }. 합은 항상 enemies와 같다.
  FT.enemyRoster = function (o) {
    const spec = FT.STAGES[o.n - 1], mult = FT.THEMES[o.theme].mult, roster = {};
    const common = o.enemies - o.captains - (o.boss ? 1 : 0);
    const weights = Object.entries(spec.mix).map(([t, w]) => [t, w * (mult[t] || 1)]), sum = weights.reduce((s, [, w]) => s + w, 0);
    let acc = 0;
    for (const [type, w] of weights) { // 누적 반올림이라 합이 정확히 맞는다
      const from = Math.round(common * acc / sum);
      acc += w;
      roster[type] = Math.round(common * acc / sum) - from;
    }
    for (const [type, n] of Object.entries(o.extra || {})) {
      const some = Math.min(n, roster.raider);
      roster.raider -= some;
      roster[type] = some;
    }
    if (o.captains) roster.captain = o.captains;
    if (o.boss) roster[o.boss] = 1;
    return roster;
  };

  FT.makeStage = function (seed, plan, party) {
    const n = plan.n, spec = FT.STAGES[n - 1];
    const rng = FT.makeRng(FT.hash(seed, n, 1, plan.index));
    // 돌파전은 갈 길이 길어야 하므로 맵을 넓힌다. 미니맵 때문에 가로세로 비율은 3:2로 유지한다.
    const size = plan.goal === 'breakthrough' ? [spec.size[0] + 18, spec.size[1] + 12] : spec.size;
    const m = FT.makeMap(plan.map, rng, size, plan.goal === 'defend');
    const { cols, rows, cells, start, far } = m;
    const open = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && !FT.tileBlocked(cells[r * cols + c]);
    const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const taken = new Set();

    // 한 칸에 한 명씩, 가운데에서 이어진 칸으로 퍼지며 자리를 잡는다.
    const cluster = (cell, count) => {
      const seen = new Set([cell[1] * cols + cell[0]]), queue = [cell], out = [];
      for (let i = 0; i < queue.length && out.length < count; i++) {
        const [c, r] = queue[i], key = r * cols + c;
        if (!taken.has(key)) { taken.add(key); out.push([c, r]); }
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = (r + dr) * cols + c + dc;
          if (open(c + dc, r + dr) && !seen.has(k)) { seen.add(k); queue.push([c + dc, r + dr]); }
        }
      }
      return out;
    };
    // 근접은 facing 쪽, 원거리는 반대쪽에 세운다.
    const line = (units, cell, facing) => {
      const cells2 = cluster(cell, units.length).sort((a, b) => gap(a, facing) - gap(b, facing));
      const sorted = [...units].sort((a, b) => !!FT.UNIT_TYPES[a.type].ranged - !!FT.UNIT_TYPES[b.type].ranged);
      return sorted.map((u, i) => ({ ...u, at: [cells2[i][0] + 0.5, cells2[i][1] + 0.5] }));
    };
    // 조건에 맞는 칸 중에서 이미 고른 자리들과 가장 멀리 떨어진 칸
    const spread = (used, ok) => {
      let best = null, bestD = -1;
      for (let i = 0; i < 400 && (i < 60 || !best); i++) {
        const p = [Math.floor(rng() * cols), Math.floor(rng() * rows)];
        if (!open(...p) || !ok(p)) continue;
        const d = Math.min(99, ...used.map(q => gap(p, q)));
        if (d > bestD) { bestD = d; best = p; }
      }
      return best || far;
    };

    // ── 적 명단: 비율대로 뽑아 무리마다 고르게 나눈다 ──
    const { captain: captains = 0, raiderPorter: porters = 0, [plan.boss]: _, ...common } = FT.enemyRoster(plan);
    const list = Object.entries(common).flatMap(([type, count]) => Array.from({ length: count }, () => ({ type })));
    const packs = Array.from({ length: spec.groups }, () => []);
    list.forEach((u, i) => packs[i % packs.length].push(u));
    const last = packs[packs.length - 1];
    for (let i = 0; i < captains; i++) (i === 0 ? last : packs[packs.length - 1 - i % packs.length]).push({ type: 'captain', target: plan.goal === 'slay' && i === 0 });
    if (plan.boss) last.push({ type: plan.boss, target: true });

    // ── 배치 ──
    const peril = id => plan.perils.includes(id) && FT.PERILS[id];
    const kept = peril('ambush') ? 1 - FT.PERILS.ambush.loss : 1, pace = peril('rush') ? FT.PERILS.rush.pace : 1;
    const allies = line(party.map(p => ({ ...p, hp: p.hp * kept, member: p })), start, far);
    const onEdge = ([c, r]) => c <= 1 || r <= 1 || c >= cols - 2 || r >= rows - 2;
    const edgeNear = p => {
      let best = p, bestD = Infinity;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (onEdge([c, r]) && open(c, r) && gap([c, r], p) < bestD) { bestD = gap([c, r], p); best = [c, r]; }
      return best;
    };
    const goal = { kind: plan.goal };
    let groups, groupLull;

    if (plan.goal === 'defend') {
      const waves = packs.length, used = [];
      groups = packs.map((units, i) => {
        // 첫 무리는 정면에서, 다음부터는 아무 방향에서나 온다.
        const at = i === 0 ? edgeNear(far) : spread(used, p => onEdge(p) && gap(p, start) > 13);
        used.push(at);
        return { arriveAt: 3 + i * 66 * pace / waves, units: line(units, at, start) };
      });
      [goal.x, goal.y] = start.map(v => (v + 0.5) * m.tile);
    } else if (plan.goal === 'breakthrough') {
      // 길목마다 지키는 무리를 세우고, 나머지는 뒤에서 추격한다. 경비대가 네 무리 이상이면 간격이 좁아 한꺼번에 몰려온다.
      const road = m.roads[0], guards = Math.min(3, packs.length - 1);
      groups = packs.map((units, i) => {
        if (i >= guards) return { arriveAt: 35 + (i - guards) * 25, units: line(units, spread([far], p => onEdge(p) && gap(p, start) < 14), start) };
        const p = road[Math.round((road.length - 1) * (guards === 1 ? 0.7 : 0.45 + 0.5 * i / (guards - 1)))];
        return { advanceAt: Infinity, units: line(units, [Math.floor(p[0]), Math.floor(p[1])], start) };
      });
      [goal.x, goal.y] = far.map(v => (v + 0.5) * m.tile);
      goal.startDist = gap(start, far) * m.tile;
    } else {
      const posts = [far];
      while (posts.length < packs.length) posts.push(spread(posts, p => gap(p, start) > cols * 0.42 && !onEdge(p)));
      const order = posts.slice(1).sort((a, b) => gap(a, start) - gap(b, start)).concat([far]);
      groups = packs.map((units, i) => ({ advanceAt: 5 + i * spec.gap * pace, units: line(units, order[i], start) }));
      if (plan.goal === 'annihilate' || plan.boss) groupLull = 7 * pace;
      else groups[groups.length - 1].advanceAt += 15 * pace; // 적장은 부하를 먼저 보낸다
    }

    // 짐꾼은 싸움이 무르익을 때 가장자리에서 들어와 다른 가장자리로 나간다.
    let loot;
    if (porters) {
      const edges = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (onEdge([c, r]) && open(c, r) && !taken.has(r * cols + c)) edges.push([c, r]);
      const [from, to] = FT.Loot.route(rng, edges, start), [soon, late] = FT.LOOT.at;
      groups.push({ arriveAt: soon + rng() * (late - soon), units: line([{ type: 'raiderPorter' }], from, to) });
      loot = { exit: [to[0] + 0.5, to[1] + 0.5] };
    }

    return {
      n, level: plan.level, goal, boss: plan.boss, mapKind: plan.map, groups, groupLull, allies, cutoff: !!peril('cutoff'), perils: plan.perils, loot,
      tile: m.tile, cols, rows, cells, roads: m.roads, passes: m.passes,
      camp: [start[0] + 0.5, start[1] + 0.5], facing: far[0] > start[0] ? 0 : Math.PI
    };
  };
})();
