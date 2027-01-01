// 전장 고유 규칙. 전투 시드와 고정 시간만 사용해 이어하기에서도 같은 위치와 시점에 발동한다.
(function () {
  const T = FT.TILE;
  const Field = FT.Field = {
    setup(b) {
      const m = b.map, kind = b.def.mapKind;
      b.points = [];
      b.rockfall = null;
      b.nextFall = 12;
      if (kind === 'canyon') {
        for (const [c, r] of b.def.passes || []) {
          if (m.blocked(Math.floor(c), Math.floor(r))) continue;
          b.points.push({ x: c * m.tile, y: r * m.tile, radius: FT.CLIFF.radius, name: '벼랑목', owner: '', meter: 0, contested: false });
        }
      }
      if (kind === 'forest') FT.Snares.setup(b);
      if (kind === 'arena') FT.Ballista.setup(b);
      if (kind !== 'river' && kind !== 'hills') return;
      const river = kind === 'river', tiles = [];
      for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) {
        if (m.at(c, r) !== (river ? T.BRIDGE : T.HILL)) continue;
        const x = (c + 0.5) * m.tile, y = (r + 0.5) * m.tile;
        if (river && (m.at(c - 1, r) !== T.BRIDGE || m.at(c + 1, r) !== T.BRIDGE)) continue;
        tiles.push({ x, y, d: Math.hypot(x - m.width / 2, y - m.height / 2) });
      }
      for (const p of tiles.sort((a, c) => a.d - c.d)) {
        if (b.points.some(q => FT.dist(p, q) < (river ? 110 : 320))) continue;
        b.points.push({ ...p, radius: river ? 58 : 80, name: river ? '교두보' : '고지', owner: '', meter: 0, contested: false });
        if (!river && b.points.length === 2) break;
      }
    },
    update(b, dt) {
      if (b.def.mapKind === 'canyon') Field.fall(b, dt);
      if (b.def.mapKind === 'forest') {
        for (const u of b.units) {
          if (u.hidden) u.ambushUntil = b.time + 1.25;
          u.hidden = !u.isTarget && b.time >= u.markUntil && u.ground === T.FOREST && u.nearD > 125 && !u.swing && b.time - u.lastCombat > 2;
        }
      }
      FT.Fog.update(b);
      FT.Loot.update(b);
      if (!b.points.length) return;
      for (const u of b.units) {
        u.outpost = false;
        if (u.downhill && (u.fleeing || b.time > u.downhill.until)) u.downhill = null;
      }
      const pace = FT.Beacon.pace(b);
      for (const p of b.points) {
        let allies = false, enemies = false;
        for (const u of b.units) {
          if (u.dead || u.adrift || FT.Loot.is(u) || FT.dist(u, p) > p.radius) continue;
          if (u.team === 'ally') allies = true; else enemies = true;
        }
        p.contested = allies && enemies;
        const sign = allies === enemies ? 0 : allies ? 1 : -1;
        p.meter = FT.clamp(p.meter + sign * dt / 2 * (sign > 0 ? pace : 1), -1, 1);
        const owner = p.meter >= 1 ? 'ally' : p.meter <= -1 ? 'enemy' :
          p.owner === 'ally' && p.meter > 0 || p.owner === 'enemy' && p.meter < 0 ? p.owner : '';
        if (owner !== p.owner) {
          p.owner = owner;
          if (owner) b.emit({ type: 'capture', point: p, team: owner });
          if (owner === 'ally') FT.Beacon.onCapture(b, p);
          if (owner === 'ally' && b.def.mapKind === 'hills') FT.Downhill.tell(b);
          if (owner === 'ally' && b.def.mapKind === 'river') FT.River.tell(b);
          if (owner === 'ally' && p.load !== undefined) FT.Ballista.tell(b);
          if (b.def.mapKind === 'canyon' && !b.cliffTold && Field.holdsCliff(b)) {
            b.cliffTold = true;
            b.emit({ type: 'notice', text: '벼랑목을 더 많이 차지한 동안 낙석이 적 무리에 떨어집니다', within: FT.CONFIG.notice.news });
          }
        }
        // 벼랑목은 낙석이 떨어질 곳만 바꾸고 사냥터는 덫만 깔며 쇠뇌는 보스만 쏜다. 곁에 선 병사가 강해지지는 않는다.
        if (owner && b.def.mapKind !== 'canyon' && b.def.mapKind !== 'forest' && p.load === undefined) for (const u of b.units) {
          if (u.team === owner && FT.dist(u, p) < p.radius + 46) u.outpost = true;
        }
      }
      FT.Snares.update(b);
      FT.Ballista.update(b, dt);
    },
    // 우리가 벼랑목을 적보다 많이 차지했는가
    holdsCliff: b => b.points.reduce((n, p) => n + (p.owner === 'ally' ? 1 : p.owner === 'enemy' ? -1 : 0), 0) > 0,
    // 아군 안전과 적 수를 확인할 때부터 실제 예고 원과 같은 칸의 중심을 쓴다.
    landing(m, u) {
      const c = Math.floor(u.x / m.tile), r = Math.floor(u.y / m.tile);
      return { c, r, x: (c + 0.5) * m.tile, y: (r + 0.5) * m.tile };
    },
    // 차지한 벼랑목에서 닿는 적 가운데 가장 많이 모인 곳. 아군이 맞을 자리와 보이지 않는 적, 아직 움직이지 않은 무리는 고르지 않는다.
    cliffAim(b, radius) {
      const { range, crowd } = FT.CLIFF, held = b.points.filter(p => p.owner === 'ally');
      const foes = b.units.filter(u => u.team === 'enemy' && !u.dead && !u.hidden && b.groups[u.group].active);
      let best = null, most = crowd - 1;
      for (const e of foes) {
        const spot = Field.landing(b.map, e);
        if (!held.some(p => FT.dist(p, spot) <= range)) continue;
        const n = foes.filter(o => FT.dist(o, spot) <= radius).length;
        if (n <= most || b.units.some(u => u.team === 'ally' && !u.dead && FT.dist(u, spot) <= radius)) continue;
        most = n;
        best = spot;
      }
      return best;
    },
    // 협곡의 낙석은 경고 뒤 좁은 길 한 칸만 잠시 막는다. 다른 길이 없으면 잔해만 남긴다.
    fall(b, dt) {
      const m = b.map, f = b.rockfall;
      if (!f && b.time >= b.nextFall) {
        const ours = Field.holdsCliff(b), radius = FT.CLIFF.fallRadius;
        const spot = ours ? Field.cliffAim(b, radius) : Field.landing(m, b.controlled);
        if (!spot) { b.nextFall = b.time + FT.CLIFF.retry; return; }
        const wait = ours ? FT.CLIFF.wait : 2.1;
        b.rockfall = { ...spot, radius, wait, dur: wait, life: 4, ours };
        b.emit({ type: 'warn', x: spot.x, y: spot.y });
        if (ours) b.emit({ type: 'notice', text: '우리 낙석! 원 안에 들어가지 마세요', within: wait });
        else b.emit({ type: 'notice', text: '낙석! 주황색 원을 벗어나세요', priority: 2.1 });
        b.nextFall = b.time + (ours ? FT.CLIFF.every : 18);
      }
      if (!f) return;
      if (f.wait > 0) {
        f.wait -= dt;
        if (f.wait > 0) return;
        b.emit({ type: 'slam', x: f.x, y: f.y, radius: f.radius });
        for (const u of b.units) {
          if (u.dead || FT.dist(u, f) > f.radius) continue;
          if (u.roll) { FT.Combat.dodge(b, u); continue; }
          // 낙석은 기절과 피로를 주되 직접 쓰러뜨리지 않는다. 적은 더 오래 기절하고 더 크게 다친다.
          const foe = u.team === 'enemy';
          u.stun = Math.max(u.stun, foe ? FT.CLIFF.stun : 0.7);
          u.swing = null;
          FT.Combat.addFatigue(u, 18);
          u.hp = Math.min(u.hp, Math.max(1, u.hp - (foe ? FT.CLIFF.loss : 12)));
          u.flash = 0.12;
        }
        const i = f.r * m.cols + f.c;
        if (!m.blocked(f.c, f.r) && b.units.every(u => FT.dist(u, f) > 38)) {
          f.old = m.cells[i];
          m.cells[i] = T.ROCK;
          const open = [];
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (!m.blocked(f.c + dx, f.r + dy)) open.push([f.x + dx * m.tile, f.y + dy * m.tile]);
          }
          if (open.slice(1).every(to => m.findPath(...open[0], ...to))) f.block = true;
          else m.cells[i] = f.old;
          for (const u of b.units) u.pathT = 0;
        }
      } else if ((f.life -= dt) <= 0) {
        if (f.block) m.cells[f.r * m.cols + f.c] = f.old;
        b.rockfall = null;
        for (const u of b.units) u.pathT = 0;
      }
    }
  };
})();
