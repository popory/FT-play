// 전투에서 일어난 일을 화면 효과로 바꾼다. 새 이벤트의 연출은 SHOW에 항목을 더하면 된다.
(function () {
  const { SQUAD_COLOR } = FT;
  const around = size => (Math.random() - 0.5) * size;

  // 이벤트 종류별 연출. r은 렌더러, e는 이벤트다.
  const SHOW = {
    hit(r, e) {
      const strong = e.mine || e.flank;
      // 가까이 붙은 다른 병사의 피해를 섞지 않는다. 첫 타격을 기준으로 묶어 긴 연타도 끝없이 쌓이지 않는다.
      const cues = FT.CONFIG.cues, important = strong || e.controlled, marked = r.marked(e.unit);
      const shown = r.showsHit(e); // 덜어낸 숫자도 맞은 자리의 불꽃과 번쩍임은 남긴다
      const sum = shown && e.targetId != null && r.fx.find(f => f.kind === 'num' && f.targetId === e.targetId && f.t < cues.combine);
      r.struck.set(e.targetId, r.b.time);
      if (sum) {
        const old = sum.text.length;
        sum.text = String(Number(sum.text) + e.amount);
        if (sum.text.length !== old || e.flank && !sum.flank) sum.spot = null;
        sum.important ||= important;
        sum.flank ||= e.flank;
        sum.marked ||= marked;
      } else if (shown) {
        r.addFx('num', cues.damage, { targetId: e.targetId, x: e.x + around(12), y: e.y - 34,
          text: String(e.amount), flank: e.flank, team: e.team, important, marked });
      }
      r.sparks(r.calm ? 0 : r.fastEffects ? (strong ? 3 : 1) : strong ? 7 : 4, e.x, e.y - 8, e.team === 'ally' ? '#ff9b8a' : '#ffe08a');
      if (strong) r.addFx('impact', 0.12, { x: e.x, y: e.y - 9, r: e.flank ? 13 : 10, spin: Math.random() * 3 });
      if (e.mine && !e.unit?.hidden) r.flare?.('hit', e.x, e.y - 9, e.flank ? 1.3 : 1, (e.targetId % 7) + r.clock * 3);
      if (e.controlled) r.shake = Math.max(r.shake, 3);
    },
    slash(r, e) {
      if (e.mine) r.flare?.(e.thrust ? 'thrust' : 'slash', e.x, e.y - 6, (e.range + (e.wide ? 10 : 4)) / 44, e.angle);
      r.addFx('slash', e.wide ? 0.18 : 0.14, { x: e.x, y: e.y - 6, angle: e.angle, r: e.range + (e.wide ? 10 : 4), team: e.team, thrust: e.thrust, wide: e.wide, weapon: e.weapon, mine: e.mine });
    },
    death(r, e) {
      const u = e.unit, big = u.type.scale;
      if (u.spirit) { r.addFx('soul', 0.6, { x: e.x, y: e.y }); return; } // 혼령은 쓰러진 몸을 남기지 않는다
      r.corpses.push(r.corpse(e));
      r.sparks(big ? 34 : 9, e.x, e.y - 8, i => (big && i % 2 ? '#ffd95a' : '#e8e2d2'));
      r.dusts(4, e.x, e.y);
      if (u.type.boss) {
        r.flare?.('finish', e.x, e.y - 12);
        r.shake = 12;
      }
      if (u.summoned) r.shout(u, '지원병 쓰러짐', 1.3);
      else if (u.team === 'ally') r.shout(u, `${u.name} 전사`, 2, { bad: true });
    },
    heal(r, e) {
      if (e.unit.team === 'ally' && !r.calm) r.addFx('wave', 0.32, { x: e.x, y: e.y, r: 15, color: '#85ffc4', ground: true });
      if (r.showsHeal(e)) r.addFx('num', 0.9, { x: e.x, y: e.y - 31, text: `+${e.amount}`, color: '#9dff8a' });
    },
    herbs(r, e) {
      r.addFx('wave', 0.45, { x: e.x, y: e.y, r: e.radius, color: '#a9ec72' });
      r.sparks(6, e.x, e.y - 8, i => (i % 2 ? '#9ddb5a' : '#ff8fb4'));
    },
    jobArt(r, e) {
      if (!r.eye) r.addFx('jobArt', FT.CONFIG.jobArt.duration, e);
    },
    song(r, e) {
      if (e.jobArt) return;
      const { unit } = e;
      r.addFx('wave', 0.7, { x: unit.x, y: unit.y, r: e.radius, color: '#ff9ac0' });
      for (let i = 0; i < 3; i++) r.addFx('num', 1 + i * 0.2, { x: unit.x + (i - 1) * 13, y: unit.y - 34 - i % 2 * 7, text: i % 2 ? '♫' : '♪', color: '#ffc1d8' });
    },
    ward(r, e) { r.addFx('wave', 0.3, { x: e.unit.x, y: e.unit.y - 8, r: 24, color: '#9fd0ff' }); },
    block(r, e) { r.sparks(e.broken ? 9 : 3, e.unit.x, e.unit.y - 10, '#bfe0ff'); },
    blast(r, e) {
      if (e.jobArt) return;
      r.addFx('blast', 0.32, { x: e.x, y: e.y - 4, r: e.radius });
      r.sparks(9, e.x, e.y - 6, i => (i % 2 ? '#ffb347' : '#ff7a3d'));
      if (!e.keg) return;
      r.addFx('wave', 0.4, { x: e.x, y: e.y, r: e.radius, color: '#ffbc79' });
      r.dusts(6, e.x, e.y);
      r.shake = Math.max(r.shake, 5);
    },

    snare(r, e) { r.addFx('wave', 0.4, { x: e.x, y: e.y, r: e.radius * 0.6, color: '#e2c48a' }); },
    linger(r, e) { // 여럿이 한꺼번에 늘어나면 글자가 겹치므로, 가까이에 이미 떠 있으면 줄인다
      if (!r.fx.some(f => f.linger && FT.dist(f, e.unit) < 90)) r.addFx('num', 0.9, { x: e.unit.x, y: e.unit.y - 40, text: `+${e.time}초`, color: '#fff3c4', linger: true });
    },
    mirage(r, e) {
      r.addFx('mirage', FT.RELICS.cloak.flash, { x: e.x, y: e.y, r: e.radius, still: r.calm || !!r.eye });
    },
    rebound(r, e) { r.addFx('rebound', 0.45, e); },
    oath(r, e) {
      r.addFx('oath', 0.7, e);
      r.addFx('num', 1, { x: e.from.x, y: e.from.y - 34, text: `-${e.lost}`, color: '#ffc58a' });
      r.addFx('num', 1.1, { x: e.unit.x, y: e.unit.y - 40, text: `+${e.gained}`, color: '#9dff8a' });
    },

    // ── 제 방법으로 싸우는 병과. 그림은 renderer/tactics.js에 있다 ──
    falcon(r, e) { for (let i = 0; i < 3; i++) r.spark(e.x, e.y - 20, i % 2 ? '#f3e6c8' : '#b98a55'); }, // 깃털
    mark(r, e) { r.addFx('impact', 0.16, { x: e.unit.x, y: e.unit.y - 12, r: 12, spin: 0.6 }); },
    snap(r, e) {
      // 묶인 적마다 풀릴 때까지 다물린 덫을 채운다. 묶이지 않는 보스에게는 자리에서 튀었다가 사라진다.
      const held = e.units.filter(u => !u.dead && !u.type.boss);
      for (const u of held) r.addFx('snap', e.hold, { unit: u });
      if (!held.length) r.addFx('snap', 0.7, { x: e.x, y: e.y });
      r.addFx('impact', 0.18, { x: e.x, y: e.y - 5, r: 22, spin: 0.4 });
      r.sparks(6, e.x, e.y - 3, i => (i % 2 ? '#f1f0f4' : '#c9b57a'));
      r.dusts(3, e.x, e.y);
      if (e.radius) r.addFx('wave', 0.3, { x: e.x, y: e.y, r: e.radius, color: '#d7d5e2' });
      if (e.mine) r.shake = Math.max(r.shake, 3);
    },
    hook(r, e) {
      r.addFx('tether', Math.max(0.4, e.hold), { from: e.from, unit: e.unit });
      if (e.hold) r.addFx('scrape', e.hold + 0.9, { unit: e.unit, hold: e.hold, x: e.tx, y: e.ty });
      r.dusts(3, e.unit.x, e.unit.y);
      if (e.mine) r.shake = Math.max(r.shake, 3);
    },
    raise(r, e) {
      const near = r.corpses.filter(c => FT.dist(c, e) < 20).sort((p, q) => FT.dist(p, e) - FT.dist(q, e))[0];
      if (near) r.corpses.splice(r.corpses.indexOf(near), 1); // 쓰러진 몸이 일어난다
      r.addFx('soul', 0.7, { x: e.x, y: e.y });
      if (!r.fx.some(f => f.raise && FT.dist(f.unit, e.from) < 90)) r.shout(e.from, '일어나라!', 1, { raise: true });
    },

    // ── 영웅 ──
    unitSkill(r, e) {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) r.addFx('unitSkill', 0.68, e);
    },
    jobSkill(r, e) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (e.rank) r.addFx('wave', 0.32, { x: e.tx, y: e.ty, r: e.r, color: ['#a4e9e1', '#94d9ff', '#ffce70'][e.rank - 1], ground: true });
      r.addFx('jobSkill', 0.66, e);
    },
    special(r, e) {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) r.specialFx(e);
    },
    spin(r, e) {
      if (e.rank) {
        const color = e.aftershock ? '#ffda85' : ['#a4e9e1', '#94d9ff', '#ffce70'][e.rank - 1];
        r.addFx('wave', e.aftershock ? 0.28 : 0.38, { x: e.x, y: e.y, r: e.radius, color });
        if (e.aftershock) return;
      }
      r.skillFlare?.(e);
      if (FT.SkillShow[e.hero]) { FT.SkillShow[e.hero](r, e); return; } // renderer/skills.js
      r.addFx('spin', 0.35, { x: e.x, y: e.y - 4, r: e.radius }); r.shake = 5;
    },
    blink(r, e) {
      r.addFx('streak', 0.35, { x: e.x, y: e.y, tx: e.tx, ty: e.ty });
      r.dusts(6, e.x, e.y);
    },
    roll(r, e) { r.dusts(7, e.x, e.y + 2); },
    dodge(r, e) {
      if (!r.calm && !r.eye) r.addFx('riposte', FT.CONFIG.flare.dodge, { x: e.x, y: e.y - 10, strike: false });
      r.flare?.('dodge', e.x, e.y);
      r.shout(e.unit, '완벽 회피!', 0.8);
      r.addFx('wave', 0.35, { x: e.x, y: e.y, r: 46, color: '#9fe3ff' });
    },
    chain(r, e) {
      r.fx = r.fx.filter(f => !f.chain);
      r.shout(e.unit, e.count + '연속 처치', 0.95, { chain: true });
    },
    shock(r, e) {
      const fracture = r.bossImpact?.(e);
      for (let d = 0; d < e.len; d += 16) {
        const x = e.x + Math.cos(e.angle) * d, y = e.y + Math.sin(e.angle) * d;
        r.sparks(4, x, y, '#ffd095');
        if (!fracture) r.addFx('wave', 0.26, { x, y, r: e.width / 2, color: '#ffbc79' });
      }
    },
    counter(r, e) {
      if (!r.calm && !r.eye) r.addFx('riposte', FT.CONFIG.flare.counter, { x: e.x, y: e.y - 10, strike: true });
      r.flare?.('counter', e.x, e.y - 9);
      r.addFx('wave', 0.27, { x: e.x, y: e.y - 9, r: 36, color: '#ffdf8c' });
      r.addFx('num', 0.8, { x: e.x, y: e.y - 51, text: '반격!', color: '#ffdb70' });
      r.addFx('impact', 0.18, { x: e.x, y: e.y - 9, r: 22, spin: Math.random() * 3 });
      r.sparks(12, e.x, e.y - 8, i => (i % 2 ? '#ffffff' : '#ffd95a'));
      r.shake = Math.max(r.shake, 6);
    },
    control(r, e) { r.addFx('ping', 0.45, { unit: e.unit }); },

    // ── 보스 ──
    slam(r, e) {
      r.bossImpact?.(e);
      r.addFx('spin', 0.45, { x: e.x, y: e.y, r: e.radius });
      for (let i = 0; i < 40; i++) r.spark(e.x + around(e.radius * 1.6), e.y + around(e.radius * 1.6), '#c9b57a');
      r.shake = 10;
    },
    crash(r, e) {
      r.bossImpact?.(e);
      r.sparks(24, e.x, e.y - 8, '#b8bcc2');
      r.shout(e.unit, '쿵!', 1);
      r.shake = 8;
    },

    // ── 부대 ──
    shout(r, e) {
      // 돌격 직후 같은 자리에 협공이 뜨면 나팔 구호만 거둔다.
      if (e.pincer) r.fx = r.fx.filter(f => !f.chargeHorn || Math.abs(f.unit.x - e.unit.x) > 60 || Math.abs(f.unit.y - e.unit.y) > 22);
      r.shout(e.unit, e.text, 1.3, { avoidLead: e.avoidLead, chargeHorn: e.chargeHorn });
    },
    order(r, e) { r.showOrder(e.target ? [e.target] : [1, 2], e.name); },
    rotate(r, e) {
      r.showOrder([e.out], 'retreat');
      if (!e.swapped) return;
      r.showOrder([e.next], r.b.orders[e.next].name);
      for (const u of r.b.livingAllies()) if (u.squad === e.next && u !== r.b.controlled) {
        r.addFx('wave', 0.5, { x: u.x, y: u.y, r: 24, color: '#ffd58b' });
      }
    },
    rally(r, e) {
      // 부대 전체가 한꺼번에 기세를 얻으면 글자가 겹쳐 싸움을 가리므로, 가까이에서 이미 외쳤으면 불꽃만 낸다.
      if (!r.fx.some(f => f.rally && FT.dist(f.unit, e.unit) < 90)) r.shout(e.unit, '기세!', 1.1, { rally: true });
      r.sparks(6, e.unit.x, e.unit.y - 6, '#ffb347');
    },
    summon(r, e) { // 빛줄기와 함께 나타난다
      const first = e.units[0], { jackpot } = e;
      for (const u of e.units) {
        r.addFx('beam', 0.6, { unit: u });
        r.sparks(12, u.x, u.y - 8, i => (i % 3 ? '#ffd95a' : '#ffffff'));
        r.dusts(3, u.x, u.y);
      }
      r.shout(first, jackpot ? '모두 왔다!' : '도우러 왔다!', 1.4);
      if (jackpot) r.addFx('wave', 0.6, { x: first.x, y: first.y, r: 150, color: '#ffd95a' });
    },
    upgrade(r, e) {
      for (const u of e.units) {
        r.addFx('beam', 0.6, { unit: u });
        r.addFx('num', 1.1, { x: u.x, y: u.y - 40, text: '▲'.repeat(e.gained), color: '#ffd95a' });
      }
    },
    leave(r, e) {
      if (e.unit.spirit) { r.addFx('soul', 0.6, { x: e.unit.x, y: e.unit.y }); return; }
      r.addFx('beam', 0.5, { unit: e.unit });
      if (!r.fx.some(f => f.leave && FT.dist(f.unit, e.unit) < 120)) r.shout(e.unit, '이만 돌아간다!', 1.3, { leave: true });
    },
    arrive(r, e) { r.pings.push({ x: e.x, y: e.y, t: 0 }); },
    end(r, e) {
      if (e.status !== 'won') return;
      FT.shuffle(Math.random, r.b.livingAllies()).slice(0, 3).forEach((u, i) => r.shout(u, ['이겼다!', '해냈어!', '만세!'][i], 2.2));
    }
  };

  FT.extend(FT.Renderer, class {
    consume(events) {
      for (const e of events) if (SHOW[e.type]) SHOW[e.type](this, e);
    }

    // ── 효과 만들기. dur은 보이는 시간(초), 그리는 방법은 effects.js에 있다 ──
    addFx(kind, dur, data) { this.fx.push({ kind, t: 0, dur, ...data }); }
    shout(unit, text, dur, extra) { this.addFx('shout', dur, { unit, text, ...extra }); }
    dust(x, y) { this.addFx('dust', 0.45, { x: x + around(12), y: y + around(5), r: 2 + Math.random() * 2 }); }
    dusts(n, x, y) { for (let i = 0; i < n; i++) this.dust(x, y); }
    spark(x, y, color) {
      const a = Math.random() * Math.PI * 2, s = 30 + Math.random() * 70;
      this.addFx('spark', 0.3 + Math.random() * 0.2, { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, color });
    }
    // color에 함수를 넘기면 불꽃마다 번호를 받아 색을 정한다.
    sparks(n, x, y, color) { for (let i = 0; i < n; i++) this.spark(x, y, typeof color === 'function' ? color(i) : color); }

    // 명령이 퍼져 나가는 고리와, 명령을 받은 병사 머리 위의 표시
    showOrder(squads, name) {
      const c = this.b.controlled, color = squads.length > 1 ? '#ffd95a' : SQUAD_COLOR[squads[0]];
      this.addFx('wave', 0.5, { x: c.x, y: c.y, r: 190, color, order: name });
      for (const u of this.b.allies) {
        if (!u.dead && !u.spirit && u !== c && squads.includes(u.squad)) this.addFx('mark', FT.CONFIG.cues.command, { unit: u, color: SQUAD_COLOR[u.squad] });
      }
    }
  });
})();
