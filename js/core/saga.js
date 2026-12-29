// 본편 장면: 대본을 걸음으로 나누고, 언제 무엇을 보여 줄지 정하고, 어디까지 봤는지 기억한다.
// 대본과 쓰는 법은 js/story/saga/cast.js에, 화면은 js/ui/scene.js에 있다.
(function () {
  const KEY = 'nanjeon.saga';
  const WORDS = ['왼쪽', '오른쪽', '이미', '앉음', '서기']; // 이름 뒤에 붙는 말
  const cache = new Map();

  const split = text => text.split('|').map(s => s.trim());
  // '로웬, 녹스 + 병사'는 [['로웬', '녹스'], ['병사']]가 된다. 바깥은 모두, 안쪽은 하나만 맞으면 된다.
  const condition = text => text === '모두' ? null : text.split('+').map(part => split(part.replace(/,/g, '|')));

  function direction(rest) {
    const [act, ...args] = rest.split(/\s+/);
    // '마을 노인'처럼 띄어 쓴 이름도 한 사람이다.
    return { type: 'do', act, args, name: args.filter(a => !WORDS.includes(a)).join(' ') };
  }

  function parse(text) {
    const steps = [];
    let when = null;
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      const rest = line.slice(1).trim(), last = steps[steps.length - 1];
      const add = step => steps.push({ when, ...step });
      switch (line[0]) {
        case '[': when = condition(line.slice(1, -1).trim()); break;
        case '-': add({ type: 'tell', text: rest }); break;
        case '=': add({ type: 'caption', text: rest }); break;
        case '#': { const [name, title] = split(rest); add({ type: 'card', name, title }); break; }
        case '?': add({ type: 'choose', options: split(rest) }); break;
        case '@': add(direction(rest)); break;
        case '>':
          if (last?.type === 'paper' && last.when === when) last.lines.push(rest); else add({ type: 'paper', lines: [rest] });
          break;
        default: {
          const at = line.indexOf(': ');
          add({ type: 'say', who: line.slice(0, at), text: line.slice(at + 2) });
        }
      }
    }
    return steps;
  }

  function test(word, ctx) {
    if (word[0] === '!') return !test(word.slice(1), ctx);
    if (word === '병사') return ctx.crew.length > 0;
    if (word === '혼자') return !ctx.crew.length;
    if (word === '증거 모자람') return !Saga.complete();
    if (word.startsWith('선택')) return ctx.choice === Number(word.slice(2));
    return FT.HEROES[ctx.hero].name === word;
  }

  const Saga = FT.Saga = {
    seen: [],    // 본 장면. 다섯 영웅이 함께 쓰는 장면은 id만, 나머지는 '3-before/flame'처럼 영웅을 붙인다
    ends: {},    // 영웅별로 고른 결말. 2는 이름을 적지 않고 증거를 남긴 것이다
    all: false,  // 확인용 주소(?unlock=all)로 모두 연 상태
    keep: true,  // 확인용 주소로 열었으면 저장하지 않는다

    load({ all = false, keep = true } = {}) {
      this.all = all;
      this.keep = keep;
      let d = null;
      try { d = keep && JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* 읽을 수 없으면 처음부터 */ }
      const keys = new Set(FT.SAGA.scenes.flatMap(s => s.shared ? [s.id] : Object.keys(FT.HEROES).map(h => this.key(s, h))));
      this.seen = Array.isArray(d?.seen) ? [...new Set(d.seen)].filter(k => keys.has(k)) : [];
      this.ends = {};
      for (const id in FT.HEROES) this.ends[id] = [1, 2].filter(n => Array.isArray(d?.ends?.[id]) && d.ends[id].includes(n));
    },
    save() {
      if (!this.keep) return;
      try { localStorage.setItem(KEY, JSON.stringify({ seen: this.seen, ends: this.ends })); } catch (e) { FT.Meta.saved = false; }
    },

    find(id) { return FT.SAGA.scenes.find(s => s.id === id); },
    key(scene, hero) { return scene.shared ? scene.id : `${scene.id}/${hero}`; },
    steps(scene) {
      if (!cache.has(scene)) cache.set(scene, parse(scene.text));
      return cache.get(scene);
    },
    // 조건이 이번 판에 맞는가. 고르기에 따라 뒷부분이 달라지므로 그 줄에 닿았을 때 확인한다.
    fits(when, ctx) { return !when || when.every(any => any.some(word => test(word, ctx))); },

    // 장면에 서는 사람들. 병사 둘은 지금 살아 있는 병사 가운데서 고르고, 같은 스테이지에서는 늘 같다.
    // def는 대장이 지금 입고 있는 직업의 옷이다. 다른 영웅의 장면을 다시 볼 때는 본래 모습으로 나온다.
    context(battle, stage, hero = battle.hero.typeId) {
      const all = battle.allies.filter(u => !u.isHero && !u.dead && !u.summoned);
      const pick = i => all[(stage + i) % all.length];
      return { hero, def: hero === battle.hero.typeId ? battle.def : null, crew: [pick(0), pick(1)].slice(0, all.length), foe: this.foe(battle), choice: 0 };
    },
    // 말을 거는 적. 대장이 있으면 대장이, 없으면 영웅에게 가장 가까운 병사가 나선다.
    foe(battle) {
      const near = u => FT.dist(u, battle.hero) - (u.typeId === 'captain' ? 1e6 : 0);
      return battle.units.filter(u => u.team === 'enemy' && !u.dead && !u.hidden).sort((a, b) => near(a) - near(b))[0];
    },
    // 대본의 이름을 이번 판의 사람으로 바꾼다. 맡을 병사가 없으면 null이고 그 줄은 건너뛴다.
    who(key, ctx) {
      const c = FT.SAGA.cast[key];
      if (c.soldier !== undefined) {
        const u = ctx.crew[c.soldier];
        return u ? { key, name: u.name, role: FT.UNIT_TYPES[u.typeId].name, unit: u.typeId, crew: true } : null;
      }
      if (c.foe) {
        const unit = ctx.foe ? ctx.foe.typeId : c.unit;
        return { key, name: FT.UNIT_TYPES[unit].name, role: c.role, unit };
      }
      return { key, name: key, role: c.role, unit: c.hero || c.boss || c.unit, def: c.hero === ctx.hero ? ctx.def : null, face: c.face, look: c.look };
    },
    fill(text, ctx) { return text.replace('{대장}', FT.HEROES[ctx.hero].name); },

    // 지금 보여 줄 장면이면 돌려준다. again이 붙은 결말은 이길 때마다 다시 나온다.
    due(id, hero) {
      const scene = this.find(id), { scenes } = FT.Settings;
      if (!scene || scenes === 'off' || (id === 'true' && !this.complete())) return null;
      return scenes === 'always' || scene.again || !this.seen.includes(this.key(scene, hero)) ? scene : null;
    },
    before(stage) { return stage === 1 ? ['prologue', 'leave'] : [`${stage}-before`]; },
    after(stage) { return stage === FT.LAST_STAGE ? [`${stage}-after`, 'ending', 'true'] : [`${stage}-after`]; },

    // 이야기 창에서 다시 보려면 한 원정에서 몇 스테이지를 이겨야 하는가. 싸우기 전의 장면은 거기까지 가기만 하면 된다.
    need(scene) {
      const stage = parseInt(scene.id, 10);
      if (!stage) return { prologue: 0, leave: 1 }[scene.id] ?? FT.LAST_STAGE;
      return scene.id.endsWith('after') ? stage : Math.max(1, stage - 1);
    },
    // 이미 본 장면은 늘 열려 있다. 장면을 껐더라도 이긴 만큼은 열어 준다.
    open(scene, hero) {
      if (this.all || this.seen.includes(this.key(scene, hero))) return true;
      if (scene.id === 'true') return this.complete();
      return (scene.shared ? Math.max(...Object.values(FT.Tales.best)) : FT.Tales.best[hero]) >= this.need(scene);
    },
    // 어느 영웅으로든 열었는가. hero를 적으면 그 영웅만 본다.
    openAny(id, hero) { return Object.keys(FT.HEROES).some(h => (!hero || h === hero) && this.open(this.find(id), h)); },

    mark(scene, hero) {
      const key = this.key(scene, hero);
      if (this.seen.includes(key)) return;
      this.seen.push(key);
      this.save();
    },
    choose(hero, n) {
      if (!this.ends[hero].includes(n)) this.ends[hero].push(n);
      this.save();
    },
    // 증거를 남긴 영웅들
    proofs() { return Object.keys(FT.HEROES).filter(id => this.ends[id]?.includes(2)); },
    complete() { return this.proofs().length === Object.keys(FT.HEROES).length; },

    // 원정이 끝났을 때 기록관이 덧붙이는 말
    lostLine(stage) { return FT.SAGA.lost[stage - 1]; }
  };
})();
