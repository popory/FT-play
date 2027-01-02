// 명령과 교대, 명령에 따라 서는 자리.
(function () {
  const C = FT.CONFIG;
  const FREE = { name: '', spots: null, haste: 1, hasteUntil: -1, rushUntil: 0, coverUntil: 0 }; // 명령을 받지 않는 혼령의 몫

  FT.extend(FT.Battle, class {
    setOrder(name, target = this.orderTarget) {
      for (const s of target === 0 ? [1, 2] : [target]) this.assign(s, name, null, target === 0);
      if (name === 'hold') FT.Bait.tell(this, target);
      this.stats.orders++;
      this.emit({ type: 'order', name, target });
    }

    // 이 병사에게 걸려 있는 명령. 혼령은 부대에 끼어 있어도 명령의 이득과 손해를 받지 않는다.
    orderOf(u) { return u.spirit ? FREE : this.orders[u.squad]; }

    // spots를 넘기면 그 자리를 이어받아 지킨다. 근접은 근접의, 원거리는 원거리의 자리를 먼저 맡는다.
    assign(squad, name, spots, all = false) {
      const members = this.livingAllies().filter(u => u.squad === squad && !u.spirit);
      const before = this.orders[squad], wasResting = before.name === 'retreat';
      const order = this.orders[squad] = { name, spots: null, haste: 1, hasteUntil: -1 };
      FT.Relics.onOrder(this, squad, before, order, members);
      const changed = name !== before.name;
      if (changed && before.name === 'hold') FT.Bait.release(this, squad);
      order.rushUntil = before.rushUntil || 0;
      order.coverUntil = before.coverUntil || 0;
      order.coverReady = before.coverReady || 0;
      if (name === 'charge' && changed && this.time >= this.marchReady[squad]) {
        order.rushUntil = this.time + 3;
        this.marchReady[squad] = this.time + 12;
        FT.Downhill.start(this, members);
        FT.Pincer.start(this, members);
      }
      if (name === 'retreat' && changed && this.time >= order.coverReady) {
        order.coverUntil = this.time + 3;
        order.coverReady = this.time + 10;
        // 전군 후퇴는 두 부대가 동시에 물러나므로 먼저 처리하는 1군도 유인하지 않는다.
        if (!all) FT.Bait.start(this, squad, members);
      }
      if (name === 'hold') {
        const free = [...(spots || [])];
        const take = u => {
          const i = Math.max(0, free.findIndex(p => p.ranged === !!u.type.ranged));
          return free.length ? free.splice(i, 1)[0] : null;
        };
        order.spots = new Map(members.map(u => [u, Object.assign({ x: u.x, y: u.y }, take(u), { ranged: !!u.type.ranged })]));
      }
      for (const u of members) {
        u.thinkT = u.pathT = 0;
        u.path = null;
        if (changed) u.flanked = false;
        if (name !== 'charge') u.downhill = u.pincer = null; // 돌격을 거두면 고지에서 달리던 힘과 협공할 힘도 사라진다
        u.brashUntil = -1;
        if (name === 'retreat') u.fresh = false;
        else if (wasResting && u.spent && u.fatigue <= C.rally.returnBelow) { u.spent = false; u.fresh = true; }
      }
    }

    // 조작 캐릭터를 뺀 부대의 평균 상태. 남은 병사가 없으면 null.
    squadStatus(squad) {
      const list = this.livingAllies().filter(u => u.squad === squad && u !== this.controlled && !u.summoned);
      if (!list.length) return null;
      const avg = f => list.reduce((n, u) => n + f(u), 0) / list.length;
      return { size: list.length, fatigue: avg(u => u.fatigue), hp: avg(u => u.hp / u.type.hp) };
    }

    // 교대: 싸우던 부대를 물리고, 쉬던 부대가 그 명령을 이어받는다.
    // 둘 다 싸우는 중이면 더 지친 쪽만 물린다.
    rotationPlan() {
      const a = this.squadStatus(1), b = this.squadStatus(2);
      if (!a || !b) return null;
      const rest1 = this.orders[1].name === 'retreat', rest2 = this.orders[2].name === 'retreat';
      const out = rest1 !== rest2 ? (rest1 ? 2 : 1) : a.fatigue >= b.fatigue ? 1 : 2;
      const next = 3 - out, job = this.orders[out];
      const swapped = this.orders[next].name === 'retreat';
      const order = swapped ? (job.name === 'retreat' ? 'gather' : job.name) : this.orders[next].name;
      return { out, next, swapped, order };
    }

    rotate() {
      const plan = this.rotationPlan();
      if (!plan) return null;
      const { out, next, swapped, order } = plan, job = this.orders[out];
      if (swapped) this.assign(next, order, job.spots && [...job.spots.values()]);
      this.assign(out, 'retreat');
      FT.Relics.onRotate(this, next);
      this.stats.firstRotate ??= this.time;
      this.stats.rotations++;
      if (swapped && this.path === 'marshal' && this.rank >= 3 && this.time >= this.commandReady) {
        this.commandReady = this.time + 12;
        for (const u of this.livingAllies()) if (u.squad === next && u !== this.controlled && !u.spirit) FT.Relics.rally(this, u, 4);
      }
      this.stats.orders++;
      this.emit({ type: 'rotate', out, next, swapped });
      return { out, next, swapped };
    }

    cycleOrderTarget() { this.orderTarget = this.orderTarget === 1 ? 2 : this.orderTarget === 2 ? 0 : 1; }

    // ── 집결 대형: 근접은 앞과 옆, 원거리는 뒤 ──
    slotFor(u) {
      // 깃발 가장자리에 선 용병의 뒤나 옆은 돌파 구역 밖일 수 있다. 영웅은 깃발 안에서 합류한다.
      if (u === this.hero && u !== this.controlled && !this.legacyHome && this.goal.kind === 'breakthrough' &&
          u.nearD > C.ai.retreatDist && FT.dist(this.controlled, this.goal) < C.goals.breakthrough.radius) {
        return { x: this.goal.x, y: this.goal.y };
      }
      let front = 0, back = 0, idx = 0;
      for (const a of this.allies) {
        if (a.dead || a.spirit || a === this.controlled || this.orders[a.squad].name !== this.orders[u.squad].name) continue;
        const i = a.type.ranged ? back++ : front++;
        if (a === u) { idx = i; break; }
      }
      const angles = u.type.ranged ? [160, -160, 130, -130] : [21, -21, 59, -59];
      const ring = Math.floor(idx / 4);
      const a = this.formAngle + angles[idx % 4] * Math.PI / 180;
      const r = 40 + ring * 28;
      const c = this.controlled;
      const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
      return this.map.isClear(x, y, u.r) ? { x, y } : { x: c.x - Math.cos(this.formAngle) * 24, y: c.y - Math.sin(this.formAngle) * 24 };
    }
  });
})();
