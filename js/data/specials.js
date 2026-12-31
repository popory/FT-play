// 스페셜은 현재 조작하는 정규 대원이 쓰고 다음 사용 시각은 전 부대가 공유한다. 효과 시간은 초, 거리는 전장 픽셀이다.
FT.SPECIAL_RULE = { cooldown: 18, duration: 1.05 };

// range는 첫 목표의 사거리, radius는 원의 반경 또는 검기와 화살의 반폭이다. power는 현재 공격력에 곱한다.
// 부대가 함께 쓰는 한 번이라 기본 기술에 얹히는 덤으로 맞췄다. dev/bots.js의 봇은 V를 쓰지 않으므로 위력을 바꾸면 쓰는 경우의 완주율을 따로 잰다.
FT.SPECIALS = {
  hero: { name: '천공단절', desc: '가장 많은 적을 가르는 대검기로 전열을 밀어낸다.',
    shape: 'line', range: 148, radius: 38, power: 1.7, push: 210 },
  flame: { name: '태양폭발', desc: '적이 밀집한 곳을 폭발시킨다. 중심부의 적은 더 큰 피해를 입는다.',
    shape: 'burst', range: 245, radius: 90, power: 1.2, core: 38, innerPower: 1.9 },
  ranger: { name: '빙하일제', desc: '적 여섯 명에게 얼음 화살을 쏴 4초간 느려지게 한다.',
    shape: 'volley', range: 255, radius: 22, power: 1.4, count: 6, chill: 4 },
  paladin: { name: '서광성역', desc: '주변 아군의 체력을 9% 회복하고 6초간 보호막을 씌운다.',
    shape: 'support', radius: 144, heal: 0.09, shield: 9, duration: 6 },
  assassin: { name: '칠흑연참', desc: '최대 네 적을 잇달아 벤다. 체력이 40% 이하인 적에게 더 강하다.',
    shape: 'chain', range: 175, radius: 28, jump: 104, count: 4, power: 1.2, threshold: 0.4, finishPower: 2.2 },

  sword: { name: '쌍월참', desc: '주변 적을 초승달 모양으로 두 번 벤다.',
    shape: 'ring', radius: 78, power: 0.85, hits: 2 },
  heavy: { name: '철산붕괴', desc: '지면을 내려쳐 주변 적을 1.6초간 기절시킨다. 보스는 피해만 받는다.',
    shape: 'ring', radius: 84, power: 1.4, stun: 1.6 },
  archer: { name: '별빛관통', desc: '일렬로 선 적을 한 발의 빛 화살로 관통한다.',
    shape: 'line', range: 280, radius: 14, power: 2.4 },
  spear: { name: '용아돌파', desc: '전방의 적을 꿰뚫고 멀리 밀어낸다.',
    shape: 'line', range: 128, radius: 21, power: 1.6, push: 460 },
  mage: { name: '뇌광사슬', desc: '번개가 가까운 적을 따라 최대 다섯 명에게 튄다.',
    shape: 'chain', range: 210, radius: 23, jump: 102, count: 5, power: 1.2 },
  cleric: { name: '생명의별', desc: '남은 체력 비율이 가장 낮은 아군 한 명을 집중 치유한다.',
    shape: 'support', range: 210, radius: 32, power: 3.8 },
  herbalist: { name: '연화향기', desc: '도움이 필요한 아군이 모인 곳을 치유하고 피로를 36 줄인다.',
    shape: 'support', range: 175, radius: 85, power: 2, rest: 36 },
  bard: { name: '승전가', desc: '주변 동료들에게 7초간 기세를 부여한다.',
    shape: 'support', radius: 154, duration: 7 },
  warden: { name: '수정보루', desc: '체력이 낮은 아군부터 최대 네 명에게 9초간 보호막을 씌운다.',
    shape: 'support', radius: 155, count: 4, power: 1, duration: 9 },
  falconer: { name: '창공낙인', desc: '적 네 명을 할퀴고 7초간 더 큰 피해를 받는 표적을 남긴다.',
    shape: 'volley', range: 260, radius: 26, count: 4, power: 1.2, duration: 7 },
  trapper: { name: '가시감옥', desc: '가시덩굴로 모인 적을 2.4초간 묶는다. 보스는 피해만 받는다.',
    shape: 'burst', range: 185, radius: 74, power: 1, stun: 2.4 },
  chainer: { name: '철쇄회수', desc: '사슬로 최대 세 명을 끌어당겨 비틀거리게 한다. 보스는 피해만 받는다.',
    shape: 'volley', range: 185, radius: 20, count: 3, power: 1.2, pull: 130, decay: 9.2, stun: 0.85 },
  necromancer: { name: '혼백수확', desc: '적 무리의 생기를 빼앗아 실제로 깎은 체력의 30%를 흡수한다.',
    shape: 'burst', range: 205, radius: 72, power: 1.4, drain: 0.3 }
};
