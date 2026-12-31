(function () {
  const { $, Icons, typeName } = FT.ScreenParts;
  const heroes = Object.keys(FT.HEROES);
  const total = Object.values(FT.UNIT_TYPES).filter(t => t.cost).length;

  // 영웅과 해금한 병과는 이름과 도트 초상을 함께 표시한다.
  function portraits(ids, leader) {
    return ids.map(id => {
      const hero = FT.HEROES[id], name = hero ? hero.name : typeName(id);
      const label = hero ? name + ' · ' + hero.job : name;
      return `<span class="muster-unit${id === leader ? ' captain' : ''}" title="${label}">
        ${Icons.portrait(id)}<b>${name}</b>${hero ? `<small>${hero.job}</small>` : ''}</span>`;
    }).join('');
  }

  // 영웅의 성장 수치는 승리로 오르는 직업 숙련도다. 용병은 훈련으로 올린 레벨을 쓴다.
  FT.extend(FT.ScreenParts, {
    campProfile(run, m) {
      if (!FT.isHero(m.type)) return { role: typeName(m.type), level: m.level };
      const { id, levels } = run.jobs;
      return { role: FT.JOBS[id].name, level: levels[id] };
    }
  });

  // 고용 후보와 일시적으로 소환된 지원병은 원정 명단에 들어가지 않는다.
  function squad(run, number) {
    const members = run.party.filter(m => m.squad === number);
    const group = document.createElement('section');
    group.className = 'muster-squad';
    group.innerHTML = `<h3>${number}군 <span>${members.length}명</span></h3>`;
    for (const m of members) {
      const { role, level } = FT.ScreenParts.campProfile(run, m);
      const row = document.createElement('div');
      row.className = 'muster-member';
      row.innerHTML = `${Icons.portrait(m.type, run.outfit)}<b></b><div class="muster-info"><small></small><em></em></div><span></span>`;
      row.querySelector('b').textContent = m.name;
      const kit = m.gear;
      const trait = FT.veteranTrait(m);
      const speed = FT.isHero(m.type) ? '스킬' : FT.UNIT_TYPES[m.type].support ? '지원' : '공속';
      row.querySelector('small').textContent = role;
      const wins = FT.service(m);
      const milestone = wins < 2 ? [2, '특성'] : wins < 4 ? [4, '정예'] : [FT.GROWTH.veteran.battles, '고참'];
      const progress = FT.isHero(m.type) ? '영웅 Lv.' + run.growth.level :
        trait ? trait.name : '생존 ' + wins + '/' + milestone[0] + '승 · 다음 ' + milestone[1];
      const parts = [progress, kit?.weapon && '무기+' + kit.weapon,
        kit?.armor && '방어구+' + kit.armor, kit?.skill && speed + '+' + kit.skill];
      const ready = run.phase === 'camp' && FT.canEquip(run, m);
      const gearText = parts.filter(Boolean).join(' · ');
      row.querySelector('.muster-info em').textContent = (gearText ? ' · ' + gearText : '') + (ready ? ' ↑강화 가능' : '');
      if (ready) row.title = '개인 강화 가능';
      row.lastElementChild.textContent = 'Lv.' + level;
      if (FT.isHero(m.type)) {
        row.lastElementChild.className = 'job-level';
        row.lastElementChild.setAttribute('aria-label', '직업 레벨 ' + level);
      }
      const art = FT.SPECIALS?.[m.type];
      if (art) {
        const extra = document.createElement('details');
        extra.className = 'muster-special';
        const tech = FT.eSkill(m.type, run.jobs.armed && run.jobs.id);
        const cd = FT.isHero(m.type) ? run.typeOf(m).skill.cooldown : FT.gearCooldown(tech.cooldown, m.gear);
        extra.innerHTML = '<summary></summary><p><span></span><span></span></p>';
        extra.querySelector('summary').textContent = 'E ' + tech.name + '  ·  V ' + art.name;
        const [e, v] = extra.querySelectorAll('p span');
        e.textContent = 'E · 개인 ' + cd + '초  ' + tech.desc;
        v.textContent = 'V · 스페셜 공용 ' + FT.SPECIAL_RULE.cooldown + '초  ' + art.desc;
        row.append(extra);
      }
      const move = document.createElement('button');
      move.className = 'small';
      move.textContent = '→' + (3 - number) + '군';
      move.dataset.transfer = run.party.indexOf(m);
      move.setAttribute('aria-label', m.name + ' ' + (3 - number) + '군으로 옮기기');
      row.append(move);
      group.append(row);
    }
    return group;
  }

  FT.extend(FT.Screens, {
    setupMuster() {
      const dialog = $('muster'), g = FT.Game;
      $('muster-open').onclick = () => {
        this.muster(g.run);
        dialog.showModal();
        $('muster-body').scrollTop = 0;
      };
      $('muster-done').onclick = dialog.querySelector('.close').onclick = () => dialog.close();
      $('muster-party').onclick = e => {
        const button = e.target.closest('[data-transfer]');
        if (!button || !dialog.open || g.roll) return;
        const i = button.dataset.transfer;
        g.run.move(g.run.party[i]);
        if (g.mode === 'camp') g.showCamp();
        else {
          // 다시 편성한 부대를 다음 전투의 실제 배치와 인원 표시에 반영한다.
          g.loadStage();
          if (g.mode === 'brief') this.brief(g.run, g.battle, $('brief').dataset.note);
          else this.choose(g.run);
        }
        g.persist();
        this.muster(g.run);
        dialog.querySelector('[data-transfer="' + i + '"]').focus();
      };
    },

    muster(run) {
      const { party, heroId, relics, pool: { units } } = run;
      $('muster-count').textContent = `편성 인원 ${party.length}명`;
      const list = $('muster-party');
      list.innerHTML = `<h2>현재 편성<small>스테이지 ${run.stage}</small></h2><div class="muster-squads"></div>`;
      list.querySelector('.muster-squads').append(squad(run, 1), squad(run, 2));
      if (relics.length) list.insertAdjacentHTML('beforeend', `
        <h2>보유 유물<small>${relics.length}개</small></h2>
        <div class="muster-relics">${relics.map(id => `<span>${Icons.img(id)}${FT.RELICS[id].name}</span>`).join('')}</div>`);
      $('muster-pool').innerHTML = `
        <h2>영웅 도감<small>${heroes.length}명</small></h2>
        <div class="muster-heroes">${portraits(heroes, heroId)}</div>
        <h2>해금한 용병 병과<small>${units.length} / ${total}종</small></h2>
        <div class="muster-units">${portraits(units)}</div>
        <p>병과 해금은 유지됩니다. 고용한 용병은 해당 원정에만 함께합니다.</p>`;
    }
  });
})();
