// 병사의 형편: 가까운 적, 포위, 휴식과 회복.
(function () {
  const C = FT.CONFIG;
  const Combat = FT.Combat;

  FT.extend(FT.Battle, class {
    // 가까운 적, 포위 여부, 나를 노리는 적의 수
    updateAwareness(dt) {
      for (const u of this.units) { u.attackers = 0; u.ground = this.map.groundAt(u.x, u.y); }
      for (const u of this.units) if (u.target && !u.target.dead && u !== this.controlled && u.target.team !== u.team) u.target.attackers++;
      const sr = C.combat.surroundRadius;
      for (const u of this.units) {
        let close = 0;
        this.grid.near(u.x, u.y, sr + 4, e => {
          if (!e.dead && e.team !== u.team && FT.dist(u, e) < sr + Math.max(0, u.r - 9)) close++;
        });
        u.surrounded = close >= C.combat.surroundCount;

        u.senseT -= dt;
        if (u.senseT <= 0 || (u.near && u.near.dead)) {
          u.senseT = 0.1;
          u.near = null; u.nearD = Infinity;
          this.grid.near(u.x, u.y, 320, e => {
            if (e.dead || e.team === u.team) return;
            const d = FT.dist(u, e);
            if (d < u.nearD) { u.nearD = d; u.near = e; }
          });
        }
      }
      // 집결 대형은 다가오는 적을 향한다.
      const c = this.controlled, [mx, my] = this.walk ? [c.wantX, c.wantY] : [this.input.mx, this.input.my];
      const want = c.nearD < 300 ? Math.atan2(c.near.y - c.y, c.near.x - c.x) : mx || my ? Math.atan2(my, mx) : this.formAngle;
      this.formAngle = FT.turnToward(this.formAngle, want, 2.5 * dt);
    }

    // 적과 떨어지면 피로가 풀린다. 뒤로 물러나 쉬는 병사는 체력도 빨리 회복한다.
    updateRest(dt) {
      const F = C.fatigue;
      for (const u of this.units) {
        u.resting = false;
        if (u.fatigue >= C.rally.earnAt) u.spent = true;
        const rear = u.team === 'ally' && u !== this.controlled && u.state === 'rest';
        const rule = rear ? C.rest.rear : C.rest.field;
        if (u.dead || u.nearD <= F.safeDist || this.time - Math.max(u.lastCombat, u.lastCast) <= rule.calmTime) continue;
        const still = !u.wantX && !u.wantY;
        Combat.addFatigue(u, -(still ? rule.fatigue : C.rest.moving) * dt);
        u.resting = still;
        const cap = u.type.hp * rule.hpCap;
        if (still && u.team === 'ally' && u.hp < cap) u.hp = Math.min(cap, u.hp + u.type.hp * rule.hpPerSec * dt);
      }
    }
  });
})();
