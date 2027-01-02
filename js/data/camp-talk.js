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

  // 출전 아침의 작전 대화. 영웅이 전직해도 본래 말투로 이야기한다.
  const tactics = {
    hero: {
      river: '다리부터 차지하자. 거기선 덜 다친다.',
      hills: '고지를 차지하고 거기서 돌격하자.',
      forest: '사냥터를 잡자. 적이 덫에 걸리면 쳐라.',
      canyon: '주황색 원이 보이면 비켜라. 낙석이다.',
      bossVarg: '바위를 등져라. 바르그가 달려들면 비켜!',
      bossGordan: '고르단이 도끼를 들면 원 밖으로 빠져라.',
      ambush: '매복에 당했군. 다친 사람부터 뒤로!',
      earlyElite: '도끼 든 대장이다. 흩어지지 말고 함께 쳐라.',
      elite: '대장이 하나 더 있다. 호령부터 끊어라.',
      rush: '다음 놈들이 바로 온다. 멀리 쫓지 마라.',
      cutoff: '지원병은 못 온다. 대열을 지켜라.',
      wind: '맞바람이다. 궁수도 좀 더 다가서라.',
      heat: '이 더위엔 금방 지친다. 교대로 싸우자.',
      fog: '안개가 짙군. 거점을 잡아 시야를 넓히자.',
      wounds: '험한 길이다. 이겨도 상처는 그대로다.',
      barren: '저 폐허에선 새 용병을 구할 수 없다.'
    },
    flame: {
      river: '다리를 차지해요. 그 곁에선 덜 다쳐요.',
      hills: '고지를 잡으면 불꽃도 더 세져요!',
      forest: '사냥터를 차지하면 덫이 깔린대요.',
      canyon: '저 주황색 원에서 나와요! 돌이 떨어져요.',
      bossVarg: '바르그가 바위에 부딪힐 때를 노려요!',
      bossGordan: '불비가 쏟아지기 전에 원 밖으로 피해요!',
      ambush: '매복이었어요. 다들 어디 다친 데 없어요?',
      earlyElite: '도끼 든 대장이 보여요! 제가 멀리서 막을게요.',
      elite: '대장 목소리가 하나 더 들려요!',
      rush: '숨 돌릴 틈도 없이 다음 무리가 와요!',
      cutoff: '신호를 보내도 지원병이 못 온대요.',
      wind: '맞바람에 불꽃이 멀리 안 날아가요.',
      heat: '저도 이런 더위엔 금세 지쳐요.',
      fog: '안개가 짙어도 거점에선 멀리 보여요.',
      wounds: '험로에선 이겨도 상처가 낫지 않아요.',
      barren: '폐허까지 와 줄 용병은 없대요.'
    },
    ranger: {
      river: '다리를 잡고 거기서 버텨. 덜 다칠 거야.',
      hills: '고지를 잡자. 화살이 더 깊이 박힐 거야.',
      forest: '수풀에 숨어. 첫 화살에 힘을 싣는 거야.',
      canyon: '주황색 원 밖으로! 위에서 돌이 쏟아져.',
      bossVarg: '바위를 등지고 기다려. 돌진하면 옆으로!',
      bossGordan: '십자 공격은 붉은 선 사이로 피해.',
      ambush: '매복에 당했어. 다친 사람부터 뒤로 빼.',
      earlyElite: '도끼 든 대장부터 노리자. 거리는 좀 두고.',
      elite: '저기 대장이 하나 더 있어. 먼저 노리자.',
      rush: '발자국이 끊이질 않아. 바로 또 올 거야.',
      cutoff: '지원병이 올 길이 막혔어. 우리끼리 가자.',
      wind: '맞바람이 세. 한 발짝 더 다가가야겠어.',
      heat: '이 볕엔 금세 지쳐. 힘을 아껴 둬.',
      fog: '안개 속에선 거점이 우리 눈이야.',
      wounds: '길이 험해. 하룻밤 쉬어도 덜 풀릴 거야.',
      barren: '저긴 빈집뿐이야. 용병은 못 구해.'
    },
    paladin: {
      river: '다리를 확보하면 부상도 가벼워집니다.',
      hills: '고지를 차지하면 일격에 힘이 실립니다.',
      forest: '사냥터를 지키세요. 덫이 적을 묶어 줍니다.',
      canyon: '주황색 원을 벗어나세요. 낙석입니다!',
      bossVarg: '바르그가 바위에 부딪히면 그때 치세요.',
      bossGordan: '도끼가 떨어지기 전에 원 밖으로 피하세요.',
      ambush: '매복에 당했군요. 부상자는 제 곁으로!',
      earlyElite: '대장의 도끼를 조심하세요. 제가 앞에 서죠.',
      elite: '적의 대장이 한 명 더 있군요. 호령을 끊죠.',
      rush: '곧바로 다음 무리가 옵니다. 뭉쳐 계세요.',
      cutoff: '지원병은 올 수 없습니다. 서로 지켜 줍시다.',
      wind: '맞바람입니다. 궁수와 함께 전진하세요.',
      heat: '더위에 지친 분은 뒤로 빠져 쉬세요.',
      fog: '거점을 확보하면 안개 너머가 보입니다.',
      wounds: '길이 험하니 쉬어도 피로가 덜 풀리겠군요.',
      barren: '폐허에선 새 용병을 구할 수 없습니다.'
    },
    assassin: {
      river: '다리를 빼앗아. 그래야 덜 아프지.',
      hills: '고지를 잡으면 칼이 더 깊이 들어가.',
      forest: '수풀에 몸을 숨겨. 첫 칼이 더 깊이 박혀.',
      canyon: '주황색 원이 보이면 비켜. 돌 맞기 싫으면.',
      bossVarg: '바르그는 바위에 맡겨. 부딪히면 내 차례야.',
      bossGordan: '십자로 갈라져도 선 사이엔 틈이 있어.',
      ambush: '우리가 매복에 당하다니. 다들 괜찮아?',
      earlyElite: '도끼 든 대장이군. 내가 뒤로 돌아가겠어.',
      elite: '대장이 하나 더 있군. 입부터 막아야겠어.',
      rush: '뒤가 바짝 붙었어. 하나씩 빨리 끝내자.',
      cutoff: '지원병은 안 와. 뒤는 내가 볼게.',
      wind: '맞바람이군. 화살이 짧게 떨어지겠어.',
      heat: '더위엔 장사 없어. 지치기 전에 교대해.',
      fog: '안개 속이라도 거점에선 멀리 보여.',
      wounds: '험로야. 이겨도 상처까지 사라지진 않아.',
      barren: '폐허에서 용병을 구하겠다고? 그건 무리야.'
    }
  };

  // 승전 뒤 정비하는 밤에만, 결과창에서 뽑힌 수훈병에게 말을 건넨다.
  const thanks = {
    hero: {
      rest: n => `${n}, 오늘은 훈련 말고 쉬어라. 보초는 내가 서마.`,
      rank: n => `${n}, 승급을 축하한다. 내일은 네 옆에 서마.`,
      again: n => `${n}, 두 번 연달아 수훈을 세웠군. 든든하다.`,
      aid: n => `${n}, 네가 뒤를 봐 준 덕에 한 발 더 나갔다.`,
      field: n => `${n}, 네가 버텨 준 덕에 전열을 지켰다.`
    },
    flame: {
      rest: n => `${n}, 오늘은 좀 쉬어요. 빵은 제가 가져갈게요.`,
      rank: n => `${n}, 승급했으니 빵 한 조각 더 드릴게요!`,
      again: n => `${n}, 장부를 잘못 쓴 줄 알았어요. 또 수훈병이네요!`,
      aid: n => `${n}, 제 몫의 빵도 받아요. 아까 정말 고마웠어요.`,
      field: n => `${n}, 오늘 장부 첫 줄에 누구 이름을 썼게요?`
    },
    ranger: {
      rest: n => `${n}, 오늘은 푹 쉬어. 네 짐은 내가 챙길게.`,
      rank: n => `${n}, 승급했다며? 내일은 나랑 앞장을 서자.`,
      again: n => `${n}, 또 너야? 이젠 눈 감고도 네 발소릴 알겠어.`,
      aid: n => `${n}, 네가 뒤를 지켜 주니 활 쏘기가 한결 낫더라.`,
      field: n => `${n}, 멀리서도 네가 제일 먼저 보이더라.`
    },
    paladin: {
      rest: n => `${n}, 오늘은 쉬세요. 따뜻한 자리를 비워 뒀어요.`,
      rank: n => `${n}, 승급을 축하합니다. 다 같이 축배를 들죠.`,
      again: n => `${n}, 두 번 연달아 당신 이름을 부르니 기쁘네요.`,
      aid: n => `${n}, 동료들을 돌봐 주셔서 고맙습니다.`,
      field: n => `${n}, 오늘 당신의 용기를 오래 기억하겠습니다.`
    },
    assassin: {
      rest: n => `${n}, 이제 쉬어. 오늘 몫은 차고도 넘쳤어.`,
      rank: n => `${n}, 승급 소식 들었어. …축하해.`,
      again: n => `${n}, 또 네 차례군. 이번엔 나도 박수를 치지.`,
      aid: n => `${n}, 뒤를 맡길 사람이 있으니 편하더군.`,
      field: n => `${n}, 아까는 제법이던데. 한 수 배워야겠어.`
    }
  };
  const replies = {
    sword: '손이 떨리길래 칼자루를 더 꽉 쥐었죠.',
    heavy: '방패에 난 흠집 좀 보세요. 잘 버텼죠?',
    archer: '활시위를 놓을 때마다 앞줄이 길을 터 줬어요.',
    spear: '옆에서 보폭을 맞춰 준 덕분입니다.',
    mage: '손끝이 아직 뜨거워요. 물 한 잔만 주세요.',
    cleric: '불가에서 웃는 소리가 나니 이제야 안심이 돼요.',
    herbalist: '오늘은 쓴 약도 다들 한 번에 삼키더군요.',
    bard: '다들 후렴을 불러 줘서 목이 덜 쉬었어요.',
    warden: '빛이 꺼질 때마다 다음 사람이 앞을 막아 줬죠.',
    falconer: '제 몫의 고기는 이 녀석한테 주시겠어요?',
    trapper: '돌아오는 길엔 제가 놓은 덫을 다 거뒀습니다.',
    chainer: '사슬을 당길 때 누가 제 허리띠를 잡아 줬어요.',
    necromancer: '혼들도 들었을까요? 한 번 더 말씀해 주세요.'
  };

  function commend(run, m) {
    if (run.phase !== 'camp' || run.camp?.visit) return;
    const record = run.history.at(-1), honors = record?.honors;
    if (!record?.won || record.stage !== run.stage || !honors?.mvp) return;
    const card = honors.roster?.find(u => u.name === honors.mvp);
    if (!card || card.dead || FT.isHero(card.type)) return;
    const best = run.party.find(u => u.name === card.name && u.type === card.type);
    if (!best) return;
    if (m === best) return replies[m.type];
    const lines = thanks[m.type];
    if (!lines) return;
    const tired = best.hp < run.typeOf(best).hp * 0.5 || best.fatigue >= FT.CONFIG.fatigue.tired;
    const previous = run.history.at(-2);
    const again = previous?.won && previous.honors?.mvp === best.name;
    const topic = tired ? 'rest' : card.promotion ? 'rank' : again ? 'again' : card.healed > card.damage ? 'aid' : 'field';
    return lines[topic](best.name);
  }

  // 호령을 쓰기 전의 대장에게는 도끼 공격에 대비한다.
  function perilTopic(id, n) {
    return id === 'elite' && n < FT.UNIT_TYPES.captain.horn.from ? 'earlyElite' : id;
  }

  function greeting(run, m) {
    if (FT.isHero(m.type)) return run.stage === FT.LAST_STAGE ? last[m.type] : null;
    if (m.hp < run.typeOf(m).hp * 0.5) return '붕대가 또 젖어서 잠깐 쉬어야겠어요.';
    if (m.fatigue >= FT.CONFIG.fatigue.tired) return '숨 좀 돌리고 다음 보초를 서겠습니다.';
    if (FT.service(m) >= 4) return '새로 온 친구들에겐 제가 길을 알려 주죠.';
    const roster = run.history.at(-1)?.honors?.roster;
    if (roster && !roster.some(u => u.name === m.name)) return '제 짐은 어느 천막에 풀면 됩니까?';
    return null;
  }

  // 전장에서 겪을 악조건, 지형이나 적장, 평소 대화 순서다. 마지막 출전의 인사는 그대로 앞에 둔다.
  FT.campTalk = function (run, m, index = 0, option = null) {
    const choices = lines[m.type] || lines.sword;
    const praise = !option && commend(run, m);
    // 밤에도 부상과 피로에 관한 인사는 병과별 대답보다 먼저 듣는다.
    const opening = praise && FT.isHero(m.type) ? [praise] : [greeting(run, m), praise];
    const advice = tactics[m.type];
    if (advice && option) {
      for (const id of option.perils) opening.push(advice[perilTopic(id, option.n)]);
      opening.push(advice[option.boss || option.map]);
    }
    const topics = opening.filter(Boolean);
    const turn = Math.abs(index) % (topics.length + choices.length);
    if (turn < topics.length) return topics[turn];
    const offset = FT.isHero(m.type) ? 0 : m.name.charCodeAt(0);
    return choices[(offset + turn - topics.length) % choices.length];
  };
})();
