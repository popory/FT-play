// 터치 조작의 전투 규칙. 누른 곳까지 걸어가고, 누른 적을 쫓아가 싸운다. 그동안 공격과 스킬은 스스로 쓴다.
// 어디로 가고 언제 구를지는 플레이어가 정한다. 자동 전투(auto.js)와 달리 누르지 않은 곳으로는 움직이지 않는다.
(function () {
  const C = FT.CONFIG, T = C.touch;
  const Combat = FT.Combat;
  const angleTo = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);

  FT.extend(FT.Battle, class {
    setGuided(on) { this.guided = on; if (!on) this.walk = null; }

    // 막힌 곳을 누르면 그 옆의 설 수 있는 자리로 간다.
    walkTo(x, y) {
      const { map, controlled: u } = this;
      const spot = { x: FT.clamp(x, u.r, map.width - u.r), y: FT.clamp(y, u.r, map.height - u.r), r: u.r };
      if (!map.isClear(spot.x, spot.y, u.r)) map.resolve(spot);
      if (!map.isClear(spot.x, spot.y, u.r)) {
        const cell = map.nearestOpenCell(x, y);
        if (cell < 0) return;
        spot.x = (cell % map.cols + 0.5) * map.tile;
        spot.y = (Math.floor(cell / map.cols) + 0.5) * map.tile;
      }
      this.setWalk(spot.x, spot.y, null);
    }

    chase(foe) {
      if (!foe || foe.dead || foe.team === this.controlled.team) return;
      // 돕는 병과는 적을 때리지 않으므로 그 자리로 가기만 한다.
      if (this.controlled.type.support) this.walkTo(foe.x, foe.y); else this.setWalk(foe.x, foe.y, foe);
    }

    // from과 t는 막혀서 제자리걸음을 하는지 볼 때 쓴다.
    setWalk(x, y, foe) {
      const u = this.controlled;
      this.walk = { x, y, foe, from: { x: u.x, y: u.y }, t: 0 };
      u.path = null; u.pathT = 0;
    }

    // 두 번 누른 쪽으로 구른다. 자기 발밑을 눌렀으면 방향 없이 굴러 가까운 적에게서 물러난다.
    rollToWalk(u) {
      const w = this.walk, d = FT.dist(w, u), here = d < T.self;
      if (!Combat.startRoll(this, u, here ? 0 : w.x - u.x, here ? 0 : w.y - u.y)) return;
      if (here || !w.foe && d < u.type.roll.dist) this.walk = null; // 굴러서 지나친 자리로 되돌아가지 않는다
    }

    guide(u, dt) {
      if (u.type.skill && worthSkill(this, u)) Combat.useSkill(this, u);
      const walking = !!this.walk && this.walkOn(u, this.walk, dt), foe = this.walk && this.walk.foe;
      if (!walking && !u.swing && !u.type.support) {
        const t = foe || u.nearD < C.fatigue.safeDist && u.near && !u.near.dead && !u.near.hidden && u.near;
        if (t) u.facing = FT.turnToward(u.facing, angleTo(u, t), 7 * dt);
      }
      if (!Combat.canAttack(u)) return;
      const t = foe && FT.dist(u, foe) <= Combat.reach(u, foe) ? foe : walking ? inTheWay(this, u) : Combat.findInFront(this, u, u.facing, 2);
      if (t) Combat.startAttack(this, u, t, angleTo(u, t));
    }

    // 목적지로 한 걸음 간다. 걷고 있으면 true. 다 왔거나 막혀서 나아가지 못하면 그만둔다.
    walkOn(u, w, dt) {
      const { foe } = w;
      if (foe) {
        if (foe.dead || foe.hidden) { this.walk = null; return false; }
        w.x = foe.x; w.y = foe.y;
        return FT.AI.moveToward(this, u, foe.x, foe.y, Combat.reach(u, foe) * 0.85, dt);
      }
      const moving = FT.AI.moveToward(this, u, w.x, w.y, T.arrive, dt);
      w.t = u.swing ? 0 : w.t + dt; // 길을 막은 적을 베는 동안은 막힌 것으로 치지 않는다
      const stuck = w.t >= T.stuck && FT.dist(u, w.from) < 5;
      if (w.t >= T.stuck || u.swing) { w.t = 0; w.from.x = u.x; w.from.y = u.y; }
      // 곧 구를 참이면 방향을 잃지 않도록 목적지를 남긴다.
      if ((!moving || stuck) && !this.input.roll) this.walk = null;
      return moving;
    }
  });

  // 걷는 쪽을 가로막은 적. 옆이나 뒤의 적은 두고 간다. 그래야 물러날 때 붙잡히지 않는다.
  function inTheWay(b, u) {
    if (u.type.ranged || u.type.support) return null;
    const ahead = Math.atan2(u.wantY, u.wantX), t = Combat.findInFront(b, u, ahead, 2);
    return t && Math.abs(FT.angleDiff(angleTo(u, t), ahead)) < T.ahead * Math.PI / 180 ? t : null;
  }

  // 둘러싸였거나, 탈진하지 않는 선에서 여럿을 함께 벨 수 있을 때. 보스는 혼자여도 쓴다.
  function worthSkill(b, u) {
    const sk = u.type.skill;
    if (u.skillCd > 0) return false;
    if (u.surrounded) return true;
    if (u.fatigue + sk.fatigue >= C.fatigue.exhausted) return false;
    let n = 0;
    b.grid.near(u.x, u.y, sk.radius + 16, e => {
      if (!e.dead && !e.hidden && e.team !== u.team && FT.dist(u, e) <= sk.radius + e.r) n += e.type.boss ? T.skillFoes : 1;
    });
    return n >= T.skillFoes;
  }
})();
