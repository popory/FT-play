// 효과음. data/clips/의 녹음을 여기 적힌 층(layers)대로 겹쳐 소리를 만든다. 계산은 ui/sound/synth.js, 재생은 ui/sound.js가 맡는다.
//
// 소리: gain(들리는 크기. 모든 소리를 같은 크기로 맞춘 뒤 곱한다), gap(같은 소리를 다시 낼 최소 간격, 초), takes(번갈아 쓸 수),
//   vary(만들 때마다 높이가 달라지는 정도. 0이면 음정이 정확하다), wet(울림의 양), drive(세게 눌러 두껍게), ui(거리와 방향을 따지지 않는 소리),
//   first(난전에서도 밀려나지 않는 순서. 기본 1, 3이면 다른 소리에 눌리지 않는 길로 나간다), duck([전투 소리를 줄이는 비율, 초])
// 층: of에 적은 녹음을 만들 때마다 번갈아 쓴다. v(들리는 크기의 비율), t(길이), at(시작 시각), skip(번갈아 쓸 때 몇 칸 건너뛸지), rate(빠르기이자 높이),
//   f(맞출 음. 악기만), from(건너뛸 앞부분), a와 z(서서히 커지고 작아지는 시간), lp와 hp(이 높이의 위와 아래를 깎는다)
// 계산으로 만든 소리는 기계음처럼 들려 쓰지 않는다. 새 소리도 녹음을 data/clips/에 담아 만든다. 출처와 이용 조건을 함께 적는다.
(function () {
  // 음악처럼 들리는 신호는 모두 라장조 안에서 골라, 겹쳐 울려도 부딪히지 않는다.
  const D2 = 73.4, FS2 = 92.5, D3 = 146.8, FS3 = 185, A3 = 220, B3 = 246.9, CS4 = 277.2, D4 = 293.7, FS4 = 370, A4 = 440, D5 = 587.3, FS5 = 740, A5 = 880, D6 = 1174.7;

  // 녹음을 부르는 짧은 이름
  const all = (name, n, from = 1) => Array.from({ length: n }, (_, i) => name + (from + i));
  const clip = (of, v, t = 0.5, more) => ({ of, v, t, ...more });
  const PUNCH = all('punch', 6), THUD = all('thud', 6), HEAVY = all('heavy', 4), CLASH = all('clash', 9), RING = all('ring', 4), CLANK = all('clank', 6), HAFT = all('haft', 6), EDGE = all('edge', 5);
  const WHOOSH = ['jab1', 'sweep2', 'swing3', 'jab2', 'sweep1', 'jab3', 'swing1'], SWEEP = ['sweep2', 'sweep1', 'sweep3', 'jab2'], STRING = all('string', 5), ARROW = all('arrow', 3);
  const CLOTH = all('cloth', 2), GEAR = ['armor1', 'mail1', 'mail2'], STONES = all('stones', 4), FIRE = all('fire', 4), WAR = all('war', 3), TOM = all('tom', 3);

  // 나팔은 짧은 음과 긴 음을 따로 녹음한 것에서 가까운 음을 골라 맞춘다.
  const LONG = { trumpet: ['trumpetG4', 'trumpetA4', 'trumpetD5'], horn: ['hornD3', 'hornF3', 'hornA3', 'hornC4'], bone: ['boneF2', 'boneD3', 'boneF3', 'boneC4'] };
  const SHORT = { trumpet: ['trumpetD4s', 'trumpetG4s', 'trumpetA4s'], horn: ['hornD3s'], bone: ['boneAs3s', 'boneD4s'] };
  const horn = (who, f, at, t, v = 1) => t < 0.35 ? clip(SHORT[who], v, t + 0.16, { f, at, z: 0.12 }) : clip(LONG[who], v, t, { f, at, z: Math.min(0.5, t * 0.4), from: t < 0.9 ? 0.04 : 0 });
  const HARP = ['harpG3', 'harpB3', 'harpD4', 'harpF4', 'harpA4', 'harpE5', 'harpG5', 'harpB5', 'harpD6'];
  const harp = (notes, gap, t, v = 1, at = 0) => notes.map((f, i) => clip(HARP, v * (0.75 + 0.25 * i / notes.length), t, { f, at: at + i * gap, z: t * 0.6 }));
  const drum = (at, v = 1, skip = 0, rate = 1) => [clip(WAR, v, 0.8, { at, skip, rate, z: 0.3 }), clip(TOM, v * 0.55, 0.4, { at, skip, rate: rate * 0.8 })];

  // 조작 캐릭터와 주변 병사를 나눠 섞는다. 시간은 초, 필터는 주파수와 데시벨이다.
  FT.SOUND_MIX = {
    music: { gain: 0.48, homeIn: 0.55, homeOut: 0.32, battleIn: 0.12, ending: 0.42, pause: 0.045 },
    player: { rank: 2.5, weight: [165, 2.4], edge: [4100, -1.6], swing: 0.32 },
    crowd: { lowCut: 105, edge: [2450, -4.5], dip: 0.63, attack: 0.006, hold: 0.052, release: 0.068 },
    impact: { light: 5, heavy: 30, gain: [0.88, 1.1], pitch: [1.035, 0.91] },
    room: { lowCut: 215, highCut: 6100, predelay: 0.019, decay: 6.8, close: 0.72, far: 2.6 }
  };

  FT.SOUNDS = {
    // 휘두르기. 칼과 창을 실제로 휘두른 소리에 옷자락이 따라온다.
    swing:  { gain: 0.2, gap: 0.05, takes: 7, vary: 0.1, wet: 0.05, layers: [clip(WHOOSH, 1, 0.36, { rate: 0.9 }), clip(CLOTH, 0.14, 0.3, { at: 0.06 })] },
    heavy:  { gain: 0.27, gap: 0.06, takes: 4, vary: 0.1, wet: 0.06, layers: [clip(SWEEP, 1, 0.5, { rate: 0.68 }), clip(CLOTH, 0.22, 0.3, { at: 0.12, rate: 0.85 })] },
    thrust: { gain: 0.17, gap: 0.05, takes: 6, vary: 0.1, wet: 0.05, layers: [clip(all('jab', 3), 1, 0.25, { rate: 1.12 }), clip(CLOTH, 0.18, 0.2, { rate: 1.2 })] },

    // 맞는 소리. 주먹과 몽둥이로 때린 녹음에 날이 스치는 소리, 나무 자루, 갑옷을 무기마다 달리 겹친다.
    cut:    { gain: 0.42, gap: 0.04, takes: 8, vary: 0.09, wet: 0.08, layers: [clip(PUNCH, 1, 0.35), clip(EDGE, 0.42, 0.22), clip(THUD, 0.6, 0.3, { skip: 2 }), clip(GEAR, 0.16, 0.3, { at: 0.02 })] },
    chop:   { gain: 0.48, gap: 0.05, takes: 8, vary: 0.09, wet: 0.09, layers: [clip(PUNCH, 0.9, 0.35, { rate: 0.85 }), clip(HAFT, 0.45, 0.25, { rate: 0.8 }), clip(THUD, 0.8, 0.3, { rate: 0.9 }), clip(EDGE, 0.22, 0.2, { rate: 0.75, skip: 1 }), clip(GEAR, 0.18, 0.3, { at: 0.03 })] },
    stab:   { gain: 0.37, gap: 0.04, takes: 6, vary: 0.09, wet: 0.07, layers: [clip(PUNCH, 1, 0.22, { rate: 1.12, skip: 3 }), clip(EDGE, 0.3, 0.12, { rate: 1.1, skip: 2 }), clip(CLOTH, 0.3, 0.2, { at: 0.015 })] },
    bash:   { gain: 0.46, gap: 0.05, takes: 8, vary: 0.09, wet: 0.09, layers: [clip(THUD, 1, 0.35), clip(PUNCH, 0.7, 0.35, { rate: 0.75, skip: 1 }), clip(HAFT, 0.4, 0.2, { rate: 0.62, skip: 4 }), clip(GEAR, 0.25, 0.3, { at: 0.02 })] },
    arrow:  { gain: 0.33, gap: 0.05, takes: 6, vary: 0.1, wet: 0.07, layers: [clip(HAFT, 0.7, 0.18, { rate: 1.15 }), clip(PUNCH, 0.8, 0.25, { rate: 1.15, skip: 2 }), clip(CLOTH, 0.25, 0.2, { at: 0.01 })] },
    clang:  { gain: 0.36, gap: 0.05, takes: 9, vary: 0.08, wet: 0.14, layers: [clip(CLASH, 1, 0.4), clip(THUD, 0.3, 0.25), clip(GEAR, 0.14, 0.3, { at: 0.02 })] },
    clank:  { gain: 0.38, gap: 0.05, takes: 6, vary: 0.08, wet: 0.12, layers: [clip(CLANK, 1, 0.35, { rate: 0.8 }), clip(THUD, 0.7, 0.3, { skip: 3 }), clip(GEAR, 0.3, 0.35, { at: 0.02 })] },
    flank:  { gain: 0.58, gap: 0.05, takes: 6, vary: 0.08, wet: 0.14, drive: 1.3, first: 2, layers: [clip(HEAVY, 1, 0.45), clip(PUNCH, 0.8, 0.35, { rate: 0.9 }), clip(EDGE, 0.5, 0.25), clip(CLASH, 0.3, 0.35, { skip: 4 }), clip(GEAR, 0.25, 0.3, { at: 0.03 })] },
    hurt:   { gain: 0.72, gap: 0.09, takes: 6, vary: 0.07, wet: 0.09, drive: 1.4, first: 2, layers: [clip(HEAVY, 1, 0.45, { rate: 0.85 }), clip(THUD, 0.8, 0.3, { rate: 0.85, skip: 1 }), clip(CLANK, 0.35, 0.3, { rate: 0.65 }), clip(GEAR, 0.35, 0.35, { at: 0.02 })] },

    // 쏘기와 마법
    bow:    { gain: 0.25, gap: 0.05, takes: 6, vary: 0.09, wet: 0.06, layers: [clip(STRING, 1, 0.2, { rate: 0.85 }), clip(ARROW, 0.4, 0.35, { at: 0.012, rate: 1.1, a: 0.01, z: 0.2 })] },
    cast:   { gain: 0.32, gap: 0.08, takes: 4, vary: 0.08, wet: 0.16, layers: [clip(FIRE, 1, 0.65, { rate: 0.9, a: 0.02, z: 0.3, lp: 6500 }), clip(SWEEP, 0.55, 0.45, { rate: 0.6 })] },
    blast:  { gain: 0.68, gap: 0.07, takes: 4, vary: 0.08, wet: 0.22, drive: 1.5, layers: [clip(all('boom', 2), 1, 0.9, { rate: 0.9, z: 0.5 }), clip(HEAVY, 0.8, 0.45, { rate: 0.7 }), clip(FIRE, 0.75, 0.9, { rate: 0.75, z: 0.5, skip: 1, lp: 5500 }), clip(STONES, 0.3, 0.6, { at: 0.08, rate: 0.85 })] },
    heal:   { gain: 0.22, gap: 0.16, takes: 3, vary: 0, wet: 0.34, layers: [...harp([D4, A4, D5, FS5, A5], 0.055, 0.8, 0.9), clip(CLOTH, 0.16, 0.3, { rate: 0.8 })] },
    song:   { gain: 0.32, gap: 0.4, takes: 3, vary: 0, wet: 0.24, layers: [...harp([D3, A3, D4, FS4, A4], 0.03, 1, 0.9), ...harp([D5, A4, FS5], 0.13, 0.7, 0.7, 0.24)] },
    ward:   { gain: 0.24, gap: 0.18, takes: 3, vary: 0, wet: 0.32, layers: [clip(SWEEP, 0.7, 0.5, { rate: 0.75 }), ...harp([D4, A4, D5], 0.035, 0.8, 0.8), clip(GEAR, 0.25, 0.35, { at: 0.05, skip: 1 })] },
    block:  { gain: 0.27, gap: 0.07, takes: 6, vary: 0.08, wet: 0.16, layers: [clip(CLANK, 0.9, 0.3, { rate: 0.9, skip: 2 }), clip(HAFT, 0.6, 0.25, { rate: 0.7 }), clip(THUD, 0.6, 0.3)] },
    shatter: { gain: 0.38, gap: 0.12, takes: 4, vary: 0.08, wet: 0.22, layers: [clip(RING, 0.8, 0.4), clip(HAFT, 0.7, 0.3, { rate: 0.75 }), clip(['coins1', 'coins3'], 0.45, 0.45, { at: 0.02, rate: 1.25 }), clip(STONES, 0.5, 0.5, { at: 0.03, rate: 1.2 }), clip(THUD, 0.5, 0.3)] },

    // 제 방법으로 싸우는 병과. 옷자락은 날갯짓, 걸쇠와 쇠붙이는 덫, 동전과 사슬 갑옷은 쇠사슬이 된다.
    falcon: { gain: 0.3, gap: 0.09, takes: 4, vary: 0.08, wet: 0.08, layers: [0, 0.11, 0.22].map((at, i) => clip(CLOTH, 1 - i * 0.2, 0.2, { at, rate: 1.05 + i * 0.08, skip: i, z: 0.1 })).concat(clip(SWEEP, 0.5, 0.4, { at: 0.04, rate: 1.05 })) },
    trap:   { gain: 0.24, gap: 0.09, takes: 4, vary: 0.08, wet: 0.06, layers: [clip(all('latch', 2), 1, 0.3, { rate: 0.85 }), clip(GEAR, 0.5, 0.35, { at: 0.03 }), clip(THUD, 0.5, 0.25, { at: 0.09 })] },
    snap:   { gain: 0.52, gap: 0.07, takes: 6, vary: 0.07, wet: 0.14, drive: 1.3, first: 2, layers: [clip(CLASH, 1, 0.35, { rate: 0.82 }), clip(CLANK, 0.8, 0.3, { rate: 0.75, skip: 2 }), clip(HAFT, 0.5, 0.2, { rate: 0.8 }), clip(THUD, 0.6, 0.3)] },
    hook:   { gain: 0.42, gap: 0.08, takes: 6, vary: 0.08, wet: 0.1, layers: [clip(SWEEP, 0.8, 0.4, { rate: 0.85 }), clip(['mail1', 'mail2'], 0.9, 0.45, { at: 0.02, rate: 1.1 }), clip(all('coins', 4), 0.35, 0.4, { at: 0.05, rate: 0.8 }), clip(CLANK, 0.7, 0.3, { at: 0.12, rate: 0.85 })] },
    raise:  { gain: 0.42, gap: 0.2, takes: 3, vary: 0, wet: 0.4, first: 2, layers: [clip(FIRE, 0.8, 0.9, { rate: 0.6, a: 0.08, z: 0.5, lp: 3800 }), ...harp([D3, A3, D4, FS4], 0.09, 1, 0.8), horn('bone', D3, 0.05, 0.9, 0.4)] },

    // 영웅의 움직임
    spin:   { gain: 0.6, gap: 0.1, takes: 4, vary: 0.07, wet: 0.16, first: 2, layers: [...[0, 0.12, 0.24].map((at, i) => clip(WHOOSH, 0.75 + i * 0.12, 0.4, { at, rate: 0.75 + i * 0.1, skip: i * 2 })), clip(CLOTH, 0.3, 0.3, { at: 0.1 }), clip(all('draw', 2), 0.16, 0.5, { at: 0.05 })] },
    tumble: { gain: 0.38, gap: 0.1, takes: 5, vary: 0.08, wet: 0.07, first: 2, layers: [clip(CLOTH, 1, 0.35, { rate: 0.8 }), clip(CLOTH, 0.7, 0.3, { at: 0.17, skip: 1 }), clip(THUD, 0.8, 0.3, { at: 0.2, rate: 0.8 }), clip(GEAR, 0.4, 0.35, { at: 0.21 }), clip(STONES, 0.2, 0.4, { at: 0.2, lp: 4000 })] },
    dodge:  { gain: 0.5, gap: 0.1, takes: 4, vary: 0.03, wet: 0.36, first: 3, layers: [clip(SWEEP, 1, 0.4, { rate: 1.15 }), clip(all('draw', 2), 0.7, 0.55, { at: 0.03, a: 0.03, z: 0.25 }), clip(['ring3', 'ring4'], 0.3, 0.45, { at: 0.05, z: 0.3 })] },
    counter: { gain: 0.86, gap: 0.1, takes: 4, vary: 0.05, wet: 0.26, drive: 1.4, first: 3, duck: [0.55, 0.25], layers: [clip(RING, 1, 0.5, { rate: 0.9 }), clip(CLASH, 0.7, 0.4, { rate: 0.8 }), clip(HEAVY, 0.9, 0.45), clip(EDGE, 0.45, 0.25), clip(all('boom', 2), 0.5, 0.5, { z: 0.3 })] },
    chain:  { gain: 0.34, gap: 0.14, takes: 2, vary: 0, wet: 0.22, first: 2, layers: [...harp([D5, A5], 0.05, 0.55, 1), clip(TOM, 0.6, 0.35), clip(['wood2', 'wood5'], 0.35, 0.2)] },

    // 큰 충격
    slam:   { gain: 1, gap: 0.2, takes: 4, vary: 0.06, wet: 0.3, drive: 1.7, first: 3, duck: [0.45, 0.45], layers: [clip(all('boom', 2), 1.1, 1.3, { rate: 0.8, z: 0.7 }), clip(HEAVY, 1, 0.5, { rate: 0.65 }), clip(['rock'], 0.6, 0.4, { rate: 0.7 }), clip(STONES, 0.5, 0.7, { at: 0.06, rate: 0.75 }), clip(STONES, 0.35, 0.7, { at: 0.25, rate: 0.9, skip: 1 })] },
    crash:  { gain: 0.9, gap: 0.2, takes: 4, vary: 0.07, wet: 0.26, drive: 1.5, first: 3, duck: [0.5, 0.4], layers: [clip(all('boom', 2), 0.9, 0.9, { z: 0.5 }), clip(HEAVY, 1, 0.5, { rate: 0.8 }), clip(HAFT, 0.7, 0.3, { rate: 0.55 }), clip(CLANK, 0.5, 0.35, { rate: 0.6, at: 0.02 }), clip(STONES, 0.45, 0.6, { at: 0.05 }), clip(GEAR, 0.5, 0.4, { at: 0.06, rate: 0.85 })] },
    warn:   { gain: 0.62, gap: 0.3, takes: 2, vary: 0, wet: 0.2, first: 3, duck: [0.6, 0.45], layers: [horn('bone', D4, 0, 0.12, 0.8), horn('bone', D4, 0.17, 0.3, 1), horn('horn', D3, 0, 0.12, 0.6), horn('horn', D3, 0.17, 0.3, 0.8), ...drum(0, 0.8), ...drum(0.17, 1, 1)] },
    roar:   { gain: 0.95, gap: 0.5, takes: 4, vary: 0.05, wet: 0.34, drive: 1.6, first: 3, duck: [0.4, 0.9], layers: [clip(all('roar', 2), 1, 1.9, { rate: 1.15, z: 0.8 }), clip(all('beast', 4), 0.95, 1.3, { rate: 0.55, at: 0.05, z: 0.3 }), clip(all('beast', 4), 0.4, 1.1, { rate: 0.72, at: 0.12, skip: 1, z: 0.3 })] },

    // 쓰러지는 소리
    fall:   { gain: 0.36, gap: 0.07, takes: 6, vary: 0.1, wet: 0.09, layers: [clip(CLOTH, 0.7, 0.3, { rate: 0.85 }), clip(THUD, 1, 0.33, { at: 0.09, rate: 0.85 }), clip(GEAR, 0.6, 0.4, { at: 0.1 }), clip(PUNCH, 0.3, 0.3, { at: 0.17, rate: 0.7 })] },
    lost:   { gain: 0.58, gap: 0.2, takes: 2, vary: 0, wet: 0.42, first: 3, duck: [0.65, 0.6], layers: [...drum(0, 0.8, 0, 0.75), horn('horn', D4, 0.04, 0.5, 0.7), horn('horn', B3, 0.4, 1.1, 0.9), horn('bone', FS3, 0.42, 1.05, 0.35), clip(['gong'], 0.3, 1.8, { z: 1 })] },
    rally:  { gain: 0.42, gap: 0.25, takes: 2, vary: 0, wet: 0.26, first: 2, layers: [horn('trumpet', D4, 0, 0.12, 0.75), horn('trumpet', A4, 0.1, 0.12, 0.8), horn('trumpet', D5, 0.2, 0.6, 0.9), horn('horn', A3, 0.2, 0.55, 0.5), ...drum(0, 0.5), ...drum(0.2, 0.7, 1)] },

    // 명령. 소리만 듣고도 무슨 명령인지 구별되게 한다. 돌격은 올라가고 후퇴는 내려간다.
    charge:  { gain: 0.62, takes: 2, vary: 0, wet: 0.3, ui: true, duck: [0.65, 0.4], layers: [horn('trumpet', D4, 0, 0.12, 0.8), horn('trumpet', A4, 0.14, 0.75, 1), horn('bone', D4, 0.14, 0.72, 0.6), horn('horn', A3, 0.14, 0.72, 0.5), ...drum(0, 0.7), ...drum(0.14, 0.95, 1)] },
    gather:  { gain: 0.54, takes: 2, vary: 0, wet: 0.3, ui: true, duck: [0.7, 0.35], layers: [horn('horn', D4, 0, 0.8, 1), horn('trumpet', FS4, 0.02, 0.75, 0.5), horn('horn', A3, 0, 0.8, 0.7), horn('bone', D3, 0, 0.78, 0.5), ...drum(0, 0.6)] },
    hold:    { gain: 0.68, takes: 2, vary: 0, wet: 0.22, ui: true, duck: [0.7, 0.35], layers: [...drum(0, 0.9), ...drum(0.18, 1, 1), clip(HAFT, 0.7, 0.3, { rate: 0.6 }), clip(HAFT, 0.8, 0.3, { at: 0.18, rate: 0.6, skip: 2 }), clip(CLANK, 0.6, 0.35, { at: 0.18, rate: 0.6 }), clip(GEAR, 0.6, 0.4, { at: 0.19 })] },
    retreat: { gain: 0.56, takes: 2, vary: 0, wet: 0.34, ui: true, duck: [0.7, 0.4], layers: [horn('trumpet', A4, 0, 0.16, 0.9), horn('horn', D4, 0.18, 0.9, 1), horn('bone', D4, 0.18, 0.85, 0.5), horn('horn', A3, 0.19, 0.85, 0.65), ...drum(0.18, 0.5, 0, 0.85)] },
    rotate:  { gain: 0.62, takes: 2, vary: 0, wet: 0.26, ui: true, duck: [0.7, 0.4], layers: [...drum(0, 0.8), ...drum(0.13, 0.85, 1), ...drum(0.26, 1.1, 2), horn('trumpet', FS4, 0.26, 0.6, 0.55), horn('horn', D4, 0.26, 0.65, 0.8)] },
    arrive:  { gain: 0.72, gap: 1, takes: 2, vary: 0, wet: 0.38, ui: true, duck: [0.55, 0.9], layers: [horn('bone', D3, 0, 0.6, 1), horn('bone', D3 * 1.0595, 0.42, 1.3, 1), horn('horn', D3 * 1.0595, 0.42, 1.3, 0.8), horn('bone', D2, 0.42, 1.3, 0.7), clip(['gong'], 0.45, 2.2, { z: 1.2 }), ...drum(0, 0.75, 0, 0.7), clip(all('boom', 2), 1, 1.4, { at: 0.42, rate: 0.85, z: 0.7 })] },

    // 슬롯. 릴은 나무토막이 걸리는 소리를 점점 드물게 이어 붙인다.
    roll:    { gain: 0.3, takes: 2, vary: 0, wet: 0.12, ui: true, layers: Array.from({ length: 16 }, (_, i) => clip(TOM, (i % 2 ? 0.7 : 1) * (0.6 + i * 0.025), 0.2, { skip: i, at: 0.07 * i, rate: 1.3, lp: 2200, z: 0.12 })) }, // 릴이 도는 동안의 낮은 북 연타
    reel:    { gain: 0.52, takes: 4, vary: 0.04, wet: 0.12, ui: true, layers: [clip(['wood3', 'wood5'], 1, 0.25, { rate: 0.8 }), clip(all('latch', 2), 0.5, 0.2, { at: 0.004 }), clip(TOM, 0.6, 0.35)] },
    join:    { gain: 0.52, takes: 2, vary: 0, wet: 0.3, ui: true, layers: [horn('trumpet', A4, 0, 0.12, 0.8), horn('trumpet', D5, 0.13, 0.7, 0.9), horn('horn', D4, 0.13, 0.7, 0.6), ...drum(0.13, 0.8), clip(GEAR, 0.4, 0.4, { at: 0.13 })] },
    jackpot: { gain: 0.74, takes: 1, vary: 0, wet: 0.32, ui: true, duck: [0.45, 1.3], layers: [...harp([D4, FS4, A4, D5, FS5, A5, D6], 0.075, 0.9, 0.8), horn('horn', D4, 0.52, 1.25, 0.7), horn('trumpet', A4, 0.52, 1.25, 0.75), horn('trumpet', D5, 0.53, 1.22, 0.7), horn('bone', D3, 0.52, 1.25, 0.5), clip('cymbal1', 0.35, 1.7, { at: 0.52, z: 0.8 }), ...drum(0.52, 1), clip(['coins4'], 0.4, 1.3, { at: 0.6, z: 0.6 })] },

    // 본편 장면. 종은 징을 높여서 만든 임시 소리다. 실제 종을 녹음한 것이 생기면 bell의 첫 층만 바꾼다.
    bell:  { gain: 0.6, gap: 0.2, takes: 2, vary: 0.01, wet: 0.5, ui: true, layers: [clip(['gong'], 1, 3, { rate: 1.9, z: 2.2 }), clip(['gong'], 0.45, 3, { rate: 2.85, z: 1.8 }), clip(['ring3', 'ring4'], 0.16, 0.5, { rate: 0.6, z: 0.4 })] },
    gate:  { gain: 0.6, gap: 0.5, takes: 1, vary: 0, wet: 0.36, ui: true, layers: [clip(all('latch', 2), 0.7, 0.3, { rate: 0.55 }), clip(HAFT, 0.8, 0.4, { at: 0.1, rate: 0.42 }), clip(['rock'], 0.7, 1, { at: 0.35, rate: 0.45, z: 0.6 }), clip(HAFT, 0.5, 0.4, { at: 0.75, rate: 0.36, skip: 2 }), clip(all('boom', 2), 0.7, 1.2, { at: 1.15, rate: 0.6, z: 0.8 })] },

    // 화면
    click: { gain: 0.26, gap: 0.03, takes: 3, vary: 0.05, wet: 0.03, ui: true, layers: [clip(['wood2', 'wood5', 'wood3'], 1, 0.12, { rate: 1.1, lp: 5200 })] }, // 한 번만 부딪히는 녹음을 쓴다. 여러 번 부딪히면 누른 뒤에 틱틱거린다
    coin:  { gain: 0.36, gap: 0.05, takes: 3, vary: 0.04, wet: 0.1, ui: true, layers: [clip(all('coins', 3), 1, 0.55)] },
    gain:  { gain: 0.42, takes: 2, vary: 0, wet: 0.3, ui: true, layers: [...harp([D3, D4, A4, D5, FS5, A5], 0.062, 1, 1), clip(['coins2', 'coins3'], 0.25, 0.5, { at: 0.28 })] },
    win:   { gain: 0.86, vary: 0, wet: 0.38, ui: true, duck: [0.3, 2.4], layers: [
      ...[0, 0.17].flatMap(at => [horn('trumpet', D4, at, 0.12, 0.8), horn('bone', D4, at, 0.12, 0.6)]), horn('trumpet', FS4, 0.34, 0.12, 0.9), horn('bone', A3, 0.34, 0.12, 0.6),
      horn('trumpet', A4, 0.51, 1.75, 0.85), horn('trumpet', D5, 0.51, 1.75, 0.9), horn('horn', FS3, 0.52, 1.72, 0.6), horn('horn', D4, 0.51, 1.75, 0.7), horn('bone', D3, 0.51, 1.75, 0.8),
      ...drum(0, 0.7), ...drum(0.17, 0.7, 1), ...drum(0.34, 0.85, 2), clip(all('boom', 2), 1.1, 1.5, { at: 0.51, z: 0.8 }), clip('cymbal1', 0.45, 1.9, { at: 0.51, z: 1 })] },
    lose:  { gain: 0.8, vary: 0, wet: 0.42, ui: true, duck: [0.3, 2.6], layers: [
      horn('horn', D4, 0, 0.5, 0.8), horn('horn', CS4, 0.37, 0.5, 0.8), horn('horn', B3, 0.74, 1.75, 0.95), horn('bone', FS3, 0.75, 1.7, 0.6), horn('bone', FS2, 0.75, 1.7, 0.7),
      ...drum(0, 0.75, 0, 0.75), clip(all('boom', 2), 1, 1.6, { at: 0.74, rate: 0.75, z: 0.9 }), clip(['gong'], 0.4, 2.6, { at: 0.74, z: 1.4 })] }
  };
})();
