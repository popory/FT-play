// 그림은 처음에 한 번 읽고 전투 중에는 잘라 둔 동작을 돌려 쓴다.
(function () {
  const size = 48;
  const rows = { down: 0, right: 1, up: 2 };
  const characters = {}, weapons = {}, scenery = {};
  const cache = new Map();
  const tiles = ['grove', 'hill', 'road', 'water', 'bridge'];
  const bushes = ['fern', 'berries'];
  const flowers = ['daisies', 'poppies'];
  const WEIGHT = { grassland: 200, objects: 210, jobs: 40, 'skin-motion': 85 }; // 받는 정도를 어림하는 크기. 나머지 그림은 모두 작아 1로 친다

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function load(group, name, target, cols = 8, lines = 3) {
    const path = 'assets/' + group + '/' + name + '.png';
    return new Promise((resolve, reject) => {
      const img = new Image();
      // 웹에서 일시적으로 실패한 그림만 다시 받는다. 오류 응답이 캐시에 남아도 새로 요청한다.
      const delays = [350, 1000];
      let tries = 0;
      img.onerror = () => {
        if (location.protocol === 'file:' || tries >= delays.length) {
          reject(new Error('그림을 열 수 없습니다. ' + path));
          return;
        }
        const delay = delays[tries++];
        setTimeout(() => { img.src = path + '?retry=' + tries; }, delay);
      };
      img.onload = () => {
        if (group === 'characters' && (img.naturalWidth !== size * cols || img.naturalHeight !== size * lines)) {
          reject(new Error(`캐릭터 그림은 ${size * cols}×${size * lines} 픽셀이어야 합니다. ` + path));
          return;
        }
        target[name] = img;
        resolve();
      };
      img.src = path;
    });
  }

  // onProgress는 그림을 하나 받을 때마다 받은 정도(0~1)를 듣는다.
  function prepare(onProgress = () => {}) {
    const types = Object.keys(FT.UNIT_TYPES);
    const gear = new Set(['arrow', 'varg', 'gordan', ...types.map(id => FT.UNIT_TYPES[id].weapon)]);
    let all = 0, got = 0;
    const fetch = (group, name, ...rest) => {
      const weight = WEIGHT[name] || 1;
      all += weight;
      return load(group, name, ...rest).then(() => onProgress((got += weight) / all));
    };
    return Promise.all([
      fetch('characters', 'jobs', scenery, 32, 30),
      fetch('characters', 'skin-motion', scenery, 10, 15),
      ...types.map(id => fetch('characters', id, characters)),
      ...Array.from(gear, id => fetch('weapons', id, weapons)),
      ...[...tiles, ...bushes, ...flowers, 'grassland', 'objects'].map(id => fetch('backgrounds', id, scenery))
    ]);
  }

  // 타격 판정과 피격 시간을 그대로 읽어 화면용 동작만 고른다.
  function pose(u, moving, time) {
    if (u.flash > 0) return u.flash > 0.035 ? 6 : 7;
    if (u.roll) return 4; // 몸을 웅크린 자세
    if (u.stun > 0) return 6;
    if (u.cast) return u.cast.wait > 0 ? 4 : 5;
    if (u.spin > 0) return 5;
    if (u.swing) {
      if (!u.swing.done) return 4;
      return u.swing.t < u.swing.windup + 0.095 ? 5 : 7;
    }
    if (moving) return [0, 1, 0, 2][Math.floor(u.walked / 8) % 4];
    return (time + u.id * 0.37) % 1.8 < 0.7 ? 3 : 0;
  }

  function get(id, dir, frame, style = '') {
    const key = [id, dir, frame, style].join('/');
    if (cache.has(key)) return cache.get(key);
    const out = canvas(size, size), g = out.getContext('2d');
    if (!style) {
      if (id.startsWith('skin-')) {
        // 시트의 기본·달리기 두 발·준비·타격 다섯 포즈를 기존 전투의 여덟 동작에 맞춘다.
        const n = Number(id.slice(5)), row = [0, 1, 2, 0, 3, 4, 0, 3][frame];
        const dx = frame === 6 && dir === 'right' ? -2 : frame === 7 && dir === 'right' ? 1 : 0;
        const dy = frame === 6 || frame === 2 ? -2 : frame === 7 ? -1 : 0;
        const h = frame === 3 ? 47 : 48;
        g.drawImage(scenery['skin-motion'], n * size, (row * 3 + rows[dir]) * size, size, size, dx, dy + size - h, size, h);
      } else if (id.startsWith('job-')) {
        const n = Number(id.slice(4));
        g.drawImage(scenery.jobs, (n % 4 * 8 + frame) * size, (Math.floor(n / 4) * 3 + rows[dir]) * size, size, size, 0, 0, size, size);
      } else g.drawImage(characters[id], frame * size, rows[dir] * size, size, size, 0, 0, size, size);
    } else {
      const base = get(id, dir, frame);
      const outline = style !== 'flash';
      if (outline) {
        // 48칸을 36칸으로 줄일 때 영웅의 하늘색 선이 빠지지 않도록 바깥 한 칸만 옅게 덧댄다.
        const thickness = style === 'gold' || style === 'hero' || style === 'mark' ? 2 : 1;
        for (let r = thickness; r > 0; r--) {
          g.globalAlpha = style === 'hero' && r === 2 ? 0.55 : 1;
          for (const [x, y] of [[-r, 0], [r, 0], [0, r], [0, -r]]) g.drawImage(base, x, y);
        }
      } else g.drawImage(base, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = { gold: '#ffdf60', mark: '#ff9d2e', hero: '#8ce7ff', frost: '#8adfff', fire: '#ff8351', spirit: '#54d6a8', flash: '#fff4de' }[style];
      g.fillRect(0, 0, size, size);
      g.globalCompositeOperation = 'source-over';
      if (!outline || style === 'spirit') g.globalAlpha = 0.55;
      g.drawImage(base, 0, 0);
    }
    cache.set(key, out);
    return out;
  }

  // 투명 시트를 3×3으로 나눈 뒤 발밑이 같은 높이에 오도록 맞춘다.
  function objectSprite(index, width, height, bottom = 0, flip = false) {
    const key = ['object', index, width, height, bottom, flip].join('/');
    if (cache.has(key)) return cache.get(key);
    const img = scenery.objects, cell = img.naturalWidth / 3;
    const out = canvas(width, height + 5);
    const g = out.getContext('2d');
    g.imageSmoothingQuality = 'high';
    if (flip) g.setTransform(-1, 0, 0, 1, width, 0);
    g.drawImage(img, index % 3 * cell, Math.floor(index / 3) * cell,
      cell, cell - bottom, 0, 0, width, height);
    cache.set(key, out);
    return out;
  }

  FT.Sprites = {
    footX: 18, footY: 32, drawSize: 36, canvas, get, pose, prepare,
    skin(id, def) {
      return def?.skin && FT.isHero(id) ? FT.SKIN_IDS.indexOf(def.skin) : -1;
    },
    actor(id, def) {
      const skin = this.skin(id, def);
      if (skin >= 0) return 'skin-' + skin;
      const n = this.outfit(id, def);
      return n < 0 ? id : 'job-' + n;
    },
    // 영웅 선택, 전장, 상태창에서 같은 외형 번호를 쓴다. -1은 원래 영웅이다.
    outfit(id, def) {
      if (!def || !FT.isHero(id) || ![0, 1].includes(def.jobLook)) return -1;
      const i = FT.JOB_IDS.indexOf(def.jobId);
      return i < 0 ? -1 : i * 2 + def.jobLook;
    },
    portrait: id => characters[id].src,
    weapon: name => weapons[name] || FT.jobWeapon(name),
    terrain(g) {
      const patterns = {};
      for (const name of tiles) patterns[name] = g.createPattern(scenery[name], 'repeat');
      const props = {
        tree: [objectSprite(0, 72, 72), objectSprite(1, 76, 78), objectSprite(2, 66, 66)],
        bush: [...bushes.map(id => scenery[id]), objectSprite(0, 31, 22, 120), objectSprite(0, 22, 16, 120, true)],
        cliff: [objectSprite(4, 49, 51, 32), objectSprite(4, 56, 61, 32, true), objectSprite(4, 50, 43, 32, true)],
        rock: [objectSprite(3, 43, 39, 32), objectSprite(4, 44, 43, 32), objectSprite(5, 44, 39, 32)],
        ruin: [objectSprite(6, 54, 55, 30)],
        fence: [objectSprite(7, 40, 40, 30)],
        pennant: [objectSprite(8, 54, 53, 30)]
      };
      return { patterns, props, meadow: scenery.grassland, flowers: flowers.map(id => scenery[id]) };
    }
  };
})();
