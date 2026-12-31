// 전직한 영웅의 E 기술. 위력과 반경은 영웅에게서 물려받고 직업마다 첫 타격의 특징을 더한다.
FT.JOB_SKILLS = {
  squire:  { name: '진격참', desc: '검을 뻗어 적중하면 기본 공격을 바로 준비한다.', sound: 'swing' },
  knight:  { name: '강철보루', desc: '대검을 내리찍고 4초 동안 피해 18을 막는다.', sound: 'heavy', ward: 18, duration: 4 },
  chemist: { name: '해독탄', desc: '약병이 깨진 곳의 아군에게서 냉기를 없애고 피로를 16 줄인다.', sound: 'shatter', rest: 16 },
  monk:    { name: '파쇄권', desc: '주먹으로 지면을 쳐 일반 적을 0.8초 기절시킨다.', sound: 'bash', stun: 0.8 },
  archer:  { name: '바람깃', desc: '화살을 퍼붓는다. 120 이상 떨어진 적에게 피해가 20% 증가한다.', sound: 'bow', far: 120, bonus: 0.2 },
  thief:   { name: '급소습격', desc: '단검이 적중하면 구르기 대기 시간이 2초 줄어든다.', sound: 'stab', roll: 2 },
  geo:     { name: '뿌리송곳', desc: '가시뿌리를 솟게 해 3초 동안 적을 느리게 한다.', sound: 'snap', chill: 3 },
  ninja:   { name: '그림자표창', desc: '표창을 던진 뒤 가장 가까운 적 하나에 공격력의 70%로 추가 타격한다.', sound: 'thrust', extra: 0.7 },
  dragon:  { name: '용린쇄', desc: '창끝으로 갑옷을 꿰뚫어 적 방어력만큼 위력을 더한다.', sound: 'thrust' },
  samurai: { name: '일섬', desc: '발도해 체력이 절반 이하인 적에게 30% 더 강한 일격을 가한다.', sound: 'counter', threshold: 0.5, bonus: 0.3 },
  dancer:  { name: '꽃바람', desc: '부채로 꽃잎을 날려 맞은 일반 적을 1.6배 멀리 밀어낸다.', sound: 'dodge', push: 1.6 },
  black:   { name: '잿불핵', desc: '검은 불길을 터뜨린다. 중심 34 안의 적에게 피해가 25% 증가한다.', sound: 'blast', core: 34, bonus: 0.25 },
  white:   { name: '여명별', desc: '별빛으로 공격하고 체력 비율이 가장 낮은 아군 한 명을 24 회복한다.', sound: 'heal', heal: 24, reach: 180 },
  time:    { name: '시간균열', desc: '모래시계를 깨뜨려 일반 적의 다음 기본 공격을 1.6초 이상 늦춘다.', sound: 'shatter', delay: 1.6 },
  summon:  { name: '정령수호', desc: '정령이 적을 치고 가장 위태로운 아군 한 명에게 5초간 보호막 24를 준다.', sound: 'ward', ward: 24, duration: 5, reach: 180 },
  orator:  { name: '전장의 외침', desc: '외침으로 공격하고 시전자 주변 아군의 기세를 2초 높인다.', sound: 'rally', reach: 110, duration: 2 },
  mystic:  { name: '파마인', desc: '부적으로 표식을 새겨 3초간 받는 피해를 15% 높인다.', sound: 'cast', expose: 1.15, duration: 3 },
  mime:    { name: '거울쌍격', desc: '거울 속 동료가 호응한다. 가까운 동료 한 명당 위력이 6%씩, 최대 24% 증가한다.', sound: 'clank', reach: 110, bonus: 0.06, limit: 4 },
  bard:    { name: '별의 선율', desc: '류트를 튕겨 공격하고 주변 동료의 E 대기 시간을 2초 줄인다.', sound: 'song', reach: 140, restore: 2 },
  math:    { name: '짝수낙뢰', desc: '가까운 적부터 세어 짝수 번째 적에게 35% 더 강한 번개를 내린다.', sound: 'slam', bonus: 0.35 }
};

// 직업이 같아도 영웅의 원래 속성과 개별 강화가 남는다.
FT.eSkill = function (id, jobId) {
  if (!FT.isHero(id)) return FT.UNIT_SKILLS[id];
  const base = FT.UNIT_TYPES[id].skill;
  const form = FT.JOB_SKILLS[jobId];
  if (!form) return { name: base.name, desc: FT.HEROES[id].skill };
  const prefix = { hero: '', flame: '화염 ', ranger: '서리 ', paladin: '빛의 ', assassin: '암영 ' };
  const trait = { hero: '벽 충돌', flame: '원거리 폭발', ranger: '원거리 둔화', paladin: '주변 치유', assassin: '배후 이동' };
  return { name: prefix[id] + form.name, desc: form.desc + ' · ' + trait[id] };
};
