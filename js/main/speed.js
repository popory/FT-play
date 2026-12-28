// 배속. 전투를 1배에서 5배까지 빠르게 진행한다. 한 프레임에 계산하는 틱의 수만 늘리므로 전투 규칙과 저장은 그대로다.
(function () {
  const G = FT.Game;
  const { max } = FT.CONFIG.speed;
  const button = document.getElementById('speed');
  const pauseTitle = document.querySelector('#paused > b');
  const title = pauseTitle.textContent;
  button.setAttribute('aria-live', 'polite');
  button.style.setProperty('--steps', max);

  // 보스가 공격을 준비할 때만 실시간으로 진행한다. 고른 배속과 전투 기록은 바꾸지 않는다.
  G.frameSpeed = function () {
    const speed = G.mode === 'playing' ? FT.Settings.speed : 1;
    const warning = speed > 1 && G.battle.targets.some(u => !u.dead && u.type.boss && u.cast?.wait > 0);
    if (warning !== G.bossFocus) {
      G.bossFocus = warning;
      G.showSpeed();
    }
    return warning ? 1 : speed;
  };

  // 다음 배속으로 바꾼다. 5배 다음은 1배다.
  G.changeSpeed = function (dir = 1) {
    const speed = (FT.Settings.speed - 1 + dir + max) % max + 1;
    FT.Settings.set({ speed });
    G.showSpeed();
  };

  // 전투 알림과 정지 중 명령 안내를 덮지 않도록 버튼과 정지 제목에 표시한다.
  G.showSpeed = function () {
    const { speed } = FT.Settings;
    const focus = G.bossFocus && speed > 1;
    button.textContent = focus ? '×1' : `×${speed}`;
    button.classList.toggle('warning', !!focus);
    button.setAttribute('aria-label', focus ? `보스 예고 중 1배, 이후 ${speed}배` : `배속, 지금 ${speed}배`);
    button.classList.toggle('fast', speed > 1);
    button.style.setProperty('--pace', speed);
    pauseTitle.textContent = `${title} · ×${speed}`;
  };
})();
