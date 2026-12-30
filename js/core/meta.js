// 판이 끝나도 남는 기록과 영구 해금. 브라우저의 localStorage에만 저장한다.
(function () {
  const KEY = 'nanjeon.meta';
  const EMPTY = { runs: 0, wins: 0, best: 0, kills: 0, fallen: 0, annihilate: 0, slay: 0, defend: 0, breakthrough: 0 };

  // 진행 중인 원정은 기록을 바꾸지 않고 계산한다. 판 수와 완주 횟수는 종료할 때만 더한다.
  function battleTotals(stats, history) {
    const totals = { ...stats };
    let wins = 0;
    for (const h of history) {
      totals.kills += h.kills;
      totals.fallen += h.fallen.length;
      if (h.won) { wins++; totals[h.goal]++; }
    }
    totals.best = Math.max(totals.best, wins);
    return totals;
  }

  const Meta = FT.Meta = {
    stats: { ...EMPTY },
    done: [],
    saved: true, // 저장할 수 없는 환경이면 false

    load() {
      try {
        const d = JSON.parse(localStorage.getItem(KEY)) || {};
        for (const k in EMPTY) if (Number.isFinite((d.stats || {})[k])) this.stats[k] = d.stats[k];
        // 새로 생긴 해금은 이미 채운 조건이면 바로 연다. 다음 원정을 마칠 때까지 기다리게 하지 않는다.
        this.done = FT.UNLOCKS.filter(u => Array.isArray(d.done) && d.done.includes(u.id) || this.stats[u.stat] >= u.at).map(u => u.id);
      } catch (e) { this.saved = false; }
    },
    save() {
      try { localStorage.setItem(KEY, JSON.stringify({ stats: this.stats, done: this.done })); } catch (e) { this.saved = false; }
    },

    // 직전 전투까지 충족한 조건은 이어하기나 다음 승리 때 다시 알리지 않는다.
    reached(history) {
      const before = battleTotals(this.stats, history.slice(0, -1));
      const after = battleTotals(this.stats, history);
      return FT.UNLOCKS.filter(u => !this.done.includes(u.id) && before[u.stat] < u.at && after[u.stat] >= u.at);
    },

    // 끝난 런을 더하고, 새로 해금한 것을 돌려준다.
    record(run) {
      const S = Object.assign(this.stats, battleTotals(this.stats, run.history));
      S.runs++;
      if (run.status === 'won') S.wins++;
      const fresh = FT.UNLOCKS.filter(u => !this.done.includes(u.id) && S[u.stat] >= u.at);
      this.done.push(...fresh.map(u => u.id));
      this.save();
      return fresh;
    },
    pool() { return FT.makePool(this.done); }
  };
})();
