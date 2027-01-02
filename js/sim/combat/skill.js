// 영웅의 고유 스킬. 로웬은 제자리에서 돌며 베고, 다른 영웅은 자리나 덧붙는 효과가 다르다(data/heroes.js).
(function () {
  const C = FT.CONFIG;
  const Combat = FT.Combat;

  Combat.useSkill = function (b, u) {
    if (!u.isHero) return !b.legacySkill && Combat.useUnitSkill(b, u);
    const sk = u.type.skill;
    if (!sk || u.skillCd > 0 || u.dead) return false;
    const at = Combat.skillRange(b, u) ? Combat.skillAim(b, u) : u;
    if (!at) {
      b.emit({ type: 'shout', unit: u, text: '스킬이 닿는 적 없음' });
      return false;
    }
    u.skillCd = sk.cooldown;
    Combat.addFatigue(u, sk.fatigue);
    if (sk.blink) blink(b, u, at.foe);
    if (sk.cheer) {
      for (const a of b.livingAllies()) {
        if (FT.dist(a, u) > sk.cheer.radius) continue;
        a.fatigue = Math.max(0, a.fatigue - sk.cheer.fatigue);
        FT.Relics.rally(b, a, sk.cheer.time);
      }
    }
    if (sk.bless) for (const a of b.livingAllies()) if (FT.dist(a, u) <= sk.radius + a.r) Combat.heal(b, a, a.type.hp * sk.bless, u);
    const spot = at !== u && !sk.blink ? { x: at.x, y: at.y } : null; // 멀리 쓰는 스킬은 떨어진 자리가 정해진다
    Combat.spin(b, u, sk.mult, spot || u, false, true);
    if (sk.gearRank === FT.GEAR.skill.steps.length) {
      // 잔광은 첫 타격 위치에 남고 회복이나 상태 이상을 중복 적용하지 않는다.
      b.echoes.push({ at: b.time + FT.GEAR.skill.delay, unit: u, mult: sk.mult * FT.GEAR.skill.echo,
        spot: { x: (spot || u).x, y: (spot || u).y }, aftershock: true });
    }
    if (sk.twice) b.echoes.push({ at: b.time + 0.35, unit: u, mult: sk.mult * sk.twice, spot });
    return true;
  };

  Combat.spin = function (b, u, mult, at = u, aftershock = false, first = false) {
    const sk = u.type.skill, targets = [];
    if (u.isHero && b.path === 'fury' && b.rank >= 3) mult *= 1.25;
    const form = !b.legacySkill && b.def.armed && FT.JOB_SKILLS[b.def.jobId];
    if (!aftershock && !form && u.typeId === 'hero') u.spin = 0.35;
    if (!form || aftershock) b.emit({ type: 'spin', x: at.x, y: at.y, radius: sk.radius, hero: u.typeId, rank: sk.gearRank, aftershock });
    b.grid.near(at.x, at.y, sk.radius + 16, e => {
      if (!e.dead && (!form || !e.hidden && !e.roll) && e.team !== u.team && FT.dist(at, e) <= sk.radius + e.r) targets.push(e);
    });
    if (aftershock) {
      for (const e of targets) Combat.damage(b, u, e, u.type.atk * mult, at.x, at.y, 0);
      return;
    }
    const strike = form && Combat.jobSkill(b, u, at, targets, first);
    if (sk.leech) Combat.heal(b, u, Math.round(u.type.hp * sk.leech * targets.length));
    for (const e of targets) {
      if (!e.type.boss) e.swing = null; // 맞은 적은 휘두르던 공격이 끊긴다
      if (e.horn) FT.Horn.stop(b, e);
      // 큰 기술을 준비하던 보스는 멈추지 않는다.
      if (sk.stun && !e.cast) { e.stun = Math.max(e.stun, e.type.boss ? sk.bossStun : sk.stun); e.swing = null; }
      if (sk.chill) e.chill = Math.max(e.chill, sk.chill);
      const power = u.type.atk * mult;
      if (strike) strike(e, power, sk.knockback);
      else Combat.damage(b, u, e, power, at.x, at.y, sk.knockback);
    }
    if (u.typeId === 'hero') Combat.throwToWall(b, u, targets); // combat/wall.js
  };

  // 스킬 사거리 안에서 한 번에 가장 많이 맞는 적의 자리. 같으면 가까운 쪽이고, 닿는 적이 없으면 null이다.
  Combat.skillAim = function (b, u) {
    const sk = u.type.skill;
    const reach = Combat.skillRange(b, u);
    let foes = [];
    b.grid.near(u.x, u.y, reach + 16, e => { if (!e.dead && !e.hidden && e.team !== u.team && FT.dist(u, e) <= reach + e.r) foes.push(e); });
    // 뛰어드는 스킬은 누른 적에게 먼저 간다. 터치로 조작하는 동안에는 플레이어가 누르지 않은 곳으로 옮겨 가지 않는다.
    if (sk.blink && u === b.controlled && !b.selfDriving) {
      const { walk } = b;
      if (walk && foes.includes(walk.foe)) return { x: walk.foe.x, y: walk.foe.y, foe: walk.foe, chosen: true };
      if (b.guided) foes = walk ? [] : foes.filter(e => FT.dist(u, e) <= sk.radius);
    }
    // 후퇴 명령을 받은 영웅은 맡겨 둔 동안 먼 적에게 뛰어들지 않는다. 바로 곁의 적에게만 쓴다.
    if (sk.blink && u !== b.controlled && !b.legacyLeap && b.orderOf(u).name === 'retreat') {
      foes = foes.filter(e => FT.dist(u, e) <= sk.radius + e.r);
    }
    let best = null;
    for (const foe of foes) {
      const count = weigh(b, u, foe), d = FT.dist(u, foe);
      if (!best || count > best.count || count === best.count && (d < best.d || d === best.d && foe.id < best.foe.id)) best = { x: foe.x, y: foe.y, foe, count, d };
    }
    return best;
  };

  // 그 자리에서 스킬에 맞을 적의 수. 보스는 여럿으로 센다.
  function weigh(b, u, at) {
    const { radius } = u.type.skill;
    let n = 0;
    b.grid.near(at.x, at.y, radius + 16, e => {
      if (!e.dead && !e.hidden && e.team !== u.team && FT.dist(at, e) <= radius + e.r) n += e.type.boss ? C.touch.skillFoes : 1;
    });
    return n;
  }

  // 스스로 쓸 만한 때인가. 둘러싸였거나, 탈진하지 않는 선에서 여럿을 함께 맞힐 수 있을 때다. 보스는 혼자여도 쓴다.
  Combat.worthSkill = function (b, u) {
    const sk = u.type.skill;
    if (!sk || u.skillCd > 0) return false;
    if (sk.nerve && u.hp < u.type.hp * sk.nerve) return false;
    const at = Combat.skillRange(b, u) ? Combat.skillAim(b, u) : u;
    if (!at || u.surrounded) return !!at;
    if (u.fatigue + sk.fatigue >= C.fatigue.exhausted) return false;
    return !!at.chosen || weigh(b, u, at) >= C.touch.skillFoes;
  };

  // 적의 등 뒤로 옮겨 가 그 적을 바라본다. 등 뒤가 막혔으면 옆이나 앞의 빈자리에 선다.
  function blink(b, u, foe) {
    const from = { x: u.x, y: u.y }, gap = foe.r + u.r + 2;
    for (const turn of [Math.PI, 2.2, -2.2, 1.4, -1.4, 0.7, -0.7, 0]) {
      const a = foe.facing + turn, x = foe.x + Math.cos(a) * gap, y = foe.y + Math.sin(a) * gap;
      if (x < u.r || y < u.r || x > b.map.width - u.r || y > b.map.height - u.r || !b.map.isClear(x, y, u.r)) continue;
      u.x = u.px = x; u.y = u.py = y;
      break;
    }
    u.facing = Math.atan2(foe.y - u.y, foe.x - u.x);
    u.vx = u.vy = u.kx = u.ky = 0;
    u.swing = null;
    u.path = null;
    if (u === b.controlled && b.walk && !b.walk.foe) b.walk = null; // 뛰어든 자리에서 싸운다
    b.emit({ type: 'blink', unit: u, x: from.x, y: from.y, tx: u.x, ty: u.y });
  }
})();
