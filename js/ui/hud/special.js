// 영웅과 용병이 공유하는 한 칸. 조작자를 바꿔도 남은 전투 시간은 이어진다.
(function () {
  const $ = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  FT.extend(FT.Hud, class {
    setupSpecial() {
      this.specialButton = $('special-action');
      this.specialTitle = $('special-title');
      this.specialCount = document.createElement('b'); // 지금 쓰면 닿는 적이나 아군의 수
      this.specialButton.querySelector('span').after(this.specialCount);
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
      const changed = button.dataset.type !== c.typeId;
      if (changed) {
        button.dataset.type = c.typeId;
        button.title = art.name + ' · ' + art.desc + ' 부대 공용 ' + rule.cooldown + '초. 숫자는 지금 닿는 ' + (art.shape === 'support' ? '아군' : '적') + '의 수';
        button.style.setProperty('--gem', FT.specialPalette(c.typeId)[2]);
      }
      // 닿는 상대가 없어도 누를 수는 있다. 누르면 이유를 알려 주고 재사용 시간은 쓰지 않는다.
      const reach = button.disabled ? '' : String(b.specialPlan(c)?.targets.length || 0);
      if (changed || button.dataset.label !== label || button.dataset.reach !== reach) {
        button.dataset.label = label;
        button.dataset.reach = reach;
        this.specialCount.textContent = reach;
        button.querySelector('span').textContent = label;
        const side = art.shape === 'support' ? '아군' : '적';
        const state = left ? '남은 시간 ' + wait : c.dead ? '사용 불가' : `${side} 대상 · 지금 ${reach}명`;
        button.setAttribute('aria-label', `스페셜 ${art.name} · ${state} · ${art.desc} 부대 공용 ${rule.cooldown}초`);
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
