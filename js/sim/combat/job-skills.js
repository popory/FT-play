// 영웅의 고유 E에 직업 무기의 사거리와 첫 타격 효과를 적용한다.
(function () {
  const C = FT.Combat, d = FT.dist;
  const pos = u => ({ x: u.x, y: u.y });
  const nearest = at => (a, b) => d(a, at) - d(b, at) || a.id - b.id;
  C.skillRange = (b, u) => u.type.skill.aim ||
    (!b.legacySkill && b.def.armed && u.type.attackProfile?.shot ? u.type.range : 0);

  // 같은 직업의 두 번째 타격이 회복이나 보호막까지 두 번 주지 않게 한다.
  function aid(b, h, at, id, s, targets) {
    const near = b.livingAllies().filter(a => d(a, h) <= s.reach).sort(nearest(h));
    const weakest = () => near.sort((a, c) => a.hp / a.type.hp - c.hp / c.type.hp || a.id - c.id).slice(0, 1);
    if (id === 'squire' && targets.length) h.cd = 0;
    if (id === 'thief' && targets.length) h.rollCd = Math.max(0, h.rollCd - s.roll);
    if (id === 'mime') return near.filter(a => a !== h).slice(0, s.limit);
    if (id === 'chemist') {
      const group = b.livingAllies().filter(a => d(a, at) <= h.type.skill.radius + a.r);
      for (const a of group) { a.chill = 0; C.addFatigue(a, -s.rest); }
      return group;
    }
    if (id === 'white') {
      const group = weakest();
      for (const a of group) C.heal(b, a, s.heal, h);
      return group;
    }
    if (id === 'orator') {
      for (const a of near) FT.Relics.rally(b, a, s.duration);
      return near;
    }
    if (id === 'bard') {
      const group = near.filter(a => a !== h && !a.summoned && a.skillCd > 0);
      for (const a of group) a.skillCd = Math.max(0, a.skillCd - s.restore);
      return group;
    }
    if (s.ward) {
      const group = id === 'knight' ? [h] : weakest();
      for (const a of group) {
        const old = a.ward?.until > b.time ? a.ward : null;
        if (old && old.left >= s.ward) old.until = Math.max(old.until, b.time + s.duration);
        else {
          a.ward = { left: s.ward, until: Math.max(old?.until || 0, b.time + s.duration), by: h };
          b.emit({ type: 'ward', unit: a });
        }
      }
      return group;
    }
    return [];
  }

  C.jobSkill = function (b, h, at, targets, first) {
    const id = b.def.jobId, s = FT.JOB_SKILLS[id];
    targets.sort(nearest(at));
    const group = first ? aid(b, h, at, id, s, targets) : [];
    const focus = targets[0], angle = focus ? Math.atan2(focus.y - h.y, focus.x - h.x) : h.facing;
    b.emit({ type: 'jobSkill', id, hero: h.typeId, unit: h, ...pos(h), tx: at.x, ty: at.y,
      r: h.type.skill.radius, rank: h.type.skill.gearRank, angle, repeat: !first,
      points: targets.map(pos), friends: group.map(pos) });

    let index = 0;
    return (e, power, push) => {
      index++;
      if (first) {
        if (s.core && d(e, at) <= s.core || s.far && d(e, h) >= s.far ||
            s.threshold && e.hp <= e.type.hp * s.threshold || id === 'math' && index % 2 === 0) power *= 1 + s.bonus;
        if (id === 'mime') power *= 1 + group.length * s.bonus;
        if (id === 'dragon') power += e.type.armor;
        if (s.chill) e.chill = Math.max(e.chill, s.chill);
        if (!e.type.boss && !e.cast) {
          if (s.delay) e.cd = Math.max(e.cd, s.delay);
          if (s.stun) e.stun = Math.max(e.stun, s.stun);
          if (s.push) push *= s.push;
        }
      }
      C.damage(b, h, e, power, at.x, at.y, e.type.boss ? 0 : push);
      if (!first || e.dead) return;
      if (s.extra && e === focus) C.damage(b, h, e, h.type.atk * s.extra, h.x, h.y, 0);
      if (s.expose && (e.markUntil <= b.time || e.exposed <= s.expose)) {
        Object.assign(e, { exposed: s.expose, markBy: h, markUntil: Math.max(e.markUntil, b.time + s.duration) });
        b.emit({ type: 'mark', unit: e });
      }
    };
  };
})();
