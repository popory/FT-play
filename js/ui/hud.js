// HUD와 안내·일시정지·결과 창. 글자가 많은 부분은 캔버스 대신 HTML로 그린다.
(function () {
  const $ = id => document.getElementById(id);
  const pct = v => `${Math.round(FT.clamp(v, 0, 1) * 100)}%`;

  // 영웅의 원정 레벨은 병사 능력치를 계산하는 레벨과 구분한다.
  const displayLevel = (u, b) => u.isHero ? b.def.heroLevel ?? u.level : u.level;

  FT.Hud = class {
    // actions: { order(name), target(n), rotate(), summon(), control(unit) }
    constructor(actions) {
      this.actions = actions;
      const fatigue = FT.CONFIG.fatigue, track = $('me-ft').parentElement;
      track.style.setProperty('--tired', pct(fatigue.tired / 100));
      track.style.setProperty('--exhausted', pct(fatigue.exhausted / 100));
      track.parentElement.title = `피로 ${fatigue.tired}부터 지침(공격 속도 감소), ${fatigue.exhausted}부터 탈진(공격·이동 속도 절반). 후퇴해 쉬면 회복됩니다.`;
      this.timer = 0;
      window.addEventListener('resize', () => this.inspect(null));
      const box = $('orders');
      const badges = { charge: 'laststand', gather: 'banner', hold: 'stakes', retreat: 'boots' };
      this.orderBtns = {};
      for (const [name, o] of Object.entries(FT.ORDERS)) {
        const btn = document.createElement('button');
        btn.className = 'order';
        btn.innerHTML = `${FT.Icons.img(badges[name])}<kbd>${o.key}</kbd><b>${o.name}</b><small>${o.hint}</small>`;
        btn.title = o.hint;
        btn.onclick = () => actions.order(name);
        box.appendChild(btn);
        this.orderBtns[name] = btn;
      }
      this.targetBtns = [...document.querySelectorAll('#targets button[data-target]')];
      this.targetBtns.forEach(btn => { btn.onclick = () => actions.target(Number(btn.dataset.target)); });
      $('rotate').onclick = () => actions.rotate();
      $('summon').onclick = () => actions.summon();
      this.setupSpecial?.();
      $('me-skill').onclick = () => {
        if (FT.Game.mode === 'playing') FT.Game.journal.skill();
      };
      this.reels = new FT.Reels($('slot-reels'));
      // HUD 버튼이 포커스를 가져가면 Space 공격이 버튼 클릭이 되므로 막는다.
      $('hud').addEventListener('mousedown', e => e.preventDefault());
    }

    setBattle(b) {
      this.inspect(null);
      this.b = b;
      this.resetToast();
      this.clearSpecial?.();
      this.cards = new Map();
      for (const s of [1, 2]) {
        const own = b.allies.filter(a => !a.summoned), list = $(`squad${s}-list`), members = own.filter(a => a.squad === s);
        list.innerHTML = '';
        list.classList.toggle('many', own.length > 8);
        for (const u of members) {
          const el = document.createElement('button');
          const level = displayLevel(u, b);
          el.className = 'card';
          el.setAttribute('aria-label', `${u.name} (${u.type.name} 레벨 ${level}, ${FT.AI.personalityOf(u).name}) 조작하기`);
          el.onpointerenter = e => { if (e.pointerType === 'mouse') this.inspect(u, el); };
          el.onpointerleave = el.onblur = () => { if (this.inspected === u) this.inspect(null); };
          el.onfocus = () => { if (el.matches(':focus-visible')) this.inspect(u, el); };
          el.innerHTML = `${FT.Icons.portrait(u.typeId, b.def)}<span class="who"><b>${u.name}</b><i>${u.type.name}${level > 1 ? ' ' + level : ''}</i></span>
            <span class="bar hp"><em></em></span><span class="bar ft"><em></em></span>
            <span class="foot"><i class="pers">${FT.AI.personalityOf(u).name}</i><i class="state"></i></span>`;
          el.onclick = () => this.actions.control(u);
          list.appendChild(el);
          this.cards.set(u, { el, hp: el.querySelector('.hp em'), ft: el.querySelector('.ft em'), state: el.querySelector('.state') });
        }
      }
      const boss = b.def.boss;
      $('boss-face').hidden = !boss;
      $('boss-face').innerHTML = boss ? FT.Icons.portrait(boss) : '';
      $('goal-name').textContent = FT.GOALS[b.goal.kind].name;
      $('goal').classList.toggle('place', !!FT.GOALS[b.goal.kind].radius);
      $('goal-stage').textContent = `${b.def.n} / ${FT.LAST_STAGE}`;
      $('me-relics').hidden = !b.relics.size;
      $('me-relics').innerHTML = [...b.relics].map(id => `<span title="${FT.RELICS[id].name}: ${FT.RELICS[id].desc}">${FT.Icons.img(id, FT.RELICS[id].name)}</span>`).join('');
      const types = [...new Set(b.slot.faces.map(f => f.type))];
      this.symbols = [...types, ...types.map(FT.slotSymbol.upgrade)];
      this.reels.set(null, this.symbols);
      this.told = this.warned = false;
      this.left = null;
      this.update();
    }

    // fighting: 전투가 진행 중인가. 멈춰 있으면 알림도 기다린다.
    tick(dt, fighting) {
      const p = this.b.slot.spin;
      if (p && (p !== this.reels.spin || !this.rolled)) {
        if (p !== this.reels.spin) this.reels.set(p, this.symbols);
        this.rolled = this.reels.draw(this.b.time - p.from);
      }
      this.timer -= dt;
      if (this.timer <= 0) { this.update(); this.hint(); }
      this.turnToast(dt, fighting); // hud/toast.js
      this.tickSpecial?.(dt, fighting);
    }

    // 놓치기 쉬운 것을 알려준다: 아직 굴러 보지 않았는데 영웅이 위험할 때, 슬롯이 처음 찼을 때, 자리만 지켜서 남은 적과 끝이 나지 않을 때
    hint() {
      const b = this.b, c = b.controlled, left = b.enemiesLeft();
      this.heroHint(); // hud/hero-alarm.js
      if (b.status !== 'playing') return;
      if (b.stats.rolls) this.knowsRoll = true;
      this.touchHint();
      if (!this.knowsRoll && !this.warned && c.type.roll && c.nearD < 60 && (c.surrounded || c.hp < c.type.hp * 0.6)) {
        this.warned = true;
        this.notify(`위험할 때는 ${this.touching ? '피할 쪽을 빠르게 두 번 누르세요' : 'C로 구르세요'}. 구르는 동안은 맞지 않습니다`, FT.CONFIG.notice.news);
        return;
      }
      if (b.canSummon && !b.slot.used && !this.told) {
        this.told = true;
        this.notify(`슬롯 준비! ${this.touching ? '소환을' : 'F를'} 누르면 지원병이나 업그레이드가 나옵니다`, Infinity, () => b.canSummon && !b.slot.used);
      }
      if (left !== this.left) { this.left = left; this.leftAt = b.time; }
      const still = [1, 2].every(s => ['hold', 'retreat'].includes(b.orders[s].name)) && b.groups.every(g => g.active || g.advanceAt === Infinity);
      if (b.goal.kind === 'annihilate' && still && b.time - this.leftAt > 20) {
        this.leftAt = b.time;
        this.notify('남은 적에게 다가가 1번으로 돌격을 지시하세요', FT.CONFIG.notice.news);
      }
    }

    update() {
      this.timer = 0.08;
      const b = this.b, c = b.controlled;
      const F = FT.CONFIG.fatigue;

      if (this.portrait !== c) {
        this.portrait = c;
        $('me-face').innerHTML = FT.Icons.portrait(c.typeId, b.def);
        $('me-face').classList.toggle('job-master', !!(c.isHero && b.def.jobMaster));
        $('me-face').title = c.isHero && b.def.jobMaster ? FT.JOBS[b.def.jobId].name + '의 달인' : '';
      }
      $('me-name').textContent = c.name;
      $('me-type').textContent = `${c.squad}군 ${c.isHero ? FT.PATHS[b.path].name + ' · ' + (FT.JOBS[b.def.jobId]?.name || '') : c.type.name}`;
      $('me-hp').style.width = pct(c.hp / c.type.hp);
      $('me-hp-text').textContent = `${Math.ceil(c.hp)} / ${c.type.hp}`;
      this.showCharm();
      // 피로가 경계를 넘기 전에 숫자가 먼저 오르거나 긴 안내 때문에 막대가 줄지 않게 한다.
      const meter = $('me-ft'), level = c.fatigue >= F.exhausted ? 'bad' : c.fatigue >= F.tired ? 'warn' : '';
      meter.style.width = Math.floor(c.fatigue) + '%';
      meter.className = level;
      $('me-ft-text').textContent = (level === 'bad' ? '탈진 ' : level ? '지침 ' : '') + Math.floor(c.fatigue);
      const action = $('job-action'), job = FT.JOBS[b.def.jobId];
      action.hidden = !job || !c.isHero;
      if (!action.hidden) {
        const back = b.jobField?.id === 'ninja', wait = Math.ceil(b.jobReady - b.time);
        action.disabled = !back && wait > 0;
        action.classList.toggle('return', back);
        action.textContent = 'X · ' + (back ? '잔상으로 복귀' : job.skill) + (action.disabled ? ' ' + wait + '초' : '');
        action.title = job.name + ' · ' + job.desc;
      }
      this.updateSpecial?.(b, c);
      const key = $('me-skill'), sk = c.type.skill || FT.UNIT_SKILLS[c.typeId];
      key.hidden = !sk || !!c.summoned;
      if (!key.hidden) {
        const tech = FT.eSkill(c.typeId, b.def.armed && b.def.jobId);
        const cd = c.isHero ? sk.cooldown : FT.gearCooldown(sk.cooldown, c.member?.gear);
        key.disabled = c.skillCd > 0 || c.dead;
        key.classList.toggle('off', key.disabled);
        key.classList.toggle('manual', !c.isHero);
        key.title = tech.name + ' · ' + tech.desc + ' · ' + cd + '초';
        const state = c.skillCd > 0 ? ' ' + Math.ceil(c.skillCd) + '초' : '';
        $('me-skill-text').textContent = tech.name + state;
        key.querySelector('.skill-ready').hidden = !!state;
        key.setAttribute('aria-label', '고유 기술 E · ' + tech.name + (state || ' 준비됨'));
        $('recharge').style.setProperty('--ready', pct(1 - c.skillCd / cd));
      }
      const roll = c.type.roll, counter = b.time < c.counterUntil;
      $('me-roll').hidden = !roll;
      if (roll) {
        $('roll-recharge').style.setProperty('--ready', pct(1 - c.rollCd / roll.cooldown));
        $('me-roll').classList.toggle('off', c.rollCd > 0 && !counter);
        $('me-roll').classList.toggle('counter', counter);
        $('me-roll-text').textContent = counter ? `반격! ${FT.heroText('다음 베기', c.typeId)} ${b.path === 'blade' && b.rank >= 2 ? 2.7 : roll.counter}배` : c.rollCd > 0 ? `${roll.name} ${c.rollCd.toFixed(1)}초` : `${roll.name} 준비됨`;
      }
      $('me-alert').hidden = !c.surrounded;
      $('danger').classList.toggle('on', !c.dead && c.hp < c.type.hp * 0.3);
      const ground = [
        c.outpost ? (b.def.mapKind === 'river' ? '다리 방어' : '고지 공격 강화') : '',
        c.hidden ? '은신' : b.time < c.ambushUntil ? '기습 준비' : '',
        c.ground === FT.TILE.FOREST ? '수풀: 이동 느려짐' : c.ground === FT.TILE.HILL ? '언덕: 원거리 사거리 증가' : '',
        c === b.hero && b.alone ? '외로운 늑대: 공격력 증가' : ''
      ].filter(Boolean).join(' · ');
      $('me-ground').hidden = !ground;
      $('me-ground').textContent = ground;

      const goal = FT.GOALS[b.goal.kind].progress(b);
      $('goal-count').textContent = (b.def.boss ? (b.targets[0].phase || 1) + '단계 · ' : '') + goal.text;
      $('goal-fill').style.width = pct(goal.value);
      // 깃발 근처에서는 승리 조건을 먼저 알린다.
      let bonus = '';
      if (b.goal.kind === 'breakthrough' && !goal.alert && b.status === 'playing') {
        const killed = b.enemyTotal - b.enemiesLeft();
        const { need, gold, met } = FT.GOALS.breakthrough.bounty(b.initialEnemies, killed);
        bonus = met ? `돌파 시 금화 +${gold}` : `추가 금화 · 처치 ${killed}/${need}`;
      }
      $('goal-alert').hidden = !goal.alert && !bonus;
      $('goal-alert').classList.toggle('bounty', !!bonus);
      $('goal-alert').textContent = goal.alert || bonus;
      $('clock').textContent = clock(b.time);

      this.updateSlot();
      for (const s of [1, 2]) {
        const members = b.allies.filter(u => u.squad === s && !u.summoned), called = b.allies.filter(u => u.squad === s && u.summoned && !u.spirit && !u.dead).length;
        $(`squad${s}-order`).textContent = FT.ORDERS[b.orders[s].name].name;
        $(`squad${s}-count`).textContent = `${members.filter(u => !u.dead).length} / ${members.length}명${called ? ` +지원 ${called}` : ''}`;
        $(`squad${s}`).classList.toggle('selected', b.orderTarget === s || b.orderTarget === 0);
        this.updateChip(s);
      }
      const rotate = $('rotate'), plan = b.rotationPlan();
      const rotationText = plan ? `${plan.out}군 후퇴 · ${plan.next}군 ${FT.ORDERS[plan.order].name} ${plan.swapped ? '시작' : '유지'}` : '교대 불가 · 조작자 외 각 군 1명 필요';
      if (rotate.title !== rotationText) {
        rotate.title = rotationText;
        rotate.setAttribute('aria-label', '교대 (R) · ' + rotationText);
        $('rotate-plan').textContent = rotationText;
      }
      rotate.classList.toggle('urge', this.shouldRotate());
      const cur = b.orderTarget ? [b.orders[b.orderTarget].name] : [b.orders[1].name, b.orders[2].name];
      for (const [name, btn] of Object.entries(this.orderBtns)) btn.classList.toggle('on', cur.includes(name));
      for (const btn of this.targetBtns) btn.classList.toggle('on', Number(btn.dataset.target) === b.orderTarget);

      for (const [u, card] of this.cards) {
        const hp = u.hp / u.type.hp;
        card.hp.style.width = pct(hp);
        card.hp.className = hp > 0.4 ? '' : hp > 0.2 ? 'warn' : 'bad';
        card.ft.style.width = pct(u.fatigue / 100);
        card.ft.className = u.fatigue >= F.exhausted ? 'bad' : u.fatigue >= F.tired ? 'warn' : '';
        card.state.textContent = u.dead ? '전사' : u === c ? '조작 중' : u.surrounded ? '포위!' : b.time < u.rallyUntil ? '기세' : FT.STATE_NAMES[u.state];
        card.el.classList.toggle('dead', u.dead);
        card.el.classList.toggle('mine', u === c);
        card.el.classList.toggle('danger', !u.dead && u.surrounded);
        card.el.classList.toggle('rally', !u.dead && b.time < u.rallyUntil);
      }
      this.refreshInfo();
    }

    // 선택하기 전에 조작 대상의 현재 체력과 상태를 확인한다.
    inspect(unit, button) {
      const tip = $('unit-info');
      this.inspected = unit;
      tip.hidden = !unit;
      if (!unit) return;
      tip.innerHTML = `${FT.Icons.portrait(unit.typeId, this.b.def)}
        <b>${unit.name} · ${unit.type.name} Lv.${displayLevel(unit, this.b)}</b>
        <span>${FT.AI.personalityOf(unit).name} · <i></i></span>
        <span class="vitals"></span>`;
      const rect = button.getBoundingClientRect();
      const middle = Math.max(132, Math.min(innerWidth - 132, rect.left + rect.width / 2));
      tip.style.left = `${middle}px`;
      tip.style.bottom = `${innerHeight - $('bottom').getBoundingClientRect().top + 7}px`;
      this.refreshInfo();
    }

    refreshInfo() {
      const u = this.inspected;
      if (!u) return;
      const tip = $('unit-info');
      tip.querySelector('i').textContent = this.cards.get(u).state.textContent + ' · ' + u.kills + '처치' +
        (FT.service(u.member) >= 2 ? ' · ' + (FT.service(u.member) >= 4 ? '◆ ' : '') + FT.traits[u.personality].name : '');
      tip.querySelector('.vitals').textContent = `체력 ${Math.ceil(Math.max(0, u.hp))}/${u.type.hp}  ·  피로 ${Math.floor(u.fatigue)}`;
    }

    updateSlot() {
      const b = this.b, s = b.slot, p = s.spin, need = b.summonCost, busy = p && !p.done;
      const fresh = p && p.done && b.time < p.from + p.stops[2] + 3; // 결과를 잠시 보여준다
      $('slot-text').textContent = b.def.cutoff ? '고립됨' : !s.faces.length ? '부를 병사 없음' : busy ? '도는 중'
        : fresh ? `${FT.UNIT_TYPES[p.pick.type].name} ${p.upgrade ? `▲${b.upgrades[p.pick.type]}단계` : `${p.count}명 합류`}` : b.canSummon ? '준비됨' : `${Math.min(s.charge, need)} / ${need}`;
      $('slot-fill').style.width = pct(busy ? 1 : s.charge / need);
      $('slot').classList.toggle('ready', b.canSummon);
      $('slot').classList.toggle('off', !s.faces.length);
    }

    // 부대 이름 옆에 교대할 때를 알려주는 표시
    updateChip(s) {
      const st = this.b.squadStatus(s), S = FT.CONFIG.squad, chip = $(`squad${s}-chip`);
      const order = this.b.orders[s], rear = order.name === 'retreat';
      const rush = order.name === 'charge' && order.rushUntil > this.b.time;
      const cover = rear && order.coverUntil > this.b.time;
      const seconds = FT.secondsLeft((rush ? order.rushUntil : order.coverUntil) - this.b.time);
      const rally = this.b.allies.filter(u => !u.dead && u.squad === s && u.rallyUntil > this.b.time);
      const left = FT.secondsLeft(Math.max(...rally.map(u => u.rallyUntil)) - this.b.time);
      const [text, kind] = !st ? ['', '']
        : cover ? ['엄호 ' + seconds + '초', 'ready']
        : rear ? (st.fatigue <= S.ready ? ['회복됨', 'ready'] : ['쉬는 중', 'rest'])
        : st.fatigue >= S.tired ? ['지침', 'tired'] : rally.length ? [`기세 ${rally.length}명 · ${left}초`, 'ready'] : rush ? ['돌격 강화 ' + seconds + '초', 'ready'] : ['', ''];
      chip.hidden = !text;
      chip.textContent = text;
      chip.className = `chip ${kind}`;
    }

    // 싸우는 부대가 지쳤고, 대신 들어갈 부대가 준비됐는가
    shouldRotate() {
      const b = this.b, S = FT.CONFIG.squad;
      return [1, 2].some(s => {
        const me = b.squadStatus(s), other = b.squadStatus(3 - s);
        return me && other && b.orders[s].name !== 'retreat' && me.fatigue >= S.tired && other.fatigue < S.tired;
      });
    }

    replay(el, cls) { replay(el, cls); }

    // 보스 안내는 목표판 아래에 초상화와 함께 띄운다.
    banner(title, sub = '', kind = '', boss = null) {
      const el = $('banner');
      el.querySelector('.portrait')?.remove();
      if (boss) el.firstChild.insertAdjacentHTML('afterend', FT.Icons.portrait(boss));
      el.firstChild.textContent = title;
      el.lastChild.textContent = sub;
      el.className = kind;
      replay(el, 'show');
    }
    clearBanner() { $('banner').className = ''; }
  };

  function replay(el, cls) { // CSS 애니메이션을 처음부터 다시 튼다
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }
  function clock(t) { return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; }
  FT.clockText = clock;
})();
