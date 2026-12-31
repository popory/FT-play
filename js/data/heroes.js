// 조작 캐릭터(영웅). 원정마다 한 명을 골라 이끈다. 로웬의 수치는 units.js의 hero에 있고 나머지는 여기서 정한다.
// 새 영웅은 UNIT_TYPES와 HEROES에 같은 id로 더하고, assets/characters/<id>.png와 js/story/<id>.js를 만든다.
(function () {
  const T = FT.UNIT_TYPES, { roll } = T.hero;
  // 스킬의 반경, 재사용, 피로, 환급은 영웅마다 같다. 그래서 스킬 강화 6종을 누구나 똑같이 쓴다.
  const skill = own => ({ cooldown: 9, radius: 72, fatigue: 12, refund: 1, ...own });

  Object.assign(T, {
    // aim: 이 거리 안에서 적이 가장 많이 모인 곳에 쓴다. 닿는 적이 없으면 쓰지 않는다.
    flame: {
      name: '화염술사', hp: 115, atk: 15, armor: 3, range: 165, speed: 92, interval: 1.6,
      radius: 9, mass: 1.1, weapon: 'staff', ranged: true, blast: 32, shotSpeed: 260, roll,
      skill: skill({ name: '유성 낙하', aim: 210, mult: 2.2, knockback: 220 })
    },
    // chill: 맞은 적이 이 시간(초) 동안 느려진다. 사거리가 더 길면 부대보다 앞에서 싸움을 걸어 혼자 맞게 된다.
    ranger: {
      name: '레인저', hp: 175, atk: 14, armor: 4, range: 165, speed: 108, interval: 0.85,
      radius: 9, mass: 1.1, weapon: 'bow', ranged: true, pierce: 2, roll,
      skill: skill({ name: '화살비', aim: 230, mult: 1.5, knockback: 90, chill: 2.5 })
    },
    // bless: 반경 안의 아군이 최대 체력의 이 비율만큼 회복한다.
    paladin: {
      name: '성기사', hp: 260, atk: 15, armor: 13, range: 26, speed: 82, interval: 0.95,
      radius: 11, mass: 2, weapon: 'mace', shield: true, cleave: { arc: 110, max: 2, share: 0.6 }, roll,
      skill: skill({ name: '빛의 세례', mult: 1.2, knockback: 260, bless: 0.14 })
    },
    // backstab: 측면과 후면을 때리면 원래의 배율에 이만큼 더 곱한다. blink: 고른 적의 등 뒤로 옮겨 가 그 자리에서 스킬을 쓴다.
    // shotInterval: 원거리 직업 무기를 들었을 때의 공격 간격. 붙어서 찌르는 속도가 먼 거리로 옮겨 가지 않게 한다.
    // 구르기도 남보다 자주 쓴다. nerve: 맡겨 두었을 때 체력이 이 비율 아래면 뛰어들지 않는다.
    assassin: {
      name: '암살자', hp: 220, atk: 17, armor: 8, range: 24, speed: 118, interval: 0.42,
      radius: 9, mass: 1, weapon: 'dagger', backstab: 1.4, shotInterval: 1.05, roll: { ...roll, cooldown: 1.6 },
      skill: skill({ name: '그림자 베기', aim: 200, mult: 2, knockback: 60, blink: true, nerve: 0.65 })
    }
  });

  // name은 부대에서 부르는 이름, job은 직업, role은 싸우는 방식을 나타내는 한마디다.
  // skills는 강화 이름과 설명 중 그 영웅에게 맞지 않는 것만 바꿔 쓴다. 나머지는 FT.SKILLS를 따른다.
  FT.HEROES = {
    hero: {
      name: '로웬', job: '기사', role: '앞장서는 검',
      desc: '검으로 앞의 적 셋을 함께 벤다. 공격과 방어가 고르다.',
      skill: '주변의 적을 모두 베고 밀쳐 낸다.'
    },
    flame: {
      name: '이졸데', job: '화염술사', role: '먼 곳의 불',
      desc: '불덩이가 터져 뭉친 적을 함께 태운다. 몸이 약하다.',
      skill: '적이 가장 많이 모인 곳에 별을 떨어뜨린다.',
      skills: {
        wide: { name: '커다란 별' }, leech: { name: '불꽃의 숨' },
        twice: { name: '쌍둥이 별', desc: '회전베기 직후 같은 자리에 하나 더 떨어져 70%의 피해를 줍니다.' }
      }
    },
    ranger: {
      name: '시그룬', job: '레인저', role: '쉬지 않는 활',
      desc: '빠르게 쏘고 화살이 적 하나를 뚫는다. 발이 빠르다.',
      skill: '멀리 모인 적에게 화살을 퍼붓고 느리게 만든다.',
      skills: {
        wide: { name: '넓은 비구름' }, leech: { name: '사냥꾼의 몫' },
        twice: { name: '이어지는 비', desc: '회전베기 직후 같은 자리에 한 번 더 쏟아져 70%의 피해를 줍니다.' }
      }
    },
    paladin: {
      name: '마르타', job: '성기사', role: '물러서지 않는 빛',
      desc: '가장 튼튼하고 앞의 적 둘을 함께 친다. 발이 느리다.',
      skill: '주변의 적을 치고 아군의 체력을 14% 회복시킨다.',
      skills: {
        wide: { name: '넓은 빛' }, leech: { name: '되돌아오는 빛' },
        twice: { name: '두 번째 기도', desc: '회전베기 직후 빛이 한 번 더 터져 70%의 피해를 줍니다. 치유는 처음에만 일어납니다.' }
      }
    },
    assassin: {
      name: '녹스', job: '암살자', role: '등 뒤의 칼날',
      desc: '매우 빠르게 찌른다. 옆이나 뒤를 치면 더 아프다.',
      skill: '멀리 있는 적의 등 뒤로 뛰어들어 주변을 벤다.',
      skills: {
        wide: { name: '긴 그림자' }, leech: { name: '피의 그림자' },
        twice: { name: '두 겹의 그림자', desc: '회전베기 직후 제자리에서 한 번 더 베어 70%의 피해를 줍니다.' }
      }
    }
  };

  FT.isHero = type => Object.hasOwn(FT.HEROES, type);
  // 로웬의 스킬 이름으로 쓴 문장을 다른 영웅의 것으로 바꾼다. 스킬 이름은 모두 받침 없이 끝나므로 조사가 그대로 맞는다.
  // 날붙이를 쓰지 않는 영웅의 '베기'는 '공격'이라고 쓴다.
  FT.heroText = (text, id, armed = false) => {
    const own = text.replaceAll('회전베기', armed ? '고유기' : T[id].skill.name).replaceAll('로웬', FT.HEROES[id].name);
    return ['sword', 'dagger'].includes(T[id].weapon) ? own : own.replace(/(추가|다음|두 번째) 베기/g, '$1 공격');
  };
  FT.skillCard = (id, hero, armed = false) => {
    if (armed && id === 'twice') return { name: '연속 발동', desc: '고유기가 한 번 더 적중해 70%의 위력으로 공격합니다. 직업 효과는 첫 타격에만 적용됩니다.' };
    const s = { ...FT.SKILLS[id], ...(FT.HEROES[hero].skills || {})[id] };
    return { name: s.name, desc: FT.heroText(s.desc, hero, armed) };
  };
})();
