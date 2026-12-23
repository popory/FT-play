// 판이 끝나도 남는 기록과 영구 해금. 브라우저의 localStorage에만 저장한다.
(function () {
  const KEY = 'nanjeon.meta';
  const EMPTY = { runs: 0, wins: 0, best: 0, kills: 0, fallen: 0, annihilate: 0, slay: 0, defend: 0, breakthrough: 0 };

  const Meta = FT.Meta = {
    stats: { ...EMPTY },
    done: [],
    saved: true, // 저장할 수 없는 환경이면 false

    load() {
      try {
        const d = JSON.parse(localStorage.getItem(KEY)) || {};
        for (const k in EMPTY) if (Number.isFinite((d.stats || {})[k])) this.stats[k] = d.stats[k];
        this.done = FT.UNLOCKS.map(u => u.id).filter(id => Array.isArray(d.done) && d.done.includes(id));
      } catch (e) { this.saved = false; }
    },
    save() {
      try { localStorage.setItem(KEY, JSON.stringify({ stats: this.stats, done: this.done })); } catch (e) { this.saved = false; }
    },

    // 끝난 런을 더하고, 새로 해금한 것을 돌려준다.
    record(run) {
      const S = this.stats, won = run.history.filter(h => h.won);
      S.runs++;
      if (run.status === 'won') S.wins++;
      S.best = Math.max(S.best, won.length);
      for (const h of run.history) { S.kills += h.kills; S.fallen += h.fallen.length; }
      for (const h of won) S[h.goal]++;
      const fresh = FT.UNLOCKS.filter(u => !this.done.includes(u.id) && S[u.stat] >= u.at);
      this.done.push(...fresh.map(u => u.id));
      this.save();
      return fresh;
    },
    pool() { return FT.makePool(this.done); }
  };
})();
