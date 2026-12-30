// 영웅의 훈련은 한 원정 동안만 유지한다. 직업 숙련도와 병사 레벨은 기존 규칙을 따른다.
FT.GROWTH = {
  levels: [0, 100, 250, 430, 650, 900],
  xp: { normal: 100, hard: 125, deadly: 150, boss: 150 },
  cap: 3,
  training: {
    power: { name: '무예', effect: '영웅 공격력', amount: 2, art: 'dagger' },
    vitality: { name: '단련', effect: '최대·현재 체력', amount: 16, art: 'charm' },
    aid: { name: '원군', effect: '지원병 체류 시간', amount: 2, art: 'horn' }
  },
  marshalStay: 8,
  // 명성은 이미 기록하는 전장 승리와 완주 실적에서 얻는다. 전투 능력에는 영향을 주지 않는다.
  completion: 5,
  titles: [
    { at: 0, name: '신생 용병단' },
    { at: 5, name: '정규 용병단' },
    { at: 15, name: '노련한 용병단' },
    { at: 35, name: '왕실 공인 용병단' },
    { at: 70, name: '전설의 용병단' }
  ]
};
