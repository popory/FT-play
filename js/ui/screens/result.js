// 전투 결과와 런 종료.
(function () {
  const { $, Icons, pct, rows, track, typeName } = FT.ScreenParts;

  // 받침이 있으면 앞, 없으면 뒤의 조사를 붙인다. 예: 로웬이, 미라가
  const josa = (word, [a, b]) => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? a : b);
  const lossReason = b => (b.hero.dead ? `영웅 ${josa(b.hero.name, ['이', '가'])} 쓰러졌습니다.` : '군기를 빼앗겼습니다.');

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
    const stages = history.map(r => {
      const goal = r.boss ? '보스전' : FT.GOALS[r.goal]?.name || '—';
      return `<tr><th scope="row">${Number(r.stage)}전 ${r.won ? '승' : '패'}</th><td>${goal}</td>
        <td>${Number(r.kills)}</td><td>${r.fallen.length}</td><td>${FT.clockText(r.time)}</td></tr>`;
    }).join('');
    const summary = ledger.querySelector('summary');
    summary.textContent = '원정 기록 · 개인 전적 · 전사자 명부';
    summary.insertAdjacentHTML('afterend', `<h3>원정 합계</h3>
      <div class="career-stats">${stats}</div>
      ${missing ? '<p>이전 전투에 기록이 없는 항목은 —로 표시합니다.</p>' : ''}
      <table aria-label="전장별 기록"><thead><tr><th>전장</th><th>목표</th><th>처치</th><th>전사</th><th>시간</th></tr></thead>
      <tbody>${stages}</tbody></table><h3>마지막 전투 · 개인 전적</h3>`);
  }

  FT.extend(FT.Screens, {
    result(run, record, b) {
      // 전투가 끝난 순간과 회복을 마친 원정 명단을 구분한다. 각 병사의 체력 상한도 그대로 반영한다.
      const alive = b.livingAllies().filter(u => !u.summoned);
      const before = pct(alive.reduce((sum, u) => sum + u.hp / u.type.hp, 0) / alive.length);
      const after = pct(run.party.reduce((sum, m) => sum + m.hp / run.typeOf(m).hp, 0) / run.party.length);
      const R = FT.CONFIG.run;
      $('result-stage').textContent = `스테이지 ${record.stage} / ${FT.LAST_STAGE}`;
      $('result-rows').innerHTML = rows([
        ['전사', record.fallen.length ? `${record.fallen.length}명 (${record.fallen.join(', ')})` : '없음'],
        ['쓰러뜨린 적', `${record.kills} / ${b.enemyTotal}명`],
        ['전투 시간', FT.clockText(record.time)],
        ['생존자 평균 체력', before === after ? after : `${before} → ${after}`],
        ...(record.called ? [['지원병', `${record.called}명을 부름 <span>부대에는 남지 않습니다</span>`]] : []),
        ['얻은 금화', `${record.gold} (모두 ${run.gold})`]
      ]);
      $('result-note').textContent = run.peril('wounds') ? '험로를 지나느라 살아남은 병사가 회복하지 못했습니다.' : `승리 후 회복 한도 · 체력 +${pct(R.heal)}p · 피로 −${R.rest}`;
      $('result-note').classList.toggle('toll', run.peril('wounds'));
      this.honors('result-honors', run, record);
      this.show('result');
    },

    over(run, b, fresh) {
      const won = run.status === 'won', H = run.history;
      const fallen = H.flatMap(r => r.fallen);
      const count = {};
      for (const u of b.allies) if (!u.summoned) count[u.typeId] = (count[u.typeId] || 0) + 1;
      $('over').classList.toggle('lost', !won);
      $('over-track').innerHTML = track(run.stage, won);
      $('over-emblem').innerHTML = Icons.mark(won ? 'crown' : 'charge');
      $('over-title').textContent = won ? '모든 전장을 돌파했습니다' : `스테이지 ${run.stage}에서 패배`;
      $('over-sub').textContent = won ? `${josa(b.targets[0].name, ['을', '를'])} 쓰러뜨리고 약탈단을 무너뜨렸습니다.` : lossReason(b);
      $('over-rows').innerHTML = rows([
        ['돌파한 스테이지', `${H.filter(r => r.won).length} / ${FT.LAST_STAGE}`],
        ['마지막 부대', Object.entries(count).map(([t, n]) => `${typeName(t)} ${n}`).join(', ')],
        ['유물과 강화', [...run.relics.map(id => FT.RELICS[id].name), ...run.skills.map(id => FT.SKILLS[id].name)].join(', ') || '없음'],
        ['쓰러뜨린 적', `${H.reduce((n, r) => n + r.kills, 0)}명`],
        ['전사한 병사', fallen.length ? `${fallen.length}명 (${fallen.join(', ')})` : '없음'],
        ['전투 시간 합계', FT.clockText(H.reduce((n, r) => n + r.time, 0))],
        ['시드', run.seed]
      ]);
      $('over-unlocks').hidden = !fresh.length;
      $('over-unlocks').innerHTML = `<h2>새로 해금했습니다</h2>` + fresh.map(u => {
        const o = (u.kind === 'unit' ? FT.UNIT_TYPES : u.kind === 'party' ? FT.PARTIES : FT.RELICS)[u.ref];
        const art = u.kind === 'unit' ? Icons.portrait(u.ref) : u.kind === 'relic' ? Icons.img(u.ref) : Icons.portrait('hero');
        return `<div class="fresh">${art}<span><b>${FT.UNLOCK_KINDS[u.kind]} ${o.name}</b><i>${u.need}</i></span></div>`;
      }).join('');
      this.honors('over-honors', run, H[H.length - 1]);
      expedition(H);
      this.show('over');
    }
  });
})();
