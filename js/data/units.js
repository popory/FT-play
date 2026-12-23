// 병과 수치. 사거리 px(중심 간 거리), 이동 px/초, 간격 초. cost는 용병 몸값(금화)이다.
FT.UNIT_TYPES = {
  hero: {
    name: '영웅', hp: 220, atk: 18, armor: 8, range: 28, speed: 100, interval: 0.65,
    radius: 10, mass: 1.4, weapon: 'sword',
    // 한 번 휘둘러 앞쪽 arc도 안의 적을 max명까지 벤다. 둘째 적부터는 share만큼의 피해를 준다.
    cleave: { arc: 130, max: 3, share: 0.6 },
    // 구르는 동안에는 맞지 않는다. 공격을 피해 내면 window초 안의 다음 베기가 counter배가 된다. 재사용까지 buffer초 남았으면 미리 눌러 둘 수 있다.
    roll: { name: '구르기', dist: 105, time: 0.28, cooldown: 2.2, fatigue: 6, counter: 2, window: 2.5, buffer: 0.2 },
    // refund: 영웅이 적을 쓰러뜨릴 때마다 줄어드는 재사용 시간(초)
    skill: { name: '회전베기', cooldown: 9, radius: 72, mult: 1.8, knockback: 260, fatigue: 12, refund: 1 }
  },
  sword: {
    name: '검사', hp: 100, atk: 14, armor: 6, range: 24, speed: 90, interval: 0.8,
    radius: 9, mass: 1, weapon: 'sword', cost: 40
  },
  heavy: {
    name: '중장병', hp: 160, atk: 12, armor: 12, range: 24, speed: 60, interval: 1.2,
    radius: 11, mass: 2.2, weapon: 'mace', shield: true, cost: 50
  },
  archer: {
    name: '궁수', hp: 60, atk: 10, armor: 2, range: 200, speed: 85, interval: 1.4,
    radius: 8, mass: 0.8, weapon: 'bow', ranged: true, cost: 40
  },

  spear: {
    name: '창병', hp: 90, atk: 13, armor: 5, range: 44, speed: 80, interval: 1.0,
    radius: 9, mass: 1, weapon: 'spear', cost: 40
  },
  // 해금하는 병과. blast는 폭발 반경, heal이 있으면 atk만큼 아군을 치료한다.
  mage: {
    name: '마법사', hp: 50, atk: 20, armor: 1, range: 170, speed: 70, interval: 2.6,
    radius: 8, mass: 0.8, weapon: 'staff', ranged: true, blast: 34, shotSpeed: 240, cost: 70
  },
  cleric: {
    name: '성직자', hp: 60, atk: 10, armor: 2, range: 120, speed: 80, interval: 2.2,
    radius: 8, mass: 0.8, weapon: 'censer', ranged: true, heal: true, cost: 70
  },

  // 적은 같은 체계에 수치만 낮춘다.
  raider: {
    name: '약탈병', hp: 108, atk: 9, armor: 3, range: 24, speed: 82, interval: 1.0,
    radius: 9, mass: 1, weapon: 'axe'
  },
  raiderArcher: {
    name: '약탈 궁수', hp: 56, atk: 8, armor: 1, range: 180, speed: 78, interval: 1.7,
    radius: 8, mass: 0.8, weapon: 'bow', ranged: true
  },
  captain: {
    name: '약탈대장', hp: 455, atk: 20, armor: 10, range: 30, speed: 72, interval: 1.2,
    radius: 13, mass: 3, weapon: 'axe', scale: 1.35
  },
  raiderSpear: {
    name: '약탈 창병', hp: 86, atk: 9, armor: 2, range: 42, speed: 78, interval: 1.2,
    radius: 9, mass: 1, weapon: 'spear'
  },
  raiderShield: {
    name: '약탈 방패병', hp: 162, atk: 9, armor: 9, range: 24, speed: 58, interval: 1.3,
    radius: 11, mass: 2.2, weapon: 'mace', shield: true
  },

  // 보스. stamina는 피로가 쌓이는 배율, moves는 예고 후에 쓰는 큰 기술이다(sim/boss.js).
  bossVarg: {
    name: '돌격대장 바르그', hp: 1135, atk: 20, armor: 12, range: 34, speed: 78, interval: 1.2,
    radius: 15, mass: 6, weapon: 'mace', scale: 1.8, boss: true, stamina: 0.35,
    tip: '붉은 띠가 보이면 옆으로 비키세요. 돌진하다 바위나 나무에 부딪히면 기절해서 방어력이 사라집니다.',
    moves: { charge: { first: 4, cooldown: 7, windup: 0.9, min: 70, max: 330, len: 340, width: 40, speed: 460, mult: 1.5, knock: 420, stun: 2.4 },
      hammer: { shape: 'hammer', hp: 0.65, first: 5, cooldown: 10, windup: 1.2, radius: 60, mult: 1.05, knock: 210, hint: '추적 망치 · 표시된 원을 벗어나세요' },
      lanes: { shape: 'lanes', hp: 0.35, first: 6, cooldown: 12, windup: 1.4, mult: 1.1, knock: 280, hint: '쌍갈래 충격파 · 두 줄 사이가 안전합니다' }
    }
  },
  bossGordan: {
    name: '약탈왕 고르단', hp: 1620, atk: 24, armor: 14, range: 38, speed: 70, interval: 1.15,
    radius: 15, mass: 8, weapon: 'axe', scale: 2, boss: true, stamina: 0.3,
    tip: '붉은 원이 보이면 후퇴로 병사를 빼세요. 체력이 70%와 35%일 때 부하를 부르고, 35%부터는 더 빨라집니다.',
    moves: { slam: { first: 3, cooldown: 8, windup: 1.1, radius: 105, near: 2, mult: 1.4, knock: 380, fatigue: 15 },
      barrage: { shape: 'barrage', hp: 0.7, first: 6, cooldown: 12, windup: 1.6, radius: 50, mult: 0.95, knock: 160, hint: '화염 포격 · 붉은 원에서 흩어지세요' },
      cross: { shape: 'cross', hp: 0.35, first: 7, cooldown: 13, windup: 1.45, mult: 1.2, knock: 230, hint: '십자 파열 · 붉은 선 사이로 이동하세요' }
    },
    summons: [
      { at: 0.7, units: { raider: 6, raiderArcher: 2 } },
      { at: 0.35, units: { raider: 5, raiderSpear: 3 } }
    ],
    enrage: { at: 0.35, mult: 1.3 }
  }
};
