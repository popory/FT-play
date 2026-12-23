// 고유 스킬 회전베기.
(function () {
  const Combat = FT.Combat;

  Combat.useSkill = function (b, u) {
    const sk = u.type.skill;
    if (!sk || u.skillCd > 0 || u.dead) return false;
    u.skillCd = sk.cooldown;
    Combat.addFatigue(u, sk.fatigue);
    if (sk.cheer) {
      for (const a of b.livingAllies()) {
        if (FT.dist(a, u) > sk.cheer.radius) continue;
        a.fatigue = Math.max(0, a.fatigue - sk.cheer.fatigue);
        FT.Relics.rally(b, a, sk.cheer.time);
      }
    }
    Combat.spin(b, u, sk.mult);
    if (sk.twice) b.echoes.push({ at: b.time + 0.35, unit: u, mult: sk.mult * sk.twice });
    return true;
  };

  Combat.spin = function (b, u, mult) {
    const sk = u.type.skill, targets = [];
    if (u.isHero && b.path === 'fury' && b.rank >= 3) mult *= 1.25;
    u.spin = 0.35;
    b.emit({ type: 'spin', x: u.x, y: u.y, radius: sk.radius });
    b.grid.near(u.x, u.y, sk.radius + 16, e => {
      if (!e.dead && e.team !== u.team && FT.dist(u, e) <= sk.radius + e.r) targets.push(e);
    });
    if (sk.leech) Combat.heal(b, u, Math.round(u.type.hp * sk.leech * targets.length));
    for (const e of targets) {
      if (!e.type.boss) e.swing = null; // 맞은 적은 휘두르던 공격이 끊긴다
      // 큰 기술을 준비하던 보스는 멈추지 않는다.
      if (sk.stun && !e.cast) { e.stun = Math.max(e.stun, e.type.boss ? sk.bossStun : sk.stun); e.swing = null; }
      Combat.damage(b, u, e, u.type.atk * mult, u.x, u.y, sk.knockback);
    }
  };
})();
