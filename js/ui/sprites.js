// 그림은 처음에 한 번 읽고 전투 중에는 잘라 둔 동작을 돌려 쓴다.
(function () {
  const size = 48;
  const rows = { down: 0, right: 1, up: 2 };
  const characters = {}, weapons = {}, scenery = {};
  const cache = new Map();
  const tiles = ['grove', 'hill', 'road', 'water', 'bridge'];
  const trees = ['oak', 'pine', 'maple'], bushes = ['fern', 'berries'];

  const rocks = ['rock', 'crag', 'rubble'];
  const flowers = ['daisies', 'poppies'];
  const structures = ['ruin', 'fence', 'pennant'];

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function load(group, name, target) {
    const path = 'assets/' + group + '/' + name + '.png';
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onerror = () => reject(new Error('그림을 열 수 없습니다. ' + path));
      img.onload = () => {
        if (target === characters && (img.naturalWidth !== size * 8 || img.naturalHeight !== size * 3)) {
          reject(new Error('캐릭터 그림은 384×144 픽셀이어야 합니다. ' + path));
          return;
        }
        target[name] = img;
        resolve();
      };
      img.src = path;
    });
  }

  function prepare() {
    const types = Object.keys(FT.UNIT_TYPES);
    const gear = new Set(['arrow', 'varg', 'gordan', ...types.map(id => FT.UNIT_TYPES[id].weapon)]);
    return Promise.all([
      ...types.map(id => load('characters', id, characters)),
      ...Array.from(gear, id => load('weapons', id, weapons)),
      ...[...tiles, ...trees, ...bushes, ...rocks, ...flowers, ...structures, 'meadow', 'bank'].map(id => load('backgrounds', id, scenery))
    ]);
  }

  // 타격 판정과 피격 시간을 그대로 읽어 화면용 동작만 고른다.
  function pose(u, moving, time) {
    if (u.flash > 0) return u.flash > 0.035 ? 6 : 7;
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
      g.drawImage(characters[id], frame * size, rows[dir] * size, size, size, 0, 0, size, size);
    } else {
      const base = get(id, dir, frame);
      const outline = style !== 'flash';
      if (outline) {
        const thickness = style === 'gold' ? 2 : 1;
        for (let r = 1; r <= thickness; r++) {
          for (const [x, y] of [[-r, 0], [r, 0], [0, r], [0, -r]]) g.drawImage(base, x, y);
        }
      } else g.drawImage(base, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = { gold: '#ffdf60', hero: '#8ce7ff', frost: '#8adfff', fire: '#ff8351', flash: '#fff4de' }[style];
      g.fillRect(0, 0, size, size);
      g.globalCompositeOperation = 'source-over';
      if (!outline) g.globalAlpha = 0.55;
      g.drawImage(base, 0, 0);
    }
    cache.set(key, out);
    return out;
  }

  FT.Sprites = {
    footX: 18, footY: 32, drawSize: 36, canvas, get, pose, prepare,
    portrait: id => characters[id].src,
    weapon: name => weapons[name],
    terrain(g) {
      const patterns = {};
      for (const name of tiles) patterns[name] = g.createPattern(scenery[name], 'repeat');
      const props = {
        tree: trees.map(id => scenery[id]),
        bush: bushes.map(id => scenery[id]),
        rock: rocks.map(id => scenery[id])
      };
      for (const id of structures) props[id] = [scenery[id]];
      return { patterns, props, bank: scenery.bank, meadow: scenery.meadow, flowers: flowers.map(id => scenery[id]) };
    }
  };
})();
