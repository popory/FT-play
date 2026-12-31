// 정비 중 영웅 또는 용병 한 명을 골라 장비와 기술을 한 단계씩 올린다. 영웅은 레벨로 얻은 횟수를, 용병은 금화를 쓴다.
(function () {
  const { $, Icons } = FT.ScreenParts;
  const parts = { weapon: '무기', armor: '방어구', skill: '스킬' };
  const weapons = FT.weaponNames = {
    sword: '한손검', dagger: '단검', mace: '철퇴', staff: '지팡이', bow: '활', spear: '창',
    censer: '향로', sprig: '약초', lute: '류트', orb: '수호구', falcon: '사냥매',
    trap: '덫', hook: '갈고리', lantern: '혼등'
  };
  const power = { heal: '치유량', song: '노래 효과', ward: '보호막' };
  const role = (r, m) => FT.isHero(m.type) ? FT.JOBS[r.jobs.id].name : FT.UNIT_TYPES[m.type].name;
  const labelOf = (m, key) => key !== 'skill' || FT.isHero(m.type) ? parts[key] :
    FT.UNIT_TYPES[m.type].support ? '지원 속도' : '공격 속도';
  const number = v => Math.round(v * 1000) / 1000;
  const change = (label, from, to, unit = '') => `<span>${label} <b>${number(from)}${unit}</b>` +
    (to == null ? '' : ` → <strong>${number(to)}${unit}</strong>`) + '</span>';

  // 훈련과 생환 특성까지 포함해 실제 출전할 때의 기본 수치를 비교한다.
  function details(run, m, part) {
    const gear = run.nextGear(m, part);
    const stats = member => FT.veteranType(run.typeOf(member), member);
    const now = stats(m), next = gear && stats({ ...m, gear });
    if (part === 'weapon') {
      return change(power[now.support] || '공격력', now.atk, next?.atk, now.support === 'song' ? '%' : '');
    }
    if (part === 'armor') {
      return change('최대 체력', now.hp, next?.hp) + (FT.isHero(m.type) ? '' : change('방어', now.armor, next?.armor));
    }
    if (!FT.isHero(m.type)) {
      const sk = FT.UNIT_SKILLS[m.type];
      return change(now.support ? '지원 간격' : '공격 간격', now.interval, next?.interval, '초') +
        change('E ' + sk.name, FT.gearCooldown(sk.cooldown, m.gear), gear && FT.gearCooldown(sk.cooldown, gear), '초');
    }
    const job = FT.JOBS[run.jobs.id];
    return change('E ' + FT.eSkill(m.type, run.jobs.armed && run.jobs.id).name, now.skill.cooldown, next?.skill.cooldown, '초') +
      change('X ' + job.skill, FT.gearCooldown(job.cd, m.gear), gear && FT.gearCooldown(job.cd, gear), '초') +
      '<span class="gear-extra">' + (gear ? '다음 · ' + FT.GEAR.skill.steps[gear.skill - 1] :
        '최대 · ' + FT.GEAR.skill.steps.at(-1)) + '</span>';
  }

  // 고른 대원을 지금 강화할 수 있는지와 그 까닭. 버튼과 안내가 같은 답을 쓴다.
  function offer(run, m, part) {
    const cost = run.gearCost(m, part), { open } = FT.GEAR;
    if (cost === null) return { tag: '최대', button: '최대 강화', line: '최고 단계입니다' };
    const button = labelOf(m, part) + ' +' + ((m.gear?.[part] || 0) + 1) + ' 강화';
    if (FT.isHero(m.type)) {
      const steps = run.heroSteps, level = FT.gearTotal(m) + 2;
      if (steps) return { tag: '강화 1회', button, line: '남은 강화 ' + steps + '회 → ' + (steps - 1) + '회', ready: true };
      return { tag: '레벨업', button, line: level > FT.GROWTH.levels.length ? '이번 원정의 강화를 모두 썼습니다' : '다음 강화는 영웅 Lv.' + level };
    }
    if (!run.gearOpen(m)) return { tag: '잠김', button: '부대 ' + open + '명부터', line: '지금 ' + run.party.length + '명' };
    const ready = run.gold >= cost;
    return { tag: '금화 ' + cost, button, ready, line: ready ? '금화 ' + run.gold + ' → ' + (run.gold - cost) : '금화 ' + (cost - run.gold) + ' 부족' };
  }

  function note(run, m) {
    if (FT.isHero(m.type)) return '영웅의 장비는 금화 없이, 레벨이 오를 때마다 한 단계씩 강화합니다. 이번 원정에서 유지됩니다.';
    if (!run.gearOpen(m)) return '용병 강화는 부대가 ' + FT.GEAR.open + '명이 되면 열립니다. 한 번 열리면 인원이 줄어도 닫히지 않습니다.';
    return '↑ 강화 가능 · 승리 시 전사한 용병의 개인 강화비 30% 회수 (현재 ' + FT.salvage(m) + '금화)';
  }

  function profile(run, m) {
    const t = run.typeOf(m), hero = FT.isHero(m.type);
    const attack = hero && run.jobs.armed && FT.JOB_ATTACKS[run.jobs.id];
    const weapon = attack?.weapon || t.weapon;
    const label = attack?.name || weapons[weapon] || '전용 무기';
    const info = hero ? '영웅' : '용병 Lv.' + m.level;
    const box = $('gear-profile');
    box.innerHTML = `${Icons.portrait(m.type, run.outfit)}
      <span><b></b> · ${role(run, m)}<small>${m.squad}군 ${info}　체력 ${Math.ceil(m.hp)}/${t.hp}</small></span>
      <span class="gear-held"><canvas aria-hidden="true"></canvas>${label}</span>`;
    box.querySelector('b').textContent = m.name;
    const img = FT.Sprites.weapon(weapon), canvas = box.querySelector('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    canvas.getContext('2d').drawImage(img, 0, 0);
  }

  FT.extend(FT.Screens, {
    setupGear() {
      const game = FT.Game, modal = $('gear-dialog'), list = $('gear-list'), choices = $('gear-parts');
      const buy = $('gear-buy'), status = $('gear-status');
      let member, part;
      const available = () => game.mode === 'camp' && !game.roll;
      function select(key, message) {
        part = key;
        const now = offer(game.run, member, part);
        for (const el of choices.children) el.setAttribute('aria-pressed', el.dataset.part === key);
        buy.disabled = !now.ready;
        buy.textContent = now.button;
        status.replaceChildren(document.createElement('b'), document.createElement('span'));
        status.firstChild.textContent = message || member.name + ' · ' + labelOf(member, key);
        status.lastChild.textContent = now.line;
        status.classList.toggle('done', !!message);
      }

      function render(message) {
        const run = game.run;
        $('gear-gold').textContent = FT.isHero(member.type) ? '남은 강화 ' + run.heroSteps + '회' : '금화 ' + run.gold;
        for (const el of list.children) {
          const m = run.party[el.dataset.member];
          el.setAttribute('aria-pressed', m === member);
          const ready = FT.canEquip(run, m);
          el.querySelector('em').textContent = (ready ? '↑ ' : '') + (FT.gearTotal(m) ? '+' + FT.gearTotal(m) : '');
          el.title = ready ? '강화 가능' : '현재 강화할 수 없음';
        }
        profile(run, member);
        $('gear-note').textContent = note(run, member);
        const { max } = FT.GEAR;
        const art = { weapon: 'dagger', armor: 'thorns', skill: FT.isHero(member.type) ? 'skill' : 'hourglass' };
        choices.innerHTML = Object.keys(parts).map(key => {
          const title = labelOf(member, key);
          const rank = member.gear?.[key] || 0;
          return `<button data-part="${key}">
            ${Icons.img(art[key])}<span class="gear-text"><b>${title} +${rank}
              <i aria-hidden="true">${'◆'.repeat(rank)}<u>${'◇'.repeat(max - rank)}</u></i></b>
            <span class="gear-effect">${details(run, member, key)}</span></span>
            <span class="gear-cost">${offer(run, member, key).tag}</span></button>`;
        }).join('');
        select(part, message);
      }

      $('gear-open').onclick = () => {
        if (!available() || modal.open) return;
        const run = game.run;
        part = 'weapon';
        member = run.party.find(m => FT.isHero(m.type));
        list.innerHTML = run.party.map((m, i) => `<button data-member="${i}">
          ${Icons.portrait(m.type, run.outfit)}
          <span><b></b><small>${m.squad}군 · ${role(run, m)}</small></span><em></em></button>`).join('');
        run.party.forEach((m, i) => { list.children[i].querySelector('b').textContent = m.name; });
        render();
        modal.showModal();
        list.querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
        $('gear-detail').scrollTop = 0;
      };
      list.onclick = e => {
        const el = e.target.closest('[data-member]');
        if (!el) return;
        member = game.run.party[el.dataset.member];
        render();
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      };
      choices.onclick = e => {
        const el = e.target.closest('[data-part]');
        if (el) select(el.dataset.part);
      };
      $('gear-close').onclick = () => modal.close();
      buy.onclick = () => {
        if (!available() || !modal.open || !game.run.improveGear(member, part)) return;
        game.showCamp();
        game.persist();
        render(member.name + ' · ' + labelOf(member, part) + ' +' + member.gear[part] + ' 완료');
        choices.querySelector('[data-part="' + part + '"]')?.classList.add('forged');
        FT.Sound.play('gain');
      };
    }
  });
})();
