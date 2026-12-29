// 난수, 수학 도우미, 공간 분할 격자.
(function () {
  // 시드가 같으면 항상 같은 순서의 값을 돌려준다(mulberry32).
  FT.makeRng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // 클래스와 화면처럼 여러 파일이 나눠 채우는 것에 기능을 더한다. 이름이 겹치면 말없이 덮어쓰지 않고 오류로 알려준다.
  FT.extend = function (target, part) {
    const isClass = typeof part === 'function', to = isClass ? target.prototype : target;
    const { constructor, ...methods } = Object.getOwnPropertyDescriptors(isClass ? part.prototype : part);
    for (const name of Object.keys(methods)) if (Object.hasOwn(to, name)) throw new Error(`${name}은(는) 다른 파일에 이미 있습니다.`);
    Object.defineProperties(to, methods);
  };

  // 여러 정수를 섞어 새 시드를 만든다. 런 시드에서 스테이지별 시드를 뽑을 때 쓴다.
  FT.hash = function (...nums) {
    let h = 2166136261;
    for (const n of nums) {
      h = Math.imul(h ^ (n >>> 0), 16777619);
      h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
      h ^= h >>> 15;
    }
    return h >>> 0;
  };

  FT.shuffle = function (rng, list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const k = Math.floor(rng() * (i + 1));
      [a[i], a[k]] = [a[k], a[i]];
    }
    return a;
  };

  FT.clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  FT.dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // 화면에 쓸 남은 초. 틱을 더하며 생긴 소수점 오차로 한 초 커지지 않게 하고, 끝나기 전에는 최소 1초로 쓴다.
  FT.secondsLeft = left => Math.max(1, Math.ceil(left - 1e-8));

  // 두 각도의 차이를 -PI ~ PI로 돌려준다.
  FT.angleDiff = function (a, b) {
    let d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };

  FT.turnToward = function (from, to, maxStep) {
    const d = FT.angleDiff(to, from);
    return Math.abs(d) <= maxStep ? to : from + Math.sign(d) * maxStep;
  };

  FT.Grid = class {
    constructor(width, height, cell) {
      this.cell = cell;
      this.cols = Math.ceil(width / cell);
      this.rows = Math.ceil(height / cell);
      this.cells = Array.from({ length: this.cols * this.rows }, () => []);
    }
    rebuild(units) {
      for (const c of this.cells) c.length = 0;
      for (const u of units) {
        const cx = FT.clamp(Math.floor(u.x / this.cell), 0, this.cols - 1);
        const cy = FT.clamp(Math.floor(u.y / this.cell), 0, this.rows - 1);
        this.cells[cy * this.cols + cx].push(u);
      }
    }
    // 반경에 걸치는 칸의 유닛을 모두 넘긴다. 정확한 거리는 호출한 쪽에서 잰다.
    near(x, y, radius, fn) {
      const x0 = Math.max(0, Math.floor((x - radius) / this.cell));
      const x1 = Math.min(this.cols - 1, Math.floor((x + radius) / this.cell));
      const y0 = Math.max(0, Math.floor((y - radius) / this.cell));
      const y1 = Math.min(this.rows - 1, Math.floor((y + radius) / this.cell));
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          const list = this.cells[cy * this.cols + cx];
          for (let i = 0; i < list.length; i++) fn(list[i]);
        }
      }
    }
  };
})();
