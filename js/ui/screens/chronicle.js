// 이야기 창의 본편: 지나온 장면을 다시 보는 연대기와, 왕국의 기록에 기록관이 주를 단 인물록.
// 어디까지 열렸는지는 core/saga.js가, 창을 여닫고 탭을 바꾸는 일은 screens/story.js가 맡는다.
(function () {
  const { Icons } = FT.ScreenParts;
  const AT = { before: '출전 전', open: '전투 시작', after: '승리 뒤' };
  const OTHER = { prologue: '이야기의 시작', leave: '떠나는 날', ending: '원정이 끝난 뒤', true: '증거 다섯' };
  const heroes = () => Object.keys(FT.HEROES);

  const when = scene => {
    const [stage, at] = scene.id.split('-');
    return at ? `스테이지 ${stage} ${AT[at]}` : OTHER[scene.id];
  };
  const need = scene => scene.id === 'true' ? '다섯 영웅의 증거를 모두 남기기'
    : `${scene.shared ? '' : '이 영웅으로 '}${FT.Saga.need(scene)}스테이지 돌파`;

  function sceneButton(scene, hero) {
    const where = `<small>${when(scene)}</small>`;
    return FT.Saga.open(scene, hero)
      ? `<button class="chapter" data-act="scene" data-arg="${scene.id}/${hero}" data-focus="c-${scene.id}">${where}<b>${scene.name}</b></button>`
      : `<span class="chapter locked">${Icons.mark('lock')}${where}<i>${need(scene)}</i></span>`;
  }

  function chronicle(hero) {
    const { chapters, scenes, proofs } = FT.SAGA, left = FT.Saga.proofs();
    const cards = heroes().map(id => `<button class="hero-card" data-act="story" data-arg="saga/${id}" data-focus="g-${id}" aria-pressed="${id === hero}">
      ${Icons.portrait(id)}<b>${FT.HEROES[id].name}</b><span class="${left.includes(id) ? 'kept' : ''}">${left.includes(id) ? proofs[id] : '증거 없음'}</span></button>`).join('');
    return `<div class="roster"><div id="saga-heroes" class="roster-cards" role="group" aria-label="대장">${cards}</div></div>
      <p id="saga-proofs">남긴 증거 <b>${left.length} / ${heroes().length}</b> · ${left.length === heroes().length ? '증거가 모두 모여 연대기의 한 줄을 고쳐 썼습니다.' : '종장에서 이름을 적지 않으면 증거가 하나 남습니다.'}</p>
      ${chapters.map((c, i) => `<section aria-label="${c.name}"><h2>${c.name} <b>${c.title}</b></h2>
        <div class="chapters">${scenes.filter(s => s.chapter === i).map(s => sceneButton(s, hero)).join('')}</div></section>`).join('')}`;
  }

  function people() {
    const { cast } = FT.SAGA;
    return FT.SAGA.people.map(p => {
      const c = cast[p.who], face = c ? Icons.person({ face: c.face, unit: c.hero || c.boss || c.unit }) : `<span class="seal">${Icons.mark(p.mark)}</span>`;
      const known = p.notes.filter(([id, , hero]) => FT.Saga.openAny(id, hero)), more = p.notes.length - known.length;
      return `<article>${face}<div><h2>${p.who} <small>${p.role || c.role}</small></h2>
        <p class="record"><small>왕국의 기록</small>${p.record}</p>
        ${known.length ? `<ul aria-label="기록관의 주">${known.map(([, text]) => `<li>${text}</li>`).join('')}</ul>` : ''}
        ${more ? `<p class="unwritten">${Icons.mark('lock')}남은 주석 ${more}</p>` : ''}</div></article>`;
    }).join('');
  }

  let last = null; // 마지막으로 본 대장의 연대기
  FT.extend(FT.Screens, {
    // 'saga'나 'saga/flame'이면 연대기, 'people'이면 인물록의 내용을 돌려준다. 소설이면 null이다.
    chronicle(id) {
      const [tab, hero] = id.split('/');
      if (tab === 'people') return { tab, title: '인물록', sub: '왕국의 기록에 기록관이 주석을 달았습니다. 본편을 읽다 보면 새로운 주석이 열립니다.', html: people() };
      if (tab !== 'saga') return null;
      last = hero || last || FT.Game.run.heroId;
      return { tab, title: FT.SAGA.title, sub: '지나온 장면을 다시 봅니다. 누가 대장이었는지에 따라 같은 밤이 다르게 보입니다.', html: chronicle(last) };
    },
    // 원정이 끝났을 때 기록관이 덧붙이는 말
    sagaRow(run) {
      const S = FT.SAGA;
      if (run.status !== 'won') return [['기록관의 말', `${FT.Saga.lostLine(run.stage)}<br>${S.rewrite}`]];
      if (!run.ending) return [];
      const n = FT.Saga.proofs().length;
      return [['남은 것', run.ending === 1 ? '연대기에 반 줄로 남은 이름' : `${S.proofs[run.heroId]} · 증거 ${n} / ${heroes().length}`]];
    }
  });
})();
