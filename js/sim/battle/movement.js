// 이동과 서로 밀어내기.
(function () {
  const Combat = FT.Combat;

  FT.extend(FT.Battle, class {
    move(dt) {
      for (const u of this.units) {
        if (u.dead) continue;
        if (u.roll) { Combat.moveRoll(u, dt); continue; }
        const sp = Combat.moveSpeed(u) * (u.swing ? 0.4 : 1);
        const k = Math.min(1, dt * 14);
        u.vx += (u.wantX * sp - u.vx) * k;
        u.vy += (u.wantY * sp - u.vy) * k;
        u.x += (u.vx + u.kx) * dt;
        u.y += (u.vy + u.ky) * dt;
        const decay = Math.exp(-10 * dt);
        u.kx *= decay; u.ky *= decay;
      }
      this.grid.rebuild(this.units);
      for (let i = 0; i < 2; i++) this.separate();
      for (const u of this.units) {
        const { x, y } = u;
        this.map.resolve(u);
        if (u.x !== x || u.y !== y) Combat.hitWall(this, u, u.x - x, u.y - y);
        u.walked += Math.hypot(u.x - u.px, u.y - u.py);
      }
    }

    // 버티고 선 유닛은 무겁게 취급해 앞줄이 길을 막게 한다.
    // 조작 캐릭터가 움직이면 아군은 비켜선다. 그러지 않으면 좁은 길에서 자기 대형에 갇힌다.
    separate() {
      const lead = this.controlled, leading = !!(lead.wantX || lead.wantY);
      const weight = u => u.type.mass * (u.wantX || u.wantY ? 1 : 4);
      for (const a of this.units) {
        if (a.dead || a.roll) continue; // 구르는 사람은 사이로 빠져나간다
        this.grid.near(a.x, a.y, a.r + 14, o => {
          if (o.id <= a.id || o.dead || o.roll) return;
          let dx = o.x - a.x, dy = o.y - a.y;
          let d = Math.hypot(dx, dy);
          const min = a.r + o.r;
          if (d >= min) return;
          if (d < 0.01) { dx = (a.id % 2 ? 1 : -1) * 0.1; dy = 0.1; d = 0.14; }
          const wa = weight(a), wo = weight(o), push = (min - d) / d;
          const yields = leading && a.team === o.team;
          const ka = yields && a === lead ? FT.CONFIG.leadGive : yields && o === lead ? 1 - FT.CONFIG.leadGive : wo / (wa + wo);
          a.x -= dx * push * ka; a.y -= dy * push * ka;
          o.x += dx * push * (1 - ka); o.y += dy * push * (1 - ka);
        });
      }
    }
  });
})();
