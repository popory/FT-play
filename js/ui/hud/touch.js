// 조작 방식별 첫 전투 안내. 누른 것을 처리하는 일은 main/touch.js가, 누른 곳의 표시는 renderer/walk.js가 맡는다.
(function () {
  FT.extend(FT.Hud, class {
    get touching() { return document.body.classList.contains('touch'); }
    useTouch(on) { document.body.classList.toggle('touch', on); }

    // 전투가 시작되고 조금 지나도 전장을 누르지 않으면 한 번 알려준다.
    touchHint() {
      const b = this.b;
      if (b.walk || b.input.mx || b.input.my) this.knowsWalk = true;
      if (b.auto && !this.knowsAuto) {
        this.knowsAuto = true;
        const keys = this.touching ? '교대 · 소환 · 직업 기술' : '교대(R) · 소환(F) · 직업 기술(X)';
        this.notify('자동 전투 중에도 ' + keys + '은 직접 사용합니다', FT.CONFIG.notice.news, () => b.auto);
      }
      if (this.knowsWalk || b.auto || b.time < 2.5 || (!this.touching && b.def.n !== 1)) return;
      const help = this.touching ? '가고 싶은 곳을 누르세요. 빠르게 두 번 누르면 구릅니다' :
        'WASD로 이동 · Space를 누르고 있으면 연속 공격';
      this.knowsWalk = true;
      this.notify(help, FT.CONFIG.notice.news, () => !b.auto && !b.walk && !b.input.mx && !b.input.my);
    }
  });
})();
