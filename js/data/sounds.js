// 효과음. 파일 없이 여기 적힌 층(layers)을 겹쳐 소리를 만든다. 계산은 ui/sound/synth.js, 재생은 ui/sound.js가 맡는다.
//
// 소리: gain(들리는 크기. 모든 소리를 같은 크기로 맞춘 뒤 곱한다), gap(같은 소리를 다시 낼 최소 간격, 초), takes(서로 다른 녹음의 수),
//   vary(녹음마다 높이가 달라지는 정도. 0이면 음정이 정확하다), wet(울림의 양), drive(세게 눌러 두껍게), ui(거리와 방향을 따지지 않는 소리),
//   first(난전에서도 밀려나지 않는 순서. 기본 1, 3이면 다른 소리에 눌리지 않는 길로 나간다), duck([전투 소리를 줄이는 비율, 초])
// 층: wave, v(들리는 크기의 비율), at(시작 시각), t(길이), a(커지는 시간), h(머무는 시간), d(줄어드는 빠르기), scatter(잘게 흩뿌린다)
//   strike: of에 적은 재질이 부딪히는 소리. f는 물체의 크기에 따른 기준 높이, hits는 [닿는 횟수, 초], contact는 닿는 시간, own은 늘 같은 물체
//   air: 공기를 가르는 소리. noise: 거친 소음(lp, bp, hp로 깎고 rough와 grain으로 거칠게, grit으로 알갱이처럼)
//   pluck: 튕긴 줄. brass: men명이 부는 나팔. growl: 짐승의 목청
//   f, lp, bp, hp, grit은 숫자이거나, 시간에 따라 거쳐 가는 값의 목록이다.
// 순음을 길게 끌거나 미끄러뜨리면 전자음으로 들린다. 새 소리도 부딪히고, 긁히고, 튕기고, 부는 것에서 고른다.
(function () {
  // 재질. 기준 높이의 배수로 늘어선 떨림(modes 또는 law, gap, more)이 life초 동안 잦아든다.
  //   jitter: 물체마다 다른 정도, tilt: 높은 떨림이 약한 정도, fall: 높은 떨림이 빨리 사라지는 정도, twin: 일렁임, bright: 부딪히는 면의 단단함, slap: 떨림 없이 들리는 충격
  FT.MATERIALS = {
    blade: { law: 'bar', count: 8, more: [18, 2.2, 2.3], jitter: 0.06, tilt: -0.15, life: 0.12, fall: 0.25, twin: 0.007, contact: 0.00025, bright: 15000, slap: 0.5 },
    plate: { law: 'plate', gap: 0.47, count: 30, jitter: 0.2, tilt: 0, life: 0.045, fall: 0.3, twin: 0.014, contact: 0.0005, bright: 9000, slap: 0.8 },
    iron: { law: 'bar', count: 7, more: [16, 1.7, 1.7], jitter: 0.06, tilt: 0.05, life: 0.22, fall: 0.4, twin: 0.005, contact: 0.0004, bright: 9000, slap: 0.6 },
    body: { law: 'plate', gap: 0.8, count: 18, jitter: 0.35, tilt: 0.3, life: 0.017, fall: 0.4, contact: 0.002, bright: 4200, slap: 1 },
    ground: { law: 'plate', gap: 0.8, count: 18, jitter: 0.35, tilt: 0.45, life: 0.042, fall: 0.55, contact: 0.004, bright: 2400, slap: 1 },
    wood: { law: 'plate', gap: 0.9, count: 18, jitter: 0.3, tilt: 0.25, life: 0.016, fall: 0.45, contact: 0.0004, bright: 6500, slap: 0.9 },
    stone: { law: 'plate', gap: 0.6, count: 16, jitter: 0.3, tilt: 0.1, life: 0.009, fall: 0.25, contact: 0.0004, bright: 8000, slap: 1 },
    skin: { modes: [1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501, 3.652, 4.06, 4.6, 5.13, 6.2, 7.4, 9.1, 11.3], jitter: 0.03, tilt: 0.25, life: 0.13, fall: 0.6, contact: 0.0012, bright: 4600, slap: 1 },
    glass: { law: 'plate', gap: 0.83, count: 16, jitter: 0.25, tilt: 0, life: 0.06, fall: 0.35, twin: 0.005, contact: 0.0002, bright: 15000, slap: 0.4 },
    bell: { modes: [0.5, 1, 1.19, 1.5, 2, 2.51, 2.66, 3.01, 4.17, 5.43, 6.8, 8.2], jitter: 0.005, tilt: 0.15, life: 0.75, fall: 0.8, twin: 0.002, contact: 0.0008, bright: 7000, slap: 0.4 },
    coin: { law: 'plate', gap: 0.62, count: 9, jitter: 0.12, tilt: -0.1, life: 0.055, fall: 0.2, twin: 0.011, contact: 0.00015, bright: 17000, slap: 0.4 }
  };

  // 음악처럼 들리는 신호는 모두 라장조 안에서 골라, 겹쳐 울려도 부딪히지 않는다.
  const FS2 = 92.5, D3 = 146.8, FS3 = 185, A3 = 220, B3 = 246.9, CS4 = 277.2, D4 = 293.7, FS4 = 370, A4 = 440, D5 = 587.3, FS5 = 740, A5 = 880, D6 = 1174.7;

  // 여러 소리에 되풀이해 쓰는 재료
  const hit = (of, f, v, more) => ({ wave: 'strike', of, f, v, t: 0.3, ...more });
  const flesh = (f, v, more) => hit('body', f, v, { t: 0.18, hits: [3, 0.014], ...more });
  const rub = (bp, t, v, more) => ({ wave: 'noise', bp, t, v, a: 0.004, d: 2, rough: 1, grain: 55, ...more });   // 천과 가죽이 스치는 소리
  const gear = (at, v, over = 0.14) => hit('plate', 1300, v, { at, t: 0.06, d: 0.5, scatter: { n: 9, over, skew: 1.2, spread: 0.45 } }); // 몸에 걸친 쇠붙이가 달그락거리는 소리
  const dust = (grit, t, v, more) => ({ wave: 'noise', grit, bp: [3000, 1500], q: 0.5, t, v, a: 0.002, d: 1.5, rough: 0.8, ...more });
  const horn = (f, at, t, v = 1, bright = 1, men = 3) => ({ wave: 'brass', f, at, t, v, bright, men });
  const drum = (at, v = 1, f = 68, more) => [hit('skin', f, v, { at, t: 0.6, own: Math.round(f), ...more }), flesh(f * 2.6, v * 0.45, { at }), rub([1700, 800], 0.06, v * 0.3, { at, a: 0.001, d: 3 })];
  const harp = (notes, gap, t, v = 1, at = 0) => notes.map((f, i) => ({ wave: 'pluck', f, hard: 0.45, ring: t * 1.3, at: at + i * gap, t, v: v * (0.75 + 0.25 * i / notes.length) }));
  const crash = (at, t, v) => [{ wave: 'noise', hp: [4200, 3000], t, at, v, a: 0.002, d: 3.6, rough: 0.35, grain: 60 }, hit('plate', 620, v * 0.7, { at, t, d: 5, hits: [5, 0.02] })];

  // 조작 캐릭터와 주변 병사를 나눠 섞는다. 시간은 초, 필터는 주파수와 데시벨이다.
  FT.SOUND_MIX = {
    player: { rank: 2.5, weight: [165, 2.4], edge: [4100, -1.6], swing: 0.32 },
    crowd: { lowCut: 105, edge: [2450, -4.5], dip: 0.63, attack: 0.006, hold: 0.052, release: 0.068 },
    impact: { light: 5, heavy: 30, gain: [0.88, 1.1], pitch: [1.035, 0.91] },
    room: { lowCut: 215, highCut: 6100, predelay: 0.019, decay: 6.8, close: 0.72, far: 2.6 }
  };

  FT.SOUNDS = {
    // 휘두르기. 공기를 가르고 옷자락이 따라온다.
    swing:  { gain: 0.2, gap: 0.05, takes: 6, vary: 0.13, wet: 0.05, layers: [{ wave: 'air', f: 950, t: 0.25, lean: 1.3, v: 1 }, rub([1300, 700], 0.16, 0.16, { at: 0.05, a: 0.05 })] },
    heavy:  { gain: 0.27, gap: 0.06, takes: 5, vary: 0.13, wet: 0.06, layers: [{ wave: 'air', f: 490, t: 0.31, lean: 1.05, dark: 1, v: 1 }, rub([900, 500], 0.2, 0.2, { at: 0.08, a: 0.06 })] },
    thrust: { gain: 0.17, gap: 0.05, takes: 5, vary: 0.13, wet: 0.05, layers: [{ wave: 'air', f: 1430, t: 0.215, lean: 1.55, v: 1 }, rub([1700, 900], 0.1, 0.22, { a: 0.02 })] },

    // 맞는 소리. 무기마다 다르고, 몸과 옷과 쇠붙이가 함께 울린다.
    cut:    { gain: 0.42, gap: 0.04, takes: 6, vary: 0.12, wet: 0.08, layers: [rub([4400, 1850, 850], 0.125, 0.74, { a: 0.002, d: 2.4, grain: 85 }), flesh(124, 0.83), hit('ground', 83, 0.42, { at: 0.008, t: 0.17, contact: 0.006, bright: 1300 }), rub([1100, 600], 0.13, 0.5, { at: 0.012, grain: 38 }), gear(0.02, 0.16)] },
    chop:   { gain: 0.48, gap: 0.05, takes: 6, vary: 0.12, wet: 0.09, drive: 1.2, layers: [hit('wood', 300, 0.6, { t: 0.14, hits: [4, 0.018] }), flesh(105, 0.9, { hits: [4, 0.02] }), rub([3000, 1300, 700], 0.13, 0.85, { a: 0.0015, d: 2.4, grain: 70 }), gear(0.03, 0.2)] },
    stab:   { gain: 0.37, gap: 0.04, takes: 6, vary: 0.12, wet: 0.07, layers: [rub([4600, 2200], 0.06, 0.75, { a: 0.001, d: 2.6, grain: 120 }), flesh(135, 0.8, { hits: [2, 0.008], t: 0.12 }), rub([1200, 700], 0.1, 0.4, { at: 0.015, grain: 42 })] },
    bash:   { gain: 0.46, gap: 0.05, takes: 6, vary: 0.12, wet: 0.09, drive: 1.3, layers: [flesh(92, 0.92, { hits: [4, 0.022], bright: 2600 }), hit('skin', 81, 0.43, { at: 0.009, t: 0.2, bright: 1200, d: 0.6 }), hit('wood', 230, 0.55, { t: 0.14, hits: [3, 0.02] }), rub([1700, 700], 0.1, 0.65, { a: 0.0015, d: 2.6 }), gear(0.02, 0.3)] },
    arrow:  { gain: 0.33, gap: 0.05, takes: 6, vary: 0.14, wet: 0.07, layers: [rub([5200, 1900, 900], 0.05, 1, { a: 0.0008, d: 2.6, grain: 160 }), hit('wood', 380, 0.7, { t: 0.14, hits: [3, 0.012] }), flesh(150, 0.6, { t: 0.12 }), hit('wood', 300, 0.35, { at: 0.012, t: 0.12, hits: [9, 0.07], d: 0.8 })] },
    clang:  { gain: 0.36, gap: 0.05, takes: 7, vary: 0.13, wet: 0.14, layers: [hit('blade', 430, 1, { t: 0.55, hits: [4, 0.028] }), hit('blade', 560, 0.55, { t: 0.4, hits: [3, 0.035], d: 0.7 }), rub([6200, 3600], 0.13, 0.35, { a: 0.001, grain: 210 }), flesh(120, 0.4)] },
    clank:  { gain: 0.38, gap: 0.05, takes: 6, vary: 0.13, wet: 0.12, drive: 1.2, layers: [hit('plate', 290, 0.85, { t: 0.35, hits: [5, 0.026] }), hit('plate', 430, 0.5, { t: 0.25, hits: [3, 0.03] }), flesh(105, 0.55), rub([2800, 1300], 0.07, 0.4, { a: 0.001, grain: 120 }), gear(0.02, 0.3, 0.18)] },
    flank:  { gain: 0.58, gap: 0.05, takes: 5, vary: 0.1, wet: 0.14, drive: 1.5, first: 2, layers: [rub([5600, 2200, 900], 0.15, 0.9, { a: 0.001, d: 2.2, grain: 80 }), flesh(76, 1.1, { hits: [4, 0.02] }), hit('ground', 58, 0.6, { t: 0.25 }), hit('blade', 520, 0.45, { t: 0.45, hits: [3, 0.02] }), gear(0.03, 0.25)] },
    hurt:   { gain: 0.72, gap: 0.09, takes: 5, vary: 0.08, wet: 0.09, drive: 1.6, first: 2, layers: [flesh(66, 1.1, { hits: [4, 0.02], bright: 2800 }), hit('plate', 210, 0.6, { t: 0.25, hits: [4, 0.03] }), rub([1800, 700], 0.14, 0.7, { a: 0.0015, d: 2.2 }), hit('ground', 52, 0.5, { t: 0.25 })] },

    // 쏘기와 마법
    bow:    { gain: 0.25, gap: 0.05, takes: 6, vary: 0.12, wet: 0.06, layers: [hit('wood', 270, 0.6, { t: 0.12, hits: [4, 0.016] }), { wave: 'pluck', f: 112, hard: 0.35, ring: 0.13, t: 0.16, v: 0.6 }, rub([2600, 1300], 0.045, 0.55, { a: 0.001 }), { wave: 'air', f: 2600, at: 0.012, t: 0.2, lean: 0.75, v: 0.5 }] },
    cast:   { gain: 0.32, gap: 0.08, takes: 5, vary: 0.1, wet: 0.16, layers: [{ wave: 'noise', lp: [420, 1700, 700], rough: 1, grain: 24, t: 0.5, a: 0.13, d: 1.4, v: 1 }, { wave: 'air', f: 620, t: 0.42, lean: 0.9, dark: 1, v: 0.6 }, dust([260, 420, 140], 0.45, 0.35, { bp: [2600, 1900], a: 0.06 })] },
    blast:  { gain: 0.68, gap: 0.07, takes: 5, vary: 0.1, wet: 0.22, drive: 1.6, layers: [hit('ground', 44, 1, { t: 0.55, d: 1.8, hits: [5, 0.035], bright: 2200 }), { wave: 'noise', lp: [8000, 1800, 420], rough: 1, grain: 34, t: 0.8, a: 0.0015, d: 3, v: 1.15 }, dust([1500, 220, 40], 0.75, 0.4), hit('stone', 420, 0.25, { at: 0.08, t: 0.07, scatter: { n: 12, over: 0.5, spread: 0.6 } })] },
    heal:   { gain: 0.22, gap: 0.16, takes: 3, vary: 0, wet: 0.34, layers: [...harp([D4, A4, D5, FS5, A5], 0.05, 0.75, 0.8), hit('coin', 1900, 0.25, { t: 0.3, d: 1.6, scatter: { n: 8, over: 0.42, skew: 1.1, spread: 0.3 } }), { wave: 'air', f: 1700, t: 0.65, dark: 0.5, v: 0.32 }] },
    song:   { gain: 0.32, gap: 0.4, takes: 3, vary: 0, wet: 0.24, layers: [...harp([D3, A3, D4, FS4, A4], 0.028, 0.95, 0.9), ...harp([D5, A4, FS5], 0.13, 0.7, 0.7, 0.24)] },
    ward:   { gain: 0.24, gap: 0.18, takes: 3, vary: 0, wet: 0.32, layers: [{ wave: 'air', f: 1000, t: 0.55, lean: 0.75, v: 0.9 }, ...harp([D4, A4, D5], 0.03, 0.8, 0.6), hit('bell', A4, 0.22, { at: 0.04, t: 0.6, d: 0.4, contact: 0.004, bright: 3800, own: 9 }), rub([1800, 900], 0.3, 0.25, { a: 0.08, grain: 18 })] },
    block:  { gain: 0.27, gap: 0.07, takes: 5, vary: 0.08, wet: 0.16, layers: [hit('glass', 640, 0.7, { t: 0.2, hits: [5, 0.02] }), hit('plate', 520, 0.5, { t: 0.2, hits: [3, 0.01] }), flesh(150, 0.6), rub([3200, 1500], 0.07, 0.6, { a: 0.001 })] },
    shatter: { gain: 0.38, gap: 0.12, takes: 4, vary: 0.09, wet: 0.22, layers: [hit('glass', 720, 0.9, { t: 0.25, hits: [6, 0.03] }), hit('glass', 1700, 0.9, { t: 0.14, d: 0.7, at: 0.02, scatter: { n: 18, over: 0.45, skew: 2, spread: 0.5 } }), rub([7000, 4200], 0.12, 0.5, { a: 0.0008, grain: 180 }), flesh(120, 0.4)] },

    // 영웅의 움직임
    spin:   { gain: 0.6, gap: 0.1, takes: 4, vary: 0.08, wet: 0.16, first: 2, layers: [...[0, 0.13, 0.25].map((at, i) => ({ wave: 'air', f: 620 + i * 130, at, t: 0.26, lean: 1.2, v: 0.75 + i * 0.12 })), rub([1100, 700], 0.42, 0.3, { a: 0.1, grain: 22 }), hit('blade', 460, 0.22, { at: 0.06, t: 0.45, hits: [14, 0.2], d: 0.7 })] },
    tumble: { gain: 0.38, gap: 0.1, takes: 5, vary: 0.1, wet: 0.07, first: 2, layers: [rub([1500, 800], 0.32, 1, { a: 0.05, grain: 26, d: 1 }), flesh(88, 0.6, { at: 0.04 }), hit('ground', 62, 0.8, { at: 0.2, t: 0.22 }), flesh(105, 0.6, { at: 0.21 }), rub([1300, 600], 0.12, 0.7, { at: 0.2, a: 0.004, grain: 45 }), dust([500, 900, 200], 0.3, 0.35, { at: 0.06 }), gear(0.05, 0.25, 0.25)] },
    dodge:  { gain: 0.5, gap: 0.1, takes: 3, vary: 0.03, wet: 0.36, first: 3, layers: [{ wave: 'air', f: 1700, t: 0.3, lean: 0.8, v: 0.9 }, hit('blade', 640, 0.7, { t: 0.95, hits: [60, 0.2], d: 1.9 }), hit('blade', 870, 0.4, { at: 0.02, t: 0.8, hits: [40, 0.16], d: 1.5 }), rub([1500, 800], 0.18, 0.3, { a: 0.02 })] },
    counter: { gain: 0.86, gap: 0.1, takes: 4, vary: 0.06, wet: 0.26, drive: 1.6, first: 3, duck: [0.55, 0.25], layers: [hit('blade', 380, 1, { t: 0.8, d: 1.5, hits: [5, 0.02] }), hit('blade', 590, 0.6, { t: 0.6, d: 1.2, hits: [22, 0.09] }), rub([6500, 2400, 900], 0.2, 0.9, { a: 0.001, grain: 90 }), flesh(70, 1, { hits: [4, 0.02] }), hit('ground', 46, 0.8, { t: 0.4, d: 1.4 })] },
    chain:  { gain: 0.34, gap: 0.14, takes: 2, vary: 0, wet: 0.22, first: 2, layers: [...harp([D5, A5], 0.05, 0.55, 1), ...harp([D4], 0, 0.5, 0.5), hit('wood', 520, 0.45, { t: 0.1, own: 3 }), rub([2600, 1400], 0.05, 0.3, { a: 0.001 })] },

    // 큰 충격
    slam:   { gain: 1, gap: 0.2, takes: 4, vary: 0.07, wet: 0.3, drive: 1.9, first: 3, duck: [0.45, 0.45], layers: [hit('ground', 37, 1.2, { t: 1, d: 2.6, hits: [6, 0.05], contact: 0.016, bright: 2200 }), { wave: 'noise', lp: [6000, 1300, 300], rough: 1, grain: 28, t: 0.9, a: 0.0015, d: 3, v: 1.1 }, hit('stone', 230, 0.6, { at: 0.04, t: 0.1, scatter: { n: 26, over: 0.85, skew: 1.7, spread: 0.65 } }), dust([2600, 500, 60], 0.9, 0.4)] },
    crash:  { gain: 0.9, gap: 0.2, takes: 4, vary: 0.08, wet: 0.26, drive: 1.6, first: 3, duck: [0.5, 0.4], layers: [hit('ground', 50, 0.9, { t: 0.6, d: 1.8, hits: [5, 0.04], bright: 2600 }), hit('wood', 160, 0.8, { t: 0.2, d: 1.5, hits: [3, 0.02], scatter: { n: 7, over: 0.22, spread: 0.5 } }), hit('stone', 340, 0.7, { at: 0.03, t: 0.09, scatter: { n: 30, over: 0.9, skew: 1.6, spread: 0.65 } }), { wave: 'noise', lp: [8000, 1700, 400], rough: 1, grain: 32, t: 0.6, a: 0.001, d: 3, v: 0.8 }, dust([2200, 400, 50], 0.9, 0.35)] },
    warn:   { gain: 0.62, gap: 0.3, takes: 2, vary: 0, wet: 0.2, first: 3, duck: [0.6, 0.45], layers: [hit('iron', 330, 0.9, { t: 0.3, own: 21, hits: [2, 0.006] }), hit('iron', 330, 1, { at: 0.17, t: 0.75, own: 21, hits: [2, 0.006] }), ...drum(0, 0.6, 58), ...drum(0.17, 0.75, 58), horn(D3, 0.17, 0.42, 0.5, 0.9, 2)] },
    roar:   { gain: 0.95, gap: 0.5, takes: 3, vary: 0.06, wet: 0.34, drive: 1.7, first: 3, duck: [0.4, 0.9], layers: [
      { wave: 'growl', f: [62, 104, 92, 70, 48], mouth: [[[300, 640, 560, 330], 2.6, 1], [[820, 1250, 1050, 700], 3.4, 0.8], [[2100, 2700, 2300, 1900], 3.5, 0.4], [3600, 3, 0.18]], t: 1.35, a: 0.11, h: 0.45, d: 1.6, v: 1 },
      { wave: 'growl', f: [44, 70, 58, 38], mouth: [[[190, 380, 310, 180], 2, 1], [[620, 900, 760, 520], 3, 0.35]], t: 1.4, a: 0.09, h: 0.45, d: 1.6, v: 0.75 },
      { wave: 'noise', bp: [900, 2200, 1200], q: 0.6, rough: 1, grain: 30, at: 0.04, t: 1.15, a: 0.16, h: 0.25, d: 1.6, v: 0.4 }] },

    // 쓰러지는 소리
    fall:   { gain: 0.36, gap: 0.07, takes: 6, vary: 0.13, wet: 0.09, layers: [rub([1300, 700], 0.24, 0.7, { a: 0.03, grain: 30 }), flesh(100, 0.75, { at: 0.08, hits: [4, 0.035] }), hit('ground', 72, 0.5, { at: 0.085, t: 0.2 }), rub([1500, 700], 0.1, 0.6, { at: 0.085, a: 0.003, grain: 50 }), gear(0.09, 0.35, 0.24), dust([700, 200], 0.2, 0.25, { at: 0.09 })] },
    lost:   { gain: 0.58, gap: 0.2, takes: 2, vary: 0, wet: 0.42, first: 3, duck: [0.65, 0.6], layers: [hit('bell', B3, 1, { t: 1.7, own: 31 }), ...drum(0, 0.55, 54), horn(D4, 0.05, 0.42, 0.35, 0.6, 2), horn(B3, 0.4, 0.95, 0.42, 0.5, 2)] },
    rally:  { gain: 0.42, gap: 0.25, takes: 2, vary: 0, wet: 0.26, first: 2, layers: [horn(D4, 0, 0.17, 0.75, 1.1), horn(A4, 0.1, 0.2, 0.8, 1.1), horn(D5, 0.2, 0.52, 0.85, 1.1), ...drum(0, 0.5, 92), ...drum(0.2, 0.65, 92)] },

    // 명령. 소리만 듣고도 무슨 명령인지 구별되게 한다. 돌격은 올라가고 후퇴는 내려간다.
    charge:  { gain: 0.62, takes: 2, vary: 0, wet: 0.3, ui: true, duck: [0.65, 0.4], layers: [horn(D4, 0, 0.17, 0.8, 1.2), horn(A4, 0.14, 0.68, 1, 1.35, 4), horn(D4, 0.15, 0.66, 0.5, 1, 2), ...drum(0, 0.7, 76), ...drum(0.14, 0.95, 70)] },
    gather:  { gain: 0.54, takes: 2, vary: 0, wet: 0.3, ui: true, duck: [0.7, 0.35], layers: [horn(D4, 0, 0.66, 0.9, 1), horn(FS4, 0.02, 0.62, 0.55, 0.95, 2), horn(A3, 0, 0.66, 0.6, 0.9, 2), ...drum(0, 0.6, 82)] },
    hold:    { gain: 0.68, takes: 2, vary: 0, wet: 0.22, ui: true, duck: [0.7, 0.35], layers: [...drum(0, 0.8, 84), ...drum(0.18, 0.9, 76), hit('plate', 300, 0.8, { t: 0.3, hits: [5, 0.03] }), hit('plate', 270, 1, { at: 0.18, t: 0.35, hits: [7, 0.035] }), rub([2400, 1200], 0.09, 0.35, { at: 0.18, a: 0.001 })] },
    retreat: { gain: 0.56, takes: 2, vary: 0, wet: 0.34, ui: true, duck: [0.7, 0.4], layers: [horn(A4, 0, 0.22, 0.9, 0.9), horn(D4, 0.17, 0.74, 0.9, 1.05, 4), horn(A3, 0.18, 0.72, 0.65, 1, 2), ...drum(0.17, 0.45, 62)] },
    rotate:  { gain: 0.62, takes: 2, vary: 0, wet: 0.26, ui: true, duck: [0.7, 0.4], layers: [...drum(0, 0.8, 84), ...drum(0.13, 0.85, 84), ...drum(0.26, 1.1, 68), horn(FS4, 0.26, 0.55, 0.7, 1, 2), horn(D4, 0.26, 0.55, 0.65, 1)] },
    arrive:  { gain: 0.72, gap: 1, takes: 2, vary: 0, wet: 0.38, ui: true, duck: [0.55, 0.9], layers: [horn(D3, 0, 0.6, 1, 0.9, 4), horn(D3 * 1.0595, 0.42, 1.05, 1, 0.95, 4), horn(D3 / 2, 0.42, 1.05, 0.6, 0.9, 2), ...drum(0, 0.75, 50), ...drum(0.42, 1, 46)] },

    // 슬롯. 릴은 나무 톱니가 걸리는 소리를 점점 드물게 이어 붙인다.
    roll:    { gain: 0.32, takes: 2, vary: 0, wet: 0.07, ui: true, layers: Array.from({ length: 16 }, (_, i) => hit('wood', 480 - i * 8, 1 - i * 0.03, { own: 12, at: 0.045 * i + 0.0016 * i * i, t: 0.07, hits: [2, 0.005] })) },
    reel:    { gain: 0.52, takes: 4, vary: 0.04, wet: 0.12, ui: true, drive: 1.2, layers: [hit('wood', 260, 1, { t: 0.18, hits: [4, 0.018] }), hit('plate', 520, 0.55, { t: 0.18, hits: [4, 0.02] }), flesh(130, 0.5), rub([2200, 1000], 0.05, 0.4, { a: 0.001 })] },
    join:    { gain: 0.52, takes: 2, vary: 0, wet: 0.3, ui: true, layers: [horn(A4, 0, 0.17, 0.8, 1.1), horn(D5, 0.13, 0.6, 0.9, 1.1), horn(FS4, 0.13, 0.6, 0.55, 1, 2), ...drum(0.13, 0.8, 80), gear(0.13, 0.3, 0.3)] },
    jackpot: { gain: 0.74, takes: 1, vary: 0, wet: 0.32, ui: true, duck: [0.45, 1.3], layers: [...harp([D4, FS4, A4, D5, FS5, A5, D6], 0.075, 0.8, 0.8), horn(D4, 0.52, 1.15, 0.8, 1.15, 3), horn(A4, 0.52, 1.15, 0.7, 1.15, 3), horn(D5, 0.53, 1.12, 0.65, 1.1, 2), ...crash(0.52, 1.1, 0.35), ...drum(0.52, 1, 66), hit('coin', 2300, 0.6, { at: 0.5, t: 0.22, scatter: { n: 34, over: 1, skew: 1.1, spread: 0.25 } })] },

    // 화면
    click: { gain: 0.26, gap: 0.03, takes: 4, vary: 0.05, wet: 0.03, ui: true, layers: [hit('wood', 520, 1, { t: 0.07, d: 0.5, hits: [3, 0.006], contact: 0.0002 }), rub([2600, 1500], 0.02, 0.7, { a: 0.0008, d: 3 })] },
    coin:  { gain: 0.36, gap: 0.05, takes: 4, vary: 0.04, wet: 0.1, ui: true, layers: [hit('coin', 2250, 1, { t: 0.3, hits: [3, 0.03] }), hit('coin', 2020, 0.7, { at: 0.012, t: 0.25, hits: [3, 0.03] }), hit('coin', 2700, 0.9, { at: 0.06, t: 0.35, d: 1.2, hits: [4, 0.04] }), hit('coin', 2000, 0.7, { at: 0.1, t: 0.14, d: 0.6, scatter: { n: 9, over: 0.16, spread: 0.25 } })] },
    gain:  { gain: 0.42, takes: 2, vary: 0, wet: 0.3, ui: true, layers: [...harp([D3, D4, A4, D5, FS5, A5], 0.062, 1, 1), hit('coin', 2100, 0.2, { at: 0.26, t: 0.25, d: 1.3, scatter: { n: 7, over: 0.3, skew: 1.1, spread: 0.3 } })] },
    win:   { gain: 0.86, vary: 0, wet: 0.38, ui: true, duck: [0.3, 2.4], layers: [
      horn(D4, 0, 0.18, 0.8, 1.15), horn(D4, 0.17, 0.18, 0.8, 1.15), horn(FS4, 0.34, 0.18, 0.9, 1.2), horn(A4, 0.51, 1.6, 0.85, 1.2, 3), horn(D5, 0.51, 1.6, 0.9, 1.15, 3), horn(FS4, 0.52, 1.58, 0.7, 1.05, 2), horn(D3, 0.51, 1.6, 0.8, 1.1, 3),
      ...drum(0, 0.7, 72), ...drum(0.17, 0.7, 72), ...drum(0.34, 0.85, 72), ...drum(0.51, 1.2, 60), ...crash(0.51, 1.6, 0.45)] },
    lose:  { gain: 0.8, vary: 0, wet: 0.42, ui: true, duck: [0.3, 2.6], layers: [
      horn(D4, 0, 0.44, 0.7, 0.7), horn(CS4, 0.36, 0.44, 0.7, 0.65), horn(B3, 0.72, 1.6, 0.9, 0.6), horn(FS3, 0.73, 1.58, 0.7, 0.6, 2), horn(FS2, 0.73, 1.58, 0.7, 0.8, 2),
      ...drum(0, 0.75, 54), ...drum(0.72, 1.1, 46), hit('bell', B3, 0.7, { at: 0.72, t: 1.8, own: 31 })] }
  };
})();
