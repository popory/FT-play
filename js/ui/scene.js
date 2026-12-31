// 본편 장면의 화면: 대화 상자, 종이, 장 카드, 고르기, 지난 대사. 대본의 걸음을 하나씩 꺼내 보여 준다.
// 눌러야 넘어가는 걸음과 잠깐 기다렸다 저절로 넘어가는 걸음이 있다. 시간은 main/loop.js가 tick으로 넘겨 준다.
(function () {
  const { Icons } = FT.ScreenParts;
  const root = document.getElementById('scene');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PACE = 44;     // 1초에 나타나는 글자 수
  const BREATH = { '.': 0.17, '?': 0.17, '!': 0.17, '…': 0.24, ',': 0.09 }; // 글자를 보여 준 뒤 더 쉬는 시간(초)
  const GUARD = 0.35;  // 장면이 열리고 이 시간 안에 누른 것은 앞 화면에서 이어진 입력으로 보고 버린다
  const TOLL = 1;      // 종을 거듭 칠 때의 간격

  root.innerHTML = `
    <div class="scene-view"><canvas aria-hidden="true"></canvas></div>
    <div class="scene-paper" hidden></div>
    <p class="scene-caption" hidden></p>
    <div class="scene-talk" aria-hidden="true" hidden>
      <span class="scene-face"></span><b class="scene-name"></b><p><span></span><span class="rest"></span></p><i class="scene-more"></i>
    </div>
    <div class="scene-card" hidden></div>
    <div class="scene-choose" role="group" aria-label="고르기" hidden></div>
    <div class="scene-menu"><button type="button" data-do="log"><kbd>L</kbd>지난 대사</button><button type="button" data-do="skip"><kbd>Esc</kbd>건너뛰기</button></div>
    <div class="scene-log" role="dialog" aria-label="지난 대사" hidden><h2>지난 대사</h2><div class="scene-lines" tabindex="0"></div><button type="button" class="small" data-do="log">닫기</button></div>
    <p class="scene-voice" aria-live="polite"></p>`;
  const part = name => root.querySelector('.scene-' + name);
  const view = part('view'), talk = part('talk'), paper = part('paper'), card = part('card'), caption = part('caption');
  const choose = part('choose'), log = part('log'), lines = part('lines'), voice = part('voice');
  const [shown, rest] = talk.querySelectorAll('p span');
  const stage = new FT.SceneStage(view.querySelector('canvas'));

  // 지금 보고 있는 장면. waiting은 다음 걸음으로 넘어갈 조건(press, time, choose)이다.
  let S = null;

  const hide = (...parts) => { for (const el of parts) el.hidden = true; };
  const wait = sec => { S.waiting = 'time'; S.wait = sec; return true; };
  const forPress = () => { S.waiting = 'press'; return true; };
  const note = (name, text) => S.log.push([name, text]);
  const write = (name, text) => { voice.textContent = (name ? name + ': ' : '') + text; note(name, text); };

  // ── 대사 ──
  function speak(who, text) {
    talk.className = 'scene-talk' + (who ? '' : ' tell');
    part('face').innerHTML = who ? Icons.person(who) : Icons.mark('quill');
    part('name').innerHTML = who ? `${who.name} <small>${who.role}</small>` : '';
    talk.hidden = false;
    S.text = text;
    S.at = calm ? text.length : 0;
    S.hold = 0;
    print();
    write(who ? who.name : '', text);
  }
  function print() {
    shown.textContent = S.text.slice(0, S.at);
    rest.textContent = S.text.slice(S.at);
    talk.classList.toggle('done', S.at >= S.text.length);
  }
  function type(dt) {
    if (S.waiting !== 'press' || S.at >= S.text.length) return;
    S.hold -= dt;
    while (S.hold <= 0 && S.at < S.text.length) S.hold += 1 / PACE + (BREATH[S.text[S.at++]] || 0);
    print();
  }
  // 꼬리가 말하는 사람을 가리킨다. 전장 위의 장면에서는 카메라가 그 사람을 비춘다.
  function aimTail() {
    const at = S.talker && !talk.hidden && (S.field ? fieldHead() : stage.headOf(S.talker));
    talk.classList.toggle('tail', !!at);
    if (!at) return;
    const box = talk.getBoundingClientRect();
    talk.style.setProperty('--tail', FT.clamp(at.x - box.left, 34, box.width - 34) + 'px');
  }
  function fieldHead() {
    const u = unitOf(S.talker), { renderer: r } = FT.Game;
    return u && r.view && { x: (u.x - r.view.x) / r.viewW * root.clientWidth };
  }

  // ── 전장 위의 장면 ──
  function unitOf(key) {
    const c = FT.SAGA.cast[key], { battle } = FT.Game;
    if (c.hero) return c.hero === S.ctx.hero ? battle.hero : null;
    if (c.soldier !== undefined) return S.ctx.crew[c.soldier];
    return c.foe ? S.ctx.foe : battle.units.find(u => u.typeId === c.boss);
  }
  function lookAt(key) {
    if (!S.field) { stage.look(key); return; }
    const u = unitOf(key);
    if (u) FT.Game.renderer.eye = { x: u.x, y: u.y, px: u.x, py: u.y, vx: 0, vy: 0, dead: true };
  }

  // 영웅과 병사는 왼쪽, 나머지는 오른쪽에서 들어온다.
  const homeSide = key => { const c = FT.SAGA.cast[key]; return c.hero || c.soldier !== undefined ? -1 : 1; };
  function enter(key, words = []) {
    const who = FT.Saga.who(key, S.ctx);
    if (!who || S.field) return;
    stage.enter(who, words.includes('왼쪽') ? -1 : words.includes('오른쪽') ? 1 : homeSide(key), words.includes('이미'));
  }

  // ── 대본의 지시(@). 참을 돌려주면 잠깐 멈춘다 ──
  const DIRECT = {
    장소({ args }) {
      if (S.field) return false;
      const team = [S.leader, '병사', '둘째'].map(key => FT.Saga.who(key, S.ctx)).filter(Boolean);
      hide(talk, paper, caption);
      stage.place(args, { team });
      S.desk = args[0] === '책';
      root.classList.toggle('desk', S.desk);
      S.fresh = true; // 문처럼 처음부터 그렇게 있던 것은 움직임 없이 보여 준다
      view.classList.remove('in');
      void view.offsetWidth;
      view.classList.add('in');
      return wait(calm ? 0.05 : 0.5);
    },
    등장: ({ name, args }) => enter(name, args),
    다가감: ({ name }) => stage.approach(name),
    퇴장: ({ name }) => { stage.leave(name); if (S.talker === name) hide(talk); },
    자세: ({ name, args }) => stage.sit(name, args.includes('앉음')),
    무리: ({ args }) => { if (args[0] === '안으로') stage.goIn(); else stage.gather(Number(args[0])); },
    문({ args }) {
      const open = args[0] === '열림', now = S.fresh || calm;
      if (open === !!stage.opening) return false;
      stage.gate(open, now);
      if (now) return false;
      hide(talk);
      FT.Sound.play('gate');
      return wait(1.7);
    },
    종({ args }) {
      const n = Number(args[0]), first = S.field ? 0 : stage.arriving; // 치러 오는 사람이 종 앞에 선 다음에 친다
      hide(talk);
      S.tolls = Array.from({ length: n }, (_, i) => first + i * TOLL);
      S.tollT = 0;
      return wait(first + n * TOLL + 0.3);
    },
    보기({ name }) { if (!S.field && !stage.find(name)) enter(name, ['이미']); lookAt(name); },
    쉼({ args }) { S.fresh = false; hide(talk); return wait(Number(args[0])); },
    제목() {
      hide(talk, paper, caption);
      card.className = 'scene-card logo';
      card.innerHTML = '<span></span>';
      card.hidden = false;
      write('', FT.GAME_TITLE);
      return wait(4.2);
    },
    줄긋기() { paper.querySelector('p:last-child').classList.add('struck'); return wait(calm ? 0.1 : 1.6); },
    밑줄({ args }) {
      const p = paper.querySelector('p:last-child');
      p.innerHTML = p.innerHTML.replace(args.join(' '), '<mark>$&</mark>');
    }
  };

  // ── 대본의 걸음. 참을 돌려주면 거기서 기다린다 ──
  const PLAY = {
    say(step) {
      const who = FT.Saga.who(step.who, S.ctx);
      if (!who) return false;
      if (!S.field) { if (!stage.find(step.who)) enter(step.who); stage.speak(step.who); } else lookAt(step.who);
      S.talker = step.who;
      speak(who, FT.Saga.fill(step.text, S.ctx));
      return forPress();
    },
    tell(step) {
      S.talker = null;
      if (!S.field) stage.speak(null);
      speak(null, FT.Saga.fill(step.text, S.ctx));
      return forPress();
    },
    paper(step) {
      // 줄을 그은 종이에는 그 옆에 다시 쓴다.
      const again = !paper.hidden && paper.querySelector('.struck');
      const html = step.lines.map(l => `<p${again ? ' class="rewrite"' : ''}>${l}</p>`).join('');
      if (again) paper.insertAdjacentHTML('beforeend', html); else paper.innerHTML = html;
      paper.classList.toggle('list', step.lines.length > 1);
      hide(talk);
      paper.hidden = false;
      S.text = '';
      S.at = 0;
      write('', step.lines.join(' / '));
      return forPress();
    },
    caption(step) {
      hide(talk);
      caption.textContent = step.text;
      caption.hidden = false;
      write('', step.text);
      return wait(2.6);
    },
    card(step) {
      const n = FT.SAGA.chapters.findIndex(c => c.name === step.name);
      hide(talk, paper, caption);
      card.className = 'scene-card';
      // 하르벤 사람들의 나무패. 장이 넘어갈 때마다 칼로 새긴 금이 하나씩 는다.
      card.innerHTML = `<svg viewBox="0 0 64 72" aria-hidden="true"><path d="M27 3h10v7q11 4 11 18 0 14 9 23v5H7v-5q9-9 9-23Q16 14 27 10ZM26 58h12l-2 8h-8Z"/><path d="${Array.from({ length: n }, (_, i) => `M${32 + (i - (n - 1) / 2) * 7} 25v19`).join('')}"/></svg>
        <small>${step.name}</small><b>${step.title}</b>`;
      card.hidden = false;
      write('', `${step.name} ${step.title}`);
      FT.Sound.play('bell');
      return wait(3.4);
    },
    choose(step) {
      hide(talk);
      choose.innerHTML = step.options.map((o, i) => `<button type="button" class="primary" data-pick="${i + 1}"><kbd>${i + 1}</kbd> ${o}</button>`).join('');
      choose.hidden = false;
      choose.firstChild.focus({ preventScroll: true });
      S.waiting = 'choose';
      return true;
    },
    do: step => DIRECT[step.act](step)
  };

  function advance() {
    card.hidden = caption.hidden = true;
    if (!S.desk && !paper.hidden) paper.hidden = true;
    while (S) {
      const step = S.steps[S.i++];
      if (!step) { finish(); return; }
      if (!FT.Saga.fits(step.when, S.ctx)) continue;
      if (step.type !== 'do') S.fresh = false;
      if (PLAY[step.type](step)) return;
    }
  }

  function press() {
    if (!S || S.age < GUARD || S.waiting === 'choose') return;
    if (S.waiting === 'press' && S.at < S.text.length) { S.at = S.text.length; print(); return; }
    S.tolls = [];
    S.wait = 0;
    advance();
  }

  function pick(n) {
    if (!S || S.waiting !== 'choose') return;
    note('', '고름: ' + choose.children[n - 1].lastChild.textContent.trim());
    S.ctx.choice = n;
    FT.Saga.choose(S.ctx.hero, n);
    choose.hidden = true;
    root.focus({ preventScroll: true });
    advance();
  }

  // 남은 장면을 건너뛴다. 아직 고르지 않은 것이 있으면 거기서 멈춘다.
  // 무엇을 고르는지 알 수 있게, 건너뛴 말은 지난 대사에 남기고 말한 사람은 제자리에 세운다.
  function skip() {
    if (!S || S.waiting === 'choose') return;
    hide(card, caption, paper);
    for (;;) {
      const step = S.steps[S.i++];
      if (!step) { finish(); return; }
      if (!FT.Saga.fits(step.when, S.ctx)) continue;
      if (step.type === 'choose') { S.tolls = []; PLAY.choose(step); return; }
      if (step.type === 'do' && ['장소', '문', '등장', '퇴장'].includes(step.act) && !S.field) DIRECT[step.act](step);
      else if (step.type === 'paper') note('', step.lines.join(' / '));
      else if (step.type === 'say' || step.type === 'tell') pass(step);
    }
  }
  function pass(step) {
    const who = step.who && FT.Saga.who(step.who, S.ctx);
    if (step.who && !who) return; // 맡을 병사가 없는 줄
    if (who && !S.field) { enter(step.who, ['이미']); stage.speak(step.who); }
    note(who ? who.name : '', FT.Saga.fill(step.text, S.ctx));
  }

  function finish() {
    const { done, ctx } = S;
    S = null;
    root.hidden = true;
    document.body.classList.remove('scening');
    FT.Game.renderer.eye = null;
    hide(talk, paper, card, caption, choose, log);
    done(ctx);
  }

  function toggleLog() {
    log.hidden = !log.hidden;
    if (log.hidden) { (S.waiting === 'choose' ? choose.firstChild : root).focus({ preventScroll: true }); return; }
    lines.innerHTML = S.log.map(([name, text]) => `<p>${name ? `<b>${name}</b>` : ''}${text}</p>`).join('');
    lines.scrollTop = lines.scrollHeight;
    lines.focus({ preventScroll: true });
  }

  root.onclick = e => {
    const b = e.target.closest('button');
    if (!b) { if (log.hidden) press(); else if (!e.target.closest('.scene-log')) toggleLog(); return; }
    if (b.dataset.pick) pick(Number(b.dataset.pick));
    else {
      ({ log: toggleLog, skip })[b.dataset.do]();
      if (S && log.hidden && S.waiting !== 'choose') root.focus({ preventScroll: true }); // 다음 Enter가 이 버튼을 다시 누르지 않게 한다
    }
  };
  window.addEventListener('resize', () => { if (S) stage.resize(); });

  FT.Scene = {
    stage,
    // 전장을 다 가리는 장면인가. 그동안은 뒤의 전장을 그리지 않는다.
    get covers() { return !!S && !S.field; },
    // 지금 멈춰 있는 걸음과 기다리는 까닭(press, time, choose). 검사가 장면을 넘기며 확인한다.
    get step() { return S && S.steps[S.i - 1]; },
    get waiting() { return S && S.waiting; },

    // ctx는 FT.Saga.context가 만든 등장인물, field는 지금 전장 위에서 말하는 장면인가, done은 끝난 뒤에 할 일이다.
    start(scene, ctx, { field = false, done }) {
      S = { ctx, field, done, steps: FT.Saga.steps(scene), i: 0, age: 0, wait: 0, waiting: 'time', text: '', at: 0, hold: 0, tolls: [], log: [], leader: FT.HEROES[ctx.hero].name, talker: null, desk: false, fresh: false };
      hide(talk, paper, card, caption, choose, log);
      root.classList.toggle('field', field);
      root.classList.remove('desk');
      root.hidden = false;
      document.body.classList.add('scening');
      stage.resize();
      root.focus({ preventScroll: true });
      advance();
    },
    tick(dt) {
      if (!S) return;
      S.age += dt;
      if (!S.field) stage.tick(dt);
      if (!log.hidden) return;
      S.tollT += dt;
      while (S.tolls.length && S.tolls[0] <= S.tollT) {
        S.tolls.shift();
        FT.Sound.play('bell');
        if (S.field) FT.Game.renderer.shake = 5; else stage.toll();
      }
      type(dt);
      aimTail();
      if (S.waiting === 'time' && (S.wait -= dt) <= 0) advance();
    },
    press, pick, skip,

    key(e) {
      if (e.repeat || !S) return;
      const { code } = e, onButton = !!e.target.closest?.('#scene button');
      if (code === 'KeyL') { toggleLog(); return; }
      if (!log.hidden) { if (code === 'Escape') toggleLog(); return; }
      // 같은 Esc 입력이 건너뛴 직후 다시 열린 이야기 창까지 닫지 않게 한다.
      if (code === 'Escape') { e.preventDefault(); skip(); return; }
      if (S.waiting === 'choose') {
        const n = /^(?:Digit|Numpad)([12])$/.exec(code);
        if (n) pick(Number(n[1]));
        else if (/^Arrow/.test(code)) (document.activeElement === choose.firstChild ? choose.lastChild : choose.firstChild).focus();
        return;
      }
      if (['Enter', 'NumpadEnter', 'Space', 'ArrowRight', 'ArrowDown'].includes(code) && !onButton) { e.preventDefault(); press(); }
    }
  };
})();
