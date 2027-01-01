// 게임 전체에서 쓰는 조정용 수치. 밸런스는 여기와 units.js, stages.js만 고치면 된다.
window.FT = window.FT || {};

FT.GAME_TITLE = '하르벤의 종';

FT.CONFIG = {
  step: 1 / 60,        // 로직 고정 시간 간격(초)
  viewHeight: 540,     // 화면에 보이는 월드 높이(px)

  // 배속(main/speed.js). max는 가장 빠른 배속, budget은 한 프레임에서 배속 계산에 쓸 시간(1/1000초)이다.
  // 느린 기기에서는 budget을 넘긴 만큼을 버려, 화면이 끊기는 대신 배속이 낮아진다.
  speed: { max: 5, budget: 12 },

  // 전장 표시 전용. 전투나 저장 기록에는 영향을 주지 않는다.
  // wounded: 아군의 체력 막대를 보이기 시작하는 체력 비율. struck: 맞은 적의 체력 막대가 남아 있는 시간(전투 초). 고르는 규칙은 ui/renderer/focus.js에 있다.
  cues: { combine: 0.3, damage: 0.75, command: 0.85, critical: 0.2, urgent: 0.32, wounded: 0.5, struck: 1 },

  // 병사를 조작하는 동안 영웅의 위급을 알리는 때. 영웅의 체력이 hp 비율 이하이고 fight초 안에 싸웠으면 알리고, 글은 again초에 한 번만 띄운다.
  heroAlarm: { hp: 0.4, fight: 3, again: 12 },

  jobArt: { duration: 0.58, entrance: 1.1 },

  // 전투 잔광의 길이(초)와 강조 구간 비율, 도트 원화 수, 동시 타격 수와 간격(px)
  flare: { skill: 0.64, slash: 0.24, thrust: 0.21, hit: 0.24, dodge: 0.39, counter: 0.48, finish: 0.94,
    focus: 0.86, glint: 0.5, frames: 18, maxHits: 5, spacing: 28, speedLimit: 1.5,
    empowered: 0.82, boss: 0.52, echoBurst: 0.27, finishHold: 0.105, finishRate: 0.21,
    zoom: { skill: 0.13, empowered: 0.19, counter: 0.07, finish: 0.26, narrow: 0.58 } },

  // 전장 위 한 줄 알림(ui/hud/toast.js). 보이는 시간은 base + 글자 수 × letter초이며 min과 max 사이다.
  // seen: 이만큼(비율) 보였으면 다시 보여 주지 않는다. news: 증원 같은 소식이 기다리는 시간(전투 초). urgent: 이보다 빨리 끝나는 말은 먼저 보인다.
  // grace: 경고가 끝난 뒤 글이 사라지는 여유 시간. gap: 가운데의 큰 글씨 아래로 비켜설 때 띄우는 거리(px). card: 양옆 정보창 사이가 이만큼(px) 넓으면 보스 소개판을 그 사이에 둔다. twoLines: 소개판 아래에 두 줄 경고를 위해 남겨 둘 높이(px).
  notice: { base: 0.5, letter: 0.06, min: 1.1, max: 2.8, seen: 0.6, news: 8, urgent: 4, grace: 0.35, gap: 6, card: 300, twoLines: 44 },

  // 터치 조작. 앞의 두 줄은 누르는 방법(main/touch.js, 거리는 화면 px), 뒤의 두 줄은 전투 규칙(sim/battle/walk.js, 거리는 전장 px)이다.
  touch: {
    twice: 0.35, near: 48,             // 이 시간(초) 안에 이만큼 가까이를 다시 누르면 구른다
    drag: 12, hold: 0.25, follow: 0.1, // 이만큼 끌거나 이 시간(초)을 넘겨 누르고 있으면 손가락을 따라간다. follow(초)마다 목적지를 고친다
    pick: 20,                          // 누른 곳에서 이만큼 안에 적의 몸이 있으면 그 적을 누른 것으로 친다
    arrive: 8, self: 26, stuck: 0.6,   // 도착으로 치는 거리, 발밑을 누른 것으로 치는 거리, 제자리걸음을 참는 시간(초)
    ahead: 50, skillFoes: 2            // 걷는 방향의 좌우로 이 각도(도) 안의 적은 길을 막은 것으로 보고 벤다. 스킬은 닿는 적이 이만큼일 때 쓴다
  },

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

  // 사기(sim/combat/morale.js). leader가 쓰러지면 radius(px) 안의 부하가 stun초 동안 기절한다.
  morale: { leader: 'captain', radius: 200, stun: 2 },

  // 부대 평균 피로가 tired 이상이면 교대를 권하고, ready 이하이면 회복된 것으로 표시한다.
  squad: { tired: 45, ready: 15 },

  terrain: {
    forestSpeed: 0.6,     // 수풀에서의 이동 속도 배율
    forestPathCost: 1.7,  // 길을 찾을 때 수풀을 이만큼 멀게 여긴다
    hillRange: 1.25       // 언덕에 선 원거리 병사의 사거리 배율
  },

  goals: {
    defend: { time: 90, radius: 120, captureTime: 10 },  // 군기 주변을 적만 차지한 시간이 captureTime에 이르면 패배
    breakthrough: { radius: 90, share: 0.5, bountyPercent: 70, bountyGold: 10 } // 도착 인원 비율, 추가 금화에 필요한 처치율과 금액
  },

  // 스테이지가 끝난 뒤의 회복, 정비, 금화와 부대 인원 한도
  run: {
    heal: 0.3, rest: 50, maxParty: 20,
    campHeal: 0.5,                       // 정비에서 휴식을 고르면 체력을 이만큼 더 회복하고 피로가 0이 된다
    startGold: 40, gold: 34, goldPerStage: 4,
    priceByLevel: [1, 1.6, 2.4],         // 용병 레벨에 따른 몸값 배율
    noRoomGold: 30                       // 자리가 없어 받지 못한 신병 한 명당 금화
  },

  // 아홉 칸 슬롯(sim/slot.js). 가로 세 줄과 대각선 두 줄 중 같은 그림으로 맞은 줄을 받는다.
  slot: {
    upgrade: 0.25,                     // 당첨 그림이 병사가 아니라 업그레이드일 확률
    line: 0.34, cross: 0.06,           // 한 줄이 맞을 확률, 대각선 두 줄이 함께 맞을(잭팟) 확률
    pay: [1, 3, 5],                    // 맞은 줄이 0, 1, 2개일 때 받는 병사 수나 업그레이드 단계. 0개면 가운데 칸을 받는다
    jackpotLevel: 1,                   // 잭팟이면 병사의 레벨이 이만큼 더 높다
    stops: [0.5, 0.85, 1.2], tease: 0.5, // 릴이 차례로 멈추는 시각(초), 맞을 줄이 남았을 때 마지막 릴이 더 도는 시간
    summon: { first: 5, step: 3, stay: 25 }, // 전투 소환에 필요한 처치 수, 부를 때마다 늘어나는 수, 지원병이 싸우는 시간(초)
    pull: { cost: 50, perStage: 5, step: 20 } // 정비에서 뽑는 값, 스테이지마다 오르는 값, 같은 정비에서 뽑을 때마다 오르는 값(금화)
  },

  // 병과 업그레이드(data/upgrades.js). cost는 정비에서 다음 단계를 바로 살 때의 값(금화)이다.
  upgrade: { max: 3, cost: [60, 85, 110] },

  // 돕는 병과는 적이 alert 안에 있거나 싸운 지 calm초가 안 된 병사에게만 노래와 보호막을 쓴다.
  // 노래는 끝나기 fade초 전부터 다시 부르고, 약한 노래는 센 노래가 끝나 갈 때만 들린다.
  // 후퇴해서 쉬는 동안에도 피로가 tend에 이를 때까지는 곁에서 쉬는 병사를 치유한다.
  // 이들이 부대의 share를 넘으면 뽑기와 용병, 신병으로 더 나오지 않는다. 싸울 병사가 모자라지 않게 한다.
  support: { alert: 200, calm: 3, fade: 0.5, share: 0.25, tend: 30 },

  // 훈련으로 오르는 레벨. 레벨마다 기본 수치의 이 비율(방어는 이 값)만큼 오른다.
  level: { max: 3, hp: 0.25, atk: 0.15, armor: 1 },

  personality: {
    brave:    { name: '용맹', retreatAt: 0.10, returnAt: 0.25 },
    cautious: { name: '신중', retreatAt: 0.40, returnAt: 0.50 },
    loyal:    { name: '충직', retreatAt: 0.25, returnAt: 0.40 }
  },
  brashChancePerSec: 0.07,   // 용맹한 병사가 명령을 넘어 뛰쳐나갈 확률
  brashTime: 2.5,
  leadGive: 0.1,             // 움직이는 조작 캐릭터가 아군과 부딪혔을 때 대신 밀려나는 비율. 낮을수록 아군이 비켜선다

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
  charge:  { key: '1', name: '돌격', hint: '3초간 강화' },
  gather:  { key: '2', name: '집결', hint: '보호 대형' },
  hold:    { key: '3', name: '사수', hint: '정면 방어' },
  retreat: { key: '4', name: '후퇴', hint: '물러나 휴식' }
};

FT.STATE_NAMES = { follow: '추종', engage: '교전', retreat: '후퇴', rest: '휴식' };
