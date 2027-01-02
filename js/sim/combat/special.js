// 정규 대원의 스페셜. 같은 입력을 다시 재생할 때도 같은 적에게 닿도록 거리가 같으면 생성 순서로 고른다.
(function () {
  const C = FT.Combat, d = FT.dist;
  const point = u => ({ x: u.x, y: u.y });
  const nearest = p => (a, b) => d(p, a) - d(p, b) || a.id - b.id;
  const wounded = (a, b) => a.hp / a.type.hp - b.hp / b.type.hp || a.id - b.id;
  const inRange = (p, list, r) => list.filter(t => d(p, t) <= r + t.r);
  const aim = (at, targets) => ({ at, targets });

  // 처음에 닿는 대상 중 범위 안에 가장 많이 든 곳을 고른다. 동점이면 가까운 쪽이다.
  function best(candidates, plan) {
    let pick;
    for (const t of candidates) {
      const next = plan(t);
      if (!pick || next.targets.length > pick.targets.length) pick = next;
    }
    return pick;
  }

  function line(u, s, t, foes) {
    const angle = Math.atan2(t.y - u.y, t.x - u.x);
    const x = Math.cos(angle), y = Math.sin(angle);
    const at = { x: u.x + x * s.range, y: u.y + y * s.range };
    return aim(at, foes.filter(e => {
      const dx = e.x - u.x, dy = e.y - u.y, along = dx * x + dy * y;
      return along >= 0 && along <= s.range + e.r && Math.abs(dx * y - dy * x) <= s.radius + e.r;
    }));
  }

  function offensive(b, u, s) {
    const foes = b.units.filter(e => e.team === 'enemy' && !e.dead && !e.hidden && !e.roll).sort(nearest(u));
    if (s.shape === 'ring') return aim(u, inRange(u, foes, s.radius));
    const list = inRange(u, foes, s.range);
    if (!list.length) return;
    if (s.shape === 'line') return best(list, t => line(u, s, t, list));
    if (s.shape === 'burst') return best(list, t => aim(t, inRange(t, foes, s.radius)));
    if (s.shape === 'volley') return aim(list[0], list.slice(0, s.count));
    // 연쇄 공격은 한 대상을 두 번 방문하지 않는다. 녹스는 처형할 수 있는 적부터 노린다.
    const targets = [];
    let next = list;
    while (next.length && targets.length < s.count) {
      const t = next.find(e => s.threshold && e.hp <= e.type.hp * s.threshold) || next[0];
      targets.push(t);
      next = inRange(t, foes, s.jump).filter(e => !targets.includes(e)).sort(nearest(t));
    }
    return aim(targets[0], targets);
  }

  const shield = (u, s) => s.shield || Math.round(u.type.atk * s.power);

  function support(b, u, s) {
    const all = b.livingAllies();
    const near = all.filter(a => d(u, a) <= (s.range || s.radius)).sort(nearest(u));
    if (u.typeId === 'cleric') {
      const t = near.filter(a => a.hp < a.type.hp).sort(wounded)[0];
      return t && aim(t, [t]);
    }
    if (u.typeId === 'herbalist') {
      const needs = a => a.hp < a.type.hp || a.fatigue > 0;
      return best(near.filter(needs), t => aim(t, all.filter(a => needs(a) && d(a, t) <= s.radius)));
    }
    if (u.typeId === 'bard') return aim(u, near.filter(a => a !== u && a.rallyUntil < b.time + s.duration));
    const targets = near.filter(a => (s.heal && a.hp < a.type.hp) || !a.ward ||
      a.ward.until < b.time + s.duration || a.ward.left < shield(u, s));
    return aim(u, s.count ? targets.sort(wounded).slice(0, s.count) : targets);
  }

  function aid(b, u, s, a) {
    if (u.typeId === 'bard') return FT.Relics.rally(b, a, s.duration);
    if (u.typeId === 'cleric' || u.typeId === 'herbalist') {
      C.heal(b, a, u.type.atk * s.power, u);
      if (s.rest) C.addFatigue(a, -s.rest);
      return;
    }
    if (s.heal) C.heal(b, a, Math.round(a.type.hp * s.heal), u);
    // 더 강한 보호막이나 남은 시간이 긴 보호막은 줄이지 않는다.
    const old = a.ward?.until > b.time ? a.ward : null;
    const left = Math.max(old?.left || 0, shield(u, s)), until = Math.max(old?.until || 0, b.time + s.duration);
    if (old && old.left === left && old.until === until) return;
    a.ward = { left, until, by: u };
    b.emit({ type: 'ward', unit: a });
  }

  function strike(b, u, s, e, at) {
    const from = s.shape === 'burst' ? at : u;
    let power = s.power;
    if (s.core && d(e, at) <= s.core) power = s.innerPower;
    if (s.threshold && e.hp <= e.type.hp * s.threshold) power = s.finishPower;
    const hp = e.hp;
    for (let i = 0; i < (s.hits || 1) && !e.dead; i++) {
      C.damage(b, u, e, u.type.atk * power, from.x, from.y, e.type.boss ? 0 : s.push || 0);
    }
    if (s.drain) C.heal(b, u, (hp - e.hp) * s.drain, u);
    if (e.dead) return;
    if (s.chill) e.chill = Math.max(e.chill, s.chill);
    if (u.typeId === 'falconer') {
      Object.assign(e, { markUntil: b.time + s.duration, exposed: u.type.expose, markBy: u });
      b.emit({ type: 'mark', unit: e });
    }
    // 보스의 예고 동작은 강제 이동이나 기절로 끊지 않는다.
    if (e.type.boss || e.cast || !s.stun) return;
    e.stun = Math.max(e.stun, s.stun);
    e.swing = null;
    if (e.horn) FT.Horn.stop(b, e);
    if (s.pull) {
      const dist = d(u, e), gap = dist - u.r - e.r;
      if (gap <= 0) return;
      // 기본 사슬과 같은 이동 감쇠를 적용하고 시전자 앞에서 멈춘다.
      const speed = Math.min(gap, s.pull / e.type.mass) * s.decay / dist;
      e.kx = (u.x - e.x) * speed;
      e.ky = (u.y - e.y) * speed;
    }
  }

  FT.extend(FT.Battle, class {
    // 지금 쓰면 닿을 자리와 대상. 전투를 바꾸지 않으므로 화면도 같은 계산으로 몇 명에게 닿는지 미리 센다.
    specialPlan(u = this.controlled) {
      const s = u && !u.dead && !u.summoned && FT.SPECIALS[u.typeId];
      if (!s) return null;
      const plan = s.shape === 'support' ? support(this, u, s) : offensive(this, u, s);
      return plan?.targets.length ? plan : null;
    }

    castSpecial() {
      const u = this.controlled;
      if (!u) return false;
      const fail = text => { this.emit({ type: 'shout', unit: u, text }); return false; };
      const id = u.typeId, s = FT.SPECIALS[id];
      if (this.status !== 'playing' || u.dead) return fail('전투 중에만 사용 가능');
      if (!s || u.summoned || u.team !== 'ally') return fail('정규 대원만 사용 가능');
      if (u.stun > 0 || u.roll) return fail('동작이 끝나면 사용하세요');
      if (this.time < (this.specialReady || 0)) return fail('스페셜 준비 중');
      const helping = s.shape === 'support';
      const plan = this.specialPlan(u);
      if (!plan) return fail(helping ? '도울 아군이 없습니다' : '사거리 안에 적이 없습니다');
      const { at, targets } = plan;
      const points = [];
      this.specialReady = this.time + FT.SPECIAL_RULE.cooldown;
      this.emit({ type: 'special', id, unit: u, x: u.x, y: u.y, tx: at.x, ty: at.y, r: s.radius, points });
      for (const t of targets) {
        if (t.dead) continue;
        points.push(point(t));
        if (helping) aid(this, u, s, t);
        else strike(this, u, s, t, at);
      }
      return true;
    }
  });
})();
