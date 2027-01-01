// 전리품의 뜻을 새긴 금빛 문장. 모든 도안은 120칸 안에서 같은 중심을 쓴다.
(function () {
  const repeat = (count, shape) => Array.from({ length: count }, (_, i) =>
    `<g transform="rotate(${i * 360 / count} 60 60)">${shape}</g>`).join('');
  const pair = shape => shape + `<g transform="translate(120 0) scale(-1 1)">${shape}</g>`;
  const facet = (body, cut = '', shine = '') =>
    `<path d="${body}" fill-rule="evenodd"/>` +
    (cut && `<path d="${cut}" stroke="#284239" stroke-width="2" fill="none"/>`) +
    (shine && `<path d="${shine}" fill="#fff1bc"/>`);
  const star = (x, y, r) => `<path transform="translate(${x} ${y}) scale(${r})" d="M0-1 .22-.22 1 0 .22.22 0 1-.22.22-1 0-.22-.22Z"/>`;

  const crests = {
    boots: facet(
      'M32 30H67L63 45Q61 66 85 73L93 82 91 87H33L30 75 39 56ZM26 38 33 42 37 55Q17 51 15 34ZM22 55 35 59 32 67Q23 63 22 55Z',
      'M33 39H64M43 45 56 50 44 53 56 57 44 61M34 77Q47 70 49 64L59 62M34 80H92M69 80 77 70',
      'M32 30H67L65 35H35ZM63 53Q67 68 84 74L88 78Q68 75 63 53Z'),
    drum: facet(
      'M27 50Q58 36 93 50V82Q62 98 27 82ZM28 28 66 43 62 46 26 35Q20 29 28 28ZM92 27 94 33 65 42 58 39Z',
      'M28 52Q60 66 92 52M28 75Q60 91 92 75M33 56 44 80 60 60 76 80 87 56',
      'M29 50Q60 39 91 50Q60 62 29 50Z'),
    stakes: facet(
      'M60 23 91 34 86 65Q84 80 60 96 36 80 34 65L29 34ZM60 31 37 39 41 63Q44 77 60 87 76 77 79 63L83 39ZM60 37 68 49 64 49 64 75 60 82 56 75 56 49 52 49Z') +
      pair(facet('M47 48 51 55V72L45 65 43 55Z')),
    thorns: pair(facet(
      'M59 40Q49 39 47 29L36 32 25 22 26 38 15 36 31 52 42 48 45 64 39 74 45 89 59 95 59 68Q43 61 43 51L59 59Z',
      'M29 41 40 37 46 45M42 75 60 83M47 50 59 46',
      'M25 22 35 33 26 38ZM15 36 31 43 31 52Z')) + star(60, 57, 10),
    horn: facet(
      'M87 22Q88 51 102 65L69 61Q57 61 42 75C31 85 21 81 20 75Q29 80 42 56L53 48Q73 42 87 22ZM85 21 91 19Q94 46 107 64L102 68Z',
      'M56 46 66 65M51 50 61 68M37 60 46 70M76 33Q78 49 88 64',
      'M85 26 72 44 56 51 56 47Q77 37 85 26Z') +
      facet('M53 69 65 64 80 69 79 91 68 86 59 95Z', 'M58 73 72 77M59 78 72 82'),
    chalice: facet(
      'M36 35H84Q82 64 65 67L63 77Q64 84 79 86L83 91H37L41 86Q56 84 57 77L55 67Q38 64 36 35Z',
      'M37 42H82M39 48H80M48 57 60 63 72 57M48 85H72',
      'M39 38H43Q45 54 52 61 42 56 39 38Z') +
      pair(facet('M34 37Q14 32 24 52L43 64 40 57Q19 43 34 43Z')) +
      facet('M60 16Q75 34 60 34 45 34 60 16Z'),
    dagger: facet(
      'M90 23Q88 58 59 68L47 56Q73 48 90 23ZM32 51 43 49 69 75 66 85 61 75 42 56ZM45 63 54 72 37 89 29 80ZM27 83 35 92 23 97 21 89Z',
      'M36 75 45 76 42 70 49 70M56 62Q79 49 90 23',
      'M90 23Q79 48 55 60L47 56Q73 48 90 23Z') + star(76, 23, 6),
    laststand: repeat(4, facet('M60 18 72 36 64 32 60 47 56 32 48 36ZM76 28 93 28 92 45 88 34Z')) +
      facet('M60 49 71 60 60 71 49 60Z', '', 'M60 49V71L49 60Z'),
    vengeance: facet(
      'M40 25 44 34 41 37V94L37 100 36 36 33 33ZM46 32Q60 26 77 36L96 33 87 44 97 50 86 53 94 63Q75 67 64 60L50 62 45 73Z',
      'M46 37Q60 32 76 41L91 38M87 58 77 59M56 55 68 38 65 47 77 46 63 57',
      'M46 32Q60 26 77 36L96 33 89 39 76 40Q61 33 47 38Z'),
    banner: facet(
      'M54 22 60 14 66 22 60 29ZM24 32 30 28H90L96 32 90 36H30ZM36 40H84V79L60 98 36 79Z',
      'M42 40V76L60 90 78 76V40M48 52 55 59 60 49 65 59 72 52 68 67H52ZM54 72H66',
      'M36 40H42V78L60 98 36 79Z'),
    charm: facet(
      'M60 18 91 55 60 89 29 55ZM60 27 37 55 60 80 83 55ZM60 33 74 55 60 73 46 55Z',
      'M48 54H72M60 38V68',
      'M60 33V53L46 55Z') +
      pair(facet('M29 62 33 66V80L30 88 27 80ZM54 88 59 92 55 104 52 99Z')),
    pierce: facet(
      'M91 21 82 50 77 42 36 83 44 82 30 95 20 96 23 84 35 72 34 79 74 39 66 34Z',
      '', 'M91 21 74 39 66 34Z') +
      repeat(2, facet('M44 33 52 41 44 49 34 39ZM40 54 49 62 44 66 31 53ZM55 71 67 82 65 90 51 76Z')),
    frost: repeat(6, facet(
      'M60 19 64 26 62 36 72 28 71 34 62 43 62 47 58 47 58 43 49 34 48 28 58 36 56 26Z')) +
      facet('M60 42 76 51 76 69 60 78 44 69 44 51ZM60 49 50 55 50 65 60 71 70 65 70 55Z') + star(60, 60, 7),
    wolf: pair(facet(
      'M59 35 47 39 25 22 29 49 20 59 29 59 24 72 38 66 35 79 47 75 54 87 59 85 59 70 52 64 47 49 59 56Z',
      'M29 30 36 46 43 42M31 54 47 60 40 62Z',
      'M25 22 37 42 47 39ZM47 49 59 56 59 67Z')) +
      facet('M52 87H68L60 96Z'),
    ember: facet(
      'M41 49H79L76 58Q93 69 82 87L70 96H50L38 87Q27 69 44 58Z',
      'M42 55H78M37 67Q60 73 83 67M38 82Q60 88 82 82M46 61H74',
      'M39 66Q34 79 46 89L49 87Q40 79 44 66Z') +
      facet('M58 45Q38 43 47 24L52 34Q64 25 59 12 75 23 67 36L75 28Q78 44 63 45L62 33Z'),
    hourglass: repeat(2, facet(
      'M33 21H87L91 26 86 31H34L29 26ZM36 33H43Q43 46 60 55 77 46 77 33H84Q84 49 60 63 36 49 36 33Z',
      'M36 27H84',
      'M33 21H87L84 24H35Z')) +
      facet('M46 39Q56 42 74 38L70 45 60 54 50 45ZM44 86Q49 80 60 76 70 80 76 86Z') +
      star(60, 69, 5) + pair(star(28, 60, 8)),
    cloak: facet(
      'M43 52Q39 27 63 17 81 21 82 49L73 59 60 54ZM49 48Q50 36 63 29 74 37 74 49L62 44Z',
      'M52 52 61 48 72 54',
      'M43 46Q45 25 63 17L69 20Q51 26 43 46Z') +
      facet('M42 54L55 58Q40 81 21 79L13 84Q34 64 42 54ZM55 66L61 72 70 65Q71 80 86 95L64 89 50 98 34 84Q44 82 55 66ZM73 61L82 52Q84 71 103 82L85 81Z',
        'M60 75 50 96M65 74 71 91',
        'M42 54L49 56 24 75ZM73 61L77 57 85 77Z') +
      facet('M61 55 69 61 61 69 54 61Z') + star(28, 44, 10) + star(92, 29, 7),
    snare: facet(
      'M45 76C8 56 47 12 80 20 111 27 95 72 57 78L55 70C86 64 99 31 76 28 54 24 20 56 49 68Z',
      'M34 49 40 53M43 36 48 41M58 26 62 32M75 20 73 28M90 27 83 33M95 44 86 42M88 59 81 54M73 72 69 65',
      'M34 57Q36 33 66 24 43 34 34 57Z') +
      facet('M39 74 50 66 59 78 47 86ZM44 86Q29 94 17 78L27 81 23 69Q32 81 40 79ZM55 84C73 102 88 71 99 93 83 83 69 115 49 88Z',
        'M43 71 52 82M47 68 56 79M63 90 61 97M78 87 80 94') +
      facet('M46 51 60 48 54 59ZM65 33 74 40 64 46ZM71 55 80 52 71 63Z'),
    beacon: facet(
      'M40 58H80V66H76L82 100H38L44 66H40ZM36 48H44V54H50V48H56V54H64V48H70V54H76V48H84V60H36Z',
      'M40 62H80M46 72H74M44 84H76M56 100V90Q60 85 64 90V100',
      'M36 48H44V54H50V48H56V54H64V57H36Z') +
      facet('M60 12Q79 28 70 45H50Q41 30 54 26 53 34 58 35 65 25 60 12Z', '', 'M60 12Q68 26 60 40 65 25 60 12Z') +
      pair(facet('M36 40 20 34 22 30 38 36ZM40 26 29 14 33 11 43 23Z')),
    oath: facet(
      'M44 41A29 29 0 1 0 76 41L70 49A20 20 0 1 1 50 49Z',
      'M37 52A26 26 0 0 0 42 86M83 52A26 26 0 0 1 78 86',
      'M44 41A29 29 0 0 0 33 76L41 72A20 20 0 0 1 50 49Z') +
      facet('M60 46 43 29 47 18 56 17 60 22 64 17 73 18 77 29Z', 'M60 22V46', 'M60 46 43 29 47 18 56 17 60 22Z') + star(28, 28, 7) + star(92, 28, 7),
    wide: facet(
      'M18 74Q52 98 99 32 90 82 53 88 31 91 18 74ZM28 67Q58 77 90 31 60 85 28 67Z') + star(48, 44, 17) + star(66, 29, 6),
    quick: facet(
      'M74 17 34 62 55 62 42 101 90 48 66 48ZM34 43 49 26 38 30 26 43ZM77 80 89 67 96 67 84 80Z',
      '', 'M74 17 57 57 34 62Z'),
    twice: facet(
      'M22 71Q48 67 80 22 68 67 22 71ZM39 90Q66 83 99 39 89 87 39 90Z',
      '', 'M22 71Q48 67 80 22 57 67 22 71Z') + star(36, 38, 10),
    daze: facet(
      'M60 19 65 43 87 31 75 53 100 60 75 65 89 90 66 76 60 101 54 76 31 90 45 65 20 60 45 53 33 31 55 43ZM60 40 54 54 40 60 54 66 60 80 66 66 80 60 66 54Z') +
      star(60, 60, 10) + star(26, 40, 5) + star(96, 77, 5),
    leech: facet(
      'M60 17C57 34 33 50 33 70A27 27 0 0 0 87 70C87 50 63 34 60 17ZM60 56C42 37 34 64 60 81 86 64 78 37 60 56Z',
      '', 'M60 26Q55 44 43 48L36 60Q40 49 60 26Z'),
    cheer: facet(
      'M60 24 68 44 90 42 73 55 79 76 60 63 41 76 47 55 30 42 52 44Z',
      '', 'M60 24V53L30 42 52 44Z') +
      pair(facet('M48 89Q23 78 22 57L30 67 42 68 36 73 50 79 40 80ZM49 85 59 79 59 90Z')),
    treasure: facet(
      'M22 48 39 29H81L98 48 60 93ZM32 51 60 83 87 51 73 36H47Z') + star(60, 53, 18)
  };

  // 주 문장 뒤에는 같은 계열의 힘을 뜻하는 흐린 금박을 두른다.
  const borders = {
    gust: repeat(2, '<path d="M5 64C1 25 38 0 67 6Q100 8 95 31 94 18 84 16C56 5 22 18 15 47L24 37Q11 71 23 85L10 74 11 94Z"/>'),
    bastion: repeat(4, '<path d="M23 24 46 21 60 5 74 21 97 24 72 28 60 15 48 28ZM60 20 65 26 60 32 55 26Z"/>'),
    nova: repeat(6, '<path d="M60 3 64 15 76 20 61 22 55 32 55 22 46 18 54 16Z"/>'),
    throne: repeat(4, '<path d="M25 14 41 20 46 40 37 27 17 26 29 23ZM49 8 60 15 71 8 60 22Z"/>'),
    flight: repeat(2, '<path d="M19 42 36 8 36 18Q72-8 100 36L111 31 104 46 109 66Q81-8 19 42ZM16 44 22 45 12 70 3 76Z"/>')
  };
  const border = {
    boots: 'gust', drum: 'nova', stakes: 'bastion', thorns: 'throne', horn: 'flight',
    chalice: 'throne', dagger: 'gust', laststand: 'throne', vengeance: 'flight', banner: 'bastion',
    charm: 'nova', pierce: 'flight', frost: 'nova', wolf: 'bastion', ember: 'gust',
    hourglass: 'nova', cloak: 'gust', snare: 'bastion', beacon: 'nova', oath: 'throne',
    wide: 'flight', quick: 'gust', twice: 'gust', daze: 'throne', leech: 'flight', cheer: 'nova'
  };
  let serial = 0;
  FT.choiceEmblem = function (id) {
    const key = 'choice-gold-' + ++serial;
    const name = Object.hasOwn(crests, id) ? id : 'treasure';
    return `<svg class="choice-emblem" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="${key}" x1="0" y1="0" x2=".13" y2="1">
          <stop stop-color="#e5c297"/><stop offset=".35" stop-color="#ffe6b7"/>
          <stop offset=".51" stop-color="#fff2cb"/><stop offset=".78" stop-color="#ad8754"/>
          <stop offset="1" stop-color="#d5b27b"/>
        </linearGradient>
      </defs>
      <g fill="#eac995" opacity=".32">${borders[border[name] || 'bastion']}</g>
      <g fill="url(#${key})" stroke-linejoin="round">${crests[name]}</g>
    </svg>`;
  };
})();
