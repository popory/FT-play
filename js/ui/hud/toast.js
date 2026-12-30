// 전장 위에 한 줄로 뜨는 알림의 차례. 위험 경고(priority)와 내가 누른 것에 대한 답은 바로 보이고,
// 싸우다 생긴 소식은 앞의 글을 읽을 시간을 준 뒤 하나씩 보인다. 시간은 data/config.js의 notice에 있다.
(function () {
  const N = FT.CONFIG.notice;
  const el = document.getElementById('toast');
  const reading = text => FT.clamp(N.base + text.length * N.letter, N.min, N.max);

  const current = (n, now) => n.until > now && (!n.valid || n.valid());

  FT.extend(FT.Hud, class {
    resetToast() {
      this.queue = [];      // 기다리는 소식 { text, until, valid }. until은 그 말이 맞는 전투 시각이다
      this.line = null;     // 지금 보이는 글 { text, left, time, news }. news는 소식일 때만 있다
      this.warningUntil = 0;
      this.warningText = '';
      el.classList.remove('show');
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
      const now = this.b.time;
      if (this.line && ((this.line.left -= dt) <= 0 || (this.line.news && !current(this.line.news, now)))) {
        this.line = null;
        el.classList.remove('show');
      }
      // 정지 중에는 전투 시각이 흐르지 않는다. 아직 피할 수 있다면 경고부터 다시 보인다.
      if (now < this.warningUntil) {
        if (!this.line) this.write(this.warningText, this.warningUntil - now + N.grace);
        return;
      }
      if (!this.queue.length) return;
      this.queue = this.queue.filter(n => current(n, now));
      if (!this.queue.length) return;
      const next = this.queue.reduce((a, n) => (n.until < a.until ? n : a)); // 먼저 끝나는 말부터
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
      this.replay(el, 'show');
    }
  });
})();
