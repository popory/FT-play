// 전장 고유 규칙. 전투 시드와 고정 시간만 사용해 이어하기에서도 같은 위치와 시점에 발동한다.
(function () {
  const T = FT.TILE;
  const Field = FT.Field = {
    setup(b) {
      const m = b.map, kind = b.def.mapKind;
      b.points = [];
      b.rockfall = null;
      b.nextFall = 12;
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
      if (!b.points.length) return;
      for (const u of b.units) u.outpost = false;
      for (const p of b.points) {
        let allies = false, enemies = false;
        for (const u of b.units) {
          if (u.dead || FT.dist(u, p) > p.radius) continue;
          if (u.team === 'ally') allies = true; else enemies = true;
        }
        p.contested = allies && enemies;
        const sign = allies === enemies ? 0 : allies ? 1 : -1;
        p.meter = FT.clamp(p.meter + sign * dt / 2, -1, 1);
        const owner = p.meter >= 1 ? 'ally' : p.meter <= -1 ? 'enemy' :
          p.owner === 'ally' && p.meter > 0 || p.owner === 'enemy' && p.meter < 0 ? p.owner : '';
        if (owner !== p.owner) {
          p.owner = owner;
          if (owner) b.emit({ type: 'capture', point: p, team: owner });
        }
        if (owner) for (const u of b.units) {
          if (u.team === owner && FT.dist(u, p) < p.radius + 46) u.outpost = true;
        }
      }
    },
    // 협곡의 낙석은 경고 뒤 좁은 길 한 칸만 잠시 막는다. 다른 길이 없으면 잔해만 남긴다.
    fall(b, dt) {
      const m = b.map, f = b.rockfall;
      if (!f && b.time >= b.nextFall) {
        const u = b.controlled;
        const c = Math.floor(u.x / m.tile), r = Math.floor(u.y / m.tile);
        b.rockfall = { c, r, x: (c + 0.5) * m.tile, y: (r + 0.5) * m.tile, radius: 55, wait: 2.1, life: 4 };
        b.emit({ type: 'warn', x: u.x, y: u.y });
        b.emit({ type: 'notice', text: '낙석! 주황색 원을 벗어나세요', priority: 2.1 });
        b.nextFall = b.time + 18;
      }
      if (!f) return;
      if (f.wait > 0) {
        f.wait -= dt;
        if (f.wait > 0) return;
        b.emit({ type: 'slam', x: f.x, y: f.y, radius: f.radius });
        for (const u of b.units) {
          if (u.dead || FT.dist(u, f) > f.radius) continue;
          if (u.roll) { FT.Combat.dodge(b, u); continue; }
          // 낙석은 기절과 피로를 주되 직접 쓰러뜨리지 않는다.
          u.stun = Math.max(u.stun, 0.7);
          u.swing = null;
          FT.Combat.addFatigue(u, 18);
          u.hp = Math.min(u.hp, Math.max(1, u.hp - 12));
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
