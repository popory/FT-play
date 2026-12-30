// 시작 부대 4종과 영구 해금. 해금은 고를 수 있는 것을 늘릴 뿐, 능력치를 올리지 않는다.
FT.PARTIES = {
  militia: {
    name: '의용대', desc: '무엇이든 할 수 있는 고른 부대',
    members: [
      { type: 'hero',   name: '로웬', squad: 1, personality: 'cautious' },
      { type: 'heavy',  name: '거트', squad: 1, personality: 'loyal' },
      { type: 'archer', name: '미라', squad: 1, personality: 'cautious' },
      { type: 'sword',  name: '브람', squad: 2, personality: 'brave' },
      { type: 'sword',  name: '테오', squad: 2, personality: 'loyal' },
      { type: 'archer', name: '엘리', squad: 2, personality: 'cautious' }
    ]
  },
  wall: {
    name: '방패 대열', desc: '느리지만 길목을 막고 버티는 부대',
    members: [
      { type: 'hero',   name: '로웬', squad: 1, personality: 'cautious' },
      { type: 'heavy',  name: '거트', squad: 1, personality: 'loyal' },
      { type: 'spear',  name: '이자', squad: 1, personality: 'loyal' },
      { type: 'heavy',  name: '돌프', squad: 2, personality: 'brave' },
      { type: 'spear',  name: '카렌', squad: 2, personality: 'cautious' },
      { type: 'archer', name: '엘리', squad: 2, personality: 'cautious' }
    ]
  },
  hunters: {
    name: '숲의 사냥꾼', desc: '앞줄이 얇은 대신 활이 많은 부대',
    members: [
      { type: 'hero',   name: '로웬', squad: 1, personality: 'cautious' },
      { type: 'sword',  name: '브람', squad: 1, personality: 'loyal' },
      { type: 'archer', name: '미라', squad: 1, personality: 'cautious' },
      { type: 'spear',  name: '카렌', squad: 2, personality: 'loyal' },
      { type: 'archer', name: '엘리', squad: 2, personality: 'cautious' },
      { type: 'archer', name: '실바', squad: 2, personality: 'cautious' }
    ]
  },
  pilgrims: {
    name: '순례단', desc: '성직자와 마법사가 함께하는 부대',
    members: [
      { type: 'hero',   name: '로웬', squad: 1, personality: 'cautious' },
      { type: 'heavy',  name: '거트', squad: 1, personality: 'cautious' },
      { type: 'cleric', name: '루시', squad: 1, personality: 'cautious' },
      { type: 'sword',  name: '테오', squad: 2, personality: 'brave' },
      { type: 'spear',  name: '카렌', squad: 2, personality: 'cautious' },
      { type: 'mage',   name: '오르', squad: 2, personality: 'cautious' }
    ]
  }
};

// stat은 지금까지 쌓인 기록의 이름(core/meta.js), at은 필요한 값이다.
FT.UNLOCKS = [
  { id: 'cleric',    kind: 'unit',  ref: 'cleric',    stat: 'best', at: 3,          need: '3스테이지 돌파' },
  { id: 'mage',      kind: 'unit',  ref: 'mage',      stat: 'best', at: 5,          need: '돌격대장 바르그 격파' },
  { id: 'herbalist', kind: 'unit',  ref: 'herbalist', stat: 'fallen', at: 5,        need: '병사 5명을 잃기' },
  { id: 'bard',      kind: 'unit',  ref: 'bard',      stat: 'slay', at: 1,          need: '적장 처치전 승리' },
  { id: 'warden',    kind: 'unit',  ref: 'warden',    stat: 'defend', at: 3,        need: '방어전 3번 승리' },
  { id: 'trapper',   kind: 'unit',  ref: 'trapper',   stat: 'breakthrough', at: 2,  need: '돌파전 2번 승리' },
  { id: 'chainer',   kind: 'unit',  ref: 'chainer',   stat: 'slay', at: 2,          need: '적장 처치전 2번 승리' },
  { id: 'falconer',  kind: 'unit',  ref: 'falconer',  stat: 'annihilate', at: 4,    need: '적 전멸전 4번 승리' },
  { id: 'necromancer', kind: 'unit', ref: 'necromancer', stat: 'kills', at: 250,    need: '적 250명 쓰러뜨리기' },
  { id: 'wall',      kind: 'party', ref: 'wall',      stat: 'defend', at: 1,        need: '방어전 승리' },
  { id: 'hunters',   kind: 'party', ref: 'hunters',   stat: 'breakthrough', at: 1,  need: '돌파전 승리' },
  { id: 'pilgrims',  kind: 'party', ref: 'pilgrims',  stat: 'best', at: 7,          need: '7스테이지 돌파' },
  { id: 'drum',      kind: 'relic', ref: 'drum',      stat: 'runs', at: 2,          need: '두 판 마치기' },
  { id: 'vengeance', kind: 'relic', ref: 'vengeance', stat: 'fallen', at: 10,       need: '병사 10명을 잃기' },
  { id: 'wolf',      kind: 'relic', ref: 'wolf',      stat: 'slay', at: 3,          need: '적장 처치전 3번 승리' },
  { id: 'thorns',    kind: 'relic', ref: 'thorns',    stat: 'kills', at: 150,       need: '적 150명 쓰러뜨리기' },
  { id: 'ember',     kind: 'relic', ref: 'ember',     stat: 'kills', at: 400,       need: '적 400명 쓰러뜨리기' }
];
FT.UNLOCK_KINDS = { unit: '병과', party: '시작 부대', relic: '유물' };
