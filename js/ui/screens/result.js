// 전투 결과와 런 종료.
(function () {
  const { $, Icons, pct, rows, track, typeName } = FT.ScreenParts;

  // 받침이 있으면 앞, 없으면 뒤의 조사를 붙인다. 예: 로웬이, 미라가
  const josa = (word, [a, b]) => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? a : b);

  // 영웅이 쓰러질 때 실제로 맞은 상대를 기준으로 한다. 뒤늦게 닿은 화살도 쏜 병사를 가리킨다.
  function lastHit(b) {
    const foe = b.hero.hitBy;
    if (!b.hero.dead || foe?.team !== 'enemy' || !Object.hasOwn(FT.UNIT_TYPES, foe.typeId)) return null;
    return foe.typeId;
  }

  const counterTips = {
    raider: '적이 휘두르기 전에 회전베기(E)로 공격을 끊으세요.',
    raiderArcher: '화살이 닿기 직전에 옆으로 구르세요(C).',
    raiderSpear: '창은 검보다 멀리 닿습니다. 옆으로 굴러 거리를 좁히세요.',
    raiderShield: '방패병의 옆이나 뒤를 노리면 더 큰 피해를 줍니다.',
    raiderPowder: '불이 붙으면 붉은 원 밖으로 구르세요(C). 멀리 있을 때 활로 먼저 쓰러뜨리면 적이 휘말립니다.',
    captain: '도끼를 구르기(C)로 피한 뒤 바로 베어 반격하세요.'
  };

  // 키보드가 연결된 휴대폰에서도 전투를 끝낸 시점의 실제 조작 방식을 따른다.
  const touchTips = {
    raider: '회전베기는 자동으로 나갑니다. 포위되기 전에 빈 곳을 빠르게 두 번 눌러 빠져나오세요.',
    raiderArcher: '화살이 닿기 직전에 옆의 빈 땅을 빠르게 두 번 눌러 구르세요.',
    raiderSpear: '창끝을 피해 적의 옆을 빠르게 두 번 누른 뒤 창병을 눌러 공격하세요.',
    raiderShield: '방패병 옆의 빈 땅을 눌러 돌아간 뒤 방패병을 눌러 공격하세요.',
    raiderPowder: '불이 붙으면 붉은 원 밖을 빠르게 두 번 눌러 구르세요. 적 사이에서 쓰러뜨리면 적이 휘말립니다.',
    captain: '도끼가 닿기 직전에 옆을 빠르게 두 번 누른 뒤 약탈대장을 눌러 반격하세요.'
  };

  // 패배 화면에 실제로 맞은 기술의 위험 구역과 피할 자리를 작은 도트 그림으로 표시한다.
  const bossTips = {
    charge: {
      name: '직선 돌진', tip: '옆으로 구르세요. 바르그가 바위에 부딪히면 반격하세요.',
      touch: '붉은 띠 밖을 빠르게 두 번 눌러 피하세요. 바위에 부딪힌 바르그를 눌러 공격하세요.',
      area: 'M2 6h13V4l5 4-5 4v-2H2z', x: 8, y: 3
    },
    hammer: {
      name: '추적 망치', tip: '붉은 원이 생기면 원 밖으로 이동하세요.',
      touch: '망치가 떨어지기 전에 붉은 원 밖의 빈 땅을 눌러 이동하세요.',
      area: 'M4 4h6v2h2v5h-2v2H4v-2H2V6h2z', x: 17, y: 8
    },
    lanes: {
      name: '쌍갈래 충격파', tip: '두 붉은 띠 사이의 빈 길로 피하세요.',
      touch: '두 붉은 띠 사이의 빈 길을 한 번 눌러 이동하세요.',
      area: 'M2 2h18v3H2zM2 11h18v3H2z', x: 11, y: 8
    },
    slam: {
      name: '원형 내려찍기', tip: '보스에게서 멀어지며 붉은 원 밖으로 구르세요.',
      touch: '고르단에게서 멀어지는 쪽으로 원 밖을 빠르게 두 번 눌러 구르세요.',
      area: 'M7 2h8v2h2v2h2v5h-2v2h-2v1H7v-1H5v-2H3V6h2V4h2z', x: 3, y: 3
    },
    barrage: {
      name: '화염 포격', tip: '다른 아군에게 생긴 붉은 원도 피하세요.',
      touch: '다른 아군의 발밑도 위험합니다. 붉은 원이 없는 땅을 눌러 이동하세요.',
      area: 'M4 2h4v1h1v4H8v1H4V7H3V3h1zM11 8h4v1h1v4h-1v1h-4v-1h-1V9h1zM16 2h3v1h1v3h-1v1h-3V6h-1V3h1z', x: 5, y: 12
    },
    cross: {
      name: '십자 파열', tip: '십자 모양의 붉은 선 사이로 비스듬히 피하세요.',
      touch: '붉은 십자 사이의 빈 땅을 눌러 대각선으로 피하세요.',
      area: 'M9 2h4v4h7v4h-7v4H9v-4H2V6h7z', x: 16, y: 3
    }
  };

  // 일반 공격은 적의 장비를 그린다. 보스 기술의 금빛 점처럼 피할 위치를 뜻하지 않는다.
  const weaponBadges = {
    axe: {
      name: '도끼', area: 'M9 2h3v2h4V3h2v2h1v5h-2v1h-3V9h-2V7H9V6H6V4h3z',
      shine: 'M9 6h3v2h-1v2h-1v2H9v2H6v-2h1v-2h1V8h1zM16 9h2V6h1v4h-2v1h-3v-1h2z'
    },
    bow: {
      name: '화살', area: 'M2 4h3v1h2v2h6V4h2v1h2v1h2v1h2v2h-2v1h-2v1h-2v1h-2V9H7v2H5v1H2v-2h2V6H2z',
      shine: 'M5 7h11v2H5zM14 5h1v1h2v1h-3zM2 4h3v1H2z'
    },
    spear: {
      name: '창', area: 'M2 7h7V5h2v1h2V5h3v1h2v1h2v2h-2v1h-2v1h-3v-1h-2v1H9V9H2z',
      shine: 'M2 7h6v1H2zM10 6h1v4h-1zM13 6h3v1h2v1h-5z'
    },
    mace: {
      name: '철퇴', area: 'M12 2h3v1h3v3h1v2h-2v2h-4v1h-2V9H9V7h1V4h2zM8 8h3v3H9v2H7v1H4v-2h2v-2h2z',
      shine: 'M12 4h4v1h-3v2h-2V5h1zM15 7h2v1h-2zM6 11h2v1H6z'
    },
    torch: {
      name: '화약통', area: 'M6 5h10v2h1v5h-1v2H6v-2H5V7h1zM11 3h2v3h-2z',
      shine: 'M5 7h12v1H5zM5 11h12v1H5zM13 3h2V1h1v2h2v1h-2v1h-1V4h-2zM7 9h2v1H7z'
    }
  };

  function lastBadge(foe, move) {
    if (move) return attackBadge(move);
    const weapon = weaponBadges[FT.UNIT_TYPES[foe].weapon];
    return weapon ? attackBadge(weapon) : '마지막 일격';
  }

  function attackBadge({ name, area, x = 0, y = 0, shine }) {
    return `<svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true" shape-rendering="crispEdges" style="vertical-align:middle">
      <path fill="#30263b" d="M2 0h18v2h2v12h-2v2H2v-2H0V2h2z"/>
      <path fill="#eb836d" d="${area}"/>
      <path fill="#ffea9d" transform="translate(${x} ${y})" d="${shine || 'M-1 -2h2v1h1v2H1v1h-2v-1h-1v-2h1z'}"/>
    </svg> 마지막 일격 · ${name}`;
  }


  function milestones(record) {
    const stamp = t => Number.isFinite(t) ? FT.clockText(t) : '—';
    const times = ['첫 교전 ' + stamp(record.firstHit), '첫 교대 ' + stamp(record.firstRotate)];
    if (Number.isFinite(record.planning)) times.push('출전 준비 ' + stamp(record.planning));
    return times.join(' · ');
  }

  // 다른 대원을 맡고 있었다면 먼저 영웅으로 돌아가는 방법을 짚어 준다.
  // 적장이나 마지막 적과 함께 쓰러졌을 때는 승리 조건부터 설명한다.
  function defeatAdvice(b, foe, move) {
    const [progress, tip] = lossHint(b, foe, move);
    if (!b.hero.dead || b.controlled === b.hero ||
        (b.goal.kind === 'slay' && b.targets[0].dead) ||
        (b.goal.kind === 'annihilate' && !b.enemiesLeft())) return [progress, tip];
    const back = b.guided ? '위급할 때는 영웅 카드를 누르세요.' : '위급할 때는 H로 영웅에게 돌아가세요.';
    return [progress, back + ' ' + tip];
  }

  // 패배 순간의 목표 진행도와 다음에 시도할 행동을 함께 보여 준다.
  function lossHint(b, foe, move) {
    const goal = FT.GOALS[b.goal.kind];
    const counter = b.guided ? touchTips[foe] : counterTips[foe];
    if (b.goal.kind === 'defend') {
      const time = goal.progress(b).text;
      if (b.hero.dead && b.guided) return [time, '군기 근처에서 싸우고, 포위되기 전에 빈 곳을 빠르게 두 번 눌러 구르세요.'];
      return [time, b.hero.dead ? '군기 근처에서 싸우고 포위되기 전에 구르세요.'
        : '군기 주변에 아군이 한 명이라도 있으면 적의 점령이 멈춥니다.'];
    }
    if (b.goal.kind === 'breakthrough') {
      const { here } = goal.count(b);
      return [`병사 도착 ${here}명`, '집결로 병사를 모아 영웅과 함께 깃발로 이동하세요.'];
    }
    if (b.goal.kind === 'slay') {
      const target = b.targets[0];
      if (target.dead) return ['적장 처치', '적장을 쓰러뜨린 순간에도 영웅이 살아 있어야 합니다.'];
      // 큰 기술과 평타를 구별한다. 평타에 쓰러졌을 때는 돌진이나 내려찍기를 예고하지 않는다.
      const weapon = !move && FT.UNIT_TYPES[foe]?.boss && weaponBadges[FT.UNIT_TYPES[foe].weapon];
      const swing = weapon && (b.guided
        ? `${josa(weapon.name, '이가')} 닿기 직전에 옆의 빈 땅을 빠르게 두 번 누르세요.`
        : `${josa(weapon.name, '이가')} 닿기 직전에 옆으로 구르고(C) 반격하세요.`);
      return [`적장 체력 ${Math.ceil(goal.progress(b).value * 100)}%`,
        (b.guided && move?.touch) || move?.tip || swing || counter || target.type.tip?.match(/^[^.]+\./)?.[0] || '부하를 건너뛰고 적장만 쓰러뜨려도 승리합니다.'];
    }
    const left = b.enemiesLeft();
    if (!left) return ['적 전멸', '마지막 적을 쓰러뜨릴 때까지 영웅을 지켜야 합니다.'];
    return [`남은 적 ${left}명`, counter || (b.guided ? touchTips.raider : '포위되면 회전베기로 틈을 만들고 굴러서 빠져나오세요.')];
  }

  // 지금 부대에서 떠난 병사도 당시 명부로 찾는다. 옛 기록에 없는 수훈병은 다시 뽑지 않는다.
  function stageMvp(honors) {
    if (!Array.isArray(honors?.roster)) return '—';
    if (!honors.mvp) return '없음';
    const m = honors.roster.find(u => u.name === honors.mvp);
    if (!m || FT.isHero(m.type) || !Object.hasOwn(FT.UNIT_TYPES, m.type)) return '—';
    return soldierBadge(m).outerHTML;
  }

  function soldierBadge(m) {
    const badge = document.createElement('span');
    badge.className = 'stage-mvp';
    badge.setAttribute('role', 'img');
    badge.title = typeName(m.type);
    badge.setAttribute('aria-label', `${badge.title} ${m.name}${m.dead ? ' 전사' : ''}`);
    badge.innerHTML = Icons.portrait(m.type);
    badge.append(m.name + (m.dead ? ' †' : ''));
    return badge;
  }


  // 원정 내에서 이름은 전사 뒤에도 다시 쓰지 않는다. 누적 처치 대신 각 전투의 처치만 더한다.
  function expeditionLeaders(history) {
    const fields = [['피해', 'damage'], ['지원', 'healed'], ['처치', 'kills']];
    const totals = new Map();
    for (const r of history) {
      const roster = r.honors?.roster;
      if (!Array.isArray(roster) || !roster.length) return '';
      for (const m of roster) {
        if (FT.isHero(m.type)) continue;
        if (!m.name || !Object.hasOwn(FT.UNIT_TYPES, m.type)) return '';
        const entry = totals.get(m.name) || { damage: 0, healed: 0, kills: 0 };
        entry.member = m;
        for (const [, key] of fields) entry[key] += Number.isFinite(m[key]) ? m[key] : NaN;
        totals.set(m.name, entry);
      }
    }
    const soldiers = [...totals.values()];
    const rows = fields.map(([label, key]) => {
      // 한 명이라도 기록이 빠진 항목과 전원이 0인 항목은 선정하지 않는다.
      const best = Math.max(0, ...soldiers.map(s => s[key]));
      if (!(best > 0)) return '';
      const names = soldiers.filter(s => s[key] === best).map(s => soldierBadge(s.member).outerHTML);
      return `<tr><th scope="row">${label}</th><td>${names.join(' ')}</td><td><b>${best}</b></td></tr>`;
    }).join('');
    return rows ? `<h3>원정 부문별 1위 · 정규 병사</h3>
      <table class="expedition-leaders" aria-label="원정 부문별 1위 정규 병사"><tbody>${rows}</tbody></table>` : '';
  }

  // 원정이 두 전투 이상이면 기존 명부 안에서 전장별 기록과 마지막 전투의 개인 전적을 구분한다.
  function expedition(history) {
    const ledger = $('over-honors').querySelector('.ledger');
    if (history.length < 2 || !ledger) return;
    const fields = [['피해량', 'damage'], ['완벽 회피', 'dodges'], ['반격', 'counters'], ['교대', 'rotations'], ['최대 연속', 'bestChain']];
    let missing = false;
    const stats = fields.map(([label, key]) => {
      const values = history.map(r => r.honors?.[key]);
      // 이전 저장에 없는 기록을 0으로 간주해 합계를 낮추지 않는다.
      let total = '—';
      if (values.every(Number.isFinite)) {
        total = key === 'bestChain' ? Math.max(...values) : values.reduce((sum, v) => sum + v, 0);
      } else missing = true;
      return `<span>${label}<b>${total}</b></span>`;
    }).join('');
    // 실제 받은 전투 보상만 센다. 옛 기록에 빠진 금화는 현재 보상표로 추정하지 않는다.
    const hasGold = r => Number.isSafeInteger(r.gold) && r.gold >= 0;
    const totalGold = history.every(hasGold) ? history.reduce((sum, r) => sum + r.gold, 0) : '—';
    const stages = history.map(r => {
      const goal = r.boss ? '보스전' : FT.GOALS[r.goal]?.name || '—';
      const tier = typeof r.tier === 'string' && Object.hasOwn(FT.TIERS, r.tier) ? FT.TIERS[r.tier].name : '—';
      const gold = hasGold(r) ? r.gold : '—';
      return `<tr><th scope="row">${Number(r.stage)}전 ${r.won ? '승' : '패'}<small class="stage-tier">${tier}</small></th>
        <td>${goal}<small class="stage-gold" aria-label="획득 금화 ${gold}">${gold}</small></td>
        <td>${Number(r.kills)}</td><td>${r.fallen.length}</td><td>${FT.clockText(r.time)}</td><td>${stageMvp(r.honors)}</td></tr>`;
    }).join('');
    const summary = ledger.querySelector('summary');
    summary.textContent = '원정 기록 · 부대별 전적 · 개인 명부';
    summary.insertAdjacentHTML('afterend', `<h3>원정 합계</h3>
      <div class="career-stats">${stats}</div>
      ${missing ? '<p>이전 전투에 기록이 없는 항목은 —로 표시합니다.</p>' : ''}
      <table class="stage-log" aria-label="전장별 기록"><caption>전투 보상 · 금화 ${totalGold}</caption><thead><tr><th>전장</th><th>목표</th><th>처치</th><th>전사</th><th>시간</th><th>수훈병</th></tr></thead>
      <tbody>${stages}</tbody></table>
      ${expeditionLeaders(history)}`);
  }

  // 다음 승리까지 살아남으면 승급하는 정규 병사를 같은 효과끼리 모은다.
  function reportPromotions(run) {
    const ledger = $('result-honors').querySelector('.ledger');
    if (!ledger) return;
    const groups = new Map();
    for (const m of run.party) {
      const count = FT.service(m);
      if (count !== 1 && count !== 3 && count !== FT.GROWTH.veteran.battles - 1) continue;
      const reward = count === FT.GROWTH.veteran.battles - 1 ? FT.GROWTH.veteran[m.personality] : count === 3 ? { name: '◆ 정예', desc: '공격 간격 −8%' } : FT.traits[m.personality];
      if (!reward) continue;
      const label = `${count + 1}회 생환 · ${reward.name}`;
      if (!groups.has(label)) groups.set(label, { desc: reward.desc, members: [] });
      groups.get(label).members.push(m);
    }
    if (!groups.size) return;
    const title = '다음 전투에서 이기고 돌아오면';
    ledger.querySelector('summary').textContent += ' · 다음 승급';
    ledger.querySelector('p').insertAdjacentHTML('afterend', `<h3>${title}</h3>
      <table class="promotion-preview" aria-label="${title}"><tbody></tbody></table>`);
    const body = ledger.querySelector('.promotion-preview tbody');
    for (const [label, { desc, members }] of groups) {
      const row = body.insertRow();
      const effect = document.createElement('th');
      effect.scope = 'row';
      effect.append(label.replaceAll(' ', '\u00a0'), document.createElement('br'), desc.replaceAll(' ', '\u00a0'));
      row.append(effect);
      const names = row.insertCell();
      for (const m of members) names.append(soldierBadge(m), ' ');
    }
  }

  // 원정 기록을 끼워 넣기 전에 이번 전투의 개인 전적 표를 찾아 둔다.
  function reportSquads(id, b) {
    const ledger = $(id).querySelector('.ledger');
    const personal = ledger?.querySelector('table');
    if (!personal) return;
    personal.classList.add('personal-report');
    ledger.querySelector('summary').textContent = '부대별 전적 · 개인 전적 · 전사자 명부';
    const regulars = b.allies.filter(u => !u.summoned);
    const people = personal.tBodies[0].rows;
    // 개인 전적은 전사자를 포함한 출전 순서다. 회복 뒤의 원정 명단에는 전사자가 없다.
    if (!regulars.length || regulars.length !== people.length || regulars.some(u => u.squad !== 1 && u.squad !== 2)) return;
    const badge = n => `<span class="report-tag company-${n}">${n}군</span>`;
    regulars.forEach((u, i) => people[i].cells[0].insertAdjacentHTML('afterbegin', badge(u.squad)));
    const rows = [1, 2].map(n => {
      const members = regulars.filter(u => u.squad === n);
      if (!members.length) return '';
      const alive = members.filter(u => !u.dead).length;
      // 지원병 표와 마찬가지로 각 부대의 실제 수치를 더한 뒤 한 번만 반올림한다.
      const total = key => Math.round(members.reduce((sum, u) => sum + u[key], 0));
      return `<tr><th scope="row">${badge(n)}</th><td>${alive} / ${members.length}</td>
        <td>${total('damage')}</td><td>${total('healed')}</td><td>${total('kills')}</td></tr>`;
    }).join('');
    ledger.querySelector('p').append(' 부대별 피해와 지원은 합산 후 반올림합니다.');
    const title = id === 'over-honors' ? '마지막 전투 · 정규 부대' : '이번 전투 · 정규 부대';
    personal.insertAdjacentHTML('beforebegin', `<h3>${title}</h3>
      <table class="squad-report" aria-label="${title}">
        <thead><tr><th>부대</th><th>생존/출전</th><th>피해</th><th>지원</th><th>처치</th></tr></thead>
        <tbody>${rows}</tbody>
      </table><h3>개인 전적</h3>`);
  }

  // 복귀하거나 쓰러진 지원병도 전투 합계에 포함된다. 명부에는 이번 전투의 병과별 합계만 덧붙인다.
  function reportSummons(id, b) {
    const groups = new Map();
    const total = { count: 0, damage: 0, healed: 0, kills: 0 };
    for (const u of b.allies) {
      if (!u.summoned || u.spirit) continue;
      if (!groups.has(u.typeId)) groups.set(u.typeId, { count: 0, damage: 0, healed: 0, kills: 0 });
      for (const row of [groups.get(u.typeId), total]) {
        row.count++;
        row.damage += u.damage;
        row.healed += u.healed;
        row.kills += u.kills;
      }
    }
    if (!total.count) return;
    const ledger = $(id).querySelector('.ledger');
    const personal = ledger?.querySelector('.personal-report');
    if (!personal) return;
    const stages = ledger.querySelector('.stage-log');
    const sections = [stages && '원정 기록', ledger.querySelector('.rank-report') && '병과 강화', '부대별 전적', '지원병', '명부'];
    ledger.querySelector('summary').textContent = sections.filter(Boolean).join(' · ');
    // 병사마다 반올림하면 누적 오차가 생겨 각 행을 모두 더한 뒤 표시한다.
    const cells = a => `<td>${a.count}</td><td>${Math.round(a.damage)}</td><td>${Math.round(a.healed)}</td><td>${a.kills}</td>`;
    const rows = Array.from(groups, ([type, group]) =>
      `<tr><th scope="row"><span class="stage-mvp">${Icons.portrait(type)}${typeName(type)}</span></th>${cells(group)}</tr>`).join('');
    const foot = groups.size > 1 ? `<tfoot><tr><th scope="row">합계</th>${cells(total)}</tr></tfoot>` : '';
    const title = id === 'over-honors' ? '마지막 전투 · 지원병' : '이번 전투 · 지원병';
    personal.insertAdjacentHTML('afterend', `<h3>${title}</h3>
      <table class="summon-report" aria-label="${title}">
        <thead><tr><th>병과</th><th>인원</th><th>피해</th><th>지원</th><th>처치</th></tr></thead>
        <tbody>${rows}</tbody>${foot}
      </table>`);
  }

  // 정비에서 올린 단계와 이번 전투에서 실제로 더해진 단계만 구분한다.
  function reportUpgrades(id, run, b) {
    const summary = $(id).querySelector('.ledger summary');
    if (!summary) return;
    const max = FT.CONFIG.upgrade.max;
    const list = Object.entries(FT.UPGRADES).map(([type, info]) => {
      const base = run.rankOf(type), total = b.upgrades[type] ?? base;
      if (!Number.isInteger(base) || base < 0 || !Number.isInteger(total) || total < 1 || total < base || total > max) return '';
      const extra = total - base;
      const pips = Array.from({ length: max }, (_, i) =>
        `<i class="${i < base ? 'kept' : i < total ? 'temporary' : ''}"></i>`).join('');
      const sources = [base && `정비 ${base}단계`, extra && `전투 한정 +${extra}`].filter(Boolean).join(' · ');
      return `<li>${Icons.portrait(type)}
        <div><b>${typeName(type)} · ${info.name}</b><small>${sources}</small></div>
        <span>${total}단계<span aria-hidden="true">${pips}</span></span>
        ${total === max ? `<small>${info.topDesc}</small>` : ''}
      </li>`;
    }).join('');
    if (!list) return;
    const last = id === 'over-honors';
    summary.textContent = last && run.history.length > 1 ? '원정 기록 · 병과 강화 · 부대별 전적과 명부' : '병과 강화 · 부대별 전적과 명부';
    summary.insertAdjacentHTML('afterend', `<h3>${last ? '마지막 전투' : '이번 전투'} · 병과 강화</h3>
      <ul class="rank-report">${list}</ul>`);
  }

  // 승리 회복이 끝난 정규 부대에서 체력 비율이 가장 낮은 병사와 공격이 느려진 인원을 찾는다.
  function restPreview(run, rough) {
    // 실제 정비를 열지 않고 험로 여부만 전달해 같은 야영 효과를 읽는다.
    const { night } = Object.assign(Object.create(run), { camp: { rough } });
    const limit = FT.CONFIG.fatigue.tired;
    let lowest = 1, weakest, tired = 0, remaining = 0;
    for (const m of run.party) {
      // 정비와 같은 회복 계산을 복사본에만 적용한다. 전리품 영입과 추가 강화는 아직 미정이다.
      const rested = { ...m };
      run.rest(rested, night.heal, night.rest);
      const max = run.typeOf(m).hp, ratio = m.hp / max;
      if (ratio < lowest) {
        lowest = ratio;
        weakest = { name: m.name, after: rested.hp / max };
      }
      if (m.fatigue >= limit) tired++;
      if (rested.fatigue >= limit) remaining++;
    }
    const details = [];
    if (weakest && pct(lowest) !== pct(weakest.after)) {
      const hp = pct(lowest) === '0%' ? '1% 미만' : pct(lowest);
      details.push(`최저 체력 ${weakest.name} ${hp} → ${pct(weakest.after)}`);
    }
    if (tired) details.push(`피로 ${limit} 이상 ${tired}명 → ${remaining}명`);
    // 작은 화면에서 화살표 양쪽 수치와 단위를 함께 줄바꿈한다.
    return details.map(text => text.replaceAll(' ', '\u00a0'));
  }

  function unlockName(u) {
    const table = u.kind === 'unit' ? FT.UNIT_TYPES : u.kind === 'party' ? FT.PARTIES : FT.RELICS;
    return `${FT.UNLOCK_KINDS[u.kind]} ${table[u.ref].name}`;
  }

  // 새 해금이 없는 판에서는 도감의 달성률이 가장 높은 목표 하나만 보여 준다.
  function showUnlocks(fresh) {
    const box = $('over-unlocks');
    const { stats, done } = FT.Meta;
    let next = null;
    if (!fresh.length && !FT.Game.testing) {
      for (const u of FT.UNLOCKS) {
        // 전사자를 늘리는 목표는 권하지 않는다. 동률이면 도감 순서를 따른다.
        if (done.includes(u.id) || u.stat === 'fallen' || stats[u.stat] >= u.at) continue;
        if (!next || stats[u.stat] / u.at > stats[next.stat] / next.at) next = u;
      }
    }
    box.hidden = !fresh.length && !next;
    if (box.hidden) { box.replaceChildren(); return; }
    const heading = next ? '다음 해금 목표' : '새로 해금했습니다';
    box.innerHTML = `<h2>${heading}</h2>` + (next ? [next] : fresh).map(u => {
      const art = u.kind === 'unit' ? Icons.portrait(u.ref) : u.kind === 'relic' ? Icons.img(u.ref) : Icons.portrait(FT.PARTIES[u.ref].members[1].type);
      const name = unlockName(u);
      if (!next) return `<div class="fresh">${art}<span><b>${name}</b><i>${u.need}</i></span></div>`;
      const now = FT.clamp(stats[u.stat], 0, u.at);
      const label = u.stat === 'best' ? '최고 기록' : '누적';
      return `<div class="fresh unlock-goal">${art}<span><b>${name}</b><i>${u.need}</i></span>
        <span class="goal-count">${label} ${now}/${u.at}
          <i aria-hidden="true" style="--cells:${Math.min(u.at, 10)};--filled:${now / u.at * 100}%"></i>
        </span></div>`;
    }).join('');
  }

  FT.extend(FT.Screens, {
    result(run, record, b, tales = []) {
      // 전투가 끝난 순간과 회복을 마친 원정 명단을 구분한다. 각 병사의 체력 상한도 그대로 반영한다.
      const alive = b.livingAllies().filter(u => !u.summoned);
      const before = pct(alive.reduce((sum, u) => sum + u.hp / u.type.hp, 0) / alive.length);
      const after = pct(run.party.reduce((sum, m) => sum + m.hp / run.typeOf(m).hp, 0) / run.party.length);
      const R = FT.CONFIG.run;
      $('result-stage').textContent = `스테이지 ${record.stage} / ${FT.LAST_STAGE}`;
      // 배포 직후 이전 기록 모듈이 캐시에 남아 있어도 승리 화면은 그대로 연다.
      const reached = FT.Game.testing ? [] : FT.Meta.reached?.(run.history) ?? [];
      const unlocks = reached.map(u => `<b style="display:inline-block;max-width:100%">${unlockName(u)}</b>`);
      $('result-rows').innerHTML = rows([
        ['전사', record.fallen.length ? `${record.fallen.length}명 (${record.fallen.join(', ')})` : '없음'],
        ['쓰러뜨린 적', `${record.kills} / ${b.enemyTotal}명`],
        ['전투 시간', FT.clockText(record.time)],
        ['주요 시점', milestones(record)],
        ['생존자 평균 체력', before === after ? after : `${before} → ${after}`],
        ...(record.called ? [['지원병', `${record.called}명을 부름 <span>부대에는 남지 않습니다</span>`]] : []),
        ...(record.job ? [['직업 성장', record.job]] : []),
        ['얻은 금화', `<b class="gold-earned">${record.gold}</b>${record.bounty ? ` (돌파 보너스 ${record.bounty} 포함)` : ''}${record.salvage ? ` (장비 회수 ${record.salvage} 포함)` : ''} · 모두 ${run.gold}`],
        ...(unlocks.length ? [['원정 종료 시 해금', unlocks.join('　')]] : []),
        ...this.taleRow(tales)
      ]);
      const note = $('result-note'), rough = run.peril('wounds');
      note.textContent = rough ? '험로 · 승리 후 회복 없음 · 정비 휴식 효과 절반' : `승리 후 회복 한도 · 체력 +${pct(R.heal)}p · 피로 −${R.rest}`;
      note.classList.toggle('toll', rough);
      const details = restPreview(run, rough);
      if (details.length) note.append(document.createElement('br'), '정비 휴식 시　' + details.join('　'));
      this.honors('result-honors', run, record);
      reportSquads('result-honors', b);
      reportUpgrades('result-honors', run, b);
      reportSummons('result-honors', b);
      reportPromotions(run);
      this.show('result');
    },

    over(run, b, fresh, tales = []) {
      const won = run.status === 'won', H = run.history;
      const fallen = H.flatMap(r => r.fallen);
      const count = {};
      for (const u of b.allies) if (!u.summoned) count[u.typeId] = (count[u.typeId] || 0) + 1;
      $('over').classList.toggle('lost', !won);
      $('over-track').innerHTML = track(run.stage, won);
      const foe = won ? null : lastHit(b);
      const move = foe && Object.hasOwn(FT.UNIT_TYPES[foe].moves || {}, b.fatalBossMove) ? bossTips[b.fatalBossMove] : null;
      $('over-emblem').innerHTML = foe
        ? `${Icons.portrait(foe)}<span><small>${lastBadge(foe, move)}</small><b>${typeName(foe)}</b></span>`
        : Icons.mark(won ? 'crown' : 'charge');
      $('over-title').textContent = won ? '모든 전장을 돌파했습니다' : `스테이지 ${run.stage}에서 패배`;
      const sub = $('over-sub');
      if (won) sub.textContent = `${josa(b.targets[0].name, ['과', '와'])}의 싸움이 끝나고, 닫혀 있던 관문이 열렸습니다.`;
      else {
        const [progress, tip] = defeatAdvice(b, foe, move), hint = FT.heroText(tip, run.heroId, run.jobs.armed);
        const cause = b.hero.dead ? `영웅 ${b.hero.name} 전사` : '군기 함락';
        const summary = document.createElement('strong');
        summary.textContent = `${cause} · ${progress}`;
        sub.replaceChildren(summary, document.createElement('br'), hint);
      }
      // 원정 종료 화면에서는 마지막 전투에서만 얻은 단계도 명부에서 확인할 수 있다.
      const ranks = Object.keys(FT.UPGRADES).filter(t => (b.upgrades[t] ?? run.rankOf(t)) > 0);
      const gains = [...run.relics.map(id => FT.RELICS[id].name), ...run.skills.map(id => FT.skillCard(id, run.heroId, run.jobs.armed).name)];
      if (ranks.length) gains.push(`병과 강화 ${ranks.length}종`);
      $('over-rows').innerHTML = rows([
        ...this.growthReport(run),
        ...this.sagaRow(run),
        ...this.taleRow(tales),
        ...(H.at(-1)?.job ? [['직업 성장', H.at(-1).job]] : []),
        ['돌파한 스테이지', `${H.filter(r => r.won).length} / ${FT.LAST_STAGE}`],
        ['마지막 부대', Object.entries(count).map(([t, n]) => `${typeName(t)} ${n}`).join(', ')],
        ['유물과 강화', gains.join(', ') || '없음'],
        ['쓰러뜨린 적', `${H.reduce((n, r) => n + r.kills, 0)}명`],
        ['전사한 병사', fallen.length ? `${fallen.length}명 (${fallen.join(', ')})` : '없음'],
        ['전투 시간 합계', FT.clockText(H.reduce((n, r) => n + r.time, 0))],
        ...(H.some(r => Number.isFinite(r.planning)) ? [['출전 준비 합계', FT.clockText(H.reduce((n, r) => n + (Number.isFinite(r.planning) ? r.planning : 0), 0)) + ' · 측정된 구간만']] : []),
        ['마지막 전투', milestones(H.at(-1))],
        ['영웅', `${FT.HEROES[run.heroId].name} · ${FT.HEROES[run.heroId].job}`],
        ['시작 편성', `${FT.PARTIES[run.partyId]?.name || '—'} · ${FT.PATHS[run.path]?.name || '—'}`],
        ['시드', `<b class="run-seed">${Number(run.seed)}</b>`]
      ]);
      showUnlocks(fresh);
      this.honors('over-honors', run, H[H.length - 1]);
      reportSquads('over-honors', b);
      expedition(H);
      reportUpgrades('over-honors', run, b);
      reportSummons('over-honors', b);
      this.show('over');
    }
  });
})();
