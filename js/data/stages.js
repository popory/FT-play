// 10스테이지의 구성. 적의 수, 레벨, 비율, 무리 수를 정한다.
// mix는 병과 비율이고, 실제 후보(승리 조건, 맵, 난도, 보상)는 런 시드로 만든다(sim/stage.js).
// extra는 전체 인원을 그대로 두고 약탈병 대신 넣는 병과의 수다. 원정을 시작할 때의 목록(pool.foes)에 있는 병과만 나온다.
FT.STAGES = [
  { size: [48, 32], enemies: 12, groups: 3, gap: 17, captains: 1, mix: { raider: 8, raiderArcher: 3 } },
  { size: [48, 32], enemies: 16, groups: 3, gap: 16, captains: 0, mix: { raider: 8, raiderArcher: 3, raiderSpear: 3 } },
  { size: [48, 32], enemies: 21, groups: 3, gap: 17, captains: 1, mix: { raider: 9, raiderArcher: 4, raiderSpear: 4 } },
  { size: [48, 32], enemies: 31, groups: 4, gap: 16, captains: 1, extra: { raiderPowder: 2 }, mix: { raider: 9, raiderArcher: 5, raiderSpear: 4, raiderShield: 3 } },
  { size: [54, 36], enemies: 38, groups: 3, gap: 18, boss: 'bossVarg', mix: { raider: 9, raiderArcher: 5, raiderSpear: 4, raiderShield: 3 } },
  { size: [54, 36], enemies: 40, level: 2, groups: 4, gap: 17, captains: 1, extra: { raiderPowder: 3 }, mix: { raider: 10, raiderArcher: 6, raiderSpear: 6, raiderShield: 5 } },
  { size: [54, 36], enemies: 43, level: 2, groups: 4, gap: 18, captains: 2, extra: { raiderPowder: 3 }, mix: { raider: 11, raiderArcher: 7, raiderSpear: 7, raiderShield: 6 } },
  { size: [54, 36], enemies: 55, level: 2, groups: 5, gap: 17, captains: 2, extra: { raiderPowder: 4 }, mix: { raider: 12, raiderArcher: 8, raiderSpear: 8, raiderShield: 7 } },
  { size: [54, 36], enemies: 60, level: 2, groups: 5, gap: 15, captains: 3, extra: { raiderPowder: 4 }, mix: { raider: 14, raiderArcher: 9, raiderSpear: 10, raiderShield: 9 } },
  { size: [54, 36], enemies: 58, level: 2, groups: 4, gap: 20, boss: 'bossGordan', mix: { raider: 14, raiderArcher: 9, raiderSpear: 9, raiderShield: 8 } } // 보스가 16명을 더 부른다
];
FT.MAX_ENEMIES = 72;
// extra로 나올 수 있는 병과. 이 목록이 없던 때의 원정에는 나오지 않는다.
FT.EXTRA_FOES = ['raiderPowder', 'raiderPorter'];

// 스테이지 후보의 난도. 어려울수록 적과 금화가 늘고, 신병 카드의 인원과 고를 수 있는 보상 수가 오른다.
// perils는 붙는 악조건이다. any는 아무거나 하나, fight와 after는 그 때(when)의 것 하나.
FT.TIERS = {
  normal: { name: '보통',   enemies: 1,    gold: 1,   picks: 1, recruits: 1, perils: [] },
  hard:   { name: '어려움', enemies: 1.2,  gold: 1.6, picks: 1, recruits: 2, perils: ['any'] },
  deadly: { name: '위험',   enemies: 1.45, gold: 2,   picks: 2, recruits: 2, perils: ['fight', 'after'] },
  boss:   { name: '보스',   enemies: 1,    gold: 2,   picks: 2, recruits: 2, perils: [] }
};

