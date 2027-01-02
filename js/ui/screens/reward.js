// 전리품 고르기.
(function () {
  const { $, Icons, redraw, typeName } = FT.ScreenParts;

  // 같은 축척의 두 원으로 회전베기의 반경을 비교한다. 적의 몸집은 원의 면적에 넣지 않는다.
  function skillRadius(run, extra) {
    const hero = run.party.find(m => FT.isHero(m.type));
    return FT.typeOf(hero, [...run.skills, ...extra], run.upgrades).skill.radius;
  }

  function radiusPreview(run, keep) {
    const others = keep.map(i => run.reward.cards[i]).filter(c => c.kind === 'skill' && c.id !== 'wide').map(c => c.id);
    const base = skillRadius(run, others), wide = skillRadius(run, [...others, 'wide']);
    const area = Math.round(100 * ((wide / base) ** 2 - 1));
    const disc = (radius, color) => {
      const r = 10 * radius / wide;
      return `<svg width="20" height="20" viewBox="0 0 22 22" aria-hidden="true" shape-rendering="crispEdges" style="vertical-align:middle">` +
        `<circle cx="11" cy="11" r="${r}" fill="${color}" fill-opacity=".22" stroke="${color}" stroke-width="1.5"/>` +
        '<path fill="#fff1bf" d="M10 8h2v2h2v2h-2v2h-2v-2H8v-2h2z"/></svg>';
    };
    return `반경 ${disc(base, '#744529')}${base}→${disc(wide, '#006961')}${wide}px` +
      `<span class="skill-link">면적 약 ${area}% 증가</span>`;
  }

  // 두 번째 베기도 같은 범위와 적중 효과를 쓴다. 재사용 대기와 함성은 처음 쓸 때만 처리한다.
  function skillLink(id, run, others, on) {
    const owned = run.skills;
    const effects = { wide: '범위 확대', daze: '기절', leech: '회복' };
    if (id === 'twice') {
      const has = key => owned.includes(key) || others.includes(key);
      const radius = skillRadius(run, others);
      const active = ['daze', 'leech'].filter(has).map(k => effects[k]).join('·');
      return [`반경&nbsp;${radius}px`, active].filter(Boolean).join(' · ');
    }
    if (owned.includes('twice') || (!on && others.includes('twice'))) return effects[id] && `두 번째 베기 · ${effects[id]}`;
  }

  // 받기를 눌렀을 때와 같은 순서로 빈자리를 채운다. 금화로 바뀐 신병은 인원에 포함하지 않는다.
  function previewParty(run, indices) {
    const preview = Object.assign(Object.create(FT.Run.prototype), { party: run.party.slice(), gold: 0 });
    for (const j of indices) for (const m of run.reward.cards[j].members || []) preview.join(m);
    return preview;
  }

  // 신병의 레벨과 원정에 남은 병과 강화를 반영한다. 돕는 병과의 공격 수치는 지원 효과다.
  function recruitStats(t) {
    let power = `공격 ${t.atk}`;
    if (t.support === 'heal') power = `치유 ${t.atk}`;
    if (t.support === 'song') power = `아군 공격 +${t.atk}%`;
    if (t.support === 'ward') power = `보호막 ${t.atk}`;
    if (t.way) power += ` · ${t.way}`;
    return `<small class="recruit-stats">체력 ${t.hp} <span>· ${power}</span></small>`;
  }

  // 카드를 고른 순서대로 합류시키고 자리가 없어 바뀐 금화까지 정비 직전의 합계에 넣는다.
  function showBudget(run, picked) {
    const { party, gold } = previewParty(run, picked);
    const when = picked.length ? '선택 후' : '인원';
    const bonus = gold ? ` (+${gold})` : '';
    $('reward-size').textContent = `${when} ${party.length} / ${FT.CONFIG.run.maxParty}명`;
    $('reward-gold').textContent = `금화 ${run.gold + gold}${bonus}`;
  }


  // 새 카드를 고르면 밀려나는 선택은 빼고, 남는 강화와 유물만 함께 계산한다.
  function skillText(run, id, keep) {
    const skill = FT.SKILLS[id];
    if (id === 'wide') return radiusPreview(run, keep);
    if (id === 'twice') {
      const power = Math.round(skill.change.twice * 100), { aim, blink } = FT.UNIT_TYPES[run.heroId].skill;
      return `${(aim || run.jobs.armed && FT.JOB_ATTACKS[run.jobs.id].shot) && !blink ? '떨어진 자리에' : '영웅 위치에서'} 한 번 더<br>위력은 첫 타의 ${power}%`;
    }
    if (id === 'daze') {
      const { stun, bossStun } = skill.change;
      return `일반 적&nbsp;${stun}초 · 보스&nbsp;${bossStun}초 기절<br>기절 중 방어력 0<span class="skill-link">보스는 큰 기술 준비 중 기절 면역</span>`;
    }
    if (id !== 'quick' && id !== 'cheer') return recoveryText(run, id) || FT.skillCard(id, run.heroId, run.jobs.armed).desc;

    const has = key => run.skills.includes(key) || run.relics.includes(key) || keep.some(i => run.reward.cards[i].id === key);
    const hero = FT.UNIT_TYPES.hero, base = hero.skill, quick = FT.SKILLS.quick.change;
    const rate = (hero.stamina || 1) * (has('banner') ? FT.RELICS.banner.tire : 1);
    const wolf = has('wolf');
    if (id === 'quick') {
      const cost = `사용 피로 +${base.fatigue * rate} → +${quick.fatigue * rate}`;
      const gear = run.party.find(m => FT.isHero(m.type))?.gear;
      return `기본 대기 시간 ${FT.gearCooldown(base.cooldown, gear)}초 → ${FT.gearCooldown(quick.cooldown, gear)}초<span class="skill-link">${cost}${wolf ? '<br>늑대 발동 시 +0' : ''}</span>`;
    }

    // 영웅은 사용 피로가 먼저 쌓이고, 그 뒤에 주변 아군과 함께 함성 효과를 받는다.
    const { fatigue, time } = skill.change.cheer;
    const start = FT.CONFIG.fatigue.tired;
    const cost = (has('quick') ? quick : base).fatigue * rate;
    const used = FT.clamp(start + cost, 0, 100);
    const after = v => Math.max(0, v - fatigue);
    const example = `영웅 피로 예시 ${start} → ${used} → ${after(used)}${wolf ? `<br>늑대 발동 시 ${start} → ${after(start)}` : ''}`;
    return `영웅과 주변 아군<br>피로 −${fatigue} · 기세 ${time}초<span class="skill-link">${example}</span>`;
  }

  // 회복 효과는 현재 원정의 영웅 최대 체력으로 비교한다. 실제 회복은 잃은 체력까지만 가능하다.
  function recoveryText(run, id) {
    if (id !== 'charm' && id !== 'chalice' && id !== 'leech') return '';
    const hero = run.party.find(m => FT.isHero(m.type));
    if (!hero) return '';
    const hp = run.typeOf(hero).hp;
    if (id === 'charm') {
      const { count, hp: share } = FT.RELICS.charm;
      return `전투당 총 ${count}회, 치명상을 막고 체력 ${Math.round(share * 100)}%로 버팁니다. 같은 대상도 다시 보호합니다.<span class="skill-link">영웅 체력 ${Math.round(hp * share)} · 지원병 제외</span>`;
    }
    if (id === 'chalice') {
      const { desc, heal } = FT.RELICS.chalice;
      return `${desc}<span class="skill-link">영웅 최대 회복&nbsp;+${Math.round(hp * heal)}</span>`;
    }
    // 피의 회전은 한 번 벨 때 맞힌 수를 곱한 뒤 반올림한다. 두 번째 베기는 별도로 판정한다.
    const skill = FT.SKILLS.leech;
    const heal = n => Math.round(hp * skill.change.leech * n);
    return `${FT.skillCard('leech', run.heroId, run.jobs.armed).desc}<span class="skill-link">1명&nbsp;최대&nbsp;+${heal(1)} · 3명&nbsp;최대&nbsp;+${heal(3)}</span>`;
  }

  // 실제 수령 순서로 남는 강화만 반영한다. 사용 피로는 함성으로 회복하기 전에 더하는 값이다.
  function bannerPreview(run, keep) {
    const hero = FT.UNIT_TYPES.hero, flag = FT.RELICS.banner;
    const has = id => run.skills.includes(id) || run.relics.includes(id) || keep.some(i => run.reward.cards[i].id === id);
    const skill = has('quick') ? FT.SKILLS.quick.change : hero.skill;
    const row = (name, path, cost) => {
      const before = cost * (hero.stamina || 1);
      const icon = `<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" shape-rendering="crispEdges" style="vertical-align:middle">
        <path fill="#98dcf4" d="${path}"/>
      </svg>`;
      return `${icon} ${name} +${before}&nbsp;→&nbsp;+${before * flag.tire}`;
    };
    const spin = row(FT.eSkill(run.heroId, run.jobs.armed && run.jobs.id).name, 'M4 1h6v1h2v2h1v5h-1v2h-2v1H7v-2h3V8h1V5h-1V4H8V3H4v1H2V2h2zM1 6h4v2h2v2H5v3H3v-3H1z', skill.fatigue);
    const roll = row('구르기', 'M5 1h5v1h2v2h1v5h-1v2h-2v1H5v-1H3V9H2V5h2v4h2v1h3V9h2V5h-1V4H6v1h3v3H6V7H5V5H4V2h1z', hero.roll.fatigue);
    const wolf = has('wolf') ? '<br>늑대 발동 시 둘 다 +0' : '';
    return `영웅과 ${flag.radius}px 미만 아군<br>피로 누적 ${Math.round((1 - flag.tire) * 100)}% 감소` +
      `<span class="skill-link">${spin}<br>${roll}${wolf}</span>`;
  }


  // 불꽃 사이의 화살표는 폭발로 쓰러진 적에게서 다시 폭발이 일어나는 순서다.
  function emberPreview() {
    const { radius, damage } = FT.RELICS.ember;
    const flame = x => `<g transform="translate(${x} 1)">
      <path fill="#f08652" d="M5 0h2v2h2v4h1V4h2v8h-2v2H2v-2H0V6h2V4h1v4h2z"/>
      <path fill="#ffdc85" d="M6 5h1v3h2v4H8v2H4v-2H3V9h2V8h1z"/>
      <path fill="#fff4c4" d="M6 10h1v2h1v2H5v-3h1z"/>
    </g>`;
    const chain = `<svg width="36" height="16" viewBox="0 0 36 16" aria-hidden="true" shape-rendering="crispEdges" style="vertical-align:middle">
      ${flame(0)}<path fill="#ffe2a3" d="M14 7h4V4h1v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-1V9h-4z"/>${flame(24)}
    </svg>`;
    return `아군이 쓰러뜨린 적이 폭발<br>반경&nbsp;${radius}px · 적&nbsp;피해&nbsp;${damage}` +
      `<span class="skill-link">${chain} 폭발로 처치하면 다시&nbsp;폭발</span>`;
  }

  // 두 유물의 공격력은 곱한다. 교체로 빠질 카드와 실제로 받는 카드를 구분한다.
  function formationRelicText(run, id, keep, on) {
    if (id === 'banner') return bannerPreview(run, keep);
    if (id !== 'wolf' && id !== 'laststand') return '';
    const { wolf, laststand } = FT.RELICS;
    const { surroundCount, surroundArmorMult } = FT.CONFIG.combat;
    const partner = id === 'wolf' ? 'laststand' : 'wolf';
    // 두 장을 모두 골랐을 때는 배수의 진에만 조합을 표시한다.
    const pair = run.relics.includes(partner) || ((!on || id === 'laststand') &&
      keep.some(i => run.reward.cards[i].id === partner));
    const combo = pair ? `<br>${FT.RELICS[partner].name} 동시 발동 · 영웅&nbsp;공격력&nbsp;${wolf.attack * laststand.attack}배` : '';
    if (id === 'wolf') {
      return `모든 아군과 ${wolf.radius}px 이상 떨어지면<br>영웅 공격력&nbsp;${wolf.attack}배 · 피로&nbsp;누적&nbsp;없음<br>받는 피해&nbsp;${wolf.taken}배` +
        `<span class="skill-link">지원병이 다가와도 해제${combo}</span>`;
    }
    return `적 ${surroundCount}명 이상이 근접하면<br>포위된 아군의 공격력 ${laststand.attack}배` +
      `<span class="skill-link">포위 중 방어력은 그대로 ${surroundArmorMult}배${combo}</span>`;
  }

  // 적이 바라보는 쪽을 위로 두고, 전투 판정과 같은 반각으로 정면을 그린다.
  function facingPreview() {
    const { frontArc } = FT.CONFIG.combat;
    const angle = frontArc * Math.PI / 180;
    const dx = 10 * Math.sin(angle), y = 11 - 10 * Math.cos(angle);
    return `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" shape-rendering="crispEdges" style="vertical-align:middle">
      <circle cx="11" cy="11" r="10" fill="#294756" stroke="#91cdd2"/>
      <path d="M11 11L${11 - dx} ${y}A10 10 0 ${frontArc > 90 ? 1 : 0} 1 ${11 + dx} ${y}Z" fill="#edbb7a"/>
      <path d="M10 7h2v2h2v2h1v2h-3v3h-2v-3H7v-2h1V9h2Z" fill="#fff6df" stroke="#322435"/>
    </svg> 적 정면 좌우 ${frontArc}°`;
  }

  // 교체 후에도 두 유물이 남으면 조합을 표시한다. 둘 다 선택한 경우 단검에만 붙인다.
  function openingPreview(run, id, keep, on) {
    const { dagger, horn } = FT.RELICS;
    const partner = id === 'dagger' ? 'horn' : 'dagger';
    const owned = run.relics.includes(partner);
    if (!owned && ((on && id === 'horn') || !keep.some(i => run.reward.cards[i].id === partner))) return '';
    const mult = n => Number((n * horn.opening).toFixed(2));
    return `<br>단검 + 나팔 첫 적중<br>정면&nbsp;${mult(dagger.front)}배 · 측후면&nbsp;${mult(dagger.flank)}배`;
  }

  // 명령 유물이 대체하는 효과와 교대 때 기세를 받는 대상을 안내한다.
  function orderRelicText(run, id, keep, on) {
    const r = FT.RELICS[id];
    const effect = (text, note) => `${text}<span class="skill-link">${note}</span>`;
    if (id === 'dagger') {
      return effect(`정면 피해 1→${r.front}배<br>측후면 피해 ${FT.CONFIG.combat.flankMult}→${r.flank}배`,
        facingPreview() + openingPreview(run, id, keep, on));
    }
    if (id === 'horn') {
      return effect(`돌격 전환 시 ${r.time}초간 이동 속도 ${r.speed}배<br>병사별 첫 적중 피해 ${r.opening}배`,
        `돌격의 기본 공격력 보너스 대체<br>부대별 재사용 ${r.cooldown}초` + openingPreview(run, id, keep, on));
    }
    if (id === 'drum') {
      const { attackMult, speedMult } = FT.CONFIG.rally;
      return effect(`교대 시 기세 ${r.time}초<br>새로 투입되거나 남아서 싸우는 부대<br>공격력 ${attackMult}배 · 공격 속도 ${speedMult}배`,
        `직접 조작 제외 · 재사용 ${r.cooldown}초`);
    }
    if (id !== 'boots' && id !== 'stakes') return '';
    const reduction = Math.round((1 - r.taken) * 100);
    if (id === 'boots') {
      return effect(`후퇴 전환 시 ${r.time}초간<br>이동 속도 ${r.speed}배 · 받는 피해 ${reduction}% 감소`,
        '후퇴의 기본 피해 감소 대체<br>후퇴 재지시로 연장 불가');
    }
    return effect(`사수 중 정면 피해 ${reduction}% 감소<br>직접 조작·도주 중에는 효과 없음`,
      '사수의 기본 피해 감소 대체');
  }

  // 영입이 끝난 정규 부대와 원정에 남는 강화만 센다. 다음 전투의 지원병과 임시 강화는 미정이다.
  // 이미 가지고 있거나 함께 받을 수 있는 두 유물의 실제 발동 조건을 알려 준다.
  const pairs = [
    ['boots', 'drum', '교대할 때 후퇴조는 보호받고 전투조는 기세 상승'],
    ['stakes', 'thorns', '사수 중인 중장병은 정면 피해를 줄이고 근접 공격자에게 반사'],
    ['stakes', 'rebound', '사수 중 되돌리지 못한 정면 화살의 피해도 절반'],
    ['horn', 'chalice', '돌격 첫 타격으로 적을 처치하면 공격자가 회복'],
    ['horn', 'dagger', '측면으로 돌격하면 첫 타격과 측면 피해가 함께 증가'],
    ['pierce', 'frost', '궁수의 화살에 관통당한 적도 둔화'],
    ['wolf', 'laststand', '혼자 포위된 영웅은 두 공격력 효과가 함께 발동']
  ];
  FT.extend(FT.ScreenParts, {
    relicLinks(ids) {
      return pairs.filter(([a, b]) => ids.includes(a) && ids.includes(b));
    }
  });

  function relicHint(run, id, keep) {
    const type = FT.RELICS[id].needs;
    if (!type) return '';
    const { party } = previewParty(run, keep);
    const count = list => list.filter(m => m.type === type).length;
    const now = count(run.party), after = count(party);
    const members = `${now === after ? '정규' : '영입 후'} ${typeName(type)} ${after}명`;
    if (id !== 'pierce' && id !== 'frost') return members;
    // 강궁의 관통과 관통 화살은 큰 쪽만 적용한다. 서리는 관통한 적에게도 걸린다.
    const base = run.typeOf({ type }).pierce || 1;
    const hits = Math.max(base, FT.RELICS.pierce.hits);
    if (id === 'pierce') return `${members} · 한 발 ${base}→${hits}명`;
    const pierce = run.relics.includes('pierce') || keep.some(i => run.reward.cards[i].id === 'pierce');
    const targets = pierce ? hits : base;
    return targets > 1 ? `${members} · 최대 ${targets}명 둔화` : members;
  }

  FT.extend(FT.Screens, {
    rewardText(o) {
      const picks = FT.TIERS[o.tier].picks;
      const bonus = o.goal === 'breakthrough' && FT.GOALS.breakthrough.bounty(o.enemies, 0);
      const tip = bonus ? ` · ${bonus.need}명 이상 처치하고 돌파 시 금화 +${bonus.gold}` : '';
      return `${FT.REWARD_KINDS[o.reward]} 위주 3개 중 ${picks}개, 금화 ${o.gold} · 경험치 ${FT.victoryXP(o)}${tip}`;
    },

    reward(run, picked) {
      const { cards, picks } = run.reward;
      const sub = $('reward-sub'), take = $('take');
      const left = picks - picked.length;
      // 신병 자리를 배정하고 카드를 교체하는 순서대로 번호를 보여 준다.
      const chosen = picked.map(i => `${i + 1}번`).join(' · ');
      sub.setAttribute('aria-live', 'polite');
      if (!picked.length) sub.textContent = `카드 ${cards.length}장 중 ${picks}장을 고르세요.`;
      else if (left) sub.textContent = `${chosen} 선택 · ${left}장 더 고르세요.`;
      else if (picks > 1 && cards.length === picks + 1) {
        const other = cards.findIndex((_, i) => !picked.includes(i));
        sub.textContent = `${other + 1}번을 고르면 ${picked[0] + 1}번이 빠집니다.`;
      } else sub.textContent = `${chosen} 선택 · 다시 누르면 취소됩니다.`;
      showBudget(run, picked);
      take.disabled = left > 0;
      take.textContent = left ? `받기 (${picked.length}/${picks})` : `${chosen} 받기`;
      // 두 장을 고를 때 먼저 고른 카드가 다시 빛나지 않도록 이전 선택을 비교한다.
      const previous = $('reward-cards').children;
      redraw($('reward-cards'), cards.map((c, i) => {
        const on = picked.includes(i);
        const added = on && previous[i]?.getAttribute('aria-pressed') === 'false';
        const open = `<button class="pick${added ? ' just-picked' : ''}" data-kind="${c.kind}" data-act="pick" data-arg="${i}" data-focus="r${i}" data-key="${i + 1}" aria-pressed="${on}">`;
        // 교체를 가정할 때는 먼저 고른 카드부터 빠진다.
        const keep = on ? picked : [...picked, i].slice(-picks);
        if (c.kind === 'relic') {
          const r = FT.RELICS[c.id], text = relicHint(run, c.id, keep);
          const desc = c.id === 'ember' ? emberPreview() :
            formationRelicText(run, c.id, keep, on) || orderRelicText(run, c.id, keep, on) || recoveryText(run, c.id) || r.desc;
          const ids = run.relics.concat(keep.map(j => cards[j]).filter(card => card.kind === 'relic').map(card => card.id));
          const combo = FT.ScreenParts.relicLinks(ids).find(([a, b]) => a === c.id || b === c.id);
          const tag = combo ? '연계 · ' + FT.RELICS[combo[0] === c.id ? combo[1] : combo[0]].name : '유물 · ' + r.style;
          const hint = text ? `<span class="skill-link">${text}</span>` : '';
          return `${open}${FT.choiceEmblem(c.id)}${this.choiceContent(r.name, tag, desc + hint)}</button>`;
        }
        if (c.kind === 'skill') {
          const s = FT.skillCard(c.id, run.heroId, run.jobs.armed);
          const others = keep.filter(j => j !== i && cards[j].kind === 'skill').map(j => cards[j].id);
          const link = skillLink(c.id, run, others, on);
          const hint = link ? `<span class="skill-link">${FT.heroText(link, run.heroId, run.jobs.armed)}</span>` : '';
          return `${open}${FT.choiceEmblem(c.id)}${this.choiceContent(s.name, `스킬 강화 · ${FT.eSkill(run.heroId, run.jobs.armed && run.jobs.id).name}`, skillText(run, c.id, keep) + hint)}</button>`;
        }
        const preview = previewParty(run, keep.slice(0, keep.indexOf(i)));
        preview.gold = 0; // 카드에는 이 카드에서만 받는 금화를 표시한다.
        const start = preview.party.length;
        const lines = c.members.map(m => {
          const gold = preview.gold;
          const squad = preview.join(m) ? preview.party.at(-1).squad : 0;
          const target = squad ? `${squad}군` : `금화 ${preview.gold - gold}`;
          const stats = squad ? recruitStats(run.typeOf(m)) : '';
          return `<span class="recruit-line">${m.name} (${FT.CONFIG.personality[m.personality].name}) <span class="recruit-target" data-squad="${squad}">→ ${target}</span>${stats}</span>`;
        });
        const kind = !preview.gold ? '신병 영입' : preview.party.length === start
          ? `자리 부족 · 금화 ${preview.gold}` : '자리 부족 · 일부 영입';
        const titles = c.members.map(m =>
          `<span>${typeName(m.type)} <small>레벨 ${m.level || 1}</small></span>`).join(' ');
        return `${open}<span class="faces">${c.members.map(m => Icons.portrait(m.type)).join('')}</span>${this.choiceContent(titles, kind, lines.join(''), true)}</button>`;
      }).join(''));
      if ($('reward').hidden) this.show('reward');
    }
  });
})();
