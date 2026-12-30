// 플레이어가 직접 움직이는 병사.
(function () {
  const C = FT.CONFIG;
  const Combat = FT.Combat;

  FT.extend(FT.Battle, class {
    control(u) {
      if (!u || u.dead || u === this.controlled) return;
      this.controlled.thinkT = 0;
      this.controlled = u;
      u.downhill = null; // 부대의 돌격을 벗어나 직접 움직인 거리는 내리닫이에 쓰지 않는다
      u.fleeing = false;
      u.target = null;
      u.path = null;
      this.idleTime = 0;
      this.walk = null;
      this.emit({ type: 'control', unit: u });
    }

    cycleControl(dir) {
      const list = this.livingAllies().filter(u => !u.summoned); // 지원병은 명령만 따른다
      const i = list.indexOf(this.controlled);
      this.control(list[(i + dir + list.length) % list.length]);
    }

    playerControl(u, dt) {
      const inp = this.input;
      const len = Math.hypot(inp.mx, inp.my);
      if (len || inp.attack) this.walk = null; // 누른 곳으로 걷던 중이라도 키보드가 먼저다
      u.wantX = len ? inp.mx / Math.max(1, len) : 0;
      u.wantY = len ? inp.my / Math.max(1, len) : 0;
      u.state = 'engage';
      this.idleTime = len || inp.attack || inp.skill || inp.roll || this.walk ? 0 : this.idleTime + dt;
      if (inp.roll && !u.roll && !(u.rollCd > 0 && u.rollCd <= u.type.roll.buffer)) {
        inp.roll = false;
        if (!u.type.roll) this.emit({ type: 'shout', unit: u, text: '구르기는 영웅만 할 수 있음' });
        else if (this.walk) this.rollToWalk(u);
        else Combat.startRoll(this, u, u.wantX, u.wantY);
      }
      if (u.roll) return; // 구르는 동안 누른 스킬은 일어서면서 쓴다
      if (len && !u.swing) u.facing = FT.turnToward(u.facing, Math.atan2(inp.my, inp.mx), 14 * dt);

      if (inp.skill) {
        inp.skill = false;
        if (!u.type.skill) this.emit({ type: 'shout', unit: u, text: '고유 스킬 없음' });
        else Combat.useSkill(this, u);
      }
      if (this.guided && !len && !inp.attack) return this.guide(u, dt); // battle/walk.js
      // 마우스는 경로만 맡긴다. 공격과 스킬은 키보드 조작을 유지한다.
      if (this.walk) return this.walkOn(u, this.walk, dt);
      const auto = this.idleTime > C.ai.autoCounterDelay;
      if ((inp.attack || auto) && Combat.canAttack(u)) {
        const t = Combat.findInFront(this, u, u.facing, 2);
        if (t) Combat.startAttack(this, u, t, Math.atan2(t.y - u.y, t.x - u.x));
        else if (inp.attack && (!u.type.ranged || u.type.tactic === 'trap')) Combat.startAttack(this, u, null, u.facing);
      }
    }
  });
})();
