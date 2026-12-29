// 연작 소설을 어디까지 열고 읽었는지. 영웅마다 가장 멀리 간 스테이지를 세며, 브라우저의 localStorage에만 저장한다.
// 글은 js/story에 있다. 장의 id는 'flame-2'처럼 영웅과 순서를 잇고, 여는 글은 open, 닫는 글은 close이다.
(function () {
  const KEY = 'nanjeon.tales';

  const Tales = FT.Tales = {
    best: {},   // 영웅별로 한 원정에서 이긴 스테이지 수의 최고 기록
    read: [],   // 펼쳐 본 장
    all: false, // 확인용 주소(?unlock=all)로 모두 연 상태. 이때는 저장하지 않는다

    load() {
      let d = null;
      try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* 읽을 수 없으면 처음부터 */ }
      const best = d?.best || { hero: FT.Meta.stats.best }; // 영웅이 로웬뿐이던 때의 최고 기록을 잇는다
      for (const id in FT.HEROES) this.best[id] = Number.isInteger(best[id]) ? FT.clamp(best[id], 0, FT.LAST_STAGE) : 0;
      this.read = this.list().map(c => c.id).filter(id => Array.isArray(d?.read) && d.read.includes(id));
    },
    save() {
      if (this.all) return;
      try { localStorage.setItem(KEY, JSON.stringify({ best: this.best, read: this.read })); } catch (e) { FT.Meta.saved = false; }
    },

    // 읽는 순서대로 모든 장. text는 본문, need는 여는 조건이다.
    list() {
      const S = FT.STORY, chapters = [];
      for (const hero in FT.HEROES) S.tales[hero].chapters.forEach((c, i) => {
        const { name, at, need } = S.steps[i];
        chapters.push({ ...c, id: `${hero}-${i}`, hero, name, need, open: this.all || this.best[hero] >= at });
      });
      return [
        { ...S.open, id: 'open', hero: null, need: '', open: true }, ...chapters,
        { ...S.close, id: 'close', hero: null, need: '다섯 영웅의 종장을 모두 열기', open: chapters.every(c => c.open) }
      ];
    },
    find(id) { return this.list().find(c => c.id === id); },
    isNew(c) { return c.open && !this.read.includes(c.id); },
    mark(id) {
      if (this.read.includes(id) || !this.find(id)) return;
      this.read.push(id);
      this.save();
    },

    // 전투가 끝날 때마다 부른다. 이번에 새로 열린 장을 돌려준다.
    record(run) {
      const before = this.list().filter(c => c.open).map(c => c.id);
      const wins = run.history.filter(h => h.won).length;
      this.best[run.heroId] = Math.max(this.best[run.heroId], Math.min(wins, FT.LAST_STAGE));
      this.save();
      return this.list().filter(c => c.open && !before.includes(c.id));
    }
  };
})();
