// 승리 조건 4종. check는 'won' | 'lost' | null, progress는 HUD에 보여줄 진행도를 돌려준다.
(function () {
  const G = FT.CONFIG.goals;
  const inZone = (b, u, r) => Math.hypot(u.x - b.goal.x, u.y - b.goal.y) < r;

  // 목표판과 점령 시간 판정에서 같은 범위와 진영 구분을 쓴다.
  function flagState(b) {
    let ally = false, enemy = false;
    for (const u of b.units) {
      if (!inZone(b, u, G.defend.radius) || FT.Loot.is(u)) continue;
      if (u.team === 'ally') ally = true;
      else enemy = true;
      if (ally && enemy) return 'both';
    }
    return ally ? 'ally' : enemy ? 'enemy' : 'empty';
  }

  // 한 틱이라도 남았다면 완료로 보이지 않게 0.1초 단위로 올린다.
  function tenthsLeft(seconds) {
    return (Math.max(1, Math.ceil(seconds * 10 - 1e-8)) / 10).toFixed(1);
  }

  function flagAlert(b, left) {
    if (b.capture <= 0) return '';
    const limit = G.defend.captureTime;
    if (b.capture >= limit) return '군기 함락 · 100%';
    const pct = Math.min(99, Math.max(1, Math.round(b.capture / limit * 100)));
    const state = flagState(b);
    // 방어가 먼저 끝나거나 점령이 멈췄을 때는 일어나지 않을 함락과 수복을 예고하지 않는다.
    if (state === 'enemy') {
      const remaining = limit - b.capture;
      if (remaining <= left + 1e-8) return `적 ${pct}% 함락 ${tenthsLeft(remaining)}초`;
      return `적 점령 중 ${pct}%`;
    }
    if (state === 'ally' && b.capture <= left + 1e-8) return `적 ${pct}% 수복 ${tenthsLeft(b.capture)}초`;
    const action = state === 'ally' ? '수복 중' : state === 'both' ? '경합 중' : '점령 정지';
    return `${action} · 적 ${pct}%`;
  }


  FT.GOALS = {
    annihilate: {
      name: '적 전멸',
      brief: '적을 모두 쓰러뜨리면 승리합니다.',
      update: b => FT.Loot.leaveIfLast(b),
      check: b => (b.enemiesLeft() ? null : 'won'),
      progress(b) {
        const down = b.enemyTotal - b.enemiesLeft();
        return { text: `${down} / ${b.enemyTotal}`, value: down / b.enemyTotal };
      }
    },

    slay: {
      name: '적장 처치',
      brief: '적장을 쓰러뜨리면 승리합니다. 부하를 모두 잡을 필요는 없습니다.',
      check: b => (b.targets.every(u => u.dead) ? 'won' : null),
      // 충돌과 머리 울림 모두 실제 방어력 계산에 쓰이는 기절 시간이 끝나면 표시를 지운다.
      armorDown(b) {
        const t = b.targets[0];
        return b.status === 'playing' && t && !t.dead && !t.hidden && t.stun > 0;
      },
      progress(b) {
        const t = b.targets[0], hp = t.hp / t.type.hp;
        const tenths = this.armorDown(b) ? Math.max(1, Math.ceil(t.stun * 10 - 1e-8)) : 0;
        const turn = b.def.boss && b.status === 'playing' && FT.Boss.nextTurn(t);
        const alert = tenths ? `방어력 0 · ${(tenths / 10).toFixed(1)}초` : !turn ? '' : turn.foes ? `곧 부하 ${turn.foes}명 합류` : `곧 새 기술 · ${turn.moves[0]}`;
        return { text: `${t.name} ${Math.ceil(hp * 100)}%`, value: hp, alert };
      },
      focus: b => b.targets.find(u => !u.dead)
    },

    defend: {
      name: `${G.defend.time}초 방어`,
      brief: `${G.defend.time}초 동안 군기를 지키면 승리합니다. 군기 주변을 적만 ${G.defend.captureTime}초 동안 차지하면 패배합니다.`,
      radius: G.defend.radius,
      update(b, dt) {
        const state = flagState(b);
        if (state === 'enemy') b.capture += dt;
        else if (state === 'ally') b.capture = Math.max(0, b.capture - dt);
      },
      check: b => (b.capture >= G.defend.captureTime ? 'lost' : b.time >= G.defend.time ? 'won' : null),
      progress(b) {
        const left = Math.max(0, G.defend.time - b.time);
        const urgent = b.capture > 0 && left > 0 && left <= G.defend.captureTime;
        const clock = urgent ? tenthsLeft(left) : Math.ceil(left);
        return {
          text: `${clock}초 남음`, value: 1 - left / G.defend.time,
          alert: flagAlert(b, left)
        };
      },
      focus: b => b.goal
    },

    breakthrough: {
      name: '돌파전',
      brief: `영웅과 살아 있는 아군의 ${G.breakthrough.share * 100}% 이상이 깃발이 있는 곳에 도착하면 승리합니다. 뒤에서 추격대가 따라옵니다.`,
      radius: G.breakthrough.radius,
      // 아직 도착하지 않은 추격대도 출전 안내의 적 총원에 포함된다.
      bounty(total, kills) {
        const need = Math.ceil(total * G.breakthrough.bountyPercent / 100);
        return { need, gold: G.breakthrough.bountyGold, met: need > 0 && kills >= need };
      },
      count(b) {
        const alive = b.livingAllies().filter(u => !u.summoned); // 지원병은 세지 않는다
        return { here: alive.filter(u => inZone(b, u, G.breakthrough.radius)).length, need: Math.ceil(alive.length * G.breakthrough.share) };
      },
      check(b) {
        if (!inZone(b, b.hero, G.breakthrough.radius)) return null;
        const { here, need } = this.count(b);
        return here >= need ? 'won' : null;
      },
      progress(b) {
        const { here, need } = this.count(b);
        if (b.hero.dead) return { text: `영웅 전사 · ${here}명 도착`, value: 0 };
        const inside = inZone(b, b.hero, this.radius);
        if (inside && here >= need) return { text: `돌파 성공 · ${here}명 도착`, value: 1 };

        // 영웅이 경계선에 서 있으면 아직 밖이다. 한 칸보다 가까워도 0칸으로 표시하지 않는다.
        const gap = Math.max(0, FT.dist(b.hero, b.goal) - this.radius);
        const tiles = Math.max(1, Math.ceil(gap / b.map.tile));
        const hero = inside ? '영웅 도착' : `영웅 ${tiles}칸`;
        const count = here >= need ? `${here}명 도착` : `${here}/${need}명`;
        let alert = '';
        if (inside) alert = `아군 ${need - here}명 더 필요`;
        else if (here >= need - 1) alert = '영웅을 깃발 안으로';
        else if (here) alert = `영웅과 ${need - here - 1}명 더`;

        // 이동과 도착 인원이 막대의 절반씩을 채운다. 먼저 도착한 병사가 영웅의 자리를 대신하지 않는다.
        const travel = FT.clamp(1 - gap / Math.max(1, b.goal.startDist - this.radius), 0, 1);
        const arrived = Math.min(here, inside ? need : need - 1);
        return { text: `${hero} · ${count}`, value: (travel + arrived / need) / 2, alert };
      },
      focus: b => b.goal
    }
  };
})();
