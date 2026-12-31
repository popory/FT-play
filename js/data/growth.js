// 영웅의 훈련은 한 원정 동안만 유지한다. 직업 숙련도와 병사 레벨은 기존 규칙을 따른다.
FT.GROWTH = {
  levels: [0, 100, 250, 400, 600, 800],
  xp: { normal: 100, hard: 125, deadly: 150, boss: 150 },
  cap: 3,
  // cuts는 단련 단계마다 곁의 병사가 덜 받는 피해, first는 전투마다 처음 오는 지원병에 원군 단계마다 더 붙는 인원이다.
  // 초반 전투는 짧아 첫 1점부터 도움이 되어야 하므로, 단련은 1단계에 크게 주고 원군은 첫 소환에 싣는다.
  training: {
    power: { name: '무예', effect: '영웅 공격력', amount: 2, art: 'dagger' },
    vitality: { name: '단련', effect: '최대·현재 체력', amount: 16, cover: { radius: 160, cuts: [0, 0.10, 0.14, 0.18] }, art: 'charm' },
    aid: { name: '원군', effect: '지원병 체류 시간', amount: 5, first: 1, art: 'horn' }
  },
  mastery: {
    power: { window: 4, time: 4, tempo: 1.2, text: '4초 내 연속 처치 시 4초간 공속 +20%' },
    vitality: { threshold: 0.35, shield: 0.2, time: 6, text: '체력 35% 이하 시 6초간 보호막 20% · 전투당 1회' },
    aid: { attack: 3, armor: 2, text: '지원병 공격 +3 · 방어 +2' }
  },
  veteran: {
    battles: 6,
    brave: { name: '돌파', desc: '공격 +3', atk: 3 },
    loyal: { name: '수호', desc: '방어 +3', armor: 3 },
    cautious: { name: '선수', desc: '공격 간격 −10%', interval: 0.9 }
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