// 악조건: 어려운 곳을 고른 대가. 부대의 상태에 따라 무엇이 아픈지가 달라져야 고르는 재미가 있다.
// when: fight(싸우는 동안) | after(이긴 뒤), except: 뜻이 없어서 붙지 않는 승리 조건
// range는 아군 원거리 공격의 사거리 배율, tire는 아군의 피로가 쌓이는 배율이다(sim/perils.js).
// sight는 안개 속에서 아군이 보는 거리, high는 언덕과 차지한 거점에서 보는 거리(px), linger는 한번 드러난 적이 더 보이는 시간(초), ambush는 드러난 적의 첫 타격이 강한 시간(초)이다(sim/fog.js).
FT.PERILS = {
  ambush: { name: '매복',   when: 'fight', loss: 0.25, desc: '모두 체력의 1/4을 잃고 시작' },
  elite:  { name: '정예병', when: 'fight', captains: 1, desc: '약탈대장이 1명 더 있음' },
  rush:   { name: '총공세', when: 'fight', pace: 0.8, except: ['breakthrough'], desc: '적이 쉴 틈 없이 몰려옴' },
  cutoff: { name: '고립',   when: 'fight', desc: '소환 슬롯을 쓸 수 없음' },
  wind:   { name: '맞바람', when: 'fight', range: 0.7, desc: '아군의 활과 마법 사거리가 30% 짧아짐' },
  heat:   { name: '폭염',   when: 'fight', tire: 1.3, desc: '아군의 피로가 30% 빨리 쌓임' },
  fog:    { name: '안개',   when: 'fight', sight: 120, high: 250, linger: 1.5, ambush: 1.25, desc: '적이 가까이 와야 보이고, 갓 나타난 적의 첫 타격이 강함' },
  wounds: { name: '험로',   when: 'after', night: 0.5, desc: '이겨도 회복 없음, 휴식은 절반' },
  barren: { name: '폐허',   when: 'after', desc: '다음 정비에 용병이 없음' }
};
// 악조건의 목록을 저장하지 않던 때의 원정에 나오는 것들. 하던 원정의 후보가 바뀌지 않게 하는 값이므로 늘리지 않는다.
FT.FIRST_PERILS = ['ambush', 'elite', 'rush', 'cutoff', 'wounds', 'barren'];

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
  river:  { name: '강', hint: '다리를 2초간 단독 점령하면 주변에서 피해 15% 감소. 그 곁에서 사수하면 근접병이 다리 위의 적을 강물에 빠뜨립니다. 전군 돌격 시 2군은 가까운 다른 다리로 우회합니다.' },
  canyon: { name: '협곡', hint: '낙석은 기절과 피로를 주고 길을 막으니 주황색 원을 피하세요. 벼랑목을 적보다 많이 차지하면 낙석이 적 무리에 떨어집니다.' },
  forest: { name: '숲', hint: '수풀에서는 느려지지만 적과 거리를 두면 숨습니다. 매복 첫 타격은 30% 강합니다. 사냥터를 2초간 단독 점령하면 둘레에 적을 묶는 덫이 깔립니다.' },
  hills:  { name: '구릉', hint: '언덕은 사거리가 길어집니다. 고지를 2초간 단독 점령하면 주변 공격력 12% 증가. 고지에서 돌격하면 충분히 달린 근접병이 첫 적을 넘어뜨립니다.' },
  arena:  { name: '결전지', hint: '보스의 체력이 줄면 새 공격이 열리니 붉은 예고를 살피세요. 쇠뇌를 2초간 단독 점령하고 원 안을 14초간 지키면 보스의 큰 기술을 쏘아 끊습니다.' }
};

FT.RECRUIT_NAMES = [
  '하겐', '리나', '오토', '세라', '발터', '니나', '카일', '에다', '롤프', '유디', '막스', '이다', '베른', '로사', '딘', '헬가',
  '펠릭', '노라', '군터', '마야', '요한', '클라', '빌', '안나', '잭', '도라', '핀', '레나', '휴고', '티나', '모건', '아른',
  '에릭', '소냐', '파울', '리사', '콘라', '메이', '볼프', '유나', '지크', '벨라', '토마', '하나', '루카', '그레타', '닐스', '다리아'
];
