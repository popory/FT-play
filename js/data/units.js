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
  // 해금하는 병과. blast는 폭발 반경이다.
  // support가 있으면 싸우는 대신 아군을 돕고(sim/combat/support.js), atk는 그 효과의 크기다.
  mage: {
    name: '마법사', hp: 50, atk: 20, armor: 1, range: 170, speed: 70, interval: 2.6,
    radius: 8, mass: 0.8, weapon: 'staff', ranged: true, blast: 34, shotSpeed: 240, cost: 70
  },
  cleric: {
    name: '성직자', hp: 60, atk: 10, armor: 2, range: 120, speed: 80, interval: 2.2,
    radius: 8, mass: 0.8, weapon: 'censer', ranged: true, support: 'heal', cost: 70
  },
  // spread: 대상 곁의 이 거리 안에 있는 아군도 함께 치유한다.
  herbalist: {
    name: '약초사', hp: 55, atk: 5, armor: 2, range: 110, speed: 82, interval: 2.6,
    radius: 8, mass: 0.8, weapon: 'sprig', ranged: true, support: 'heal', spread: 60, cost: 70
  },
  // range 안의 아군이 songTime초 동안 공격력이 atk%만큼 오른다. 여럿이 불러도 가장 센 노래만 듣는다.
  bard: {
    name: '음유시인', hp: 65, atk: 18, armor: 2, range: 110, speed: 85, interval: 5,
    radius: 8, mass: 0.8, weapon: 'lute', ranged: true, support: 'song', songTime: 6, cost: 70
  },
  // 위험한 아군에게 피해를 atk만큼 대신 받는 보호막을 wardTime초 동안 씌운다.
  warden: {
    name: '수호사', hp: 80, atk: 16, armor: 4, range: 130, speed: 75, interval: 3,
    radius: 9, mass: 1, weapon: 'orb', ranged: true, support: 'ward', wardTime: 6, cost: 70
  },

  // tactic이 있으면 칼과 화살 대신 제 방법으로 싸운다(sim/combat/tactics.js). wind가 false면 맞바람을 타지 않는다.
  // 매가 앞줄을 넘어 고른 적만 할퀸다. 그 적은 markTime초 동안 표적이 되어 아군에게 expose배의 피해를 받고 숲에 숨지 못한다.
  falconer: {
    name: '매사냥꾼', way: '매로 표적 지정', hp: 60, atk: 11, armor: 2, range: 230, speed: 85, interval: 2.6,
    radius: 8, mass: 0.8, weapon: 'falcon', ranged: true, tactic: 'falcon', wind: false, shotSpeed: 320, markTime: 4, expose: 1.2, cost: 70
  },
  // 덫은 놓은 지 arm초 뒤부터 trapTime초까지 남고, 한 사람이 traps개까지 깐다. 밟은 적은 hold초 동안 묶인다.
  trapper: {
    name: '덫꾼', way: '덫으로 묶기', hp: 70, atk: 16, armor: 3, range: 150, speed: 85, interval: 3.2,
    radius: 8, mass: 0.8, weapon: 'trap', ranged: true, tactic: 'trap', wind: false, arm: 0.5, trapTime: 12, traps: 3, hold: 1.4, cost: 60
  },
  // 적을 pull만큼 끌어당긴다. 무거울수록 덜 끌려오고, 끌려온 적은 stagger초 동안 비틀거린다.
  chainer: {
    name: '사슬잡이', way: '적 끌어오기', hp: 110, atk: 13, armor: 6, range: 130, speed: 78, interval: 2.8,
    radius: 10, mass: 1.6, weapon: 'hook', ranged: true, tactic: 'hook', wind: false, pull: 90, stagger: 0.5, cost: 60
  },
  // graveTime초 안에 쓰러진 적을 최대 체력의 spiritHp만큼을 지닌 혼령으로 불러 spiritTime초 동안 부린다. 한 사람이 spirits명까지 거느린다.
  necromancer: {
    name: '강령술사', way: '쓰러진 적 부리기', hp: 50, atk: 13, armor: 1, range: 170, speed: 72, interval: 2.4,
    radius: 8, mass: 0.8, weapon: 'lantern', ranged: true, tactic: 'raise', shot: 'soul', shotSpeed: 260, graveTime: 8, spirits: 2, spiritTime: 10, spiritHp: 0.45, cost: 70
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
    radius: 13, mass: 3, weapon: 'axe', scale: 1.35,
    // 호령(sim/horn.js). from스테이지부터 sight 안에 아군이, radius 안에 부하가 crew명 이상 있으면 windup초 동안 분다.
    // 끝까지 불면 부하들이 time초 동안 사나워지고, 그 사이 최대 체력의 break만큼 다치면 끊겨 stagger초 동안 비틀거린다.
    horn: { from: 3, first: 3, cooldown: 14, windup: 1.6, sight: 200, radius: 150, crew: 3, time: 6, attack: 1.25, speed: 1.2, break: 0.15, stagger: 1.5 }
  },
  raiderSpear: {
    name: '약탈 창병', hp: 86, atk: 9, armor: 2, range: 42, speed: 78, interval: 1.2,
    radius: 9, mass: 1, weapon: 'spear'
  },
  raiderShield: {
    name: '약탈 방패병', hp: 162, atk: 9, armor: 9, range: 24, speed: 58, interval: 1.3,
    radius: 11, mass: 2.2, weapon: 'mace', shield: true
  },
  // 화약통(sim/keg.js). light 안에 아군이 들어오면 불을 붙여 fuse초 뒤에, 그 전에 쓰러지면 drop초 뒤에 터진다. 불붙은 채 쓰러져도 least초는 남는다.
  // radius 안의 아군은 atk, 적은 방어와 상관없이 atk의 share배만큼 다친다. lure: 활을 든 아군이 이만큼(px) 가까운 적처럼 먼저 노린다.
  raiderPowder: {
    name: '약탈 화약꾼', hp: 66, atk: 34, armor: 1, range: 24, speed: 88, interval: 1.4,
    radius: 9, mass: 1, weapon: 'torch', keg: { light: 44, fuse: 1.3, drop: 1, least: 0.6, radius: 64, share: 1.75, knock: 240, lure: 80 }
  },
  // 싸우지 않고 짐을 진 채 전장을 가로질러 달아난다(sim/loot.js). loot는 잡고 이겼을 때 받는 금화다.
  raiderPorter: {
    name: '약탈 짐꾼', hp: 100, atk: 6, armor: 2, range: 24, speed: 58, interval: 1.4,
    radius: 10, mass: 1.6, weapon: 'axe', loot: 40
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
