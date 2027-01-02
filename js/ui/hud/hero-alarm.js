// 병사를 조작하는 동안 영웅이 위급하면 부대 카드를 밝히고 글로 알린다. 언제 위급한지는 sim/signals.js의 heroPeril이 정한다.
(function () {
  FT.extend(FT.Hud, class {
    // 보호 기회는 부대가 함께 쓴다. 조작 대원의 교체와 관계없이 전투가 기록한 횟수를 읽는다.
    showCharm() {
      const b = this.b;
      if (!b.has('charm')) {
        this.charmMeter?.remove();
        this.charmMeter = null;
        return;
      }
      const { count, name, desc } = FT.RELICS.charm;
      const left = Math.max(0, count - b.charmUsed);
      if (!this.charmMeter) {
        const meter = this.charmMeter = document.createElement('i');
        meter.id = 'charm-count';
        meter.setAttribute('role', 'img');
        meter.innerHTML = `<svg width="11" height="13" viewBox="0 0 11 13" shape-rendering="crispEdges" aria-hidden="true">
          <path fill="#15192b" d="M4 0h3v1h1v1h1v1h1v1h1v3h-1v1H9v1H8v3H7v1H6v-2H5v2H4v-1H3V9H2V8H1V7H0V4h1V3h1V2h1V1h1z"/>
          <path fill="currentColor" d="M5 1h1v1h1v1h1v1h1v1h1v1H9v1H8v1H7v1H6v1H5V9H4V8H3V7H2V6H1V5h1V4h1V3h1V2h1zM3 9h1v3H3zM7 9h1v3H7z"/>
          <path fill="#26314a" d="M5 3h1v2h2v1H6v2H5V6H3V5h2z"/>
        </svg><b></b>`;
        document.getElementById('me-hp-text').before(meter);
      }
      const meter = this.charmMeter;
      if (meter.dataset.left === String(left)) return;
      meter.dataset.left = left;
      meter.querySelector('b').textContent = left;
      const status = `${name} · 부대 전체 ${count}회 중 ${left}회 남음`;
      meter.setAttribute('aria-label', status);
      meter.title = status + ' · ' + desc;
    }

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
