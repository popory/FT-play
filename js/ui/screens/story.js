// 이야기 창: 본편의 연대기와 인물록(screens/chronicle.js), 그리고 연작 소설의 목차와 본문. 타이틀, 전투 결과, 원정 종료 화면에서 연다.
(function () {
  const { $, Icons } = FT.ScreenParts;
  const TABS = { saga: '본편', people: '인물록', '': '연작 소설' };

  // 같은 게임 창에서만 읽던 자리를 기억한다. 화면 폭이 달라지면 같은 문단을 기준으로 맞춘다.
  const places = new Map();
  function remember(dialog) {
    const id = dialog.dataset.chapter;
    if (!dialog.open || !id) return;
    const body = $('story-body'), top = body.getBoundingClientRect().top;
    if (body.scrollTop <= 1 || body.scrollTop + body.clientHeight >= body.scrollHeight - 1) {
      places.delete(id);
      return;
    }
    for (let i = 0; i < body.children.length; i++) {
      const box = body.children[i].getBoundingClientRect();
      if (box.bottom <= top) continue;
      // 문단 사이 여백은 거리로, 본문 안의 위치는 문단에서 읽은 비율로 남긴다.
      const gap = Math.max(0, box.top - top);
      const part = Math.max(0, top - box.top) / box.height;
      places.set(id, { i, gap, part });
      break;
    }
  }

  function restorePlace(body, id) {
    body.scrollTop = 0;
    const place = places.get(id);
    if (!place) return;
    const box = body.children[place.i].getBoundingClientRect();
    body.scrollTop = box.top - body.getBoundingClientRect().top - place.gap + box.height * place.part;
  }

  const chapterButton = c => c.open
    ? `<button class="chapter" data-act="story" data-arg="${c.id}" data-focus="s-${c.id}"><small>${c.name}</small><b>${c.title}</b>${places.has(c.id) ? '<em>이어 읽기</em>' : FT.Tales.isNew(c) ? '<em>새 글</em>' : ''}</button>`
    : `<span class="chapter locked">${Icons.mark('lock')}<small>${c.name}</small><i>${c.need}</i></span>`;

  function contents(list) {
    const solo = id => chapterButton(list.find(c => c.id === id));
    const heroes = Object.entries(FT.HEROES).map(([id, h]) => {
      const { title, line } = FT.STORY.tales[id];
      return `<section aria-label="${h.name}의 이야기">
        <header>${Icons.portrait(id)}<div><b>${h.name} <small>${h.job}</small></b><i>「${title}」 ${line}</i></div></header>
        <div class="chapters">${list.filter(c => c.hero === id).map(chapterButton).join('')}</div></section>`;
    });
    return solo('open') + heroes.join('') + solo('close');
  }

  // 빈 줄은 문단, * * * 한 줄은 장면이 바뀌는 자리다.
  const prose = text => text.split(/\n\s*\n/).map(p => p === '* * *' ? '<hr>' : `<p>${p}</p>`).join('');

  // 기록을 펼쳐도 자동으로 재생하지 않는다. 닫히기 전의 본문과 읽던 자리를 그대로 둔다.
  function chapter(c) {
    const play = c.hero && c.id === `${c.hero}-0`
      ? `<div class="story-march"><button type="button" class="small" data-act="march" data-arg="${c.hero}">출정 대화 보기</button></div>`
      : '';
    return play + prose(c.text);
  }

  // 앞뒤 글은 같은 영웅의 이야기 안에서만 넘긴다. 다른 영웅의 것은 목차에서 고른다.
  function pages(list, c) {
    const own = list.filter(x => x.hero === c.hero && c.hero), at = own.indexOf(c);
    const go = (c, label) => !c ? '<span></span>' : c.open
      ? `<button class="small" data-act="story" data-arg="${c.id}">${label}</button>`
      : `<span class="locked">${Icons.mark('lock')}${c.need}</span>`;
    return `${go(own[at - 1], '이전 글')}<button class="small" data-act="story" data-arg="">목차</button>${go(own[at + 1], '다음 글')}`;
  }

  FT.extend(FT.Screens, {
    setupStory() {
      const dialog = $('story');
      const close = () => { remember(dialog); dialog.close(); };
      dialog.addEventListener('cancel', () => remember(dialog));
      dialog.querySelector('.close').onclick = close;
      dialog.onclick = e => {
        const r = dialog.getBoundingClientRect();
        if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) close();
      };
    },

    // id가 비어 있으면 소설의 목차를, 장의 id면 그 장을, saga나 people이면 본편을 펼친다. seen은 방금 다시 본 장면이다.
    story(id, seen) {
      const dialog = $('story'), body = $('story-body'), list = FT.Tales.list();
      const c = list.find(c => c.id === id && c.open), saga = this.chronicle(id);
      remember(dialog);
      const from = dialog.dataset.chapter;
      dialog.dataset.chapter = c ? c.id : '';
      $('story-heading').textContent = saga ? saga.title : c ? c.title : FT.STORY.title;
      $('story-sub').textContent = saga ? saga.sub : !c ? '원정을 이어 가면 함께한 영웅의 다음 이야기가 열립니다.'
        : c.hero ? `${FT.HEROES[c.hero].name}의 이야기 「${FT.STORY.tales[c.hero].title}」 · ${c.name}` : `${FT.STORY.title} · ${c.name}`;
      $('story-tabs').hidden = !!c;
      $('story-tabs').innerHTML = Object.entries(TABS).map(([key, name]) =>
        `<button data-act="story" data-arg="${key}" ${key === (saga ? saga.tab : '') ? 'aria-current="page"' : ''}>${name}</button>`).join('');
      body.className = saga ? saga.tab : c ? 'prose' : 'contents';
      const held = body.contains(document.activeElement) && document.activeElement.dataset.focus;
      body.innerHTML = saga ? saga.html : c ? chapter(c) : contents(list);
      $('story-pages').innerHTML = c ? pages(list, c) : '';
      if (!dialog.open) dialog.showModal();
      restorePlace(body, c?.id);
      // 본문에서는 방향키로 바로 읽어 내리고, 목차로 돌아오면 읽던 장이나 다시 본 장면에 초점을 둔다. 대장을 바꾸면 그 카드에 남는다.
      const key = seen ? 'c-' + seen : saga ? held : !c && from && 's-' + from;
      const last = key && body.querySelector(`[data-focus="${key}"]`);
      if (last) { last.focus({ preventScroll: true }); last.scrollIntoView({ block: 'center' }); } else body.focus({ preventScroll: true });
    },

    // 결과와 종료 화면의 표에 넣는, 새로 열린 장으로 바로 가는 버튼
    taleRow(tales) {
      if (!tales.length) return [];
      return [['새 이야기', tales.map(c => `<button class="small" data-act="story" data-arg="${c.id}">${c.name} 「${c.title}」 읽기</button>`).join(' ')]];
    }
  });
})();
