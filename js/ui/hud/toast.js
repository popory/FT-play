// 전장 위에 한 줄로 뜨는 알림의 차례. 위험 경고(priority)와 내가 누른 것에 대한 답은 바로 보이고,
// 싸우다 생긴 소식은 앞의 글을 읽을 시간을 준 뒤 하나씩 보인다. 시간은 data/config.js의 notice에 있다.
(function () {
  const N = FT.CONFIG.notice;
  const el = document.getElementById('toast');
  const reading = text => FT.clamp(N.base + text.length * N.letter, N.min, N.max);

  // 전장 가운데의 큰 글씨(스테이지 시작, 잭팟, 보스 등장). 다 보인 뒤에도 표시가 남아 있으면 일시정지를 풀 때마다 다시 나온다.
  const big = document.getElementById('banner');
  const covered = () => big.classList.contains('show');

  // 보스 소개판이 위쪽 정보창과 버튼을 가리면 비켜 놓는다. 양옆 정보창 사이가 넉넉하면 목표판 아래에, 아니면 정보창 모두의 아래에 둔다.
  // 새로 띄울 때마다 표시(placed)가 지워지므로 한 번씩만 계산한다. 정보창의 높이는 유물과 직업에 따라 달라 직접 잰다.
  const box = id => document.getElementById(id).getBoundingClientRect();
  function seat() {
    if (!covered() || !big.classList.contains('boss') || big.classList.contains('placed')) return;
    const me = box('me'), goal = box('goal'), wing = [box('map'), box('slot')], tops = [me, goal, ...wing];
    const left = big.offsetLeft, top = big.offsetTop, right = left + big.offsetWidth, bottom = top + big.offsetHeight;
    const put = (y, from, to) => {
      for (const [name, v] of [['top', y], ['left', from], ['right', to]]) big.style.setProperty('--' + name, v + 'px');
      big.classList.add('placed');
    };
    if (!tops.some(p => p.left < right && p.right > left && p.top < bottom && p.bottom > top)) return put(top, 0, 0);
    const from = me.right + N.gap, to = Math.min(...wing.map(p => p.left)) - N.gap;
    if (to - from >= N.card) return put(goal.bottom + N.gap, from, innerWidth - to);
    const low = Math.max(...tops.map(p => p.bottom)) + N.gap;
    put(low, 0, 0);
    const limit = Math.floor(box('bottom').top), start = Math.ceil(low - N.gap);
    // 등장 효과의 세로 확대율은 빼고, 소수점 아래의 테두리까지 자리를 비운다.
    const height = () => Math.ceil(parseFloat(getComputedStyle(big).height));
    // 두 줄 경고가 잘릴 화면은 소개판부터 줄여 둔다. 경고가 생겼을 때 읽던 판이 움직이지 않게 한다.
    if (limit - low < height() + N.gap + N.twoLines) big.classList.add('snug');
    if (limit - start < height()) big.classList.add('dense');
    if (limit - start < height()) {
      // 목표판에 보스 이름이 있으므로 한 줄밖에 남지 않으면 대피 방법을 먼저 보여 준다.
      big.classList.add('brief');
      big.lastChild.dataset.fullTip = big.lastChild.textContent;
      big.lastChild.textContent = big.lastChild.textContent.split('. ')[0];
      // 슬롯 아래에도 공간이 없으면 상태창과 미니맵 사이의 빈 칸을 쓴다.
      if (limit - start < height()) return put(me.top, me.right, innerWidth - Math.min(goal.left, wing[0].left));
      return put(Math.min(low, limit - height()), innerWidth / 2 + N.gap, N.gap);
    }
    // 경고와 나란히 놓을 때도 세로 여유가 있으면 약간 엇갈리게 놓는다.
    if (big.classList.contains('snug')) put(Math.max(start, limit - height() - N.gap), 0, 0);
    else if (low + height() > limit) put(limit - height(), 0, 0);
  }
  // 화면을 돌리거나 전투 중 정보창 크기가 바뀌면 읽던 문구와 남은 시간은 그대로 두고 위치만 맞춘다.
  function reposition() {
    el.style.top = '';
    if (big.classList.contains('brief')) big.lastChild.textContent = big.lastChild.dataset.fullTip;
    big.classList.remove('placed', 'snug', 'dense', 'brief');
    seat();
    if (el.classList.contains('show')) makeRoom();
  }
  window.addEventListener('resize', reposition);
  const panels = new ResizeObserver(() => {
    if (covered() && big.classList.contains('boss')) reposition();
  });
  for (const panel of document.querySelectorAll('#me, #goal, #map, #slot, #bottom')) panels.observe(panel);
  big.addEventListener('animationend', e => {
    if (e.target === big && !big.classList.contains('stay')) big.classList.remove('show');
  });

  const current = (n, now) => n.until > now && (!n.valid || n.valid());

  FT.extend(FT.Hud, class {
    resetToast() {
      this.queue = [];      // 기다리는 소식 { text, until, valid }. until은 그 말이 맞는 전투 시각이다
      this.line = null;     // 지금 보이는 글 { text, left, time, news }. news는 소식일 때만 있다
      this.warningUntil = 0;
      this.warningText = '';
      el.classList.remove('show');
      el.style.top = '';
      this.clearBanner();   // 앞 전장의 큰 글씨가 새 소식을 막지 않게 한다
    }

    // 바로 보인다. 회피가 필요한 동안에는 경고가 아닌 글로 덮지 않는다.
    toast(text, priority = 0) {
      if (!priority && this.b.time < this.warningUntil) return;
      this.warningUntil = this.b.time + priority;
      this.warningText = priority ? text : '';
      this.shelve();
      this.write(text, priority ? priority + N.grace : reading(text));
    }

    // 차례를 기다려 보인다. within초(전투 시간)가 지나면 이미 맞지 않는 말이므로 버린다.
    // valid는 슬롯을 이미 썼는지처럼 기다리는 도중 달라질 수 있는 조건을 다시 확인한다.
    notify(text, within = Infinity, valid = null) {
      if (this.line?.news && this.line.text === text) return;
      const until = this.b.time + within, same = this.queue.find(n => n.text === text);
      if (same) same.until = Math.max(same.until, until); else this.queue.push({ text, until, valid });
    }

    // 매 프레임 부른다. 멈춰 있거나 장면이 나오는 동안에는 읽던 소식을 넣어 두었다가 다시 보여 준다.
    turnToast(dt, fighting) {
      if (!fighting) {
        if (this.line) {
          this.shelve();
          this.line = null;
          el.classList.remove('show');
        }
        return;
      }
      seat();
      const now = this.b.time;
      if (this.line && ((this.line.left -= dt) <= 0 || (this.line.news && !current(this.line.news, now)))) {
        this.line = null;
        el.classList.remove('show');
      }
      if (this.line) makeRoom();
      // 정지 중에는 전투 시각이 흐르지 않는다. 아직 피할 수 있다면 경고부터 다시 보인다.
      if (now < this.warningUntil) {
        if (!this.line) this.write(this.warningText, this.warningUntil - now + N.grace);
        return;
      }
      if (!this.queue.length) return;
      this.queue = this.queue.filter(n => current(n, now));
      if (!this.queue.length) return;
      const next = this.queue.reduce((a, n) => (n.until < a.until ? n : a)); // 먼저 끝나는 말부터
      if (covered() && next.until - now >= N.urgent) return; // 급하지 않은 말은 큰 글씨를 다 읽은 뒤에 보인다
      if (this.line) {
        // 곧 끝나는 기회는 앞의 글을 기다리지 않는다. 경고는 다 보일 때까지 둔다.
        const urgent = next.until - now < N.urgent && !(this.line.news?.until <= next.until);
        if (this.line.warning || !urgent) return;
        this.shelve();
      }
      this.queue.splice(this.queue.indexOf(next), 1);
      this.write(next.text, reading(next.text), next);
    }

    // 충분히 읽지 못한 소식은 다시 차례를 기다린다.
    shelve() {
      const { line } = this;
      if (line?.news && line.left > line.time * (1 - N.seen)) this.queue.unshift(line.news);
      if (line) line.news = null;
    }

    write(text, time, news = null) {
      this.line = { text, time, left: time, news, warning: this.b.time < this.warningUntil };
      el.style.animationDuration = time + 's';
      el.textContent = text;
      el.style.top = '';
      makeRoom();
      this.replay(el, 'show');
    }
  });

  // 큰 글씨가 먼저 사라져도 읽는 도중에 알림을 다시 올리지 않는다.
  function makeRoom() {
    if (!covered()) return;
    seat();
    const top = big.offsetTop, bottom = top + big.offsetHeight;
    if (el.offsetTop < bottom && el.offsetTop + el.offsetHeight > top) {
      // 낮은 가로 화면에서는 왼쪽 경고와 오른쪽 소개판이 같은 높이에 올 수 있다.
      const text = el.getBoundingClientRect();
      if (text.right <= big.offsetLeft || text.left >= big.offsetLeft + big.offsetWidth) return;
      // 아주 낮은 화면이라 아래가 부대 정보창에 닿으면 큰 글씨 위로 올린다. 화면 크기에 따라 붙는 여백은 그대로 둔다.
      const low = bottom + N.gap, high = top - N.gap - el.offsetHeight;
      const floor = box('bottom').top;
      let y = low;
      if (low + el.offsetHeight > floor && high >= 0) {
        y = high;
        // 가운데 열에서 경고가 세 줄로 늘어났다면 목표판에 닿지 않게 소개판도 함께 내린다.
        if (big.classList.contains('boss') && high < box('goal').bottom) {
          const next = Math.floor(floor - N.gap - parseFloat(getComputedStyle(big).height));
          if (next > top) {
            big.style.setProperty('--top', next + 'px');
            y += next - top;
          }
        }
      }
      el.style.top = parseFloat(getComputedStyle(el).top) + y - el.offsetTop + 'px';
    }
  }
})();
