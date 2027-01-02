// 그림의 위치는 왼쪽 위부터 행 순서로 센다. 전투용 캐릭터 시트는 별도로 쓴다.
(function () {
  const portraits = ['hero', 'sword', 'heavy', 'archer', 'spear', 'mage', 'cleric', 'bossVarg', 'bossGordan'];
  const raiders = ['raider', 'raiderArcher', 'raiderSpear', 'raiderShield', 'captain', 'raiderPowder'];
  const supports = ['herbalist', 'bard', 'warden'];
  const crafty = ['falconer', 'trapper', 'chainer', 'necromancer']; // characters/tactics.png
  const heroes = ['flame', 'ranger', 'paladin', 'assassin']; // 로웬은 portraits에 있다
  const folk = ['osval', 'severin', 'scribe', 'ringer', 'child', 'sigur', 'runner', 'blade', 'elder'];
  const treasures = [
    'boots', 'drum', 'stakes', 'thorns',
    'horn', 'chalice', 'dagger', 'laststand',
    'vengeance', 'banner', 'charm', 'pierce',
    'frost', 'wolf', 'ember', 'skill'
  ];
  const tactics = ['hourglass', 'cloak', 'snare']; // treasures-tactics.png
  const position = (index, columns, rows = columns) => {
    const step = 100 / (columns - 1);
    return `${index % columns * step}% ${Math.floor(index / columns) * 100 / (rows - 1)}%`;
  };

  // 메뉴와 지휘판에 공통으로 사용하는 문장과 기호
  const marks = {
    charge: 'M4 17 17 4l4-1-1 4L7 20M3 13l8 8M5 19l-2 2M4 3l4 1 3 3-3 3-3-3ZM16 13l4 4M13 21l8-8M19 19l2 2',
    crest: 'M12 2 3 5v8l3 5 6 4 6-4 3-5V5ZM12 6l1.6 4 4.4 1-4.4 1.5L12 17l-1.6-4.5L6 11l4.4-1Z',
    gear: 'M10 2h4l.6 3 2 .9L19 4.6l2.6 3.6-2 2.1v3.4l2 2.1-2.6 3.6-2.4-1.3-2 .9-.6 3h-4l-.6-3-2-.9L5 19.4l-2.6-3.6 2-2.1v-3.4l-2-2.1L5 4.6l2.4 1.3 2-.9ZM15.4 12a3.4 3.4 0 1 0-6.8 0 3.4 3.4 0 1 0 6.8 0',
    quill: 'M20 3Q10 4 7 12l-2 7M20 3q0 10-9 12l-4 1M9 12l5-3M4 21h8',
    book: 'M12 6Q7 3 2 4v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15M6 8l3 1m-3 3 3 1m6-4 3-1m-3 5 3-1',
    next: 'M9 5l7 7-7 7',
    close: 'M5 5l14 14M5 19 19 5',
    lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    check: 'M4 12l5 5L20 6',
    crown: 'M4 16 2 6l6 5 4-8 4 8 6-5-2 10ZM5 20h14',
    pause: 'M8 6h1v12H8ZM15 6h1v12h-1Z'
  };
  FT.Icons = {
    mark(id) {
      return `<svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${marks[id]}"/></svg>`;
    },
    img(id, alt = '') {
      const slot = treasures.indexOf(id);
      const label = alt ? `role="img" aria-label="${alt}"` : 'aria-hidden="true"';
      const tactic = tactics.indexOf(id);
      if (tactic >= 0) return `<span class="art tactic" ${label} style="background-position:${tactic * 50}% 0"></span>`;
      if (id === 'beacon') return `<span class="art beacon" ${label}></span>`;
      if (id === 'oath') return `<span class="art oath" ${label}></span>`;
      if (id === 'rebound') return `<span class="art rebound" ${label}></span>`;
      if (slot < 0) return `<span class="art empty" ${label}>×</span>`;
      return `<span class="art" ${label} style="background-position:${position(slot, 4)}"></span>`;
    },
    portrait(id, def) {
      const skin = FT.Sprites.skin(id, def);
      if (skin >= 0) return `<span class="face portrait skin-face" data-skin-id="${def.skin}" aria-hidden="true" style="background-position:${skin % 5 * 25}% ${skin < 5 ? 0 : 100}%"></span>`;
      const n = def ? FT.Sprites.outfit(id, def) : -1;
      if (n >= 0) {
        // 48칸 안에서 얼굴과 양어깨가 보이는 26칸만 확대한다.
        const x = (n % 4 * 384 + 11) * 100 / (1536 - 26);
        const y = (Math.floor(n / 4) * 144 + 2) * 100 / (1440 - 26);
        return `<span class="face portrait job-face" data-outfit="job-${n}" aria-hidden="true" style="background-position:${x}% ${y}%"></span>`;
      }
      const raider = raiders.indexOf(id);
      if (raider >= 0) return `<span class="face portrait raider" aria-hidden="true" style="background-position:${position(raider, 3, 2)}"></span>`;
      if (FT.UNIT_TYPES[id]?.loot) return this.face(id).replace('class="face"', 'class="face porter"'); // 전투용 그림에 초상화처럼 바탕과 테두리를 두른다
      const support = supports.indexOf(id);
      if (support >= 0) return `<span class="face portrait support" aria-hidden="true" style="background-position:${support * 50}% 0"></span>`;
      const craft = crafty.indexOf(id);
      if (craft >= 0) return `<span class="face portrait crafty" aria-hidden="true" style="background-position:${craft * 100 / 3}% 0"></span>`;
      const hero = heroes.indexOf(id);
      if (hero >= 0) return `<span class="face portrait heroes" aria-hidden="true" style="background-position:${hero * 100 / 3}% 0"></span>`;
      const slot = portraits.indexOf(id);
      if (slot < 0) return this.face(id);
      return `<span class="face portrait" aria-hidden="true" style="background-position:${position(slot, 3)}"></span>`;
    },
    // 장면에 서는 사람(FT.Saga.who)의 초상. 전투에 나오지 않는 사람은 faces.png에 있다.
    person(who) {
      if (!who.face) return this.portrait(who.unit, who.def);
      return `<span class="face portrait folk" aria-hidden="true" style="background-position:${folk.indexOf(who.face) * 12.5}% 0"></span>`;
    },
    // 로컬 파일에서도 캔버스의 픽셀을 다시 읽지 않고 첫 칸을 보여 준다.
    face(typeId, def) {
      const skin = FT.Sprites.skin(typeId, def);
      if (skin >= 0) return `<span class="face skin-body" data-skin-id="${def.skin}" aria-hidden="true" style="background-position:${skin * 100 / 9}% 0"></span>`;
      const n = FT.Sprites.outfit(typeId, def);
      if (n >= 0) return `<span class="face job-body" aria-hidden="true" style="background-position:${n % 4 * 800 / 31}% ${Math.floor(n / 4) * 300 / 29}%"></span>`;
      return `<span class="face" aria-hidden="true" style="background-image:url('${FT.Sprites.portrait(typeId)}')"></span>`;
    },
    // 슬롯의 그림(sim/slot.js의 slotSymbol). 업그레이드는 병사의 얼굴에 화살표를 얹는다.
    symbol(s) {
      if (!s) return this.img('blank', '꽝');
      const face = this.face(FT.slotSymbol.type(s));
      return FT.slotSymbol.isUpgrade(s) ? `<span class="up">${face}</span>` : face;
    }
  };
})();
