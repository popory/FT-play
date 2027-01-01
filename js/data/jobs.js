// 직업 순서는 그림 시트와 함께 유지한다. 저장과 조건에는 고정된 이름을 쓴다.
FT.JOB_MAX = 8;
FT.JOBS = {
  squire: { name: '견습전사', skill: '앞장서기', desc: '가까운 병사와 함께 짧게 전진해 첫 적을 밀어낸다.', needs: { }, cd: 7, range: 110, push: 330, power: 1.4, dash: 65 },
  knight: { name: '나이트', skill: '방패 회랑', desc: '4초 동안 영웅 주변으로 날아드는 적 화살을 막는다.', needs: { }, cd: 12, radius: 85, duration: 4 },
  chemist: { name: '아이템사', skill: '구호병 투척', desc: '가장 지친 부대에 약병을 던져 피로를 덜어 준다.', needs: { }, cd: 14, restore: 36 },
  monk: { name: '몽크', skill: '장단권', desc: '가까운 적을 세 번 연속으로 친다. 마지막 일격은 뒷줄까지 닿는다.', needs: { knight: 3 }, cd: 7, arc: 0.6, hits: 3, range: 75, power: 0.8, reach: 130 },
  archer: { name: '궁수', skill: '길목 사격', desc: '표시한 선을 처음 넘는 적의 발을 화살로 묶는다.', needs: { squire: 2 }, cd: 9, range: 185, lead: 36, radius: 68, duration: 6, root: 2, power: 1.3 },
  thief: { name: '시프', skill: '매듭 풀기', desc: '적의 장비 끈을 끊어 다음 공격을 늦추고 거리를 벌린다.', needs: { archer: 3 }, cd: 7, range: 110, delay: 3, retreat: 60, power: 1.2 },
  geo: { name: '풍수사', skill: '땅의 대답', desc: '물가에서는 파문으로 적을 밀고 풀밭에서는 덩굴로 붙잡는다.', needs: { monk: 4 }, cd: 10, radius: 105, push: 310, root: 1.6, power: 1.4 },
  ninja: { name: '닌자', skill: '바꿔치기', desc: '구른 뒤 4초 안에 사용하면 출발점에 잔상을 남긴다. 4초 안에 다시 눌러 돌아간다.', needs: { geo: 2, archer: 4, thief: 5 }, cd: 8, duration: 4 },
  dragon: { name: '용기사', skill: '낙하창', desc: '뛰어오른 뒤 가까운 적이 있던 자리 주변을 창으로 내리찍는다.', needs: { thief: 4 }, cd: 11, range: 210, radius: 65, duration: 0.45, power: 2.2 },
  samurai: { name: '사무라이', skill: '칼집의 숨', desc: '칼을 거둔 동안 맞을 공격을 한 번 받아넘기고 정면을 벤다.', needs: { dragon: 2, knight: 4, monk: 5 }, cd: 10, duration: 3, radius: 105, power: 2.6 },
  // 근접한 창병의 사거리(42px)까지 닿게 한다. 이전 기록의 자취에는 시전 당시 반경을 쓴다.
  dancer: { name: '무희', skill: '비단 걸음', desc: '이동한 자취에 넓은 띠를 남겨 그 안에 든 적의 발과 공격을 늦춘다.', needs: { geo: 5, dragon: 5 }, cd: 10, duration: 5, radius: 44, legacyRadius: 22, slow: 2, spacing: 12 },
  black: { name: '흑마도사', skill: '숯불 고리', desc: '원 둘레에 불씨를 놓고 가장자리를 지나는 적을 태운다.', needs: { chemist: 2 }, cd: 12, duration: 5, radius: 77, width: 19, power: 0.7, interval: 0.65 },
  white: { name: '백마도사', skill: '이어 닿는 빛', desc: '부상병을 회복하고 남은 치유량을 바로 옆 병사에게 보낸다.', needs: { chemist: 2 }, cd: 14, heal: 55, radius: 110 },
  time: { name: '시마도사', skill: '모래시계', desc: '6초간 적 화살을 느리게 하고, 끝날 때 원 안에 남은 화살을 쏜 적에게 돌려보낸다.', needs: { black: 3 }, cd: 12, duration: 6, radius: 145, speed: 0.06, legacySpeed: 0.2, power: 1, back: 420 },
  summon: { name: '소환사', skill: '돌다리의 수호수', desc: '돌짐승을 불러 전열의 빈틈을 잠시 막는다.', needs: { time: 3 }, cd: 22, duration: 14, armor: 14, hp: 145 },
  orator: { name: '화술사', skill: '거짓 전령', desc: '외곽의 적 일반병을 불러내 밀집한 대열을 가른다.', needs: { mystic: 3 }, cd: 8, range: 270, pull: 135, delay: 2 },
  mystic: { name: '음양사', skill: '뒤집힌 부적', desc: '표식이 붙은 적이 공격하면 주변 아군에게 보호막을 준다.', needs: { white: 3 }, cd: 11, range: 220, duration: 7, radius: 115, ward: 24, stay: 4 },
  mime: { name: '흉내쟁이', skill: '한 박자 뒤', desc: '아군 병사의 최근 공격을 따라 근접 타격이나 투사체로 반격한다.', needs: { geo: 5, dragon: 5, orator: 5, summon: 5, chemist: 8, squire: 8 }, cd: 6, range: 230, power: 1.6 },
  bard: { name: '음유시인', skill: '귀환의 후렴', desc: '교대할 때 물러나는 부대가 후퇴를 마치면 새 부대의 피로를 덜어 준다.', needs: { summon: 5, orator: 5 }, cd: 15, duration: 12, radius: 100, restore: 42 },
  math: { name: '산술사', skill: '세 번째 돌', desc: '가까운 적부터 순서를 매겨 세 번째마다 발밑에서 돌기둥을 솟게 한다.', needs: { mystic: 4, time: 4, white: 5, black: 5 }, cd: 12, range: 300, power: 2.4, stride: 3 },
};
FT.JOB_IDS = Object.keys(FT.JOBS);
