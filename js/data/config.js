// 게임 전체에서 쓰는 조정용 수치. 밸런스는 여기와 units.js, stages.js만 고치면 된다.
window.FT = window.FT || {};

FT.GAME_TITLE = '난전';

FT.CONFIG = {
  step: 1 / 60,        // 로직 고정 시간 간격(초)
  viewHeight: 540,     // 화면에 보이는 월드 높이(px)

  combat: {
    frontArc: 60,        // 정면으로 인정하는 좌우 각도(도). 벗어나면 측면·후면
    flankMult: 1.5,
    surroundCount: 3,    // 근접한 적이 이 수 이상이면 포위
    surroundRadius: 42,
    surroundArmorMult: 0.5,
    variance: 0.1,
    knockback: 70
  },

  fatigue: {
    perAttack: 7,
    perHit: 3,
    safeDist: 120,       // 이 거리 안에 적이 없어야 쉴 수 있다
    tired: 50,
    exhausted: 80,
    tiredAttackMult: 0.75,
    exhaustedMult: 0.5
  },

  // 아군의 휴식. calmTime은 마지막 교전 후 쉬기까지 걸리는 시간(초), hpCap은 회복 상한이다.
  rest: {
    field: { calmTime: 3, fatigue: 8, hpPerSec: 0.015, hpCap: 0.5 }, // 전열에서 잠깐 숨을 돌릴 때
    rear:  { calmTime: 1, fatigue: 28, hpPerSec: 0.08, hpCap: 0.8 }, // 후퇴해서 쉴 때. 차이가 커야 교대할 이유가 생긴다
    moving: 2.5   // 적과 떨어져 이동하는 동안의 초당 피로 회복
  },

  // 기세: 지쳤던 병사가 후퇴해서 다 쉬고 돌아오면, 첫 공격부터 잠시 강해진다.
  // 교대가 이득이 되는 핵심 규칙이다. earnAt까지 지쳐 본 적이 있어야 얻으므로 명령만 반복해서는 쌓이지 않는다.
  rally: { earnAt: 40, returnBelow: 20, time: 8, attackMult: 1.4, speedMult: 1.25 },

  // 부대 평균 피로가 tired 이상이면 교대를 권하고, ready 이하이면 회복된 것으로 표시한다.
  squad: { tired: 45, ready: 15 },

  terrain: {
    forestSpeed: 0.6,     // 수풀에서의 이동 속도 배율
    forestPathCost: 1.7,  // 길을 찾을 때 수풀을 이만큼 멀게 여긴다
    hillRange: 1.25       // 언덕에 선 원거리 병사의 사거리 배율
  },

  goals: {
    defend: { time: 90, radius: 120, captureTime: 10 },  // 군기 주변을 적만 차지한 시간이 captureTime에 이르면 패배
    breakthrough: { radius: 90, share: 0.5 }             // 영웅과 함께 살아 있는 아군의 이 비율이 도착해야 한다
  },

  // 스테이지가 끝난 뒤의 회복, 정비, 금화와 부대 인원 한도
  run: {
    heal: 0.3, rest: 50, maxParty: 20,
    campHeal: 0.5,                       // 정비에서 휴식을 고르면 체력을 이만큼 더 회복하고 피로가 0이 된다
    startGold: 40, gold: 34, goldPerStage: 4,
    priceByLevel: [1, 1.6, 2.4],         // 용병 레벨에 따른 몸값 배율
    noRoomGold: 30                       // 자리가 없어 받지 못한 신병 한 명당 금화
  },

  // 용병 슬롯. 같은 얼굴이 나온 수만큼 그 병사가 온다(sim/slot.js).
  slot: {
    two: 0.36, three: 0.1,             // 같은 얼굴이 둘, 셋 나올 확률
    jackpotLevel: 1,                   // 셋이 맞으면 레벨이 이만큼 더 높다
    stops: [0.5, 0.85, 1.2], tease: 0.7, // 릴이 차례로 멈추는 시각(초), 둘이 맞았을 때 마지막 릴이 더 도는 시간
    summon: { first: 5, step: 3, stay: 25 }, // 전투 소환에 필요한 처치 수, 부를 때마다 늘어나는 수, 지원병이 싸우는 시간(초)
    pull: { cost: 50, perStage: 5, step: 20 } // 정비에서 뽑는 값, 스테이지마다 오르는 값, 같은 정비에서 뽑을 때마다 오르는 값(금화)
  },

  // 훈련으로 오르는 레벨. 레벨마다 기본 수치의 이 비율(방어는 이 값)만큼 오른다.
  level: { max: 3, hp: 0.25, atk: 0.15, armor: 1 },

  personality: {
    brave:    { name: '용맹', retreatAt: 0.10, returnAt: 0.25 },
    cautious: { name: '신중', retreatAt: 0.40, returnAt: 0.50 },
    loyal:    { name: '충직', retreatAt: 0.25, returnAt: 0.40 }
  },
  brashChancePerSec: 0.07,   // 용맹한 병사가 명령을 넘어 뛰쳐나갈 확률
  brashTime: 2.5,

  ai: {
    crowdLimit: 3,        // 이만큼 이미 노리는 적은 우선순위를 낮춘다
    crowdPenalty: 120,
    fleePenalty: 160,     // 물러나는 상대보다 앞을 막은 상대를 먼저 노린다
    retreatDist: 190,     // 후퇴할 때 벌리려는 거리
    gatherRadius: 150,    // 집결 중 조작 캐릭터 주변 교전 범위
    gatherLeash: 190,
    alarmRadius: 330,     // 싸움이 벌어진 곳에서 이 거리 안의 적 무리는 함께 달려든다
    flagSight: 260,       // 방어전에서 적이 군기로 가다가 아군에게 달려드는 거리
    autoCounterDelay: 0.6 // 조작 캐릭터가 입력 없이 이만큼 지나면 자동 반격
  }
};

FT.ORDERS = {
  charge:  { key: '1', name: '돌격', hint: '적을 찾아 싸움' },
  gather:  { key: '2', name: '집결', hint: '내 주변으로' },
  hold:    { key: '3', name: '사수', hint: '제자리 지킴' },
  retreat: { key: '4', name: '후퇴', hint: '물러나 휴식' }
};

FT.STATE_NAMES = { follow: '추종', engage: '교전', retreat: '후퇴', rest: '휴식' };
