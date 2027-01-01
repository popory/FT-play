// 용병의 고유 기술은 조작 중인 용병만 사용한다. 키보드는 E를 눌러야 하고 터치는 쓸 만한 때에 스스로 쓴다. 기본 공격과 지원 행동은 계속 기존 병과 규칙을 따른다.
(function () {
  const C = FT.Combat;
  const wounded = (a, b) => a.hp / a.type.hp - b.hp / b.type.hp || a.id - b.id;
  const impaired = a => a.stun > 0 || a.chill > 0;

  function allies(b, u, s) {
    const near = b.livingAllies().filter(a => FT.dist(u, a) <= s.range);
    if (u.typeId === 'bard') return near.filter(a => a !== u && !a.summoned && a.skillCd > 0);
    if (u.typeId === 'herbalist') {
      return near.filter(a => impaired(a) || a.hp < a.type.hp)
        .sort((a, c) => Number(impaired(c)) - Number(impaired(a)) || wounded(a, c)).slice(0, 1);
    }
    return near.filter(a => a.hp < a.type.hp).sort(wounded).slice(0, s.count);
  }

  function enemies(b, u, s) {
    const list = b.units.filter(e => e.team === 'enemy' && !e.dead && !e.hidden && !e.roll &&
      FT.dist(u, e) <= s.range + e.r);
    list.sort((a, c) => {
      if (u.typeId === 'falconer' && !!a.type.ranged !== !!c.type.ranged) return a.type.ranged ? -1 : 1;
      return FT.dist(u, a) - FT.dist(u, c) || a.id - c.id;
    });
    return s.around ? list : list.slice(0, s.count || 1);
  }

  function assist(b, u, s, a) {
    if (u.typeId === 'bard') {
      a.skillCd = Math.max(0, a.skillCd - s.restore);
      return;
    }
    if (u.typeId === 'herbalist') a.stun = a.chill = 0;
    C.heal(b, a, u.type.atk * s.power, u);
  }

  function hit(b, u, s, e) {
    let power = s.power;
    if (s.tip && FT.dist(u, e) >= s.tip) power = s.tipPower;
    if (s.heldPower && e.stun > 0) power = s.heldPower;
    if (s.perSpirit) power += b.livingAllies().filter(a => a.spirit && a.master === u).length * s.perSpirit;
    C.damage(b, u, e, u.type.atk * power, u.x, u.y, e.type.boss ? 0 : s.push || 0);
    if (e.dead) return;
    if (s.chill) e.chill = Math.max(e.chill, s.chill);
    if (s.stun && !e.type.boss && !e.cast) {
      e.stun = Math.max(e.stun, s.stun);
      e.swing = null;
      if (e.horn) FT.Horn.stop(b, e);
    }
  }

  function guard(b, u, s) {
    const old = u.ward?.until > b.time ? u.ward : null;
    // 다른 대원이 걸어 둔 더 강한 보호막과 지원 실적은 그대로 둔다.
    if (old && old.left >= s.shield) {
      old.until = Math.max(old.until, b.time + s.duration);
      return;
    }
    u.ward = { left: s.shield, until: Math.max(old?.until || 0, b.time + s.duration), by: u };
    b.emit({ type: 'ward', unit: u });
  }

  C.useUnitSkill = function (b, u) {
    if (!u || u !== b.controlled || u.team !== 'ally' || b.status !== 'playing' || u.dead) return false;
    const fail = text => { b.emit({ type: 'shout', unit: u, text }); return false; };
    const id = u.typeId, s = FT.UNIT_SKILLS[id];
    if (!s || u.summoned) return fail('정규 용병만 사용 가능');
    if (u.stun > 0 || u.roll) return fail('동작이 끝나면 사용하세요');
    if (u.skillCd > 0) return fail('기술 준비 중');
    const targets = s.help ? allies(b, u, s) : enemies(b, u, s);
    if (!targets.length) {
      if (id === 'bard') return fail('기술 대기 중인 동료 없음');
      return fail(s.help ? '도울 아군이 없습니다' : '사거리 안에 적이 없습니다');
    }
    const at = s.around ? u : targets[0], points = [];
    u.skillCd = FT.gearCooldown(s.cooldown, u.member?.gear);
    b.emit({ type: 'unitSkill', id, unit: u, x: u.x, y: u.y, tx: at.x, ty: at.y, r: s.radius, points });
    if (s.shield) guard(b, u, s);
    for (const t of targets) {
      if (t.dead) continue;
      points.push({ x: t.x, y: t.y });
      if (s.help) assist(b, u, s, t);
      else hit(b, u, s, t);
    }
    return true;
  };

  // 터치로 조작하는 용병이 스스로 쓸 만한 때인가. 재사용 시간만 드는 기술이라 헛되지 않으면 아끼지 않는다.
  C.worthUnitSkill = function (b, u) {
    const s = FT.UNIT_SKILLS[u.typeId];
    if (!s || b.legacyUnitSelf || u.summoned || u.dead || u.skillCd > 0 || u.stun > 0 || u.roll) return false;
    if (s.help) {
      const list = allies(b, u, s);
      // 대기 시간과 체력은 기술이 주는 만큼을 모두 받을 동료가 있어야 쓴다. 기절과 냉기는 바로 푼다.
      if (s.restore) return list.some(a => a.skillCd >= s.restore);
      // 성직자는 체력 비율이 낮은 두 명을 함께 치료한다. 두 번째만 충분히 다쳤어도 쓴다.
      return list.some(a => (u.typeId === 'herbalist' && impaired(a)) || a.type.hp - a.hp >= u.type.atk * s.power);
    }
    // 여럿을 맞히는 기술은 영웅의 스킬처럼 둘 이상이거나 보스일 때, 하나를 노리는 기술은 닿는 적이 있을 때 쓴다.
    const list = enemies(b, u, s);
    return list.length >= (s.around || s.count > 1 ? FT.CONFIG.touch.skillFoes : 1) || list.some(e => e.type.boss);
  };
})();
