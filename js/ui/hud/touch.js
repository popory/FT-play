// 터치로 조작할 때의 화면 안내. 누른 것을 처리하는 일은 main/touch.js가, 누른 곳의 표시는 renderer/walk.js가 맡는다.
(function () {
  FT.extend(FT.Hud, class {
    get touching() { return document.body.classList.contains('touch'); }
    useTouch(on) { document.body.classList.toggle('touch', on); }

    // 전투가 시작되고 조금 지나도 전장을 누르지 않으면 한 번 알려준다.
    touchHint() {
      const b = this.b;
      if (b.walk) this.knowsWalk = true;
      if (!this.touching || this.knowsWalk || b.auto || b.time < 2.5) return;
      this.knowsWalk = true;
      this.notify('가고 싶은 곳을 누르세요. 빠르게 두 번 누르면 구릅니다');
    }
  });
})();
