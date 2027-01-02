// 휘두르기와 찌르기. 한 번의 공격이 준비되고 닿기까지.
(function () {
  const C = FT.CONFIG;
  const DEG = Math.PI / 180;
  const Combat = FT.Combat;

  Combat.canAttack = u => u.cd <= 0 && !u.swing;

  Combat.startAttack = function (b, u, target, angle) {
    if (u.fresh && target) {
      u.fresh = false;
      // 교대의 북처럼 더 오래 남은 기세는 줄이지 않는다.
      u.rallyUntil = Math.max(b.legacyKeep ? -1 : u.rallyUntil, b.time + C.rally.time);
      b.emit({ type: 'rally', unit: u });
    }
    const speed = Combat.attackSpeedMult(u) * (Combat.rallied(b, u) ? C.rally.speedMult : 1);
    const interval = u.type.interval / speed;
    const windup = Math.min(0.2, interval * 0.3);
    u.cd = interval;
    u.facing = angle;
    u.swing = { t: 0, windup, dur: windup + 0.16, angle, target, done: false };
    // 조작 병사의 칼바람만 준비 동작에서 시작한다. 빗나가거나 취소되면 충격음은 나지 않는다.
    if (u === b.controlled && !u.type.ranged && !u.type.support) {
      u.swing.sounded = true;
      b.emit({ type: 'windup', x: u.x, y: u.y, angle, thrust: u.type.weapon === 'spear' || !!u.type.attackProfile?.thrust, wide: !!u.type.cleave, weapon: u.type.weapon, mine: true });
    }
  };

  Combat.updateSwing = function (b, u, dt) {
    const s = u.swing;
    if (!s) return;
    s.t += dt;
    if (!s.done && s.t >= s.windup) {
      s.done = true;
      if (b.def.jobId === 'mime' && u.team === 'ally' && !u.isHero && !u.type.support) b.lastStrike = u.type;
      if (b.jobField?.id === 'mystic' && b.jobField.center === u) {
        const j = FT.JOBS.mystic;
        for (const a of b.livingAllies()) if (FT.dist(a, u) <= j.radius && (!a.ward || a.ward.until <= b.time || a.ward.left < j.ward)) {
          // 얇아진 보호막을 다시 채워도 더 오래 남은 시간은 줄이지 않는다.
          a.ward = { left: j.ward, until: Math.max(b.legacyKeep ? 0 : a.ward?.until || 0, b.time + j.stay), by: b.hero };
          if (!u.hidden) b.emit({ type: 'jobArt', id: 'mystic', x: u.x, y: u.y, to: { x: a.x, y: a.y } });
          b.emit({ type: 'ward', unit: a });
        }
      }
      if (u.type.support) Combat.assist(b, u, s.target); else if (u.type.tactic) Combat.perform(b, u, s); else if (u.type.ranged) Combat.shoot(b, u, s); else strike(b, u, s);
    }
    if (s.t >= s.dur) u.swing = null;
  };

  function strike(b, u, s) {
    let target = s.target;
    if (!target || target.dead) target = Combat.findInFront(b, u, s.angle, 8);
    b.emit({ type: 'slash', sounded: s.sounded, x: u.x, y: u.y, angle: s.angle, range: u.type.range, team: u.team, thrust: u.type.weapon === 'spear' || !!u.type.attackProfile?.thrust, wide: u.type.cleave && u.type.cleave.arc * DEG, weapon: u.type.weapon, mine: u === b.controlled });
    if (!target || FT.dist(u, target) > Combat.reach(u, target) + 10) {
      Combat.addFatigue(u, 1);
      return;
    }
    Combat.addFatigue(u, C.fatigue.perAttack);
    const atk = u.type.atk * Combat.riposte(b, u, target), also = beside(b, u, target, s.angle);
    const hit = (e, power) => {
      const wall = Combat.brace(b, u, e); // 사수 중인 창병이 달려드는 적을 받아쳤는가
      Combat.damage(b, u, e, power * (wall ? wall.attack : 1), u.x, u.y, C.combat.knockback * (wall ? wall.knock : 1), true);
    };
    hit(target, atk);
    for (const e of also) hit(e, atk * u.type.cleave.share);
  }

  // 공격을 피해 낸 뒤의 반격이면 이번 공격에 곱할 값을 돌려주고 반격을 써 버린다. 아니면 1이다.
  Combat.riposte = function (b, u, at) {
    if (b.time >= u.counterUntil) return 1;
    u.counterUntil = -1;
    b.stats.counters++;
    if (b.path === 'blade' && b.rank >= 3) b.followUp = { at: b.time + 0.2 };
    b.emit({ type: 'counter', x: at.x, y: at.y });
    return b.path === 'blade' && b.rank >= 2 ? 2.7 : u.type.roll.counter;
  };

  // 한 번 휘둘러 함께 베이는 적. 가까운 순서로 고른다.
  function beside(b, u, target, angle) {
    const w = u.type.cleave, list = [];
    if (!w) return list;
    b.grid.near(u.x, u.y, Combat.rangeOf(u) + 20, e => {
      if (e === target || e.dead || e.team === u.team || FT.dist(u, e) > Combat.reach(u, e) + 10) return;
      if (Math.abs(FT.angleDiff(Math.atan2(e.y - u.y, e.x - u.x), angle)) <= w.arc / 2 * DEG) list.push(e);
    });
    return list.sort((p, q) => FT.dist(u, p) - FT.dist(u, q) || p.id - q.id).slice(0, w.max - 1);
  }
})();
