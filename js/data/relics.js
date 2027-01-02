// 유물 21종과 영웅 스킬 강화 6종. 효과의 동작은 sim/relics.js, 수치는 여기서 정한다.
// style은 어떤 지휘에 어울리는지, needs는 부대에 그 병과가 있을 때만, last는 그 스테이지의 보상까지만 나온다는 뜻이다.
// late는 나중에 더한 유물이다. 그 유물이 없던 때의 원정에서는 추첨 목록에서도 빼서 같은 시드의 보상이 달라지지 않게 한다(sim/run.js).
FT.RELICS = {
  boots: {
    name: '바람 장화', style: '교대', desc: '후퇴 명령을 받은 부대는 4초 동안 1.7배 빠르게 물러나고, 그동안 받는 피해가 절반이 됩니다.',
    time: 4, speed: 1.7, taken: 0.5
  },
  drum: {
    name: '교대의 북', style: '교대', desc: '교대하면 새로 투입되거나 남아서 싸우는 부대의 기세가 12초간 오릅니다. 직접 조작 중인 캐릭터는 제외됩니다. 재사용 15초.',
    time: 12, cooldown: 15
  },
  stakes: {
    name: '말뚝 방패', style: '사수', desc: '사수 중인 병사는 정면에서 받는 피해가 절반이 됩니다.',
    taken: 0.5
  },
  thorns: {
    name: '가시 갑옷', style: '사수', desc: '중장병을 근접 공격한 적은 그때마다 피해 8을 입습니다.',
    damage: 8, needs: 'heavy'
  },
  horn: {
    name: '선봉의 나팔', style: '돌격', desc: '돌격 명령을 받으면 5초 동안 1.4배 빨라지고, 각자의 첫 공격이 3배로 들어갑니다. 부대마다 15초에 한 번입니다.',
    time: 5, speed: 1.4, opening: 3, cooldown: 15
  },
  chalice: {
    name: '피의 잔', style: '돌격', desc: '적을 쓰러뜨린 아군은 자기 체력의 20%를 회복합니다.',
    heal: 0.2
  },
  dagger: {
    name: '뒤치기 단검', style: '측면', desc: '측면과 후면 공격이 1.5배에서 2.5배로 오릅니다. 대신 정면 공격은 0.9배가 됩니다.',
    flank: 2.5, front: 0.9
  },
  laststand: {
    name: '배수의 진', style: '포위', desc: '적에게 포위된 아군은 공격력이 2배가 됩니다.',
    attack: 2
  },
  vengeance: {
    name: '복수의 깃발', style: '포위', desc: '아군이 쓰러지면 주변 아군의 피로가 모두 사라지고 5초 동안 기세가 오릅니다. 혼령이 쓰러지면 발동하지 않습니다.',
    radius: 170, time: 5
  },
  banner: {
    name: '왕의 깃발', style: '집결', desc: '영웅 가까이에 있는 아군은 피로가 절반만 쌓입니다.',
    radius: 140, tire: 0.5
  },
  charm: {
    name: '수호 부적', style: '집결', desc: '영웅과 정규 대원이 전투당 2회를 나눠 씁니다. 치명상을 입으면 체력 30%로 버티며, 같은 대원도 다시 보호합니다. 체력 옆 숫자가 남은 횟수입니다.',
    count: 2, hp: 0.3
  },
  pierce: {
    name: '관통 화살', style: '원거리', desc: '궁수의 화살이 적을 뚫고 지나가 뒤에 있는 적까지 셋을 맞힙니다.',
    hits: 3, needs: 'archer'
  },
  frost: {
    name: '서리 화살', style: '원거리', desc: '화살에 맞은 적은 2초간 이동과 공격이 40% 느려집니다. 둔화가 2초 넘게 남았다면 그 시간을 유지합니다.',
    time: 2, slow: 0.4, needs: 'archer'
  },
  wolf: {
    name: '외로운 늑대', style: '영웅', desc: '영웅 가까이에 아군이 없으면 영웅의 공격력이 1.6배, 받는 피해가 0.7배가 되고 피로가 쌓이지 않습니다.',
    radius: 90, attack: 1.6, taken: 0.7
  },
  ember: {
    name: '불씨 항아리', style: '난전', desc: '적이 쓰러지면 그 자리가 터져 가까운 적이 피해 15를 입습니다. 연달아 터질 수 있습니다.',
    radius: 62, damage: 15
  },
  hourglass: {
    name: '약속의 모래시계', style: '소환', desc: '지원병이 와 있는 동안 아군이 적을 쓰러뜨릴 때마다 지원병 모두가 2초 더 머뭅니다. 한 명에 16초까지 늘어납니다.',
    time: 2, max: 16
  },
  cloak: {
    name: '신기루 망토', style: '회피', desc: '영웅이 완벽 회피를 하면 150px 안의 적이 헛것을 보고 2.5초 동안 기절해 방어력이 사라집니다. 보스에게는 통하지 않습니다.',
    radius: 150, stun: 2.5, flash: 0.6, legacy: { radius: 100, stun: 1.5 }
  },
  snare: {
    name: '사냥꾼의 올가미', style: '협공', desc: '아군 셋 이상이 에워싼 적을 쓰러뜨리면 그 주변 아군의 피로가 10 줄어듭니다.',
    radius: 110, rest: 10
  },
  beacon: {
    name: '망루의 봉화', style: '거점', desc: '거점을 두 배 빨리 차지합니다. 차지하면 가까운 아군의 피로가 25 줄고 6초 동안 기세가 오릅니다. 거점마다 20초에 한 번이며, 보스전에는 거점이 없습니다.',
    speed: 2, radius: 160, rest: 25, time: 6, cooldown: 20, last: 8, late: true
  },
  oath: {
    name: '맹세의 반지', style: '조작', desc: '더 다친 대원을 0.4초간 맡으면 체력을 최대 35% 회복합니다. 이전 대원은 그 비율의 절반을 잃지만 체력은 50% 이상 남습니다. 재사용 12초.',
    share: 0.35, cost: 0.5, keep: 0.5, least: 0.05, settle: 0.4, cooldown: 12, late: true
  },
  rebound: {
    name: '메아리 방패', style: '사수', desc: '사수 중인 병사는 3초에 한 번 정면에서 온 화살을 1.5배 위력으로 되돌립니다. 불덩이는 막지 못합니다.',
    power: 1.5, cooldown: 3, stand: 20, extra: 60, late: true
  }
};

