// 슬롯의 릴 세 개. 전투의 소환과 정비의 뽑기가 같이 쓴다. 무엇이 나오고 언제 멈추는지는 spin(sim/slot.js)에 정해져 있다.
(function () {
  const RATE = 15, FACES = 9, EASE = 0.16; // 초당 지나가는 얼굴 수, 릴 하나에 붙은 얼굴 수, 멈추기 직전에 느려지는 시간(초)
  const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const face = type => (type ? FT.Icons.face(type) : FT.Icons.img('blank', '꽝'));

  FT.Reels = class {
    constructor(el) {
      el.innerHTML = '<span class="reel"><span class="strip"></span></span>'.repeat(3);
      this.el = el;
      this.reels = [...el.children];
      this.spin = undefined;
    }

    // 돌린 적이 없으면(spin이 null) 나올 수 있는 얼굴을 흐리게 보여준다.
    set(spin, types) {
      this.spin = spin;
      this.reels.forEach((r, i) => {
        const list = [spin ? spin.reels[i] : types[i % types.length] || null];
        while (spin && list.length < FACES) list.push(types[Math.floor(Math.random() * types.length)] || null);
        if (spin) list.push(list[0]); // 이어서 돌 수 있게 끝에 처음 얼굴을 한 번 더 붙인다
        r.firstChild.innerHTML = list.map(face).join('');
        r.firstChild.style.transform = '';
        r.className = 'reel';
      });
      this.el.classList.toggle('idle', !spin);
      this.el.classList.remove('jackpot');
    }

    // t: 돌리기 시작한 뒤의 시간(초). 모두 멈췄으면 true.
    draw(t) {
      const { reels, stops, count } = this.spin, done = t >= stops[2];
      this.reels.forEach((r, i) => {
        const left = Math.max(0, stops[i] - t);
        const passed = RATE * (left - EASE * (1 - Math.exp(-left / EASE)));
        if (!calm) r.firstChild.style.transform = left ? `translateY(${-(passed % FACES) / (FACES + 1) * 100}%)` : '';
        r.classList.toggle('rolling', left > 0);
        r.classList.toggle('hit', done && (count === 1 ? i === 1 : reels[i] !== null && reels.filter(x => x === reels[i]).length === count));
        r.classList.toggle('tease', !done && i === 2 && this.spin.near && t >= stops[1]);
      });
      this.el.classList.toggle('jackpot', done && count === 3);
      return done;
    }
  };
})();
