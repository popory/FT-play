// 오른쪽을 향하는 직업 무기. 손잡이는 (4, 7)에 두고 양옆에 한 칸씩 외곽선을 남긴다.
(function () {
  const ink = '#171629';
  const palette = {
    '#': ink, w: '#efffff', s: '#a6cce4', d: '#6985ad', n: '#424669',
    y: '#fff29a', g: '#f8b746', c: '#d58b55', b: '#ab5e37', h: '#683548',
    r: '#f54741', R: '#9f273e', p: '#ff94af', P: '#ef4877',
    t: '#43dfff', T: '#2975be', a: '#adffdb', A: '#21b997',
    v: '#ddbeff', V: '#8a58c2', e: '#ffedc5', E: '#e0ac72'
  };

  // 점은 투명, #은 내부의 이음선이다. 나머지 외곽선은 도트를 찍을 때 덧댄다.
  const shapes = {
    greatsword: [
      '......gyg',
      '......gygg',
      '......yg#wwwwwwwwwwwwww',
      '......yg#wsssssssssssssw',
      'ggcccgyswwttttttttttttttw',
      'ygcbcbgtTnddddddddddddddsw',
      'gbhbbggssnnnnnnnnnnnnnds',
      '......gg#ddddddddddddds',
      '......cg#sssssssssssss',
      '......bgcg',
      '......bgg'
    ],
    flask: [
      '..........sswwwss',
      '.........swweewwss',
      '........sweesswtts',
      '.....yy.swetttttts',
      'ccbbgwwswweatttTTs',
      'EcbbywwswwatttTATs',
      'bbhhgsdsssttttAAAd',
      '.....gg.sttTTTAAAd',
      '........dsTTAAAATd',
      '.........ddTTTTTd',
      '..........dddddd'
    ],
    gauntlet: [
      '.........aaaggg',
      '.....gg.aaAA#ygyg',
      '...ggyygAA##Agyyg',
      '.ggyyggaaaaaA#cggb',
      'ggccggawwaagyg#yyg',
      'yyggcggwaAAgyg#ggc',
      'gcbbhggAAA#cg#byyg',
      '.hbbbcgAA#gyg#bgcc',
      '...bbbgA#Ayg###cg',
      '.....bb.Agcccgbb',
      '.........Abbbb'
    ],
    pick: [
      '...............ssww',
      '.............sswwd',
      '............swwd',
      '...........swwd',
      '..........sswd',
      '..........dggcd',
      'ggcccccccccyyAAsdd',
      'ygEEEEcccccygAAssn',
      'cbbbbbbbbbbggcdn',
      '..........nnsssd',
      '...........nsswwd',
      '............nnsswwd',
      '..............nnssw'
    ],
    kunai: [
      '........ds',
      '........wsdd',
      '.ss.....wssddd',
      's..sgRrrwswwwwss',
      'w..drprpdsddddddss',
      'd..dRrRRdnndddds',
      '.dd.....nddsss',
      '........ndss',
      '........ds'
    ],
    katana: [
      '......................www',
      '.......yg...........wwwd',
      '.......yg........wwwwsd',
      '.......ggggwwwwwwwssd',
      'ygRprprygggsssssssd',
      'gbrRrRrgbbbdddddd',
      '.......cg',
      '.......bg',
      '.......gg'
    ],
    fan: [
      '.............gy',
      '.........gyggyyg',
      '.......gyggprrryg',
      '......gypprr#rprg',
      '.....gyr#rrr#pppry',
      '.....gprr#r#ryyyrg',
      'ggccgycgyg#rywyyrg',
      '.bbgggyg#rrrgyyprg',
      '.....bgrr#rr#pppry',
      '......bgrr#r#rprg',
      '.......bgrrr#rryg',
      '.........bgggygg',
      '.............bg'
    ],
    sunrod: [
      '..............g....g',
      '..............yg..yg',
      '...............gygg',
      '.............yygwwyg',
      '..........g.ygwyyyygg.g',
      'ggcccccccgyggwyegceeygg',
      'yyEEEEEEggyygwygRrgywyy',
      'ccbbbbbbbcggggecrgggygc',
      '..........c.cggyyyggg.c',
      '.............cggyygc',
      '...............cggg',
      '..............gc..gc',
      '..............g....g'
    ],
    hourglass: [
      '.....gg.........gg',
      '.....yybbbbbbbbbgy',
      '.....ygwwwwwwwwwgg',
      '.....ygwt.....twgg',
      '.....ggwyt...tywgg',
      'ggcccggwyyt.tyywgg',
      'ygeecggwygytyggwgg',
      'gbhhcggwggt.tggsgc',
      '.....ggsgt...tgsgc',
      '.....bgst.....tsgc',
      '.....bgsssssssssgc',
      '.....cgbbbbbbbbbgc',
      '.....bb.........bb'
    ],
    scroll: [
      '.....gg........gg',
      '....gyyg......gyyg',
      '....geweEEEEEEgewe',
      '....cEweeeeeeeeEwe',
      '....cEwecrrrrceEwe',
      'gcccgeweeeeeeeeEwe',
      'ygeegEwehhheheeEwe',
      'gbrRgEweeeeeeeeEwe',
      '...rcEwehehhheeEwe',
      '...RcEweeeeeeeeEwe',
      '..r.cEweEEEEEEEewe',
      '.r..cggc......cggc',
      '....gc.........bg'
    ],
    talisman: [
      '...b....gg',
      '....gc.gyyg',
      '.....yg#ggyyyyyygg',
      '.....rg#yrrrrrrrgy',
      '.rrr.rg#yrwryyrygy',
      'grRrrgg#yrwyyyrygy',
      'ggchyggryrwryyrygy',
      '.ccgrcg#yryyyrrygg',
      '..rr.gg#yrRRRRRygg',
      '.rr..gb#gggggggggc',
      '.r..gc.gggc',
      '...b....gc',
      '...b'
    ],
    mirror: [
      '..........ggyg',
      '........gyyyyygg',
      '.......gygvvwwvyg',
      '......gyvwwwwvvvyg',
      '.....gygvwwvvvttgg',
      'ggccgcgvwwvvttTTgg',
      'yyccgggwwwttTTTVgg',
      'cgcbgcgwvttTTTVVgg',
      '.....cggttTTTVVVgc',
      '......cgTTVVVVVgg',
      '.......cggVVVVgg',
      '........cgggggc',
      '..........ccc'
    ],
    abacus: [
      '....ygggggggggggyg',
      '....gcccbcccbcccbg',
      '....gcwygtwwgtywcg',
      '....gcgggTgygTggcg',
      '....gcbcbcbcbcbcbg',
      'ggccggbbbbbbbbbggg',
      'yycbggccccccccccgg',
      'gbhhgcyrgrrygryrcg',
      '....gcgRgRRgRgRgcg',
      '....gcbcbcbcbcbcbg',
      '....gcgggTgygTggcg',
      '....gcbbbbbbbbbbbg',
      '....ggccccccccccgg'
    ]
  };
  const cache = new Map();

  FT.jobWeapon = function (name) {
    if (!Object.hasOwn(shapes, name)) return null;
    if (cache.has(name)) return cache.get(name);
    const rows = shapes[name], width = Math.max(18, ...rows.map(row => row.length)) + 2;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = 15;
    const ctx = canvas.getContext('2d');
    const top = 7 - Math.floor(rows.length / 2);
    for (const outline of [true, false]) {
      rows.forEach((row, i) => {
        for (let j = 0; j < row.length; j++) {
          const c = row[j];
          if (c === '.') continue;
          const x = j + 1, y = i + top;
          if (outline) {
            ctx.fillStyle = ink;
            ctx.fillRect(x - 1, y, 3, 1);
            ctx.fillRect(x, y - 1, 1, 3);
          } else {
            ctx.fillStyle = palette[c];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      });
    }
    cache.set(name, canvas);
    return canvas;
  };
})();
