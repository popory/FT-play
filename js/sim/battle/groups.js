// 적 무리: 맵에서 기다리다 진군하거나, 나중에 증원으로 나타난다.
(function () {
  const C = FT.CONFIG;

  FT.extend(FT.Battle, class {
    // advanceAt이 있으면 맵에서 기다리다 진군하고, arriveAt이 있으면 그때 맵에 나타난다.
    addGroup(g) {
      const group = this.groups.length, late = g.arriveAt !== undefined;
      const units = g.units.map(u => this.makeUnit(u, 'enemy', { group, isTarget: !!u.target }));
      this.enemyTotal += units.length;
      this.groups.push({ active: false, advanceAt: late ? g.arriveAt : g.advanceAt, waiting: late ? units : null });
      if (!late) this.units.push(...units);
    }

    // 보스가 부르는 부하. 아군과 떨어진 가장자리에서 나타난다.
    reinforce(counts) {
      const { cols, rows, tile } = this.map, spots = [];
      for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < cols - 1; c++) {
          if ((c > 2 && c < cols - 3 && r > 2 && r < rows - 3) || this.map.blocked(c, r)) continue;
          const x = (c + 0.5) * tile, y = (r + 0.5) * tile;
          if (this.livingAllies().every(a => Math.hypot(a.x - x, a.y - y) > 260)) spots.push([c + 0.5, r + 0.5]);
        }
      }
      const at = spots[Math.floor(this.rng() * spots.length)] || [this.map.cols / 2, this.map.rows / 2];
      spots.sort((a, b) => Math.hypot(a[0] - at[0], a[1] - at[1]) - Math.hypot(b[0] - at[0], b[1] - at[1]));
      const units = Object.entries(counts).flatMap(([type, n]) => Array(n).fill(type)).map((type, i) => ({ type, at: spots[i] || at }));
      this.addGroup({ arriveAt: this.time, units });
    }

    activateGroup(i) {
      const g = this.groups[i];
      if (g.active) return;
      g.active = true;
      if (g.waiting) {
        this.units.push(...g.waiting);
        // 짐꾼은 싸우러 오지 않으므로 증원으로 알리지 않는다.
        if (!g.waiting.every(FT.Loot.is)) this.emit({ type: 'arrive', group: i, x: g.waiting[0].x, y: g.waiting[0].y });
        g.waiting = null;
      } else this.emit({ type: 'advance', group: i, boss: this.units.find(u => u.group === i && u.type.boss) });
    }

    updateGroups() {
      this.groups.forEach((g, i) => {
        if (g.active) return;
        if (this.def.groupLull && i > 0 && !g.lullSet && !this.units.some(u => u.team === 'enemy' && u.group < i)) {
          g.lullSet = true;
          g.advanceAt = Math.min(g.advanceAt, this.time + this.def.groupLull);
        }
        if (this.time >= g.advanceAt || (!g.waiting && this.hearsFight(i))) this.activateGroup(i);
      });
      FT.Horn.update(this);
    }

    // 가까이에서 싸움이 벌어지면 대기 중인 무리도 합류한다. 적진으로 뛰어들수록 위험해진다.
    hearsFight(i) {
      const home = this.units.find(u => u.group === i);
      return !!home && this.units.some(u => u.team === 'ally' && this.time - u.lastCombat < 0.5 && FT.dist(u, home) < C.ai.alarmRadius);
    }
  });
})();
