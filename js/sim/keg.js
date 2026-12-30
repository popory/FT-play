// 화약꾼의 화약통. 아군에게 다가와 심지에 불을 붙이고, 그 전에 쓰러지면 통을 떨어뜨린다. 어느 쪽이든 잠시 뒤 터져 편을 가리지 않고 다치게 한다.
// 적이 몰린 곳에서 먼저 쓰러뜨리거나, 회전베기로 적 쪽에 밀어 보낼 이유를 만든다. 수치는 data/units.js의 raiderPowder.keg에 있다.
(function () {
  const Combat = FT.Combat;
  const Keg = FT.Keg = {};

  // 바닥의 붉은 예고는 보스의 기술과 같은 목록을 쓴다. 그래서 자동 전투도 똑같이 피한다.
  function light(b, u, by, wait) {
    const owner = { dead: false, cast: { name: 'keg', wait } };
    const zone = { owner, kind: 'circle', x: u.x, y: u.y, r: u.type.keg.radius, t: 0, dur: wait };
    const k = { x: u.x, y: u.y, from: u, by, held: !u.dead, at: b.time + wait, zone };
    b.kegs.push(k);
    b.telegraphs.push(zone);
    if (!b.kegTold) {
      b.kegTold = true;
      b.emit({ type: 'notice', text: '화약통! 붉은 원에서 벗어나세요. 적도 함께 휘말립니다', within: 4 });
    }
    return k;
  }

  // 쓰러진 화약꾼은 통을 떨어뜨린다. 이미 불이 붙었으면 남은 심지만큼만 기다리되, 비킬 시간은 남긴다.
  Keg.drop = function (b, killer, u) {
    if (!u.type.keg) return;
    const k = b.kegs.find(p => p.from === u);
    if (!k) { light(b, u, killer, u.type.keg.drop); return; }
    k.held = false;
    k.by = killer;
    k.at = Math.max(k.at, b.time + u.type.keg.least);
    k.zone.dur = k.zone.t + k.at - b.time;
  };

  // 활과 매는 다가오기 전에 먼저 노리고, 사슬은 제 앞으로 끌어오지 않는다. 고를 때 거리에 더하는 값이다.
  Keg.prefer = (u, e) => (!e.type.keg || u.team === e.team || !u.type.ranged ? 0 : u.type.tactic === 'hook' ? 160 : -e.type.keg.lure);

  Keg.update = function (b) {
    for (const u of b.units) {
      const K = u.type.keg;
      if (!K || u.dead) continue;
      const k = b.kegs.find(p => p.from === u);
      if (k) { // 불을 붙인 뒤에는 제자리에 선다. 밀려나면 통도 함께 간다
        k.x = k.zone.x = u.x; k.y = k.zone.y = u.y;
        halt(u);
      } else if (u.stun <= 0 && !u.hidden && b.groups[u.group].active && u.near && !u.near.dead && u.nearD <= K.light) {
        light(b, u, u, K.fuse);
        halt(u);
        b.emit({ type: 'warn', x: u.x, y: u.y });
        b.emit({ type: 'shout', unit: u, text: '불붙었다!' });
      }
    }
    if (!b.kegs.length) return;
    // 터지면서 다른 화약꾼이 쓰러지면 새 통이 목록에 더해진다.
    const due = b.kegs.filter(k => b.time >= k.at);
    b.kegs = b.kegs.filter(k => b.time < k.at);
    for (const k of b.kegs) k.zone.owner.cast.wait = k.at - b.time;
    for (const k of due) burst(b, k);
  };

  function halt(u) {
    u.target = null;
    u.swing = null;
    u.plan = { kind: 'goto', x: u.x, y: u.y, stop: 10 };
    u.thinkT = 1;
  }

  function burst(b, k) {
    const u = k.from, K = u.type.keg;
    k.zone.owner.dead = true;
    b.emit({ type: 'blast', x: k.x, y: k.y, radius: K.radius, keg: true });
    if (!u.dead) { // 스스로 터진 화약꾼은 아무의 처치로도 세지 않는다
      u.hp = 0;
      u.dead = true;
      b.emit({ type: 'death', unit: u, x: u.x, y: u.y, mine: false });
    }
    for (const e of b.units) {
      if (e.dead || FT.dist(e, k) > K.radius) continue;
      if (e.team === u.team) Combat.hurt(b, k.by, e, u.type.atk * K.share);
      // 폭발은 어디서 터지든 정면으로 맞은 것으로 친다. 구르면 피하고, 방어력과 사수는 피해를 줄인다.
      else if (Combat.damage(b, u, e, u.type.atk, e.x + Math.cos(e.facing), e.y + Math.sin(e.facing), 0) === false) continue;
      const a = Math.atan2(e.y - k.y, e.x - k.x);
      e.kx += Math.cos(a) * K.knock / e.type.mass;
      e.ky += Math.sin(a) * K.knock / e.type.mass;
    }
  }
})();
