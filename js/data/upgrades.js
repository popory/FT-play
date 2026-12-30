// 병과 업그레이드. 한 원정 동안 그 병과의 모든 병사에게 적용된다(sim/upgrades.js).
// mult는 단계마다 처음 수치의 이 비율만큼, add는 이 값만큼 바뀐다. 마지막 단계에서는 top이 더해진다.
FT.UPGRADES = {
  sword:     { name: '연속 베기',   mult: { atk: 0.12, interval: -0.08 }, top: { cleave: { arc: 110, max: 2, share: 0.5 } }, desc: '공격 +12%, 간격 -8%', topDesc: '앞의 적 둘을 함께 벤다' },
  heavy:     { name: '강철 갑주',   mult: { hp: 0.15 }, add: { armor: 1 }, top: { mass: 4 }, desc: '체력 +15%, 방어 +1', topDesc: '거의 밀려나지 않는다' },
  spear:     { name: '긴 창대',     mult: { atk: 0.15 }, add: { range: 4 }, top: { cleave: { arc: 40, max: 2, share: 0.6 } }, desc: '공격 +15%, 사거리 +4', topDesc: '늘어선 적 둘을 꿰뚫는다' },
  archer:    { name: '강궁',        mult: { atk: 0.15 }, add: { range: 8 }, top: { pierce: 2 }, desc: '공격 +15%, 사거리 +8', topDesc: '화살이 적 하나를 뚫고 나간다' },
  mage:      { name: '큰 불꽃',     mult: { atk: 0.12 }, add: { blast: 4 }, top: { chill: 1.5 }, desc: '공격 +12%, 폭발 반경 +4', topDesc: '폭발에 맞은 적이 1.5초 동안 느려진다' },
  cleric:    { name: '깊은 기도',   mult: { atk: 0.2 }, add: { range: 8 }, top: { spread: 40, share: 0.5 }, desc: '치유 +20%, 사거리 +8', topDesc: '대상 곁의 아군도 절반만큼 치유한다' },
  herbalist: { name: '진한 약초',   mult: { atk: 0.2 }, add: { spread: 6 }, top: { tonic: 6 }, desc: '치유 +20%, 범위 +6', topDesc: '치유받은 병사의 피로를 6 덜어 준다' },
  bard:      { name: '우렁찬 노래', mult: { atk: 0.15 }, add: { range: 10 }, top: { tempo: 1.1 }, desc: '노래 +15%, 범위 +10', topDesc: '공격 속도도 10% 올린다' },
  warden:    { name: '굳은 맹세',   mult: { atk: 0.2 }, add: { range: 8 }, top: { targets: 2 }, desc: '보호막 +20%, 사거리 +8', topDesc: '한 번에 두 명을 보호한다' },
  falconer:  { name: '매의 눈',     mult: { atk: 0.15 }, add: { markTime: 0.6 }, top: { strikes: 2 }, desc: '공격 +15%, 표적 +0.6초', topDesc: '매가 곁의 적 하나를 더 할퀸다' },
  trapper:   { name: '톱니 덫',     mult: { atk: 0.15 }, add: { hold: 0.2 }, top: { snare: 34 }, desc: '공격 +15%, 묶는 시간 +0.2초', topDesc: '덫 곁에 붙어 있던 적도 함께 묶는다' },
  chainer:   { name: '굵은 사슬',   mult: { atk: 0.12 }, add: { range: 10 }, top: { links: 2 }, desc: '공격 +12%, 사거리 +10', topDesc: '한 번에 두 명을 끌어온다' },
  necromancer: { name: '깊은 부름', mult: { atk: 0.12 }, add: { spiritTime: 2 }, top: { spirits: 3 }, desc: '공격 +12%, 혼령 +2초', topDesc: '혼령을 한 명 더 거느린다' }
};
