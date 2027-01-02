// 부대의 성장(레벨, 스킬 강화)과 유물의 효과. combat.js와 battle.js가 정해진 순간마다 부른다.
(function () {
  const C = FT.CONFIG, R = FT.RELICS;

  // 레벨과 스킬 강화, 병과 업그레이드를 반영한 수치. p는 { type, level, gear }, upgrades는 병과별 단계다.
  const types = new Map();
  FT.typeOf = function (p, skills = [], upgrades = {}) {
    const base = FT.UNIT_TYPES[p.type], up = (p.level || 1) - 1, ups = FT.isHero(p.type) ? skills : [], rank = upgrades[p.type] || 0;
    if (!up && !ups.length && !rank) return FT.gearedType(base, p.gear);
    const key = `${p.type}/${up}/${ups.join()}/${rank}`;
    if (!types.has(key)) {
      const L = C.level, t = {
        ...base, hp: Math.round(base.hp * (1 + L.hp * up)), atk: Math.round(base.atk * (1 + L.atk * up)), armor: base.armor + L.armor * up
      };
      if (ups.length) t.skill = Object.assign({}, base.skill, ...ups.map(id => FT.SKILLS[id].change));
      if (rank) FT.applyUpgrade(t, p.type, rank);
      types.set(key, t);
    }
    return FT.gearedType(types.get(key), p.gear);
  };

  const alliesNear = (b, at, radius) => b.livingAllies().filter(u => u !== at && FT.dist(u, at) < radius);
  const rally = (b, u, time) => {
    u.rallyUntil = Math.max(u.rallyUntil, b.time + time);
    b.emit({ type: 'rally', unit: u });
  };

  const Relics = FT.Relics = {
    rally,

    // 매 틱: 위치와 명령에 따라 달라지는 배율을 다시 계산한다.
    refresh(b) {
      const hero = b.hero;
      FT.Oath?.update(b);
      FT.Rebound?.update(b);
      b.alone = b.has('wolf') && !hero.dead && !alliesNear(b, hero, R.wolf.radius).length;
      for (const u of b.allies) {
        if (u.dead) continue;
        const o = b.orderOf(u), m = u.boost;
        m.speed = b.time < o.hasteUntil ? o.haste : 1;
        m.attack = u.surrounded && b.has('laststand') ? R.laststand.attack : 1;
        m.tire = b.has('banner') && FT.dist(u, hero) < R.banner.radius ? R.banner.tire : 1;
        m.tempo = 1;
        if (b.time < u.songUntil) { m.attack *= 1 + u.songPower; m.tempo = u.songTempo; }
        if (b.time < u.flurryUntil) m.tempo *= FT.GROWTH.mastery.power.tempo;
        // 빠르게 찌르는 영웅도 원거리 직업 무기는 천천히 쏜다.
        if (u.type.shotInterval && u.type.attackProfile?.shot) m.tempo *= u.type.interval / u.type.shotInterval;
        if (u !== b.controlled) {
          if (o.name === 'charge' && b.time < o.rushUntil) {
            m.speed = Math.max(m.speed, 1.25);
            if (!b.has('horn')) m.attack *= 1.18;
          }
          if (o.name === 'retreat' && b.time < o.coverUntil) m.speed = Math.max(m.speed, 1.25);
          if (o.name === 'gather' && FT.dist(u, b.controlled) > 165) m.speed *= 1.2;
        }
        if (b.path === 'marshal' && u !== hero && FT.dist(u, hero) < 160) m.tire *= 0.85;
        if (u === hero && b.alone) { m.attack *= R.wolf.attack; m.tire = 0; }
      }
    },

    // 때린 방향과 유물에 따른 피해 배율
    hitMult(b, attacker, target, flank) {
      let m = flank ? C.combat.flankMult : 1;
      if (attacker.team === 'ally') {
        if (b.has('dagger')) m = flank ? R.dagger.flank : R.dagger.front;
        // 원거리 무기로는 스킬이 닿을 만큼 가까운 적에게만 옆과 뒤의 추가 피해가 붙는다.
        if (flank && attacker.type.backstab && (!attacker.type.ranged || FT.dist(attacker, target) <= attacker.type.skill.radius + target.r)) m *= attacker.type.backstab;
        if (attacker.opening) { attacker.opening = false; m *= R.horn.opening; }
      } else {
        const o = b.orderOf(target);
        if (!flank && o.name === 'hold' && b.has('stakes') && target !== b.controlled && !target.fleeing) m *= R.stakes.taken;
        if (o.name === 'retreat' && b.has('boots') && b.time < o.hasteUntil) m *= R.boots.taken;
        if (target === b.hero && b.alone) m *= R.wolf.taken;
      }
      return m;
    },

    afterHit(b, attacker, target, melee) {
      if (melee && target.typeId === 'heavy' && !attacker.dead && b.has('thorns')) FT.Combat.hurt(b, target, attacker, R.thorns.damage);
    },

    // 쓰러질 아군을 부적이 살리면 true
    saves(b, u) {
      if (u.team !== 'ally' || u.summoned || !b.has('charm') || b.charmUsed >= R.charm.count) return false;
      b.charmUsed++;
      u.hp = Math.round(u.type.hp * R.charm.hp);
      b.emit({ type: 'shout', unit: u, text: '부적이 지켰다!' });
      return true;
    },

    onDeath(b, killer, dead) {
      if (dead.team === 'ally') {
        if (b.has('vengeance') && !dead.spirit) for (const u of alliesNear(b, dead, R.vengeance.radius)) { u.fatigue = 0; rally(b, u, R.vengeance.time); }
        return;
      }
      if (killer.team !== 'ally') return;
      if (b.has('chalice') && !killer.dead) FT.Combat.heal(b, killer, Math.round(killer.type.hp * R.chalice.heal));
      if (b.has('ember')) {
        b.emit({ type: 'blast', x: dead.x, y: dead.y, radius: R.ember.radius });
        for (const e of b.units) if (e.team === 'enemy' && !e.dead && FT.dist(e, dead) < R.ember.radius + e.r) FT.Combat.hurt(b, killer, e, R.ember.damage);
      }
      if (b.has('hourglass')) Relics.linger(b);
      if (b.has('snare') && dead.surrounded) {
        for (const u of alliesNear(b, dead, R.snare.radius)) u.fatigue = Math.max(0, u.fatigue - R.snare.rest);
        b.emit({ type: 'snare', x: dead.x, y: dead.y, radius: R.snare.radius });
      }
    },

    // 싸우고 있는 지원병이 돌아갈 때를 늦춘다. 늘어난 시간은 병사마다 따로 센다.
    linger(b) {
      for (const u of b.livingAllies()) {
        const more = u.summoned && !u.spirit ? Math.min(R.hourglass.time, R.hourglass.max - (u.lingered || 0)) : 0;
        if (more <= 0) continue;
        u.lingered = (u.lingered || 0) + more;
        u.leaveAt += more;
        b.emit({ type: 'linger', unit: u, time: more });
      }
    },

    // 큰 기술을 멈출 수 없는 보스와, 수풀에 숨어 아직 보이지 않는 적은 빼고 기절시킨다.
    onDodge(b, u) {
      if (!b.has('cloak')) return;
      const { radius, stun } = b.legacyCloak ? R.cloak.legacy : R.cloak;
      for (const e of b.units) {
        if (e.team === u.team || e.dead || e.hidden || e.type.boss || FT.dist(e, u) > radius + e.r) continue;
        e.stun = Math.max(e.stun, stun);
        e.swing = null;
      }
      b.emit({ type: 'mirage', x: u.x, y: u.y, radius });
    },

    // 같은 명령을 다시 내려서는 효과가 새로 생기지 않는다.
    onOrder(b, squad, before, order, members) {
      if (before.name === order.name) { order.haste = before.haste; order.hasteUntil = before.hasteUntil; return; }
      if (order.name === 'retreat' && b.has('boots')) { order.haste = R.boots.speed; order.hasteUntil = b.time + R.boots.time; }
      if (order.name === 'charge' && b.has('horn') && b.time >= b.hornReady[squad]) {
        b.hornReady[squad] = b.time + R.horn.cooldown;
        order.haste = R.horn.speed;
        order.hasteUntil = b.time + R.horn.time;
        for (const u of members) u.opening = true;
        b.emit({ type: 'shout', unit: members[0] || b.hero, text: '돌격이다!', chargeHorn: true });
      }
    },

    onRotate(b, squad) {
      if (!b.has('drum') || b.time < b.drumReady) return;
      b.drumReady = b.time + R.drum.cooldown;
      for (const u of b.livingAllies()) if (u.squad === squad && u !== b.controlled && !u.spirit) rally(b, u, R.drum.time);
    }
  };
})();
