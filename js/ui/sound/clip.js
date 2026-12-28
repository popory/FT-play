// data/clips/에 담긴 녹음을 푼다. 파일을 바로 열어도 소리가 나야 하므로 소리 파일 대신 글자로 담아 두었다.
//   FT.CLIPS.이름 = [초당 표본 수, '표본 하나를 4비트로 줄인 값(IMA ADPCM)을 base64로 적은 글자', 음 높이(Hz, 악기만)]
// 출처와 이용 조건은 data/clips/의 파일마다 맨 위에 있다. 새 녹음은 dev/sounds.js의 FT.packClip으로 담는다.
(function () {
  const STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
  const MOVE = [-1, -1, -1, -1, 2, 4, 6, 8];
  const open = {};

  // 앞 표본에서 얼마나 움직였는지를 4비트로 적은 값을 하나씩 되돌린다. 담을 때(dev/sounds.js)도 같은 것을 쓴다.
  FT.Adpcm = class {
    constructor(value = 0, at = 48) { this.value = value; this.at = at; } // 때리는 소리는 처음부터 크게 움직인다
    next(code) {
      const step = STEPS[this.at], size = (step >> 3) + (code & 4 ? step : 0) + (code & 2 ? step >> 1 : 0) + (code & 1 ? step >> 2 : 0);
      this.value = FT.clamp(this.value + (code & 8 ? -size : size), -32768, 32767);
      this.at = FT.clamp(this.at + MOVE[code & 7], 0, STEPS.length - 1);
      return this.value;
    }
    get step() { return STEPS[this.at]; }
  };

  // 한 번 푼 녹음은 기억해 둔다. 모든 소리를 만든 뒤에는 FT.closeClips로 버린다.
  FT.clip = function (name) {
    if (open[name]) return open[name];
    const [rate, text, f] = FT.CLIPS[name], bytes = atob(text), data = new Float32Array(bytes.length * 2), code = new FT.Adpcm();
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes.charCodeAt(i);
      data[i * 2] = code.next(b >> 4) / 32768;
      data[i * 2 + 1] = code.next(b & 15) / 32768;
    }
    return open[name] = { rate, data, f };
  };
  // 소리에 쓰는 녹음이 모두 도착했는가. 녹음은 게임 화면을 막지 않게 따로 받는다.
  FT.hasClips = spec => !!FT.CLIPS && spec.layers.every(l => [].concat(l.of).every(name => FT.CLIPS[name]));
  FT.closeClips = function () { for (const name in open) delete open[name]; };
})();
