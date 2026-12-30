// 목표판의 보스 체력 막대에 고비를 눈금으로 새긴다. 언제가 고비인지는 sim/boss.js가 정한다.
(function () {
  FT.extend(FT.Hud, class {
    // 전투를 시작하거나 이어할 때 한 번 부른다. 보스가 없으면 지난 눈금만 지운다.
    markTurns(b) {
      const bar = document.querySelector('#goal .bar');
      bar.querySelectorAll('.turn').forEach(el => el.remove());
      if (!b.def.boss) return;
      for (const turn of FT.Boss.turns(b.targets[0].type)) {
        const el = document.createElement('i');
        el.className = turn.foes ? 'turn foes' : 'turn';
        el.style.left = `${turn.at * 100}%`;
        el.setAttribute('aria-hidden', 'true'); // 같은 내용을 출전 안내와 경고 글로도 알린다
        bar.appendChild(el);
      }
    }
  });
})();
