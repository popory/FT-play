// 병사를 조작하는 동안 영웅이 위급하면 부대 카드를 밝히고 글로 알린다. 언제 위급한지는 sim/signals.js의 heroPeril이 정한다.
(function () {
  FT.extend(FT.Hud, class {
    heroHint() {
      const b = this.b, A = FT.CONFIG.heroAlarm, on = FT.Signals.heroPeril(b), card = this.cards.get(b.hero)?.el;
      if (this.alarm?.b !== b) this.alarm = { b, on: false, next: 0 };
      const was = this.alarm.on;
      this.alarm.on = on;
      card?.classList.toggle('sos', on);
      if (!on || was) return;
      // 카드가 많으면 영웅이 옆으로 밀려나 있을 수 있다.
      card?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (b.time < this.alarm.next) return;
      this.alarm.next = b.time + A.again;
      this.notify(`영웅이 위험합니다! ${this.touching ? '영웅 카드를 누르세요' : 'H를 눌러 직접 구하세요'}`, A.fight, () => FT.Signals.heroPeril(b));
    }
  });
})();
