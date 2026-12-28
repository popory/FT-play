// 터치로 조작할 때만 보이는 이동 스틱과 공격·구르기·스킬 버튼. 누른 것을 처리하는 일은 main/touch.js가 맡는다.
(function () {
  const $ = id => document.getElementById(id);
  const pct = v => `${Math.round(FT.clamp(v, 0, 1) * 100)}%`;

  // 재사용까지 남은 시간만큼 어둡게 덮고 초를 쓴다. 그 병사에게 없는 동작이면 버튼을 치운다.
  function show(button, name, left, cooldown) {
    button.hidden = !name;
    if (!name) return;
    button.classList.toggle('off', left > 0);
    button.style.setProperty('--left', pct(left / cooldown));
    button.firstElementChild.textContent = name;
    button.lastElementChild.textContent = left > 0 ? Math.ceil(left) : '';
  }

  FT.extend(FT.Hud, class {
    get touching() { return document.body.classList.contains('touch'); }
    useTouch(on) { document.body.classList.toggle('touch', on); }

    updateTouchpad() {
      const c = this.b.controlled, { roll, skill } = c.type;
      show($('press-roll'), roll && roll.name, c.rollCd, roll && roll.cooldown);
      show($('press-skill'), skill && skill.name, c.skillCd, skill && skill.cooldown);
      $('press-attack').classList.toggle('counter', this.b.time < c.counterUntil);
    }

    // 평소에는 왼쪽 아래에 흐리게 있다가, 전장을 누르면 그 자리로 온다. dx, dy는 손잡이를 끈 거리다.
    showStick(at, dx = 0, dy = 0) {
      const el = $('stick');
      el.classList.toggle('on', !!at);
      el.style.translate = '';
      el.firstElementChild.style.translate = `${dx}px ${dy}px`;
      if (!at) return;
      const r = el.getBoundingClientRect();
      el.style.translate = `${at.x - r.left - r.width / 2}px ${at.y - r.top - r.height / 2}px`;
    }
  });
})();
