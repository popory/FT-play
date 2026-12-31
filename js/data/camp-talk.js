// 모닥불 곁의 짧은 대화. 아직 보지 않은 본편의 결말은 미리 말하지 않는다.
(function () {
  const lines = {
    hero: [
      '보초는 내가 서마. 다들 좀 쉬어라.',
      '문을 지키다 보니 발소리부터 듣게 되더군.',
      '돌아오는 길엔 내가 맨 뒤에 서겠다.'
    ],
    flame: [
      '어라, 한 조각이 남네요. 누가 빵을 못 받았죠?',
      '장부 말리는 데는 이만한 불이 딱이에요.',
      '별을 세다 보면 잠이 더 안 와요.'
    ],
    ranger: [
      '저 풀 좀 봐. 누가 먼저 지나갔어.',
      '활시위는 불에서 좀 떨어뜨려 둬.',
      '바람이 바뀌었어. 비 냄새가 나.'
    ],
    paladin: [
      '다친 분부터 따뜻한 자리에 앉으세요.',
      '기도 전에 붕대부터 갈아 드리겠습니다.',
      '오늘은 한 분 한 분의 이름을 부르며 기도하겠습니다.'
    ],
    assassin: [
      '여기선 천막 그림자가 제일 길어.',
      '…토끼가 저렇게 시끄러웠나?',
      '내 빵은 저기 불가에 놔둬.'
    ],
    sword: [
      '칼끝에 밥풀이 왜 붙어 있죠?',
      '손잡이에 감을 가죽 좀 남았습니까?',
      '첫 칼은 제가 받아 내겠습니다.'
    ],
    heavy: [
      '이 방패 뒤에 있으면 바람 한 점 안 맞습니다.',
      '갑옷을 벗으니 어깨가 다 시원하군요.',
      '제 등 뒤에 두 명은 숨을 수 있습니다.'
    ],
    archer: [
      '화살깃이 젖어서 좀 말리고 있어요.',
      '과녁 한가운데에 벌이 앉았어요.',
      '저 능선까진 한 발이면 닿겠습니다.'
    ],
    spear: [
      '제 창이 좀 휜 것 같은데, 한번 봐 주시겠습니까?',
      '창끝을 맞추니 제법 벽 같지요?',
      '창을 꽂아 뒀더니 빨랫줄을 매 놨네요.'
    ],
    mage: [
      '주문 연습엔 불씨 하나면 충분해요.',
      '손끝에서 아직도 장작 냄새가 나네요.',
      '오늘은 솥 바닥을 안 태웠습니다!'
    ],
    cleric: [
      '이제 주먹을 한번 쥐어 보세요. 아프진 않으세요?',
      '치유를 마치니 제 배가 먼저 울리네요.',
      '잠든 분이 계시니 살살 걸어 주세요.'
    ],
    herbalist: [
      '이 잎은 비벼야 향이 납니다.',
      '꿀을 한 술이나 넣었는데도 쓰네요.',
      '약 달인 솥에 국 끓이시면 안 돼요!'
    ],
    bard: [
      '칼 가는 소리에 박자를 맞춰 볼까요?',
      '후렴만큼은 다 같이 불러 주세요.',
      '오늘 노래엔 누구 이름을 넣을까요?'
    ],
    warden: [
      '보호막 안에서도 빗소리는 들려요.',
      '방패가 닿지 않는 곳은 제가 맡죠.',
      '빛이 꺼지면 제 쪽으로 오세요.'
    ],
    falconer: [
      '녀석이 제 장갑에서 졸고 있어요.',
      '매가 도는 곳을 눈여겨보세요.',
      '말린 고기 한 점만 보여 줘도 금세 돌아옵니다.'
    ],
    trapper: [
      '붉은 끈을 맨 곳은 밟지 마세요.',
      '덫에 걸린 건 또 제 장화뿐이군요.',
      '흙을 살짝 덮으면 감쪽같습니다.'
    ],
    chainer: [
      '사슬에 기름을 먹이니 한결 조용하군요.',
      '저 갈고리에 솥을 걸자고요?',
      '놈을 당겨 오면 한 걸음만 비켜 주세요.'
    ],
    necromancer: [
      '오늘은 혼들도 일찍 잠들었네요.',
      '저긴 빈자리라고요? 누가 자꾸 비켜 달라는데요.',
      '불가에선 옛이야기만 들려 달라는군요.'
    ]
  };
  const last = {
    hero: '오늘은 문밖에 아무도 남기지 않겠다.',
    flame: '돌아오면 다 같이 빵을 나눠요.',
    ranger: '고르단이 지나간 길은 여기서 끝나.',
    paladin: '마지막 한 분까지 곁에 있겠습니다.',
    assassin: '이번엔 종이 울려도 도망치지 않아.'
  };

  function greeting(run, m) {
    if (FT.isHero(m.type)) return run.stage === FT.LAST_STAGE ? last[m.type] : null;
    if (m.hp < run.typeOf(m).hp * 0.5) return '붕대가 또 젖어서 잠깐 쉬어야겠어요.';
    if (m.fatigue >= FT.CONFIG.fatigue.tired) return '숨 좀 돌리고 다음 보초를 서겠습니다.';
    if (FT.service(m) >= 4) return '새로 온 친구들에겐 제가 길을 알려 주죠.';
    const roster = run.history.at(-1)?.honors?.roster;
    if (roster && !roster.some(u => u.name === m.name)) return '제 짐은 어느 천막에 풀면 됩니까?';
    return null;
  }

  // 같은 병과여도 이름에 따라 첫마디를 달리한다. 전투 난수나 저장에는 손대지 않는다.
  FT.campTalk = function (run, m, index = 0) {
    const choices = lines[m.type] || lines.sword;
    const hello = greeting(run, m);
    const turn = Math.abs(index) % (choices.length + (hello ? 1 : 0));
    if (hello && !turn) return hello;
    const offset = FT.isHero(m.type) ? 0 : m.name.charCodeAt(0);
    return choices[(offset + turn - (hello ? 1 : 0)) % choices.length];
  };
})();
