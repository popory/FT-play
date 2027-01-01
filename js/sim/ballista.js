// 결전지의 성벽 쇠뇌. 진영에서 보스를 기다릴지, 앞으로 나가 쇠뇌를 끼고 싸울지 고를 이유를 만든다.
// 자리는 지도만 보고 정하고 무작위 값을 쓰지 않으므로, 시드의 다른 결과를 바꾸지 않는다.
(function () {
  const S = FT.BALLISTA;

  const Ballista = FT.Ballista = {
    // 보스전에서만 놓는다. 한 대는 진영 앞, 한 대는 전장 가운데에서 가장 가까운 트인 칸에 둔다.
    setup(b) {
      if (!b.def.boss) return;
      const m = b.map, tiles = [], boss = b.def.groups.flatMap(g => g.units).find(u => u.type === b.def.boss);
      const camp = { x: b.def.camp[0] * m.tile, y: b.def.camp[1] * m.tile }, den = { x: boss.at[0] * m.tile, y: boss.at[1] * m.tile };
      for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) {
        if (m.at(c, r) !== FT.TILE.GRASS) continue;
        const x = (c + 0.5) * m.tile, y = (r + 0.5) * m.tile;
        tiles.push({ x, y });
      }
      const mid = { x: m.width / 2, y: m.height / 2 }, k = Math.min(1, S.front / FT.dist(camp, mid));
      for (const to of [{ x: camp.x + (mid.x - camp.x) * k, y: camp.y + (mid.y - camp.y) * k }, mid]) {
        let best = null;
        for (const at of tiles) {
          if (best && FT.dist(at, to) >= FT.dist(best, to)) continue;
          if (FT.dist(at, camp) < S.camp || FT.dist(at, den) < S.far || b.points.some(p => FT.dist(p, at) < S.apart) || !m.isClear(at.x, at.y, S.clear)) continue;
          best = at;
        }
        if (best) b.points.push({ ...best, radius: S.radius, name: '성벽 쇠뇌', owner: '', meter: 0, contested: false, load: 0, shot: null });
      }
    },

    // 곁에서 쇠뇌를 다루는 병사가 있는가. 적과 다투는 동안에는 다루지 못한다. 혼령과 돌짐승, 도망치는 병사는 세지 않는다.
    manned: (b, p) => p.owner === 'ally' && !p.contested && b.units.some(u => u.team === 'ally' && !u.dead && !u.fleeing && !u.spirit && !u.stone && FT.dist(u, p) <= p.radius),

    // 지금 쏘면 닿는 보스. 바위나 나무가 가리면 닿지 않는다.
    mark: (b, p) => b.targets.find(u => u.type.boss && !u.dead && FT.dist(u, p) <= S.range && b.map.lineClear(p.x, p.y, u.x, u.y, 4)),

    ready: (b, p) => p.load >= 1 && !p.shot && Ballista.manned(b, p),

    update(b, dt) {
      for (const p of b.points) {
        if (p.load === undefined) continue;
        // 누적 시간의 반올림 오차로 명중이 한 틱 늦어지지 않도록 가장 가까운 틱에 판정한다.
        if (p.shot) { if (b.time + dt / 2 >= p.shot.at) land(b, p); continue; }
        if (p.owner !== 'ally') { p.load = 0; continue; }
        if (p.load < 1 && Ballista.manned(b, p)) p.load = Math.min(1, p.load + dt / S.load);
      }
      for (const u of b.targets) {
        if (u.dead || !u.cast || u.cast.wait < S.aim + S.fly || dashesIntoWall(b, u) || b.points.some(p => p.shot)) continue;
        const near = b.points.filter(p => p.load !== undefined && Ballista.ready(b, p) && Ballista.mark(b, p) === u).sort((p, q) => FT.dist(p, u) - FT.dist(q, u))[0];
        if (!near) continue;
        near.load = 0;
        near.shot = { unit: u, cast: u.cast, from: b.time + S.aim, at: b.time + S.aim + S.fly };
      }
    },

    tell(b) {
      if (b.ballistaTold) return;
      b.ballistaTold = true;
      b.emit({ type: 'notice', text: '쇠뇌 곁에 병사를 남기면 장전됩니다. 보스의 큰 기술을 쏘아 끊습니다', within: FT.CONFIG.notice.news });
    }
  };

  // 바위나 나무에 부딪힐 돌진은 쏘지 않는다. 꾀어낸 쪽이 더 오래 기절시킨다.
  function dashesIntoWall(b, u) {
    if (u.cast.name !== 'charge') return false;
    const { angle, left } = u.cast;
    return !b.map.lineClear(u.x, u.y, u.x + Math.cos(angle) * left, u.y + Math.sin(angle) * left, u.r - 1);
  }

  function land(b, p) {
    const { unit: u, cast } = p.shot;
    p.shot = null;
    if (u.dead) return;
    if (u.cast === cast) { // 준비하던 기술과 바닥의 예고를 함께 거둔다
      u.cast = null;
      b.telegraphs = b.telegraphs.filter(t => t.owner !== u);
      b.emit({ type: 'notice', text: '쇠뇌가 보스의 기술을 끊었습니다! 지금 방어력 0', priority: S.stun });
    }
    u.swing = null;
    u.stun = Math.max(u.stun, S.stun);
    u.hp = Math.min(u.hp, Math.max(1, u.hp - S.loss));
    u.flash = 0.12;
    b.emit({ type: 'crash', x: u.x, y: u.y, unit: u });
  }
})();
