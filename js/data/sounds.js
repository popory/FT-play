// 효과음. 파일 없이 여기 적힌 층(layers)을 겹쳐 소리를 만든다(ui/sound.js).
// gain: 크기, gap: 같은 소리를 다시 낼 수 있는 최소 간격(초), ui: 거리와 방향을 따지지 않는 소리
// 층마다 wave: 파형, f: [시작, 끝] 높이(Hz), t: 길이(초), at: 시작 시각, a: 커지는 시간, d: 작아지는 빠르기, v: 층의 크기
// noise는 lp: [시작, 끝]보다 높은 소리와 hp보다 낮은 소리를 깎는다. 다른 파형에도 lp를 쓸 수 있다.
FT.SOUNDS = {
  // 전투
  swing:  { gain: 0.16, gap: 0.07, layers: [{ wave: 'noise', lp: [900, 3200], hp: 700, t: 0.13, a: 0.04, d: 1.6, v: 1 }] },
  thrust: { gain: 0.14, gap: 0.07, layers: [{ wave: 'noise', lp: [2600, 5200], hp: 1500, t: 0.09, a: 0.02, d: 2, v: 1 }] },
  hit:    { gain: 0.34, gap: 0.05, layers: [{ wave: 'noise', lp: [2600, 300], t: 0.09, a: 0.002, d: 2.4, v: 0.8 }, { wave: 'sine', f: [190, 70], t: 0.12, a: 0.002, d: 2, v: 1 }] },
  clang:  { gain: 0.22, gap: 0.06, layers: [{ wave: 'square', f: [1870, 1790], lp: [5000, 1500], t: 0.16, a: 0.001, d: 3.4, v: 0.5 }, { wave: 'sine', f: [2710, 2650], t: 0.2, a: 0.001, d: 3, v: 0.5 }, { wave: 'noise', lp: [3000, 500], t: 0.05, a: 0.001, d: 2, v: 0.7 }] },
  flank:  { gain: 0.42, gap: 0.06, layers: [{ wave: 'noise', lp: [5200, 500], t: 0.12, a: 0.001, d: 2.2, v: 1 }, { wave: 'sine', f: [260, 60], t: 0.16, a: 0.001, d: 1.8, v: 1 }] },
  hurt:   { gain: 0.5, gap: 0.09, layers: [{ wave: 'sine', f: [130, 46], t: 0.2, a: 0.002, d: 1.6, v: 1 }, { wave: 'noise', lp: [900, 200], t: 0.12, a: 0.002, d: 2, v: 0.8 }] },
  bow:    { gain: 0.2, gap: 0.06, layers: [{ wave: 'tri', f: [430, 170], t: 0.08, a: 0.001, d: 2.6, v: 1 }, { wave: 'noise', lp: [5000, 1800], hp: 1200, t: 0.1, a: 0.01, d: 2, v: 0.5 }] },
  cast:   { gain: 0.2, gap: 0.1, layers: [{ wave: 'noise', lp: [500, 2600], hp: 200, t: 0.24, a: 0.1, d: 1.4, v: 1 }, { wave: 'tri', f: [180, 420], t: 0.22, a: 0.06, d: 1.6, v: 0.5 }] },
  blast:  { gain: 0.42, gap: 0.08, layers: [{ wave: 'noise', lp: [1700, 90], t: 0.42, a: 0.003, d: 2, v: 1 }, { wave: 'sine', f: [110, 36], t: 0.36, a: 0.003, d: 1.6, v: 1 }] },
  heal:   { gain: 0.16, gap: 0.18, layers: [{ wave: 'sine', f: [659, 659], t: 0.26, a: 0.02, d: 2, v: 1 }, { wave: 'sine', f: [988, 988], at: 0.08, t: 0.32, a: 0.02, d: 2, v: 0.8 }] },
  song:   { gain: 0.2, gap: 0.4, layers: [440, 554, 659, 880].map((f, i) => ({ wave: 'tri', f: [f, f], at: i * 0.09, t: 0.3, a: 0.004, d: 2.2, v: 0.9 })) },
  ward:   { gain: 0.15, gap: 0.2, layers: [{ wave: 'sine', f: [520, 780], t: 0.24, a: 0.03, d: 1.6, v: 1 }, { wave: 'tri', f: [1040, 1560], t: 0.2, a: 0.03, d: 2, v: 0.3 }] },
  block:  { gain: 0.16, gap: 0.08, layers: [{ wave: 'sine', f: [1320, 900], t: 0.12, a: 0.001, d: 2.6, v: 1 }, { wave: 'noise', lp: [3600, 900], t: 0.05, a: 0.001, d: 2, v: 0.4 }] },
  spin:   { gain: 0.48, gap: 0.1, layers: [{ wave: 'noise', lp: [500, 3800], hp: 250, t: 0.36, a: 0.12, d: 1.2, v: 1 }, { wave: 'saw', f: [120, 260], lp: [700, 1500], t: 0.3, a: 0.08, d: 1.6, v: 0.35 }] },
  tumble: { gain: 0.3, gap: 0.1, layers: [{ wave: 'noise', lp: [700, 2400], hp: 200, t: 0.24, a: 0.07, d: 1.4, v: 1 }, { wave: 'sine', f: [120, 58], at: 0.2, t: 0.12, a: 0.004, d: 2, v: 0.7 }] },
  dodge:  { gain: 0.26, gap: 0.1, layers: [{ wave: 'tri', f: [1175, 1175], t: 0.09, a: 0.002, d: 1.8, v: 0.8 }, { wave: 'tri', f: [1760, 1760], at: 0.06, t: 0.22, a: 0.002, d: 2.2, v: 1 }] },
  chain: { gain: 0.23, gap: 0.18, layers: [{ wave: 'tri', f: [659, 659], t: 0.09, a: 0.003, d: 1.7, v: 0.8 }, { wave: 'tri', f: [988, 988], at: 0.055, t: 0.18, a: 0.003, d: 2, v: 1 }] },
  counter: { gain: 0.6, gap: 0.1, layers: [{ wave: 'tri', f: [960, 430], at: 0.05, t: 0.19, a: 0.002, d: 2, v: 0.52 }, { wave: 'noise', lp: [6000, 400], t: 0.18, a: 0.001, d: 2, v: 1 }, { wave: 'sine', f: [210, 42], t: 0.26, a: 0.001, d: 1.6, v: 1 }, { wave: 'square', f: [1480, 1400], lp: [5200, 1800], t: 0.16, a: 0.001, d: 3, v: 0.3 }] },
  slam:   { gain: 0.8, gap: 0.2, layers: [{ wave: 'sine', f: [84, 27], t: 0.8, a: 0.003, d: 1.8, v: 1 }, { wave: 'noise', lp: [900, 60], t: 0.6, a: 0.003, d: 2, v: 0.8 }] },
  crash:  { gain: 0.7, gap: 0.2, layers: [{ wave: 'noise', lp: [2600, 120], t: 0.5, a: 0.002, d: 2, v: 1 }, { wave: 'sine', f: [120, 34], t: 0.5, a: 0.002, d: 1.8, v: 0.9 }] },
  warn:   { gain: 0.34, gap: 0.3, layers: [{ wave: 'square', f: [196, 196], lp: [900, 700], t: 0.16, a: 0.01, d: 0.8, v: 1 }, { wave: 'square', f: [185, 185], lp: [900, 700], at: 0.18, t: 0.24, a: 0.01, d: 1, v: 1 }] },
  roar:   { gain: 0.62, gap: 0.5, layers: [{ wave: 'saw', f: [118, 58], lp: [900, 300], wobble: [27, 0.09], t: 0.9, a: 0.08, d: 1.1, v: 1 }, { wave: 'noise', lp: [700, 250], t: 0.8, a: 0.1, d: 1.4, v: 0.6 }] },
  fall:   { gain: 0.26, gap: 0.08, layers: [{ wave: 'noise', lp: [700, 120], t: 0.2, a: 0.004, d: 2, v: 1 }, { wave: 'sine', f: [170, 55], t: 0.2, a: 0.004, d: 1.8, v: 0.8 }] },
  lost:   { gain: 0.44, gap: 0.2, layers: [{ wave: 'tri', f: [330, 324], t: 0.32, a: 0.01, d: 1.4, v: 1 }, { wave: 'tri', f: [247, 220], at: 0.2, t: 0.6, a: 0.01, d: 1.6, v: 1 }] },
  rally:  { gain: 0.26, gap: 0.25, layers: [{ wave: 'tri', f: [392, 392], t: 0.12, a: 0.005, d: 1.6, v: 1 }, { wave: 'tri', f: [587, 587], at: 0.07, t: 0.14, a: 0.005, d: 1.6, v: 1 }, { wave: 'tri', f: [784, 784], at: 0.14, t: 0.26, a: 0.005, d: 1.8, v: 1 }] },

  // 명령. 소리만 듣고도 무슨 명령인지 구별되게 한다.
  charge:  { gain: 0.36, ui: true, layers: [{ wave: 'saw', f: [294, 294], lp: [600, 1800], t: 0.14, a: 0.02, d: 0.8, v: 1 }, { wave: 'saw', f: [440, 440], lp: [900, 2400], at: 0.13, t: 0.36, a: 0.02, d: 1.3, v: 1 }] },
  gather:  { gain: 0.32, ui: true, layers: [{ wave: 'saw', f: [294, 294], lp: [500, 1500], t: 0.4, a: 0.04, d: 1.2, v: 1 }, { wave: 'saw', f: [370, 370], lp: [500, 1300], t: 0.4, a: 0.04, d: 1.2, v: 0.6 }] },
  hold:    { gain: 0.5, ui: true, layers: [{ wave: 'sine', f: [130, 62], t: 0.2, a: 0.002, d: 2, v: 1 }, { wave: 'sine', f: [130, 62], at: 0.17, t: 0.3, a: 0.002, d: 2, v: 1 }, { wave: 'noise', lp: [900, 200], t: 0.06, a: 0.001, d: 2, v: 0.5 }] },
  retreat: { gain: 0.32, ui: true, layers: [{ wave: 'saw', f: [392, 392], lp: [1700, 800], t: 0.15, a: 0.02, d: 0.8, v: 1 }, { wave: 'saw', f: [262, 262], lp: [1200, 500], at: 0.14, t: 0.4, a: 0.02, d: 1.3, v: 1 }] },
  rotate:  { gain: 0.46, ui: true, layers: [{ wave: 'sine', f: [150, 70], t: 0.16, a: 0.002, d: 2, v: 1 }, { wave: 'sine', f: [150, 70], at: 0.13, t: 0.16, a: 0.002, d: 2, v: 1 }, { wave: 'saw', f: [330, 330], lp: [700, 1900], at: 0.26, t: 0.34, a: 0.02, d: 1.3, v: 0.6 }] },
  arrive:  { gain: 0.42, gap: 1, ui: true, layers: [{ wave: 'saw', f: [147, 147], lp: [400, 900], t: 0.42, a: 0.06, d: 0.9, v: 1 }, { wave: 'saw', f: [156, 156], lp: [400, 1000], at: 0.36, t: 0.7, a: 0.06, d: 1.2, v: 1 }] },

  // 슬롯. 릴이 도는 소리는 짧게 딸깍이는 층을 점점 드물게 이어 붙인다.
  roll:    { gain: 0.16, ui: true, layers: Array.from({ length: 16 }, (_, i) => ({ wave: 'square', f: [1250 - i * 22, 780], lp: [4200, 1600], at: 0.045 * i + 0.0016 * i * i, t: 0.028, a: 0.001, d: 2, v: 1 - i * 0.03 })) },
  reel:    { gain: 0.34, ui: true, layers: [{ wave: 'sine', f: [320, 120], t: 0.1, a: 0.001, d: 2, v: 1 }, { wave: 'noise', lp: [4200, 700], t: 0.05, a: 0.001, d: 2.4, v: 0.8 }, { wave: 'square', f: [1500, 1480], lp: [5000, 2500], t: 0.09, a: 0.001, d: 3, v: 0.35 }] },
  join:    { gain: 0.34, ui: true, layers: [{ wave: 'saw', f: [330, 330], lp: [700, 2000], t: 0.13, a: 0.012, d: 0.8, v: 1 }, { wave: 'saw', f: [494, 494], lp: [900, 2400], at: 0.12, t: 0.34, a: 0.012, d: 1.4, v: 1 }] },
  jackpot: { gain: 0.4, ui: true, layers: [523, 659, 784, 1047, 784, 1047, 1319].map((f, i) => ({ wave: 'square', f: [f, f], lp: [3800, 2600], at: i * 0.085, t: i === 6 ? 0.7 : 0.12, a: 0.002, d: i === 6 ? 1.6 : 1, v: 0.7 })).concat([{ wave: 'saw', f: [262, 262], lp: [900, 2200], at: 0.51, t: 0.75, a: 0.01, d: 1.4, v: 0.7 }]) },

  // 화면
  click: { gain: 0.14, gap: 0.03, ui: true, layers: [{ wave: 'tri', f: [880, 620], t: 0.045, a: 0.001, d: 2, v: 1 }] },
  coin:  { gain: 0.2, ui: true, layers: [{ wave: 'square', f: [988, 988], lp: [4000, 4000], t: 0.07, a: 0.001, d: 1, v: 0.7 }, { wave: 'square', f: [1319, 1319], lp: [4500, 3000], at: 0.07, t: 0.26, a: 0.001, d: 2, v: 0.7 }] },
  gain:  { gain: 0.26, ui: true, layers: [{ wave: 'tri', f: [523, 523], t: 0.14, a: 0.004, d: 1.6, v: 1 }, { wave: 'tri', f: [659, 659], at: 0.09, t: 0.14, a: 0.004, d: 1.6, v: 1 }, { wave: 'tri', f: [1047, 1047], at: 0.18, t: 0.36, a: 0.004, d: 1.8, v: 1 }] },
  win:   { gain: 0.44, ui: true, layers: [{ wave: 'saw', f: [392, 392], lp: [900, 2200], t: 0.16, a: 0.01, d: 0.7, v: 0.8 }, { wave: 'saw', f: [523, 523], lp: [900, 2400], at: 0.16, t: 0.16, a: 0.01, d: 0.7, v: 0.8 }, { wave: 'saw', f: [659, 659], lp: [900, 2600], at: 0.32, t: 0.16, a: 0.01, d: 0.7, v: 0.8 }, { wave: 'saw', f: [784, 784], lp: [1200, 2600], at: 0.48, t: 0.9, a: 0.01, d: 1.5, v: 0.9 }, { wave: 'saw', f: [523, 523], lp: [900, 1800], at: 0.48, t: 0.9, a: 0.01, d: 1.5, v: 0.6 }] },
  lose:  { gain: 0.44, ui: true, layers: [{ wave: 'saw', f: [294, 294], lp: [1200, 600], t: 0.34, a: 0.02, d: 0.9, v: 0.9 }, { wave: 'saw', f: [262, 262], lp: [1100, 500], at: 0.32, t: 0.34, a: 0.02, d: 0.9, v: 0.9 }, { wave: 'saw', f: [220, 208], lp: [1000, 250], at: 0.64, t: 1.1, a: 0.03, d: 1.3, v: 1 }] }
};
