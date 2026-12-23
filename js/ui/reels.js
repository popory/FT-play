// 세로 세 칸짜리 릴 세 개. 전투의 소환과 정비의 뽑기가 같이 쓴다. 무엇이 나오고 언제 멈추는지는 spin(sim/slot.js)에 정해져 있다.
(function () {
  const RATE = 15, LOOP = 9, SHOWN = 3, EASE = 0.16; // 초당 지나가는 칸 수, 릴이 한 바퀴 도는 칸 수, 한 번에 보이는 칸 수, 멈추기 직전에 느려지는 시간(초)
  const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const cell = symbol => `<span class="cell">${FT.Icons.symbol(symbol)}</span>`;

  FT.Reels = class {
    constructor(el) {
      el.innerHTML = '<span class="reel"><span class="strip"></span></span>'.repeat(3);
      this.el = el;
      this.reels = [...el.children];
      this.spin = undefined;
    }

    // symbols: 돌아갈 때 지나가는 그림. 돌린 적이 없으면(spin이 null) 이 그림들을 흐리게 보여준다.
    set(spin, symbols) {
      this.spin = spin;
      this.reels.forEach((r, i) => {
        const list = [0, 1, 2].map(row => (spin ? spin.cells[row * 3 + i] : symbols[(row * 3 + i) % symbols.length] || null));
        while (spin && list.length < LOOP) list.push(symbols[Math.floor(Math.random() * symbols.length)] || null);
        if (spin) list.push(...list.slice(0, SHOWN)); // 이어서 돌 수 있게 끝에 처음 칸들을 한 번 더 붙인다
        r.firstChild.innerHTML = list.map(cell).join('');
        r.firstChild.style.transform = '';
        r.className = 'reel';
      });
      this.cells = Array.from({ length: 9 }, (_, i) => this.reels[i % 3].firstChild.children[Math.floor(i / 3)]);
      this.el.classList.toggle('idle', !spin);
      this.el.classList.remove('jackpot');
    }

    // t: 돌리기 시작한 뒤의 시간(초). 모두 멈췄으면 true.
    draw(t) {
      const { hits, stops, near, jackpot } = this.spin, done = t >= stops[2];
      this.reels.forEach((r, i) => {
        const left = Math.max(0, stops[i] - t);
        const passed = RATE * (left - EASE * (1 - Math.exp(-left / EASE)));
        if (!calm) r.firstChild.style.transform = left ? `translateY(${-(passed % LOOP) / (LOOP + SHOWN) * 100}%)` : '';
        r.classList.toggle('rolling', left > 0);
        r.classList.toggle('tease', !done && i === 2 && near && t >= stops[1]);
      });
      this.cells.forEach((c, i) => c.classList.toggle('hit', done && hits.includes(i)));
      this.el.classList.toggle('jackpot', done && jackpot);
      return done;
    }
  };
})();
