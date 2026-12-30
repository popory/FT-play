// 설정을 화면과 소리에 적용한다. 값의 보관은 core/save.js가 맡는다.
(function () {
  const G = FT.Game;
  let show; // 설정 창의 눈금을 지금 값에 맞춘다

  G.bindSettings = function () {
    show = FT.Screens.settings(change => { FT.Settings.set(change); apply(); });
    apply();
  };
  function apply() {
    FT.Sound.applyVolume();
    G.renderer.shaky = FT.Settings.shake;
    G.renderer.full = FT.Settings.details;
    show();
  }
  G.toggleSound = function () {
    FT.Settings.set(FT.Settings.volume ? { muted: !FT.Settings.muted } : { muted: false, volume: 0.6 });
    apply();
    G.hud.toast(FT.Settings.muted ? '소리 끔' : '소리 켬');
  };
})();
