// 직업 기본 공격. 사거리는 전장 픽셀 단위다. shot이 있는 공격만 투사체를 쓴다.
FT.JOB_ATTACKS = {
  squire: { name: '한손검', weapon: 'sword', motion: 'cut', verb: '가로 베기', range: 28, sweep: true },
  knight: { name: '대검', weapon: 'greatsword', motion: 'chop', verb: '내려 베기', range: 34, sweep: true },
  chemist: { name: '약병', weapon: 'flask', motion: 'toss', verb: '약병 투척', range: 130, shot: 'flask', color: '#86f79c' },
  monk: { name: '권갑', weapon: 'gauntlet', motion: 'punch', verb: '정권 지르기', range: 23, thrust: true },
  archer: { name: '장궁', weapon: 'bow', motion: 'draw', verb: '시위 당겨 쏘기', range: 200, shot: 'arrow' },
  thief: { name: '단검', weapon: 'dagger', motion: 'stab', verb: '파고들어 찌르기', range: 24, thrust: true },
  geo: { name: '곡괭이', weapon: 'pick', motion: 'pick', verb: '찍어 내리기', range: 30 },
  ninja: { name: '쌍쿠나이', weapon: 'kunai', motion: 'cross', verb: '교차 베기', range: 26 },
  dragon: { name: '용창', weapon: 'spear', motion: 'lunge', verb: '길게 찌르기', range: 44, thrust: true },
  samurai: { name: '장도', weapon: 'katana', motion: 'drawCut', verb: '발도 베기', range: 33, sweep: true },
  dancer: { name: '비단 부채', weapon: 'fan', motion: 'fan', verb: '회전 베기', range: 30, sweep: true },
  black: { name: '흑마 지팡이', weapon: 'staff', motion: 'flame', verb: '화염구 발사', range: 165, shot: 'fire', color: '#ff8130' },
  white: { name: '태양 홀', weapon: 'sunrod', motion: 'light', verb: '빛살 발사', range: 155, shot: 'ray', color: '#fff2a0' },
  time: { name: '모래시계', weapon: 'hourglass', motion: 'turn', verb: '시간의 파편', range: 155, shot: 'shard', color: '#c5a0ff' },
  summon: { name: '소환구', weapon: 'orb', motion: 'orbit', verb: '정령탄 발사', range: 160, shot: 'spirit', color: '#6effbd' },
  orator: { name: '두루마리', weapon: 'scroll', motion: 'read', verb: '목소리 파동', range: 140, shot: 'wave', color: '#ffa65f' },
  mystic: { name: '부적', weapon: 'talisman', motion: 'seal', verb: '부적 날리기', range: 155, shot: 'seal', color: '#ffd55a' },
  mime: { name: '거울', weapon: 'mirror', motion: 'reflect', verb: '반사광 발사', range: 135, shot: 'prism', color: '#99edff' },
  bard: { name: '류트', weapon: 'lute', motion: 'strum', verb: '음표 날리기', range: 145, shot: 'note', color: '#ff9fce' },
  math: { name: '주판', weapon: 'abacus', motion: 'count', verb: '주판알 튕기기', range: 150, shot: 'bead', color: '#ffcf65' }
};
