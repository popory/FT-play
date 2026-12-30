// 망루의 봉화: 거점을 새로 차지하는 순간 그 둘레의 아군을 북돋는다. 수치는 data/relics.js의 beacon에 있다.
(function () {
  const R = FT.RELICS.beacon;
  FT.Beacon = {
    // 우리가 거점을 차지하는 빠르기의 배율. 적이 차지하는 빠르기는 그대로다.
    pace: b => (b.has('beacon') ? R.speed : 1),
    // 전장 선택과 출전 안내에서도 보유한 유물에 맞춰 점령 시간을 표시한다.
    hint(run, map) {
      if (!run.relics.includes('beacon')) return map.hint;
      return map.hint.replace(/(\d+)초간 단독 점령/, (_, seconds) => `${seconds / R.speed}초간 단독 점령`);
    },
    // 다시 불을 올릴 수 있는가. 같은 거점을 뺏고 빼앗기며 되풀이해 얻지 못하게 거점마다 따로 센다.
    ready: (b, p) => p.beaconAt === undefined || b.time >= p.beaconAt + R.cooldown,
    onCapture(b, p) {
      if (!b.has('beacon') || !FT.Beacon.ready(b, p)) return;
      p.beaconAt = b.time;
      for (const u of b.livingAllies()) {
        if (u.spirit || FT.dist(u, p) > R.radius) continue;
        u.fatigue = Math.max(0, u.fatigue - R.rest);
        FT.Relics.rally(b, u, R.time);
      }
    }
  };
})();
