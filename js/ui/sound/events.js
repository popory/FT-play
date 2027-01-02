// 전투에서 일어난 일을 소리로 바꾼다. 새 이벤트의 소리는 HEAR에 항목을 더하면 된다. 전투 상태는 읽지 않고 이벤트만 받는다.
(function () {
  // 무기마다 다른 타격음. 단단한 갑옷에 맞으면 날붙이는 쨍하게, 나머지는 둔하게 울린다.
  const HIT = { sword: 'cut', dagger: 'cut', axe: 'chop', spear: 'stab', mace: 'bash', bow: 'arrow', falcon: 'cut', hook: 'stab' };
  const EDGED = { sword: true, dagger: true, axe: true, spear: true, hook: true };
  const HEAVY = { axe: true, mace: true };
  // 스킬이 터지는 소리 [이름, 크기, 높이]. 여기 없는 영웅은 회전베기 소리를 쓴다.
  const SKILL = {
    flame: [['blast', 1.3, 0.85]], ranger: [['bow', 1.6, 0.85], ['arrow', 1.5, 0.9]],
    paladin: [['ward', 1.7, 0.8], ['bash', 1.2, 0.8]], assassin: [['spin', 0.8, 1.25], ['stab', 1.4, 1.1]]
  };
  // 스페셜은 시전자의 첫 소리와 타격점의 울림을 각 위치에서 따로 들려준다.
  const specialSounds = {
    hero: ['heavy', 'counter'], flame: ['cast', 'blast'], ranger: ['bow', 'shatter'],
    paladin: ['ward', 'rally'], assassin: ['dodge', 'spin'], sword: ['swing', 'spin'],
    heavy: ['heavy', 'slam'], archer: ['bow', 'arrow'], spear: ['thrust', 'stab'],
    mage: ['cast', 'shatter'], cleric: ['ward', 'heal'], herbalist: ['heal', 'song'],
    bard: ['song', 'rally'], warden: ['cast', 'ward'], falconer: ['falcon', 'flank'],
    trapper: ['trap', 'snap'], chainer: ['hook', 'clank'], necromancer: ['raise', 'cast']
  };
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16]; // 연속 처치가 이어질수록 이 순서로 높아진다(반음)

  const HEAR = {
    windup(s, e) { s.play(e.thrust ? 'thrust' : HEAVY[e.weapon] || e.wide ? 'heavy' : 'swing', e, e.mine ? 1.6 : 0.8); },
    slash(s, e) { if (!e.sounded) HEAR.windup(s, e); },
    hit(s, e) {
      if (e.controlled) s.play('hurt', e);
      else if (e.weapon === 'staff' || e.weapon === 'trap' || e.weapon === 'torch') return; // 불덩이와 덫, 화약통은 제 소리가 따로 난다
      else if (e.flank) s.play('flank', e, e.mine ? 1.3 : 0.8);
      else s.play(e.metal ? (EDGED[e.weapon] ? 'clang' : 'clank') : HIT[e.weapon] || 'bash', e, e.mine ? 1.5 : 0.8);
    },
    shoot(s, e) { s.play(e.fire ? 'cast' : 'bow', e, e.mine ? 1.5 : 1); },
    roll(s, e) { s.play('tumble', e); },
    dodge(s, e) { s.play('dodge', e); if (s.live()) s.hush(s.ctx.currentTime, 0.24); },
    counter(s, e) { s.play('counter', e); },
    chain(s, e) { s.play('chain', e.unit, Math.min(1.2, 0.8 + e.count * 0.05), Math.pow(2, SCALE[Math.min(SCALE.length, e.count) - 1] / 12)); },
    shock(s, e) { s.play('slam', e); },
    capture(s, e) { s.play(e.team === 'ally' ? 'rally' : 'warn', e.point); },
    death(s, e) { s.play(e.unit.team === 'ally' && !e.unit.summoned ? 'lost' : 'fall', e, e.mine ? 1.4 : 1); },
    unitSkill(s, e) { s.play(specialSounds[e.id][0], e, 1.1, 1.18); },
    jobSkill(s, e) { s.play(FT.JOB_SKILLS[e.id].sound, { x: e.tx, y: e.ty }, e.repeat ? 0.75 : 1.25, e.repeat ? 1.16 : 1); },
    special(s, e) {
      const [start, impact] = specialSounds[e.id];
      s.play(start, e, 1.05, 1.08);
      s.play(impact, { x: e.tx, y: e.ty }, 1.3, 0.84);
    },
    spin(s, e) { for (const [name, boost, pitch] of SKILL[e.hero] || [['spin', 1, 1]]) s.play(name, e, boost, pitch); },
    blink(s, e) { s.play('dodge', e, 0.7, 1.15); },
    spinup(s) { s.play('roll'); },
    reel(s) { s.play('reel'); },
    summon(s, e) { s.play(e.jackpot ? 'jackpot' : 'join'); },
    upgrade(s, e) { s.play(e.jackpot ? 'jackpot' : 'gain'); },
    song(s, e) { s.play('song', e.unit); },
    ward(s, e) { s.play('ward', e.unit); },
    block(s, e) { s.play(e.broken ? 'shatter' : 'block', e.unit); },
    order(s, e) { s.play(e.name); },
    shout(s, e) { if (e.roar) s.play('roar'); },
    rally(s, e) { s.play('rally', e.unit); },
    oath(s, e) { s.play('ward', e.unit); },
    rebound(s, e) { s.play('block', e.unit); },
    advance(s, e) { if (e.boss) s.play('roar'); },
    end(s, e) { s.play(e.status === 'won' ? 'win' : 'lose'); }
  };
  for (const type of ['falcon', 'trap', 'snap', 'hook', 'raise']) HEAR[type] = (s, e) => s.play(type, e, e.mine ? 1.4 : 0.9);
  for (const type of ['blast', 'heal', 'slam', 'crash', 'warn', 'rotate', 'arrive']) HEAR[type] = (s, e) => s.play(type, e);

  FT.extend(FT.Sound, {
    hear: Object.keys(HEAR),
    // ear는 화면 중심이다.
    consume(events, ear) {
      this.ear = ear;
      // 같은 프레임의 같은 무기는 내 공격부터 재생해 뒤에 겹칠 소리를 줄인다.
      for (const e of events) if (e.mine && HEAR[e.type]) HEAR[e.type](this, e);
      for (const e of events) if (!e.mine && HEAR[e.type]) HEAR[e.type](this, e);
    }
  });
})();