// 회전베기 강화. change의 값이 영웅의 skill 수치를 덮어쓴다. 같은 강화는 한 번만 나온다.
FT.SKILLS = {
  wide:  { name: '넓은 칼날', desc: '회전베기의 범위가 1.4배로 넓어집니다.', change: { radius: 100 } },
  quick: { name: '빠른 호흡', desc: '회전베기를 9초가 아니라 6초마다 쓸 수 있고, 피로가 절반만 쌓입니다.', change: { cooldown: 6, fatigue: 6 } },
  twice: { name: '두 번 베기', desc: '회전베기 직후 한 번 더 돌며 70%의 피해를 줍니다.', change: { twice: 0.7 } },
  daze:  { name: '머리 울림', desc: '회전베기에 맞은 적이 1.5초 동안 기절해 방어력이 사라집니다. 보스는 0.5초만 기절합니다.', change: { stun: 1.5, bossStun: 0.5 } },
  leech: { name: '피의 회전', desc: '회전베기로 맞힌 적 한 명마다 영웅이 체력 4%를 회복합니다.', change: { leech: 0.04 } },
  cheer: { name: '승리의 함성', desc: '회전베기를 쓰면 주변 아군의 피로가 25 줄고 4초 동안 기세가 오릅니다.', change: { cheer: { radius: 150, fatigue: 25, time: 4 } } }
};

FT.REWARD_KINDS = { recruit: '신병', relic: '유물', skill: '스킬 강화' };
