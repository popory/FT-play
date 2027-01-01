// 유닛의 판단(think)과 실행(act).
// 판단은 약 0.2초마다, 실행은 매 틱 돌아간다.
(function () {
  const C = FT.CONFIG;
  const A = C.ai;
  const Combat = FT.Combat;
  const AI = FT.AI = {};

  AI.update = function (b, u, dt) {
    u.thinkT -= dt;
    if (u.thinkT <= 0) {
      u.thinkT = 0.17 + b.rng() * 0.06;
      if (u.team === 'ally') thinkAlly(b, u); else thinkEnemy(b, u);
    }
    act(b, u, dt);
  };

  // ── 목표 선택 ───────────────────────────────
  function targetScore(b, u, e, d) {
    let s = d;
    const others = e.attackers - (u.target === e ? 1 : 0);
    if (others >= A.crowdLimit) s += A.crowdPenalty;
    if (e.state === 'retreat' || e.state === 'rest') s += A.fleePenalty;
    if (u.target === e) s -= 25;
    if (u.type.tactic) s += Combat.TACTICS[u.type.tactic].prefer(b, u, e, d);
    s += FT.Keg.prefer(u, e);
    if (!u.type.ranged && d > 60 && !b.map.lineClear(u.x, u.y, e.x, e.y, 6)) s += 150;
    if (u.team === 'ally' && u.personality === 'loyal' && FT.dist(e, b.controlled) < 130) s -= 90;
    return s;
  }

  function pickTarget(b, u, radius, filter) {
    let best = null, bestScore = Infinity;
    const consider = e => {
      if (e.dead || e.hidden || e.team === u.team || (filter && !filter(e))) return;
      const d = FT.dist(u, e);
      if (d > radius) return;
      const s = targetScore(b, u, e, d);
      if (s < bestScore) { bestScore = s; best = e; }
    };
    b.grid.near(u.x, u.y, Math.min(radius, 320), consider);
    if (!best && radius > 320) b.units.forEach(consider);
    return best;
  }

  const fight = (u, target, leash) => { u.target = target; u.plan = { kind: 'fight', leash }; u.state = 'engage'; };
  const goTo = (u, x, y, stop) => { u.target = null; u.plan = { kind: 'goto', x, y, stop }; u.state = 'follow'; };
  // 이 적이 지금 아군을 쏘고 있는가
  const shooting = e => e.type.ranged && !!e.target && !e.target.dead && FT.dist(e, e.target) <= Combat.reach(e, e.target);
  // 돌파전에서 조작 캐릭터가 목표 지점에 닿았는가. 남은 적을 찾으러 나가지 않고 곁에 모여야 이긴다.
  const arrived = (b, lead) => b.goal.kind === 'breakthrough' && FT.dist(lead, b.goal) < C.goals.breakthrough.radius;

  // 근접 적은 모두 쓰러지고 궁수만 남아 싸우는가. 아직 진군하지 않은 무리는 세지 않는다.
  const archersLeft = (b, u) => !b.units.some(e => e.team !== u.team && !e.dead && !e.type.ranged && b.groups[e.group].active);
  // 사수 중에 사거리 밖에서 쏘는 궁수를 잡으러 나갈 병사인가. 원거리 병사가 맡고, 나설 원거리 병사가 없으면 근접병이 간다.
  const hunts = (b, u) => u.type.ranged || !b.livingAllies().some(a => a !== b.controlled && !a.spirit && a.type.ranged && !a.type.support && !a.fleeing && b.orders[a.squad].name !== 'retreat');
  // 조작 캐릭터가 목표 지점에 닿았으면 곁으로 간다. 가까이에 적이 있으면 하던 일이 먼저다.
  const joinLead = (b, u) => {
    if (u.nearD <= A.retreatDist || !arrived(b, b.controlled)) return false;
    const slot = b.slotFor(u);
    goTo(u, slot.x, slot.y, 10);
    return true;
  };

  // ── 아군 ────────────────────────────────────
  // 조작하지 않는 영웅은 항상 신중하게 행동한다.
  AI.personalityOf = u => C.personality[u.isHero ? 'cautious' : u.personality];

  function thinkAlly(b, u) {
    if (u.spirit) return planSpirit(b, u);
    const pers = AI.personalityOf(u);
    const order = b.orders[u.squad];
    const hp = u.hp / u.type.hp;
    if (u.fleeing) { if (hp >= pers.returnAt) u.fleeing = false; }
    else if (hp <= pers.retreatAt) { u.fleeing = true; u.pincer = null; b.emit({ type: 'shout', unit: u, text: '물러난다!' }); }

    if (u.type.skill && u.skillCd <= 0 && (Combat.skillRange(b, u) ? Combat.worthSkill(b, u) : u.surrounded)) Combat.useSkill(b, u);

    if (u.fleeing || order.name === 'retreat') return planRetreat(b, u);
    if (u.type.support) return planSupport(b, u, order);
    if (order.name === 'charge') {
      const lead = b.controlled;
      if (FT.dist(u, lead) > 300 && u.nearD > Combat.rangeOf(u) + 10) {
        if (!b.warnedLeash) {
          b.warnedLeash = true;
          b.emit({ type: 'notice', text: '선두가 멀어졌습니다. 2로 집결하거나 함께 전진하세요', within: C.notice.news });
        }
        return planGather(b, u);
      }
      const t = pickTarget(b, u, Infinity, e => FT.dist(e, lead) < 320 || FT.dist(e, u) < Combat.rangeOf(u) + 10);
      // 두 군이 모두 돌격하면 다른 다리로 우회할 수 있다.
      if (t && b.points.length > 1 && b.def.mapKind === 'river' && u.squad === 2 && b.orders[1].name === 'charge') {
        const [, alt] = [...b.points].sort((a, c) => FT.dist(a, lead) - FT.dist(c, lead));
        if (!u.flanked && (u.x - alt.x) * (t.x - alt.x) < 0 && FT.dist(alt, lead) < 300) {
          if (FT.dist(u, alt) > 42) return goTo(u, alt.x, alt.y, 16);
          u.flanked = true;
        }
      }
      if (t) return fight(u, t);
      const far = pickTarget(b, u, Infinity);
      if (!far || arrived(b, lead)) return planGather(b, u);
      const angle = Math.atan2(far.y - lead.y, far.x - lead.x);
      const x = lead.x + Math.cos(angle) * 215, y = lead.y + Math.sin(angle) * 215;
      if (b.map.isClear(x, y, u.r)) return goTo(u, x, y, 16);
      return planGather(b, u);
    }

    // 용맹한 병사는 가끔 명령보다 앞서 나간다.
    if (order.name !== 'hold' && u.personality === 'brave' && !u.isHero) {
      if (b.time < u.brashUntil) {
        const t = pickTarget(b, u, 260);
        if (t) return fight(u, t);
      } else if (u.nearD < 230 && u.nearD > 50 && b.rng() < C.brashChancePerSec * 0.2) {
        u.brashUntil = b.time + C.brashTime;
        b.emit({ type: 'shout', unit: u, text: '내가 간다!' });
      }
    }
    if (order.name === 'hold') planHold(b, u, order); else planGather(b, u);
  }

  // 혼령은 명령을 듣지 않는다. 가까이에서 싸우는 적에게 달려들고, 없으면 불러낸 강령술사를 따라다닌다.
  function planSpirit(b, u) {
    const lead = u.master.dead ? b.controlled : u.master;
    const t = pickTarget(b, u, 320, e => b.groups[e.group].active && FT.dist(e, lead) < 320);
    if (t) fight(u, t); else goTo(u, lead.x, lead.y, 40);
  }

  // 성직자와 음유시인처럼 아군을 돕는 병과는 싸우는 대신 도울 아군을 찾아간다. 사수 중에는 자리에서 닿는 아군만 돌본다.
  function planSupport(b, u, order) {
    const lead = b.controlled, holding = order.name === 'hold';
    const t = Combat.SUPPORT[u.type.support].pick(b, u, holding ? Combat.rangeOf(u) : 320, a => holding || order.name === 'charge' || FT.dist(a, lead) < A.gatherLeash + 40);
    if (t) {
      u.target = t;
      u.plan = { kind: 'assist', hold: holding };
      u.state = 'engage';
    } else if (holding) {
      if (joinLead(b, u)) return;
      const spot = order.spots.get(u) || u;
      goTo(u, spot.x, spot.y, 4);
    } else if (order.name === 'charge') {
      let near = lead, best = Infinity;
      for (const a of b.livingAllies()) { const d = FT.dist(a, u); if (a !== u && !a.type.support && a.squad === u.squad && d < best) { best = d; near = a; } }
      goTo(u, near.x, near.y, 60);
    } else {
      const slot = b.slotFor(u);
      goTo(u, slot.x, slot.y, 10);
    }
  }

  function planGather(b, u) {
    const lead = b.controlled;
    const slot = b.slotFor(u);
    const dLead = FT.dist(u, lead);
    const reach = Combat.rangeOf(u);
    // 멀리서 쏘는 적은 그 사거리만큼 먼 거리에서도 상대한다. 그러지 않으면(특히 언덕 위의 궁수에게) 맞기만 한다.
    // 이 범위 안의 적은 영웅과 멀어지더라도 끝까지 쫓는다. 중간에 되돌아오면 궁수 앞에서 왕복만 하게 된다.
    if (u.type.ranged && dLead > 140 && u.nearD > 65) return goTo(u, slot.x, slot.y, 12);
    const zone = A.gatherRadius + (u.type.ranged ? 90 : 0);
    const strayed = dLead >= A.gatherLeash && u.nearD >= reach + 6;
    const t = pickTarget(b, u, u.type.ranged ? reach + 50 : 230, e =>
      FT.dist(e, lead) < zone + (e.type.ranged ? Combat.rangeOf(e) - 100 : 0) || (!strayed && FT.dist(e, u) < 60));
    if (t) return fight(u, t);
    // 앞줄은 영웅보다 앞에 서므로 이 범위 밖에서 앞줄을 쏘는 궁수도 있다. 다가오는 근접 적이 있으면 대형을 지키고, 궁수만 남았을 때 잡으러 나간다.
    // 한번 쫓기 시작하면 거리 제한을 두지 않는다. 경계에 걸치면 나갔다 돌아오기만 되풀이한다.
    const archer = archersLeft(b, u) &&
      pickTarget(b, u, u.type.ranged ? reach + 50 : 230, e => shooting(e) && (e === u.target || FT.dist(e, lead) < A.gatherLeash + Combat.rangeOf(e)));
    if (archer) fight(u, archer); else goTo(u, slot.x, slot.y, 10);
  }

  function planHold(b, u, order) {
    const spot = order.spots.get(u) || { x: u.x, y: u.y };
    const t = pickTarget(b, u, Combat.rangeOf(u) + 40, e =>
      Math.hypot(e.x - spot.x, e.y - spot.y) < Combat.reach(u, e) + (u.type.ranged ? 0 : 16));
    // 도망치거나 밀려나 자리를 벗어났으면, 지금 닿는 적이 없는 한 자리로 돌아가는 것이 먼저다.
    const away = Math.hypot(u.x - spot.x, u.y - spot.y) > 18;
    if (t && (!away || FT.dist(u, t) <= Combat.reach(u, t))) return fight(u, t, { x: spot.x, y: spot.y, r: 18 });
    // 사거리 밖에서 쏘는 궁수만 남으면 맞기만 하고 끝나지 않는다. 잡고 나면 자리로 돌아온다.
    const archer = hunts(b, u) && archersLeft(b, u) && pickTarget(b, u, Infinity, shooting);
    if (archer) return fight(u, archer);
    if (joinLead(b, u)) return;
    goTo(u, spot.x, spot.y, 4);
  }

  // 적과 거리를 벌리고, 충분히 멀어지면 멈춰서 쉰다.
  function planRetreat(b, u) {
    if (joinLead(b, u)) return;
    if (u.nearD > A.retreatDist) {
      goTo(u, u.x, u.y, 12);
      u.state = 'rest';
      // 치유하는 병과는 지치기 전까지 곁에서 쉬는 병사를 돌본다. 교대한 부대가 더 성하게 돌아온다.
      const t = u.type.support === 'heal' && u.fatigue < C.support.tend ? Combat.SUPPORT.heal.pick(b, u, 200, a => a.state === 'rest') : null;
      if (t) { u.target = t; u.plan = { kind: 'assist' }; }
      return;
    }
    u.target = null;
    u.state = 'retreat';
    const near = u.near, camp = b.camp;
    const toCamp = Math.atan2(camp.y - u.y, camp.x - u.x);
    const toEnemy = Math.atan2(near.y - u.y, near.x - u.x);
    const campD = Math.hypot(camp.x - u.x, camp.y - u.y);
    if (campD > 60 && Math.abs(FT.angleDiff(toCamp, toEnemy)) > 1.1) {
      u.plan = { kind: 'goto', x: camp.x, y: camp.y, stop: 40 };
      return;
    }
    // 진영 쪽이 막혔으면 가장 안전한 방향을 찾는다.
    let best = null, bestScore = u.nearD + 4;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      const x = u.x + Math.cos(a) * 90, y = u.y + Math.sin(a) * 90;
      if (!b.map.lineClear(u.x, u.y, x, y, u.r)) continue;
      let gap = 400;
      b.grid.near(x, y, 260, e => { if (!e.dead && e.team !== u.team) gap = Math.min(gap, Math.hypot(e.x - x, e.y - y)); });
      const cover = b.livingAllies().some(a => a !== u && !a.type.ranged && a.state === 'engage' && Math.hypot(a.x - x, a.y - y) < 85);
      const score = gap - Math.hypot(camp.x - x, camp.y - y) * 0.06 + (cover ? 18 : 0);
      if (score > bestScore) { bestScore = score; best = { x, y }; }
    }
    if (best) u.plan = { kind: 'goto', x: best.x, y: best.y, stop: 6 };
    else fight(u, near); // 도망갈 곳이 없으면 맞서 싸운다.
  }

  // ── 적 ──────────────────────────────────────
  function thinkEnemy(b, u) {
    const g = b.groups[u.group];
    if (!g.active) {
      if (u.nearD < 230 || u.hitBy) b.activateGroup(u.group);
      else { goTo(u, u.homeX, u.homeY, 10); return; }
    }
    // 방어전의 적은 군기를 노리고, 가까운 아군만 상대한다.
    const flag = b.goal.kind === 'defend' ? b.goal : null;
    const t = pickTarget(b, u, flag ? A.flagSight : Infinity);
    if (t) fight(u, t); else if (flag) goTo(u, flag.x, flag.y, 40); else if (b.def.mapKind === 'forest') goTo(u, b.camp.x, b.camp.y, 15);
    else goTo(u, u.x, u.y, 10);
  }

  // ── 실행 ────────────────────────────────────
  function act(b, u, dt) {
    const p = u.plan;
    u.wantX = u.wantY = 0;
    if (p.kind === 'goto') {
      const moving = AI.moveToward(b, u, p.x, p.y, p.stop, dt);
      if (!moving && u.near && u.nearD < 300) face(u, u.near, dt);
      return;
    }
    const t = u.target;
    if (!t || t.dead || (t.team !== u.team && t.hidden)) { u.thinkT = 0; return; }
    const d = FT.dist(u, t);
    const reach = Combat.reach(u, t);
    const leash = p.leash || p.hold;

    if (u.type.ranged) {
      // 자리를 지키는 궁수는 다가갈 수 없으므로 사거리 끝까지 쏜다.
      if (d <= reach * (leash ? 1 : 0.96)) {
        face(u, t, dt);
        if (Combat.canAttack(u)) Combat.startAttack(b, u, t, angleTo(u, t));
        else if (!leash && !u.swing && u.nearD < 55 && u.type.tactic !== 'hook') stepAway(b, u, u.near);
      } else if (!leash || inLeash(u, t, leash)) AI.moveToward(b, u, t.x, t.y, reach * 0.85, dt);
      return;
    }

    if (d <= reach) {
      face(u, t, dt);
      if (Combat.canAttack(u)) Combat.startAttack(b, u, t, angleTo(u, t));
    } else if (!leash || inLeash(u, t, leash)) {
      AI.moveToward(b, u, t.x, t.y, reach * 0.85, dt);
      sidestep(b, u);
    } else face(u, t, dt);
  }

  const angleTo = (u, t) => Math.atan2(t.y - u.y, t.x - u.x);
  function face(u, t, dt) { u.facing = FT.turnToward(u.facing, angleTo(u, t), 7 * dt); }

  function inLeash(u, t, l) {
    const a = angleTo(u, t);
    return Math.hypot(u.x + Math.cos(a) * 4 - l.x, u.y + Math.sin(a) * 4 - l.y) < l.r;
  }

  function stepAway(b, u, e) {
    const a = Math.atan2(u.y - e.y, u.x - e.x);
    if (b.map.isClear(u.x + Math.cos(a) * 14, u.y + Math.sin(a) * 14, u.r)) {
      u.wantX = Math.cos(a) * 0.7;
      u.wantY = Math.sin(a) * 0.7;
    }
  }

  // 앞이 같은 편으로 막혔으면 옆으로 돌아 들어간다. 자연스럽게 포위가 만들어진다.
  function sidestep(b, u) {
    if (!u.wantX && !u.wantY) return;
    let blocked = false;
    const ax = u.x + u.wantX * 16, ay = u.y + u.wantY * 16;
    b.grid.near(ax, ay, 14, o => {
      if (o !== u && !o.dead && o.team === u.team && Math.hypot(o.x - ax, o.y - ay) < o.r + 5) blocked = true;
    });
    if (!blocked) return;
    const side = u.id % 2 ? 1 : -1;
    const wx = u.wantX * 0.35 - u.wantY * side, wy = u.wantY * 0.35 + u.wantX * side;
    const l = Math.hypot(wx, wy);
    u.wantX = wx / l; u.wantY = wy / l;
  }

  // 목표로 이동한다. 직선이 막히면 길찾기를 쓴다. 이동 중이면 true.
  AI.moveToward = function (b, u, x, y, stop, dt) {
    const d = Math.hypot(x - u.x, y - u.y);
    if (d <= stop) { u.path = null; return false; }
    u.pathT -= dt;
    if (u.pathT <= 0) {
      u.pathT = 0.35 + b.rng() * 0.25;
      if (d < 20 || b.map.lineClear(u.x, u.y, x, y, u.r - 1)) u.path = null;
      else u.path = b.map.findPath(u.x, u.y, x, y);
    }
    let tx = x, ty = y;
    if (u.path && u.path.length) {
      while (u.path.length > 1 &&
        (Math.hypot(u.path[0].x - u.x, u.path[0].y - u.y) < 14 || b.map.lineClear(u.x, u.y, u.path[1].x, u.path[1].y, u.r))) u.path.shift();
      tx = u.path[0].x; ty = u.path[0].y;
    }
    const l = Math.hypot(tx - u.x, ty - u.y);
    if (l < 0.5) return false;
    u.wantX = (tx - u.x) / l;
    u.wantY = (ty - u.y) / l;
    if (!u.swing) u.facing = FT.turnToward(u.facing, Math.atan2(u.wantY, u.wantX), 9 * dt);
    return true;
  };
})();
