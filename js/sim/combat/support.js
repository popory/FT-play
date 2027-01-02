// 싸우는 대신 아군을 돕는 병과: 치유, 노래, 보호막. 새 방법은 SUPPORT에 항목을 더하고 units.js의 support에 그 이름을 적는다.
(function () {
  const C = FT.CONFIG;
  const Combat = FT.Combat;

  // 싸우고 있거나 곧 싸울 병사인가
  const fighting = (b, a) => a.nearD < C.support.alert || b.time - a.lastCombat < C.support.calm;
  const near = (b, at, radius) => b.livingAllies().filter(a => FT.dist(a, at) <= radius);
  // 조건에 맞는 아군 중 점수가 가장 높은 병사
  const best = (b, u, radius, ok, score) => {
    let pick = null, top = -Infinity;
    for (const a of b.livingAllies()) {
      if (a === u || FT.dist(a, u) > radius || !fighting(b, a) || (ok && !ok(a))) continue;
      const s = score(a);
      if (s > top) { top = s; pick = a; }
    }
    return pick;
  };
  const warded = (b, a) => !!a.ward && b.time < a.ward.until;

  // pick(b, u, radius, ok): 도울 아군을 고른다. 없으면 null. cast(b, u, target): 도움을 준다.
  const SUPPORT = Combat.SUPPORT = {
    heal: {
      pick: Combat.findWounded,
      cast(b, u, t) {
        const { atk, spread, share = 1, tonic } = u.type;
        const also = spread ? near(b, t, spread).filter(a => a !== t) : [];
        Combat.heal(b, t, atk, u);
        for (const a of also) Combat.heal(b, a, atk * share, u);
        if (tonic) for (const a of [t, ...also]) Combat.addFatigue(a, -tonic);
        if (spread) b.emit({ type: 'herbs', x: t.x, y: t.y, radius: spread });
      }
    },
    // 노래가 끊기려는 병사 중 가까운 쪽으로 다가가, 곁의 모두에게 들려준다.
    song: {
      pick: (b, u, radius, ok) => best(b, u, radius, a => !a.type.support && a.songUntil - b.time < C.support.fade && (!ok || ok(a)), a => -FT.dist(a, u)),
      cast(b, u) {
        for (const a of near(b, u, Combat.rangeOf(u))) {
          const power = u.type.atk / 100;
          if (a === u || (power < a.songPower && a.songUntil - b.time >= C.support.fade)) continue; // 더 센 노래가 아직 남아 있다
          Object.assign(a, { songPower: power, songBy: u, songTempo: u.type.tempo || 1, songUntil: b.time + u.type.songTime });
        }
        b.emit({ type: 'song', unit: u, radius: Combat.rangeOf(u) });
      }
    },
    // 보호막이 없는 병사 중 여럿이 노리거나 많이 다친 쪽을 먼저 지킨다.
    ward: {
      pick: (b, u, radius, ok) => best(b, u, radius, a => !warded(b, a) && (!ok || ok(a)),
        a => a.attackers + (1 - a.hp / a.type.hp) * 3 + (a.isHero ? 0.5 : 0) - (a.type.ranged ? 1 : 0)),
      cast(b, u, t) {
        let who = t;
        // 손을 드는 사이 다른 사람이 먼저 지켰으면 아직 보호막이 없는 아군으로 바꾼다. 그런 아군이 없으면 아껴 두고 바로 다시 살핀다.
        if (!b.legacyWard && warded(b, t)) {
          who = SUPPORT.ward.pick(b, u, Combat.rangeOf(u));
          if (!who) { u.cd = u.thinkT = 0; return; }
        }
        for (let n = u.type.targets || 1; n > 0 && who; n--) {
          who.ward = { left: u.type.atk, until: b.time + u.type.wardTime, by: u };
          b.emit({ type: 'ward', unit: who });
          who = SUPPORT.ward.pick(b, u, Combat.rangeOf(u));
        }
      }
    }
  };

  // 중심에 선 병사가 나아도 주위에 다친 병사가 있거나 강장 효과를 받을 수 있으면 원래 자리에 쓴다.
  function needsCare(b, u, target) {
    if (target.hp < target.type.hp) return true;
    const { spread, tonic } = u.type;
    return spread && near(b, target, spread).some(a => a.hp < a.type.hp || (tonic && a.fatigue > 0));
  }

  Combat.assist = function (b, u, target) {
    if (!target) return;
    const missed = target.dead || FT.dist(u, target) > Combat.rangeOf(u) + 20;
    if (!b.legacyHeal && u.type.support === 'heal' && (missed || !needsCare(b, u, target))) {
      // 준비하는 사이에 치료할 수 없게 됐다. 새 대상에게는 기존 대상의 이동 여유 거리를 주지 않는다.
      const resting = u !== b.controlled && u.state === 'rest';
      target = Combat.findWounded(b, u, Combat.rangeOf(u), resting ? a => a.state === 'rest' : null);
      if (!target) { u.cd = u.thinkT = 0; return; }
    } else if (missed) return;
    Combat.addFatigue(u, C.fatigue.perAttack);
    u.lastCast = b.time;
    SUPPORT[u.type.support].cast(b, u, target);
  };

  // 보호막이 대신 받고 남은 피해를 돌려준다.
  Combat.absorb = function (b, t, dmg) {
    if (!warded(b, t)) return dmg;
    const w = t.ward, took = Math.min(dmg, w.left);
    w.left -= took;
    w.by.healed += took;
    if (w.left <= 0) t.ward = null;
    b.emit({ type: 'block', unit: t, broken: !t.ward });
    return dmg - took;
  };

  // 노래로 더 들어간 피해는 부른 사람의 지원량으로 센다.
  Combat.creditSong = function (b, attacker, dmg) {
    if (b.time < attacker.songUntil) attacker.songBy.healed += dmg * attacker.songPower / (1 + attacker.songPower);
  };
})();
