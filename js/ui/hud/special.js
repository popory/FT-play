// 영웅과 용병이 공유하는 한 칸. 조작자를 바꿔도 남은 전투 시간은 이어진다.
(function () {
  const $ = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  FT.extend(FT.Hud, class {
    setupSpecial() {
      this.specialButton = $('special-action');
      this.specialTitle = $('special-title');
      this.specialButton.onclick = () => {
        if (FT.Game.mode === 'playing') FT.Game.journal.special();
      };
    }

    updateSpecial(b, c) {
      const rule = FT.SPECIAL_RULE, art = FT.SPECIALS[c.typeId];
      const button = this.specialButton;
      button.hidden = !art || !!c.summoned;
      if (button.hidden) return;
      const left = Math.max(0, b.specialReady - b.time);
      const wait = Math.ceil(left) + '초';
      const label = !left ? art.name : c.isHero ? wait : art.name + ' · ' + wait;
      button.disabled = left > 0 || c.dead;
      if (button.dataset.type !== c.typeId) {
        button.dataset.type = c.typeId;
        button.title = art.name + ' · ' + art.desc + ' 부대 공용 ' + rule.cooldown + '초';
        button.style.setProperty('--gem', FT.specialPalette(c.typeId)[2]);
      }
      if (button.dataset.label !== label) {
        button.dataset.label = label;
        button.querySelector('span').textContent = label;
        button.setAttribute('aria-label', '스페셜 ' + button.title + (left ? ' · 남은 시간 ' + wait : ' · 준비 완료'));
      }
      button.style.setProperty('--filled', (1 - left / rule.cooldown).toFixed(3));
    }

    clearSpecial() {
      this.specialTime = 0;
      this.specialTitle.hidden = true;
    }

    // 전투가 멈추면 기술명도 정지한다. 위험 예고 중에는 추가 문구를 띄우지 않는다.
    showSpecial(e) {
      if (this.b.telegraphs.length) return;
      const title = this.specialTitle;
      const palette = FT.specialPalette(e.id);
      title.style.setProperty('--tint', palette[0]);
      title.style.setProperty('--gem', palette[2]);
      title.querySelector('b').textContent = FT.SPECIALS[e.id].name;
      this.specialTime = FT.SPECIAL_RULE.duration;
      title.hidden = false;
    }

    tickSpecial(dt, fighting) {
      if (!this.specialTime) return;
      if (fighting) this.specialTime -= dt;
      if (this.specialTime <= 0 || this.b.status !== 'playing' || this.b.telegraphs.length) return this.clearSpecial();
      const p = 1 - this.specialTime / FT.SPECIAL_RULE.duration;
      const t = reduced.matches ? 1 : Math.min(1, p * 8, (1 - p) * 5);
      this.specialTitle.style.opacity = t;
      this.specialTitle.style.setProperty('--open', 1 - (1 - t) ** 3);
    }
  });
})();
