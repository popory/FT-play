// 부대 정비에서 하는 일: 야영 계획 고르기와 용병 뽑기 슬롯.
(function () {
  const G = FT.Game;

  G.showCamp = () => FT.Screens.camp(G.run, G.plan, G.roll && G.roll.spin);
  G.resetCamp = function () { G.plan = { act: 'rest', trainee: null }; G.roll = null; };

  G.planNight = function (act) {
    if (G.mode !== 'camp' || G.roll) return;
    FT.Screens.station('plan');
    G.plan = { act, trainee: null };
    G.showCamp();
  };

  // 결과는 돌리는 순간 정해져 저장되고, 화면은 릴이 멈출 때 보여준다.
  G.pull = function () {
    const { run } = G;
    if (G.roll) { endRoll(); return; } // 도는 중에 다시 누르면 바로 결과를 본다
    const spin = run.pull();
    if (!spin) {
      document.getElementById('pull-text').textContent = run.camp.closed ? FT.Screens.closedText : run.pullable ? `금화가 ${run.pullCost - run.gold} 모자랍니다.` : '부대가 가득 찼고 업그레이드도 끝나 뽑을 것이 없습니다.';
      return;
    }
    G.roll = { spin, t: 0, shown: 0 };
    FT.Sound.play('coin');
    FT.Sound.play('roll');
    G.showCamp();
  };
  G.turnRoll = function (dt) {
    const { roll } = G;
    roll.t += dt;
    const done = FT.Screens.reels.draw(roll.t);
    while (roll.shown < 3 && roll.t >= roll.spin.stops[roll.shown]) { roll.shown++; FT.Sound.play('reel'); }
    if (done) endRoll();
  };
  function endRoll() {
    const { spin } = G.roll;
    G.roll = null;
    FT.Screens.reels.draw(99);
    FT.Sound.play(spin.jackpot ? 'jackpot' : spin.upgrade ? 'gain' : 'join');
    G.showCamp();
    const man = [...document.querySelectorAll('#camp :is(.joined, .raised)')].pop();
    if (man) man.scrollIntoView({ block: 'nearest' });
  }
})();
