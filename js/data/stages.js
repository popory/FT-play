// 10스테이지의 구성. 적의 수, 레벨, 비율, 무리 수를 정한다.
// mix는 병과 비율이고, 실제 후보(승리 조건, 맵, 난도, 보상)는 런 시드로 만든다(sim/stage.js).
FT.STAGES = [
  { size: [48, 32], enemies: 12, groups: 3, gap: 17, captains: 1, mix: { raider: 8, raiderArcher: 3 } },
  { size: [48, 32], enemies: 16, groups: 3, gap: 16, captains: 0, mix: { raider: 8, raiderArcher: 3, raiderSpear: 3 } },
  { size: [48, 32], enemies: 21, groups: 3, gap: 17, captains: 1, mix: { raider: 9, raiderArcher: 4, raiderSpear: 4 } },
  { size: [48, 32], enemies: 31, groups: 4, gap: 16, captains: 1, mix: { raider: 9, raiderArcher: 5, raiderSpear: 4, raiderShield: 3 } },
  { size: [54, 36], enemies: 38, groups: 3, gap: 18, boss: 'bossVarg', mix: { raider: 9, raiderArcher: 5, raiderSpear: 4, raiderShield: 3 } },
  { size: [54, 36], enemies: 40, level: 2, groups: 4, gap: 17, captains: 1, mix: { raider: 10, raiderArcher: 6, raiderSpear: 6, raiderShield: 5 } },
  { size: [54, 36], enemies: 43, level: 2, groups: 4, gap: 18, captains: 2, mix: { raider: 11, raiderArcher: 7, raiderSpear: 7, raiderShield: 6 } },
  { size: [54, 36], enemies: 55, level: 2, groups: 5, gap: 17, captains: 2, mix: { raider: 12, raiderArcher: 8, raiderSpear: 8, raiderShield: 7 } },
  { size: [54, 36], enemies: 60, level: 2, groups: 5, gap: 15, captains: 3, mix: { raider: 14, raiderArcher: 9, raiderSpear: 10, raiderShield: 9 } },
  { size: [54, 36], enemies: 58, level: 2, groups: 4, gap: 20, boss: 'bossGordan', mix: { raider: 14, raiderArcher: 9, raiderSpear: 9, raiderShield: 8 } } // 보스가 16명을 더 부른다
];
FT.MAX_ENEMIES = 72;

// 스테이지 후보의 난도. 어려울수록 적과 금화가 늘고, 신병 카드의 인원과 고를 수 있는 보상 수가 오른다.
FT.TIERS = {
  normal: { name: '보통',   enemies: 1,    gold: 1,   picks: 1, recruits: 1 },
  hard:   { name: '어려움', enemies: 1.25, gold: 1.6, picks: 1, recruits: 2 },
  deadly: { name: '위험',   enemies: 1.5,  gold: 2,   picks: 2, recruits: 2 },
  boss:   { name: '보스',   enemies: 1,    gold: 2,   picks: 2, recruits: 2 }
};

// 적 부대의 색깔. mix의 비율에 곱한다. 그 스테이지에 없는 병과가 주력인 부대는 나오지 않는다.
FT.THEMES = {
  mixed:   { name: '혼성 부대', mult: {} },
  axes:    { name: '도끼 부대', main: 'raider', mult: { raider: 2.5 } },
  archers: { name: '궁수 부대', main: 'raiderArcher', mult: { raiderArcher: 2.5 } },
  spears:  { name: '창병 부대', main: 'raiderSpear', mult: { raiderSpear: 3 } },
  shields: { name: '방패 부대', main: 'raiderShield', mult: { raiderShield: 3 } }
};

// 승리 조건에 따른 적 수 배율 [1~3, 4~7, 8~10스테이지]. 어느 조건을 골라도 어려운 정도가 비슷하도록 맞춘 값이다.
// 방어는 쉴 틈 없이 사방에서 오고 돌파는 길에서 지쳐 가므로 뒤로 갈수록 줄인다. 적장 처치는 다 잡지 않아도 끝나므로 늘린다.
FT.GOAL_CROWD = { annihilate: [1, 1, 1], slay: [1, 1.15, 1.15], defend: [1, 0.75, 0.69], breakthrough: [1, 0.78, 0.74] };
FT.enemyCount = (n, goal, tier) => {
  const crowd = FT.STAGES[n - 1].boss ? 1 : FT.GOAL_CROWD[goal][n > 7 ? 2 : n > 3 ? 1 : 0];
  return Math.min(FT.MAX_ENEMIES, Math.round(FT.STAGES[n - 1].enemies * crowd * FT.TIERS[tier].enemies));
};

FT.MAP_KINDS = {
  river:  { name: '강', hint: '다리로만 건널 수 있습니다. 좁은 다리 앞을 막으면 적은 수로도 버팁니다.' },
  canyon: { name: '협곡', hint: '바위 벽 사이의 좁은 틈이 길목입니다.' },
  forest: { name: '숲', hint: '수풀에 들어가면 누구나 느려집니다. 지쳤을 때는 피하세요.' },
  hills:  { name: '구릉', hint: '언덕에 선 궁수는 더 멀리 쏩니다. 먼저 차지하세요.' },
  arena:  { name: '결전지', hint: '넓은 벌판 곳곳에 큰 바위가 서 있습니다.' }
};

FT.RECRUIT_NAMES = [
  '하겐', '리나', '오토', '세라', '발터', '니나', '카일', '에다', '롤프', '유디', '막스', '이다', '베른', '로사', '딘', '헬가',
  '펠릭', '노라', '군터', '마야', '요한', '클라', '빌', '안나', '잭', '도라', '핀', '레나', '휴고', '티나', '모건', '아른',
  '에릭', '소냐', '파울', '리사', '콘라', '메이', '볼프', '유나', '지크', '벨라', '토마', '하나', '루카', '그레타', '닐스', '다리아'
];
