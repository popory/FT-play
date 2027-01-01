// 싸움의 바탕 규칙: 속도와 사거리, 피해와 체력, 싸울 상대 고르기. 공격 방법별 코드는 combat 폴더에 있다.
(function () {
  const C = FT.CONFIG;
  const DEG = Math.PI / 180;
  const Combat = FT.Combat = {};

  // 분노한 보스는 빨라지고, 서리 화살에 맞으면 느려진다.
  const rage = u => (u.enraged ? u.type.enrage.mult : 1) * (u.chill > 0 ? 1 - FT.RELICS.frost.slow : 1);

  Combat.attackSpeedMult = u => rage(u) * u.boost.tempo * (
    u.fatigue >= C.fatigue.exhausted ? C.fatigue.exhaustedMult :
    u.fatigue >= C.fatigue.tired ? C.fatigue.tiredAttackMult : 1);

  Combat.moveSpeed = u => rage(u) * u.boost.speed *
    u.type.speed * (u.fatigue >= C.fatigue.exhausted ? C.fatigue.exhaustedMult : 1) *
    (u.ground === FT.TILE.FOREST ? C.terrain.forestSpeed : 1);

  Combat.rallied = (b, u) => b.time < u.rallyUntil;

  Combat.addFatigue = (u, v) => { u.fatigue = FT.clamp(u.fatigue + (v > 0 ? v * (u.type.stamina || 1) * u.boost.tire : v), 0, 100); };

  Combat.heal = function (b, u, amount, caster) {
    const got = Math.min(amount, u.type.hp - u.hp);
    if (got <= 0) return;
    u.hp += got;
    if (caster) caster.healed += got;
    b.emit({ type: 'heal', x: u.x, y: u.y, unit: u, amount: Math.round(got) });
  };

  // 언덕에 선 원거리 병사는 더 멀리 쏜다.
  Combat.rangeOf = u => u.type.range * (u.type.ranged && u.ground === FT.TILE.HILL ? C.terrain.hillRange : 1);

  // 큰 적은 몸집만큼 멀리서도 닿는다.
  Combat.reach = (u, target) => Combat.rangeOf(u) + Math.max(0, target.r - 9);

  // (fromX, fromY)에서 들어온 공격이 측면이나 후면인가
  Combat.isFlank = (target, fromX, fromY) =>
    Math.abs(FT.angleDiff(Math.atan2(fromY - target.y, fromX - target.x), target.facing)) > C.combat.frontArc * DEG;

  // 굴러서 피했으면 false를 돌려준다.
  Combat.damage = function (b, attacker, target, atk, fromX, fromY, knock, melee) {
    if (target.dead) return;
    if (target.roll) { Combat.dodge(b, target); return false; }
    if (target === b.hero && b.jobField?.id === 'dragon') return false;
    if (target === b.hero && b.jobField?.id === 'samurai' && attacker.team === 'enemy') {
      b.jobField = null;
      const j = FT.JOBS.samurai;
      target.facing = Math.atan2(attacker.y - target.y, attacker.x - target.x);
      b.emit({ type: 'jobArt', id: 'samurai', x: target.x, y: target.y, angle: target.facing });
      for (const u of b.units) if (!u.dead && u.team === 'enemy' && FT.dist(u, target) <= j.radius &&
        Math.abs(FT.angleDiff(Math.atan2(u.y - target.y, u.x - target.x), target.facing)) <= Math.PI / 2)
        Combat.damage(b, target, u, target.type.atk * j.power, target.x, target.y, 0);
      return false;
    }
    FT.Bait.strike(b, attacker, target); // 유인에 걸린 적은 여기서 기절해 방어력을 잃는다
    if (melee) FT.Pincer.strike(b, attacker, target, fromX, fromY); // 협공당한 적도 같다
    atk *= attacker.boost.attack;
    if (attacker.hidden || b.time < attacker.ambushUntil) {
      atk *= 1.3;
      attacker.hidden = false;
      attacker.ambushUntil = 0;
    }
    if (attacker.outpost && b.def.mapKind === 'hills') atk *= 1.12;
    if (target.outpost && b.def.mapKind === 'river') atk *= 0.85;
    if (Combat.rallied(b, attacker)) atk *= C.rally.attackMult;
    const armor = target.stun > 0 ? 0 : target.type.armor * (target.surrounded ? C.combat.surroundArmorMult : 1);
    const flank = Combat.isFlank(target, fromX, fromY);
    let dmg = Math.max(1, atk - armor / 2) * FT.Relics.hitMult(b, attacker, target, flank);
    dmg *= 1 - C.combat.variance + b.rng() * C.combat.variance * 2;
    if (target.team === 'ally' && target !== b.controlled && !target.fleeing) {
      const order = b.orderOf(target);
      if (order.name === 'hold' && !flank && !b.has('stakes') && FT.dist(target, order.spots.get(target) || target) < 20) dmg *= 0.8;
      if (order.name === 'retreat' && !b.has('boots') && b.time < order.coverUntil) dmg *= 0.75;
    }
    dmg *= FT.coverMult(b, target);
    const a = Math.atan2(target.y - fromY, target.x - fromX);
    target.kx += Math.cos(a) * knock / target.type.mass;
    target.ky += Math.sin(a) * knock / target.type.mass;
    Combat.addFatigue(target, C.fatigue.perHit);
    dmg = Combat.creditMark(b, target, attacker, dmg);
    Combat.creditSong(b, attacker, dmg);
    Combat.hurt(b, attacker, target, dmg, flank);
    FT.Relics.afterHit(b, attacker, target, melee);
  };

  // 방어와 방향을 따지지 않고 체력을 깎는다. 유물의 폭발과 가시도 이 길로 들어온다.
  Combat.hurt = function (b, attacker, target, amount, flank = false) {
    if (target.dead) return;
    target.lastCombat = b.time;
    attacker.lastCombat = b.time;
    target.hitBy = attacker;
    const dmg = FT.guardHero(b, target, Combat.absorb(b, target, Math.max(1, Math.round(amount))));
    if (dmg <= 0) return;
    const by = attacker.master || attacker; // 혼령의 공은 불러낸 강령술사에게 돌린다
    by.damage += Math.min(dmg, target.hp);
    target.hp -= dmg;
    target.flash = 0.1;
    b.stats.firstHit ??= b.time;
    b.stats.damage[attacker.team] += dmg;
    const mine = attacker === b.controlled;
    b.emit({ type: 'hit', targetId: target.id, unit: target, x: target.x, y: target.y, amount: dmg, flank, team: target.team, controlled: target === b.controlled, mine, metal: target.type.armor >= 9, weapon: attacker.type.weapon });
    if (target.hp > 0 || FT.Relics.saves(b, target)) return;
    target.hp = 0;
    target.dead = true;
    b.emit({ type: 'death', unit: target, x: target.x, y: target.y, mine });
    if (target.team === 'enemy') { FT.Honors.kill(b, by); Combat.bury(b, target); Combat.leaderFell(b, target); FT.Keg.drop(b, attacker, target); FT.Loot.fell(b, target); }
    if (target.team === 'enemy' && attacker.type.skill) attacker.skillCd = Math.max(0, attacker.skillCd - attacker.type.skill.refund);
    FT.Relics.onDeath(b, attacker, target);
  };

  // 치료할 아군. 많이 다친 병사가 먼저고, 비슷하면 영웅과 이미 치료하던 병사가 먼저다.
  Combat.findWounded = function (b, u, radius, ok) {
    let best = null, low = Infinity;
    for (const a of b.livingAllies()) {
      if (a === u || a.hp >= a.type.hp * 0.95 || FT.dist(a, u) > radius || (ok && !ok(a))) continue;
      const hp = a.hp / a.type.hp - (a.isHero ? 0.1 : 0) - (u.target === a ? 0.05 : 0);
      if (hp < low) { low = hp; best = a; }
    }
    return best;
  };

  // 바라보는 방향의 적을 우선하되, 사거리 안이면 옆의 적도 고른다.
  Combat.findInFront = function (b, u, angle, slack) {
    if (u.type.support) return Combat.SUPPORT[u.type.support].pick(b, u, Combat.rangeOf(u));
    let best = null, bestScore = Infinity;
    b.grid.near(u.x, u.y, Combat.rangeOf(u) + 20, e => {
      if (e.dead || e.hidden || e.team === u.team) return;
      const d = FT.dist(u, e);
      if (d > Combat.reach(u, e) + slack) return;
      const off = Math.abs(FT.angleDiff(Math.atan2(e.y - u.y, e.x - u.x), angle));
      const score = d + off * (u.type.ranged ? 160 : 22);
      if (score < bestScore) { bestScore = score; best = e; }
    });
    return best;
  };
})();
