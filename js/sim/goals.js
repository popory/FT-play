// 승리 조건 4종. check는 'won' | 'lost' | null, progress는 HUD에 보여줄 진행도를 돌려준다.
(function () {
  const G = FT.CONFIG.goals;
  const inZone = (b, u, r) => Math.hypot(u.x - b.goal.x, u.y - b.goal.y) < r;

  // 목표판과 점령 시간 판정에서 같은 범위와 진영 구분을 쓴다.
  function flagState(b) {
    let ally = false, enemy = false;
    for (const u of b.units) {
      if (!inZone(b, u, G.defend.radius)) continue;
      if (u.team === 'ally') ally = true;
      else enemy = true;
      if (ally && enemy) return 'both';
    }
    return ally ? 'ally' : enemy ? 'enemy' : 'empty';
  }

  function flagAlert(b) {
    if (b.capture <= 0) return '';
    // 판정 직전의 반올림으로 수복이나 패배가 끝난 것처럼 보이지 않게 한다.
    const limit = G.defend.captureTime;
    const pct = b.capture >= limit ? 100 : Math.min(99, Math.max(1, Math.round(b.capture / limit * 100)));
    const state = flagState(b);
    if (state === 'enemy') return `적 점령 중 ${pct}%`;
    const action = state === 'ally' ? '수복 중' : state === 'both' ? '경합 중' : '점령 정지';
    return `${action} · 적 ${pct}%`;
  }

  FT.GOALS = {
    annihilate: {
      name: '적 전멸',
      brief: '적을 모두 쓰러뜨리면 승리합니다.',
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
        const alert = tenths ? `방어력 0 · ${(tenths / 10).toFixed(1)}초` : '';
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
        return {
          text: `${Math.ceil(left)}초 남음`, value: 1 - left / G.defend.time,
          alert: flagAlert(b)
        };
      },
      focus: b => b.goal
    },

    breakthrough: {
      name: '목표 지점 돌파',
      brief: `영웅과 살아 있는 아군의 ${G.breakthrough.share * 100}% 이상이 깃발이 있는 곳에 도착하면 승리합니다. 뒤에서 추격대가 따라옵니다.`,
      radius: G.breakthrough.radius,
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
        const { here, need } = this.count(b), d = FT.dist(b.hero, b.goal);
        if (here) return { text: `${here} / ${need}명 도착`, value: here / need, alert: inZone(b, b.hero, G.breakthrough.radius) ? '' : '영웅이 아직 도착하지 않았습니다' };
        return { text: `${Math.max(0, Math.round((d - G.breakthrough.radius) / 32))}칸 남음`, value: FT.clamp(1 - d / b.goal.startDist, 0, 1) };
      },
      focus: b => b.goal
    }
  };
})();
