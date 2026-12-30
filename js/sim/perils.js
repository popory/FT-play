// 싸우는 동안 아군의 수치를 바꾸는 악조건. 수치는 data/stages.js의 PERILS에 있다.
(function () {
  const made = new WeakMap(); // 같은 수치를 여러 번 만들지 않는다

  // 바람에 막히는 병과인가. 치유와 노래, 보호막, 그리고 매와 덫, 사슬은 바람을 타지 않는다.
  FT.windy = t => !!t.ranged && !t.support && t.wind !== false;

  FT.perilType = function (base, perils = []) {
    const active = perils.map(id => FT.PERILS[id]).filter(p => (p.range && FT.windy(base)) || p.tire);
    if (!active.length) return base;
    const key = active.map(p => p.name).join();
    if (!made.has(base)) made.set(base, new Map());
    const known = made.get(base);
    if (!known.has(key)) {
      const t = { ...base };
      for (const p of active) {
        if (p.range) t.range *= p.range;
        if (p.tire) t.stamina = (t.stamina || 1) * p.tire;
      }
      known.set(key, t);
    }
    return known.get(key);
  };
})();
