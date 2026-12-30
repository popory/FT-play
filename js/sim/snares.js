// 숲의 사냥터. 차지한 동안 둘레의 정해진 자리에 덫을 깐다. 어디서 적을 맞을지 고를 이유를 만든다.
// 덫은 덫꾼의 것과 같은 목록(b.traps)에 넣어 같은 그림과 소리를 쓴다. 자리는 지도만 보고 정하므로 시드의 다른 결과를 바꾸지 않는다.
(function () {
  const S = FT.SNARE;
  // 덫의 주인. 묶는 시간과 범위를 병과 대신 알려준다. 병사가 아니므로 누구의 전적에도 남지 않는다.
  const OWNER = { team: 'ally', type: S };

  const Snares = FT.Snares = {
    // 가운데 (x, y)의 둘레에서 덫을 놓을 수 있는 자리들
    spots(map, x, y) {
      const list = [];
      for (let i = 0; i < S.spots; i++) {
        const a = (i + 0.5) * 2 * Math.PI / S.spots, at = { x: x + Math.cos(a) * S.ring, y: y + Math.sin(a) * S.ring };
        if (at.x > 0 && at.y > 0 && at.x < map.width && at.y < map.height && map.isClear(at.x, at.y, 8) && map.lineClear(x, y, at.x, at.y, 6)) list.push(at);
      }
      return list;
    },

    // 전장 가운데에 가까운 수풀부터 고른다.
    setup(b) {
      const m = b.map, tiles = [];
      const camp = { x: b.def.camp[0] * m.tile, y: b.def.camp[1] * m.tile };
      for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) {
        if (m.at(c, r) !== FT.TILE.FOREST) continue;
        const x = (c + 0.5) * m.tile, y = (r + 0.5) * m.tile;
        tiles.push({ x, y, d: Math.hypot(x - m.width / 2, y - m.height / 2) });
      }
      for (const { x, y } of tiles.sort((p, q) => p.d - q.d)) {
        if (b.points.length === S.count) break;
        if (FT.dist({ x, y }, camp) < S.camp || b.points.some(p => FT.dist(p, { x, y }) < S.apart)) continue;
        const spots = Snares.spots(m, x, y);
        if (spots.length >= S.least) b.points.push({ x, y, radius: S.radius, name: '사냥터', owner: '', meter: 0, contested: false, spots, nextTrap: 0 });
      }
    },

    // 가장 가까운 적 쪽의 빈자리부터 하나씩 깐다. 막 차지했으면 바로 하나를 깐다.
    update(b) {
      for (const p of b.points) {
        if (!p.spots) continue;
        if (p.owner !== 'ally') {
          if (b.traps.some(t => t.site === p)) b.traps = b.traps.filter(t => t.site !== p);
          continue;
        }
        if (b.time < p.nextTrap) continue;
        const free = p.spots.filter(s => !b.traps.some(t => t.site === p && t.x === s.x && t.y === s.y));
        if (!free.length) { p.nextTrap = b.time + S.every; continue; } // 밟히면 다시 까는 데 시간이 걸린다
        let foe = null;
        for (const u of b.units) {
          if (u.team === 'enemy' && !u.dead && !u.hidden && b.groups[u.group].active && (!foe || FT.dist(u, p) < FT.dist(foe, p))) foe = u;
        }
        const at = foe ? free.reduce((best, s) => (FT.dist(s, foe) < FT.dist(best, foe) ? s : best)) : free[0];
        b.traps.push({ ...at, px: p.x, py: p.y, owner: OWNER, site: p, from: b.time, ready: b.time + S.arm, until: Infinity });
        b.emit({ type: 'trap', x: at.x, y: at.y, mine: false });
        p.nextTrap = b.time + S.every;
        if (!b.snareTold) {
          b.snareTold = true;
          b.emit({ type: 'notice', text: '사냥터 둘레에 덫이 깔립니다. 밟은 적은 묶입니다', within: FT.CONFIG.notice.news });
        }
      }
    },

    // 낙석처럼 체력을 깎되 직접 쓰러뜨리지 않는다. 묶는 것은 덫꾼의 덫과 같다(combat/tactics.js).
    bite(e) {
      e.hp = Math.min(e.hp, Math.max(1, e.hp - S.loss));
      e.flash = 0.12;
    }
  };
})();
