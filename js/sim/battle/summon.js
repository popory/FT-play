// 소환 슬롯: 적을 쓰러뜨려 채우고, 내 부대의 병과 중에서 무작위로 지원병을 부르거나 이번 전투 동안 업그레이드한다.
(function () {
  const C = FT.CONFIG;

  FT.extend(FT.Battle, class {
    get summonCost() { return C.slot.summon.first + C.slot.summon.step * this.slot.used; }
    get canSummon() {
      const s = this.slot;
      return this.status === 'playing' && s.faces.length > 0 && (!s.spin || s.spin.done) && s.charge >= this.summonCost;
    }

    summon(target = this.orderTarget) {
      if (!this.canSummon) return false;
      const s = this.slot, size = n => this.livingAllies().filter(u => u.squad === n).length;
      s.charge -= this.summonCost;
      s.used++;
      s.spin = { ...FT.spinSlot(this.rng, s.faces, this.upgradable), from: this.time, shown: 0, done: false, squad: target || (size(1) <= size(2) ? 1 : 2) };
      this.emit({ type: 'spinup' });
      return true;
    }

    // 지원병이 머무는 시간 중 남은 비율. 길이나 유물로 더 머물면 늘어난 시간 전체를 1로 본다.
    stayLeft(u) { return FT.clamp((u.leaveAt - this.time) / (u.leaveAt - u.calledAt), 0, 1); }

    updateSlot() {
      for (const u of this.allies) {
        if (!u.summoned || u.dead || this.time < u.leaveAt) continue;
        u.dead = u.left = true; // 쓰러진 것이 아니므로 전사로 다루지 않는다
        this.emit({ type: 'leave', unit: u });
      }
      const p = this.slot.spin;
      if (!p || p.done) return;
      while (p.shown < 3 && this.time >= p.from + p.stops[p.shown]) this.emit({ type: 'reel', i: p.shown++ });
      if (p.shown < 3) return;
      p.done = true;
      const { type, level, personality } = p.pick, { jackpot } = p;
      if (p.upgrade) { this.emit({ type: 'upgrade', unitType: type, jackpot, ...this.raise(type, p.count) }); return; }
      p.count += FT.firstWave(this);
      this.slot.landed = true;
      const units = Array.from({ length: p.count }, (_, i) => {
        const at = this.besideMe(i, FT.UNIT_TYPES[type].radius), lv = Math.min(C.level.max, level + (jackpot ? C.slot.jackpotLevel : 0));
        return this.makeUnit({ type, level: lv, at: [at.x / this.map.tile, at.y / this.map.tile] }, 'ally', { squad: p.squad, personality, level: lv, summoned: true, calledAt: this.time, leaveAt: this.time + FT.summonStay(this.path, this.rank, this.def.training) });
      });
      this.allies.push(...units);
      this.units.push(...units);
      const { spots } = this.orders[p.squad];
      if (spots) for (const u of units) spots.set(u, { x: u.x, y: u.y, ranged: !!u.type.ranged });
      this.emit({ type: 'summon', units, count: p.count, jackpot, unitType: type, level: units[0].level, squad: p.squad });
      if (jackpot) for (const u of units) FT.Relics.rally(this, u, C.rally.time);
    }

    // 조작 캐릭터의 등 뒤부터 살펴, 벽이나 강에 막히지 않은 자리를 찾는다.
    besideMe(i, r) {
      const c = this.controlled;
      for (let k = 0; k < 24; k++) {
        const n = k + i, a = this.formAngle + Math.PI + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.6, d = 44 + Math.floor(k / 8) * 20;
        const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
        if (this.map.isClear(x, y, r) && this.map.lineClear(c.x, c.y, x, y, r)) return { x, y };
      }
      return { x: c.x, y: c.y };
    }
  });
})();
