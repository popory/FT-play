// 배속. 전투를 1배에서 5배까지 빠르게 진행한다. 한 프레임에 계산하는 틱의 수만 늘리므로 전투 규칙과 저장은 그대로다.
(function () {
  const G = FT.Game;
  const { max } = FT.CONFIG.speed;

  // 다음 배속으로 바꾼다. 5배 다음은 1배다.
  G.changeSpeed = function (dir = 1) {
    const speed = (FT.Settings.speed - 1 + dir + max) % max + 1;
    FT.Settings.set({ speed });
    G.showSpeed();
    G.hud.toast(speed > 1 ? `${speed}배속` : '보통 속도');
  };

  G.showSpeed = function () {
    const { speed } = FT.Settings, b = document.getElementById('speed');
    b.textContent = `×${speed}`;
    b.setAttribute('aria-label', `배속, 지금 ${speed}배`);
    b.classList.toggle('fast', speed > 1);
  };
})();
