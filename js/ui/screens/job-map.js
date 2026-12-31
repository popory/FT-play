// 각 직업의 조건에서 모든 갈래를 만든다. 여러 갈래가 합쳐지는 직업은 가장 늦은 선행 직업 다음에 놓는다.
(function () {
  const { $ } = FT.ScreenParts;
  const { JOB_IDS: ids, JOBS: jobs } = FT;
  const parents = id => Object.keys(jobs[id].needs);
  const children = id => ids.filter(k => parents(k).includes(id));
  const depth = id => 1 + Math.max(0, ...parents(id).map(depth));
  const rows = [];
  for (const id of ids) (rows[depth(id) - 1] ??= []).push(id);

  // 같은 선행 직업이 두 갈래에서 필요하면 더 높은 요구 레벨까지만 센다.
  function route(id) {
    const goals = new Map();
    function add(k) {
      for (const [key, level] of Object.entries(jobs[k].needs)) {
        if (goals.has(key) && goals.get(key) >= level) continue;
        add(key);
        goals.set(key, level);
      }
    }
    add(id);
    return goals;
  }

  FT.extend(FT.Screens, {
    jobMap(run, pick) {
      const levels = run.jobs.levels, goals = route(pick);
      const map = $('job-map'), open = run.jobOpen(pick);
      const next = children(pick);
      const wins = [...goals].reduce((sum, [id, level]) => sum + Math.max(0, level - levels[id]), 0);
      const detail = id => parents(id).map(k => jobs[k].name + ' ' + jobs[id].needs[k]).join(' + ');
      if (!map.children.length) {
        map.innerHTML = rows.map((row, i) => `<section><b>${i ? '↓ ' + i + '차' : '기본 직업'}</b>
          <div>${row.map(id => `<button data-route="${id}" title="${detail(id) || '기본 직업'}">
            ${jobs[id].name}<small>${run.jobOpen(id) ? 'Lv.' + levels[id] : '잠김'}</small></button>`).join('')}</div></section>`).join('');
      }
      for (const el of map.querySelectorAll('[data-route]')) {
        const k = el.dataset.route, goal = goals.get(k);
        el.setAttribute('aria-pressed', k === pick);
        el.classList.toggle('ancestor', !!goal);
        el.classList.toggle('available', run.jobOpen(k));
        el.querySelector('small').textContent = goal ? (levels[k] >= goal ? '✓ ' : '') + (run.jobOpen(k) ? levels[k] : 0) + '/' + goal :
          run.jobOpen(k) ? 'Lv.' + levels[k] : '잠김';
      }
      const branches = next.map(k => `<button class="small" data-need="${k}">→ ${jobs[k].name} · Lv.${jobs[k].needs[pick]}</button>`);
      $('job-branches').innerHTML = (open ? '' : `<p>선행 직업에서 최소 ${wins}승 필요</p>`) +
        (next.length ? '<strong>이어지는 직업</strong><div>' + branches.join('') + '</div>' : '');
      const max = FT.JOB_MAX, level = open ? levels[pick] : 0;
      $('job-mastery').innerHTML = `<b>${level === max ? '◆ ' + jobs[pick].name + '의 달인' : '숙련 ' + level + ' / ' + max}</b>
        <span>${level === max ? '금빛 휘장 획득' : '최고 레벨에 금빛 휘장 획득'}</span>`;
    },

    jobCompare(run, id) {
      const m = run.party.find(u => FT.isHero(u.type)), t = run.typeOf(m);
      const held = run.jobs.armed ? FT.JOB_ATTACKS[run.jobs.id] : null, next = FT.JOB_ATTACKS[id];
      const label = held?.name || FT.weaponNames[t.weapon];
      const gap = a => a?.shot && t.shotInterval ? t.shotInterval : t.interval;
      const pair = (a, b, unit) => a === b ? a + unit + ' 유지' : a + ' → ' + b + unit;
      const loss = t.cleave && !next.sweep ? '다중 베기 불가' : t.pierce && next.shot !== 'arrow' ? '관통 불가' :
        t.blast && next.shot !== 'fire' ? '폭발 불가' : '';
      $('job-compare').innerHTML = `<div>현재 ${label} → <b>${next.name}</b></div>
        <div>기본 사거리 <b>${pair(held?.range ?? t.range, next.range, 'px')}</b></div>
        <div>공격력 ${t.atk} · 간격 ${pair(gap(held), gap(next), '초')}</div>
        ${loss ? '<strong>' + loss + '</strong> · ' : ''}외형과 무기는 별개입니다.`;
    }
  });
})();
