// 영웅의 길과 전투 기록. 이전 저장 파일에 없는 전적은 표시하지 않는다.
(function () {
  const { $, Icons, redraw } = FT.ScreenParts;
  const safe = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const trait = m => FT.service(m) >= 2 ? FT.traits[m.personality] : null;
  const badge = m => trait(m) ? ` <small class="veteran" title="${trait(m).desc}">${m.battles >= 4 ? '◆ ' : ''}${trait(m).name}</small>` : '';
  const table = (heads, rows) => '<table><thead><tr>' + heads.map(h => '<th>' + h + '</th>').join('') +
    '</tr></thead><tbody>' + rows.map(cols => '<tr>' + cols.map(v => '<td>' + v + '</td>').join('') + '</tr>').join('') + '</tbody></table>';

  function memorial(run) {
    const names = run.history.flatMap(r => r.fallen.map(name => {
      const card = r.honors?.roster.find(m => m.name === name);
      const foe = FT.UNIT_TYPES[card?.killer]?.name;
      return [safe(name), r.stage + ' 전장' + (foe ? '<br>' + safe(foe) : ''), card ? card.battles + '회' : '—', card ? card.total : '—'];
    }));
    return names.length ? '<h3>전사자 명부</h3>' + table(['이름', '전장 · 상대', '생환', '누적 처치'], names) : '';
  }

  FT.extend(FT.Screens, {
    badge,
    showPath(run) {
      const path = FT.PATHS[run.path], first = run.stage === 1, rank = FT.pathRank(run.stage);
      $('change-job').title = FT.HEROES[run.heroId].name + ' · 직업 ' + FT.JOBS[run.jobs.id].name + ' · 길 ' + path.name;
      const choices = Object.entries(FT.PATHS).map(([key, p], i) =>
        `<button data-key="${i + 1}" data-act="path" data-arg="${key}" data-focus="path-${key}" aria-pressed="${key === run.path}">${Icons.img(p.art)}${p.name}</button>`).join('');
      const effects = path.ranks.map((s, i) => `<span class="${i < rank ? 'learned' : ''}"><b>${1 + 3 * i}전장</b> ${FT.heroText(s, run.heroId, run.jobs.armed)}</span>`).join('');
      redraw($('path-picker'), (first ? `<h2>영웅의 길 <i>이번 원정에만 적용 · 1~3 키</i></h2><div class="paths">${choices}</div>` :
        `<h2>${path.name} · ${rank}단계</h2>`) + `<div class="path-effects" aria-live="polite">${effects}</div><div class="path-hero">${FT.HEROES[run.heroId].name} · 직업 ${FT.JOBS[run.jobs.id].name} · 길 ${path.name}</div>`);
    },
    service(run, hidden) {
      const soldiers = run.party.filter(m => !FT.isHero(m.type) && !hidden(m));
      const path = FT.PATHS[run.path], rank = FT.pathRank(run.stage);
      const next = rank < 3 ? ` · 다음 강화 ${1 + rank * 3}전장` : '';
      const el = $('camp-service');
      if ($('camp').hidden) el.open = false;
      el.innerHTML = `<summary>${path.name} ${rank}단계${next}　 |　 병사 전적 · 정예 ${soldiers.filter(m => m.battles >= 4).length}명</summary>
        <p>${FT.heroText(path.ranks.slice(0, rank).join(' · '), run.heroId, run.jobs.armed)}</p>
        <p>2회 생환 시 특성 획득 · 4회 생환 시 ◆ 정예 승급으로 공격 간격 8% 단축 · 6회 생환 시 성격별 특성 추가</p>` +
        table(['병사', '특성', '생환', '누적 처치'], soldiers.map(m =>
          [safe(m.name) + badge(m), [trait(m)?.desc, FT.veteranTrait(m) && FT.veteranTrait(m).name + ' ' + FT.veteranTrait(m).desc].filter(Boolean).join(' · ') || '—', FT.service(m) + '회', m.kills || 0])) + memorial(run);
    },
    honors(id, run, record) {
      const el = $(id), h = record?.honors;
      if (!h) { el.replaceChildren(); return; }
      const achieved = [];
      if (record.won && run.growth.level > run.growth.before) achieved.push('영웅 Lv.' + run.growth.level + ' 달성');
      if (record.jobUnlocks?.length) achieved.push('전직 해금 · ' + record.jobUnlocks.map(safe).join(', '));
      if (record.jobMaster) achieved.push(FT.JOBS[record.jobMaster].name + '의 달인 · 금빛 휘장 획득');
      const best = h.roster.find(m => m.name === h.mvp);
      const awards = h.roster.filter(m => m.promotion).map(m => safe(m.name) + ' · ' + m.promotion);
      const kills = h.roster.filter(m => m.kills).sort((a, b) => b.kills - a.kills)[0];
      const aid = h.roster.filter(m => m.healed).sort((a, b) => b.healed - a.healed)[0];
      const feats = [kills && `최다 처치　${safe(kills.name)} ${kills.kills}명`, aid && `최다 지원　${safe(aid.name)} ${aid.healed}`].filter(Boolean);
      const stats = [['피해량', h.damage], ['완벽 회피', h.dodges], ['반격', h.counters], ['교대', h.rotations], ['최대 연속', h.bestChain]];
      el.innerHTML = (id === 'over-honors' ? '<h2>마지막 전투</h2>' : '') +
        (achieved.length ? '<div class="victory-ribbon">' + achieved.join('　◆　') + '</div>' : '') +
        (best ? `<div class="laurels">${Icons.portrait(best.type)}<b>수훈병　${safe(best.name)}${best.dead ? ' †' : ''}</b><span>피해 ${best.damage} · 지원 ${best.healed} · 처치 ${best.kills}</span></div>` : '') +
        '<div class="career-stats">' + stats.map(([label, n]) => `<span>${label}<b>${n}</b></span>`).join('') + '</div>' +
        (feats.length ? '<p class="awards">' + feats.join('　·　') + '</p>' : '') +
        (awards.length ? '<p class="awards">승급　' + awards.join('　') + '</p>' : '') +
        '<details class="ledger"><summary>개인 전적과 전사자 명부</summary>' +
        table(['이름', '피해', '지원', '처치', '누적 처치'], h.roster.map(m =>
          [safe(m.name) + (m.dead ? ' †' : ''), m.damage, m.healed, m.kills, m.total])) +
        '<p>지원은 치유한 양, 보호막이 막은 피해, 노래로 늘린 피해를 더한 값입니다. † 전사 · 개인 전적은 정규 부대만, 총 피해량은 지원병까지 포함합니다.</p>' + memorial(run) + '</details>';
    }
  });
})();
