// 직업 기술은 전투 시계와 입력 기록만 사용한다.
(function () {
  const C = FT.Combat, d = FT.dist;
  const foes = b => b.units.filter(u => !u.dead && u.team === 'enemy');
  const near = p => (a, b) => d(p, a) - d(p, b) || a.id - b.id;
  const pos = u => ({ x: u.x, y: u.y });
  const hit = (b, u, j, push = 0) => C.damage(b, b.hero, u, b.hero.type.atk * j.power, b.hero.x, b.hero.y, push);
  const rest = (b, squad, amount) => {
    for (const a of b.livingAllies()) if (a.squad === squad) C.addFatigue(a, -amount);
  };
  function slide(b, u, target, amount) {
    const angle = Math.atan2(target.y - u.y, target.x - u.x);
    const len = Math.min(amount, Math.max(0, d(u, target) - u.r - target.r));
    const x = u.x + Math.cos(angle) * len, y = u.y + Math.sin(angle) * len;
    if (b.map.lineClear(u.x, u.y, x, y, u.r)) Object.assign(u, { x, y, path: null });
  }
  // 연출에는 발동 시점의 위치만 넘긴다. 이후의 이동과 판정에는 관여하지 않는다.
  const art = (b, id, p, more) => b.emit({ type: 'jobArt', id, ...pos(p), ...more });
  const burst = (b, p, radius) => b.emit({ type: 'blast', ...pos(p), radius, jobArt: true });

  // 모래시계가 다하면 안에 남아 있던 적의 투사체가 쏜 적에게 되돌아간다. 쏜 적이 쓰러졌거나 보이지 않으면 온 길로 돌아간다.
  function turnBack(b, p, j) {
    const shots = b.projectiles.filter(s => s.team === 'enemy' && s.left > 0 && d(s, p) <= j.radius);
    for (const s of shots) {
      const foe = s.owner, seen = foe && !foe.dead && !foe.hidden, speed = Math.hypot(s.vx, s.vy);
      const angle = seen ? Math.atan2(foe.y - s.y, foe.x - s.x) : Math.atan2(-s.vy, -s.vx);
      Object.assign(s, { team: 'ally', owner: b.hero, angle, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        atk: b.hero.type.atk * j.power, left: j.back, seen: [], hits: 1 });
    }
    if (!shots.length) return;
    art(b, 'time', p, { points: shots.map(pos) });
    b.emit({ type: 'shoot', ...pos(p), mine: true });
  }

  // 실패할 때만 안내 문구를 돌려준다. 이때 재사용 시간을 쓰지 않는다.
  const casts = {
    squire(b, h, j, [e]) {
      const a = b.livingAllies().filter(u => u !== h && d(u, h) <= j.range).sort(near(h))[0];
      const from = pos(h), mate = a && pos(a);
      slide(b, h, e, j.dash);
      if (a) slide(b, a, e, j.dash);
      art(b, 'squire', h, { from, mate, to: a && pos(a) });
      hit(b, e, j, j.push);
    },
    knight(b, h, j, list, f) { f.center = h; },
    chemist(b, h, j) {
      const fatigue = s => {
        const team = b.livingAllies().filter(a => a.squad === s);
        return team.reduce((n, u) => n + u.fatigue, 0) / (team.length || 1);
      };
      const squad = fatigue(1) >= fatigue(2) ? 1 : 2;
      if (!fatigue(squad)) return '모두 피로가 없습니다';
      rest(b, squad, j.restore);
      const group = b.livingAllies().filter(a => a.squad === squad);
      art(b, 'chemist', group[0], { from: pos(h), points: group.map(pos) });
      b.emit({ type: 'song', unit: group[0], radius: j.restore, jobArt: true });
    },
    monk(b, h, j, [e]) {
      let count = 0;
      for (; count < j.hits && !e.dead; count++) hit(b, e, j);
      art(b, 'monk', e, { from: pos(h), count });
      const angle = Math.atan2(e.y - h.y, e.x - h.x);
      for (const u of foes(b)) if (u !== e && d(h, u) <= j.reach &&
        Math.abs(FT.angleDiff(Math.atan2(u.y - h.y, u.x - h.x), angle)) < j.arc) hit(b, u, j);
    },
    archer(b, h, j, [e], f) {
      f.angle = Math.atan2(e.y - h.y, e.x - h.x);
      const reach = Math.max(j.lead, d(h, e) - j.lead);
      f.center = { x: h.x + reach * Math.cos(f.angle), y: h.y + reach * Math.sin(f.angle) };
    },
    thief(b, h, j, [e]) {
      e.cd = Math.max(j.delay, e.cd);
      if (!e.type.boss) e.swing = null;
      hit(b, e, j);
      art(b, 'thief', e, { from: pos(h) });
      slide(b, h, e, -j.retreat);
    },
    geo(b, h, j) {
      const t = b.map.tile;
      const wet = [[t, 0], [-t, 0], [0, t], [0, -t]].some(([x, y]) => b.map.groundAt(h.x + x, h.y + y) === FT.TILE.WATER);
      const list = foes(b).filter(e => d(h, e) <= j.radius);
      if (!list.length) return '주변에 적이 없습니다';
      for (const e of list) {
        if (!wet && !e.type.boss) e.stun = Math.max(e.stun, j.root);
        hit(b, e, j, wet ? j.push : 0);
      }
      art(b, 'geo', h, { wet, points: list.filter(e => !e.type.boss && !e.hidden).map(pos) });
      burst(b, h, j.radius);
    },
    ninja(b, h, j, list, f) {
      if (!b.lastRoll || b.time - b.lastRoll.time > j.duration) return '먼저 구르세요';
      f.center = pos(b.lastRoll);
    },
    dragon(b, h, j, [e], f) {
      f.center = pos(e);
      h.stun = j.duration;
      h.swing = null;
    },
    samurai(b, h, j, list, f) { f.center = h; },
    dancer(b, h, j, list, f) {
      f.trail = [pos(h)];
      f.silkRadius = b.legacySilk ? j.legacyRadius : j.radius;
    },
    black(b, h, j, list, f) { f.next = b.time; },
    white(b, h, j) {
      const wounded = b.livingAllies().filter(a => a.hp < a.type.hp).sort((a, c) => a.hp / a.type.hp - c.hp / c.type.hp);
      if (!wounded.length) return '모두 건강합니다';
      const first = wounded.shift(), left = j.heal - (first.type.hp - first.hp);
      C.heal(b, first, j.heal, h);
      const other = wounded.sort(near(first))[0];
      const link = left > 0 && other && d(first, other) <= j.radius;
      if (link) C.heal(b, other, left, h);
      art(b, 'white', first, { to: link && pos(other) });
    },
    time(b, h, j, list, f) { if (b.legacyHourglass) f.legacyHourglass = true; },
    summon(b, h, j) {
      const at = b.besideMe(0, FT.UNIT_TYPES.heavy.radius);
      const pet = b.makeUnit({ type: 'heavy', name: '돌짐승', at: [at.x / b.map.tile, at.y / b.map.tile] }, 'ally',
        { squad: h.squad, personality: 'loyal', summoned: true, stone: true, calledAt: b.time, leaveAt: b.time + j.duration, hp: j.hp });
      pet.type = { ...pet.type, hp: j.hp, armor: j.armor };
      b.allies.push(pet);
      b.units.push(pet);
      b.orders[h.squad].spots?.set(pet, pos(pet));
      art(b, 'summon', pet);
      b.emit({ type: 'rally', unit: pet });
    },
    orator(b, h, j, list) {
      const e = list.filter(u => !u.type.boss && u.typeId !== FT.CONFIG.morale.leader).pop();
      if (!e) return '범위에 일반병이 없습니다';
      const from = pos(e);
      slide(b, e, h, j.pull);
      art(b, 'orator', e, { from, speaker: pos(h) });
      e.cd = Math.max(e.cd, j.delay);
      e.target = h;
    },
    mystic(b, h, j, [e], f) { f.center = e; },
    mime(b, h, j, [e]) {
      const a = b.lastStrike;
      if (!a) return '병사의 첫 공격을 기다리세요';
      art(b, 'mime', h, { to: pos(e), ranged: a.ranged });
      if (a.ranged) {
        // 완벽 회피의 반격은 기본 공격의 몫이다. 피해를 병사의 공격으로 바꾸므로 쏘는 동안 치워 두어 헛되이 쓰지 않는다.
        const { counterUntil } = h;
        h.counterUntil = -1;
        C.shoot(b, h, { target: e, angle: Math.atan2(e.y - h.y, e.x - h.x) });
        h.counterUntil = counterUntil;
        Object.assign(b.projectiles.at(-1), { atk: a.atk * j.power, left: j.range, blast: a.blast, shot: undefined });
      } else C.damage(b, h, e, a.atk * j.power, h.x, h.y, 0, true);
    },
    bard(b, h, j, list, f) {
      const r = b.rotate();
      if (!r) return '교대할 부대가 없습니다';
      f.center = b.camp;
      art(b, 'bard', h, { points: b.livingAllies().filter(a => a.squad === r.out).map(pos) });
      f.out = r.out;
      f.next = r.next;
    },
    math(b, h, j, list) {
      if (list.length < j.stride) return '범위에 적이 세 명 이상 필요합니다';
      for (let i = j.stride - 1; i < list.length; i += j.stride) {
        art(b, 'math', list[i], { count: i + 1 });
        hit(b, list[i], j);
        burst(b, list[i], list[i].r * 2);
      }
    }
  };

  FT.extend(FT.Battle, class {
    castJob() {
      const id = this.def.jobId, j = FT.JOBS[id], h = this.hero;
      const fail = text => { this.emit({ type: 'notice', text, reply: true }); return false; };
      if (!j || this.status !== 'playing' || h.dead) return false;
      if (h !== this.controlled) return fail('영웅을 선택하세요');
      if (h.stun > 0 || h.roll) return fail('동작이 끝나면 사용하세요');
      if (id === 'ninja' && this.jobField && this.time < this.jobField.until) {
        const p = this.jobField.center;
        if (!this.map.isClear(p.x, p.y, h.r)) return fail('돌아갈 자리가 막혔습니다');
        art(this, 'ninja', p, { from: pos(h) });
        Object.assign(h, p, { path: null });
        this.walk = this.jobField = null;
        return true;
      }
      if (this.time < this.jobReady) return false;
      // 수풀에 숨어 보이지 않는 적은 겨누지 못한다. 범위에 휩쓸리는 것은 막지 않는다.
      const list = j.range ? foes(this).filter(e => !e.hidden && d(h, e) <= j.range).sort(near(h)) : [];
      if (j.range && !list.length) return fail('기술 사거리 안에 적이 없습니다');
      const f = { id, center: pos(h), until: this.time + (j.duration || 0) };
      const reason = casts[id](this, h, j, list, f);
      if (reason) return fail(reason);
      this.jobReady = this.time + FT.gearCooldown(j.cd, h.member?.gear);
      if (j.duration && id !== 'summon') this.jobField = f;
      this.emit({ type: 'shout', unit: h, text: j.skill });
      return true;
    }

    updateJob() {
      const f = this.jobField, h = this.hero, j = FT.JOBS[f.id], p = f.center;
      if (this.time >= f.until || p.dead) {
        this.jobField = null;
        if (f.id === 'dragon') {
          if (this.map.isClear(p.x, p.y, h.r)) Object.assign(h, p, { path: null });
          for (const e of foes(this)) if (d(e, p) <= j.radius) hit(this, e, j);
          art(this, 'dragon', p);
          burst(this, p, j.radius);
        } else if (f.id === 'time' && !f.legacyHourglass) turnBack(this, p, j);
        return;
      }
      if (f.id === 'archer') {
        for (const e of foes(this)) {
          if (d(e, p) > j.radius || Math.abs((e.x - p.x) * Math.cos(f.angle) + (e.y - p.y) * Math.sin(f.angle)) > e.r) continue;
          if (!e.hidden) art(this, 'archer', e, { bound: !e.type.boss });
          if (!e.type.boss) e.stun = Math.max(e.stun, j.root);
          hit(this, e, j);
          this.jobField = null;
          break;
        }
      } else if (f.id === 'dancer') {
        if (d(h, f.trail.at(-1)) > j.spacing) f.trail.push(pos(h));
        for (const e of foes(this)) if (f.trail.some(t => d(t, e) < f.silkRadius)) e.chill = Math.max(e.chill, j.slow);
      } else if (f.id === 'black' && this.time >= f.next) {
        f.next += j.interval;
        for (const e of foes(this)) if (Math.abs(d(e, p) - j.radius) <= j.width) hit(this, e, j);
      } else if (f.id === 'bard') {
        const out = this.livingAllies().filter(a => a !== this.controlled && a.squad === f.out && !a.summoned);
        if (out.length && out.every(a => a.state === 'rest' || d(a, this.camp) <= j.radius)) {
          rest(this, f.next, j.restore);
          art(this, 'bard', p, { finish: true, points: this.livingAllies().filter(a => a.squad === f.next).map(pos) });
          this.emit({ type: 'song', unit: h, radius: j.radius });
          this.jobField = null;
        }
      }
    }
  });
})();
