// 약탈대장의 호령. 곁에 부하가 모이면 잠시 멈춰 서서 뿔피리를 불고, 끝까지 불면 부하들이 사나워진다.
// 부는 동안 회전베기로 때리거나 크게 다치게 하면 끊기고 대장이 비틀거린다. 수치는 data/units.js의 captain.horn에 있다.
(function () {
  const Horn = FT.Horn = {};

  // 호령을 들을 수 있는 부하. 아직 움직이지 않은 무리는 듣지 못한다.
  Horn.crew = (b, u) => b.units.filter(e => e !== u && e.team === u.team && !e.dead && !e.type.horn && b.groups[e.group].active && FT.dist(e, u) <= u.type.horn.radius);

  Horn.update = function (b) {
    for (const u of b.units) {
      if (u.rousedUntil && b.time >= u.rousedUntil) { u.rousedUntil = 0; u.boost.attack = u.boost.speed = 1; }
      const h = u.type.horn;
      if (!h || u.dead || b.def.n < h.from) continue;
      if (u.horn) blow(b, u, h); else if (ready(b, u, h)) begin(b, u, h);
    }
  };

  function ready(b, u, h) {
    if (!b.groups[u.group].active || u.hidden || u.stun > 0 || u.nearD > h.sight) return false;
    if (u.hornReady === undefined) u.hornReady = b.time + h.first; // 처음 맞닥뜨리고 조금 지나서 분다
    return b.time >= u.hornReady && Horn.crew(b, u).length >= h.crew;
  }

  function begin(b, u, h) {
    u.horn = { from: b.time, at: b.time + h.windup, hp: u.hp };
    u.hornReady = b.time + h.cooldown;
    u.swing = null;
    b.emit({ type: 'warn', x: u.x, y: u.y });
    b.emit({ type: 'shout', unit: u, text: '모두 들어라!' });
    if (b.hornTold) return;
    b.hornTold = true;
    b.emit({ type: 'notice', text: '대장의 호령! 회전베기(E)나 집중 공격으로 끊으세요', within: h.windup });
  }

  function blow(b, u, h) {
    if (u.stun > 0 || u.horn.hp - u.hp >= u.type.hp * h.break) return Horn.stop(b, u);
    if (b.time < u.horn.at) { // 부는 동안에는 판단을 멈추고 제자리에 선다
      u.target = null;
      u.plan = { kind: 'goto', x: u.x, y: u.y, stop: 10 };
      u.thinkT = 1;
      return;
    }
    u.horn = null;
    u.thinkT = 0;
    for (const e of Horn.crew(b, u)) {
      e.rousedUntil = b.time + h.time;
      e.boost.attack = h.attack;
      e.boost.speed = h.speed;
    }
    b.emit({ type: 'shout', unit: u, text: '쳐라!', roar: true });
  }

  // 호령을 끊는다. 비틀거리는 동안에는 방어력이 0이다.
  Horn.stop = function (b, u) {
    if (!u.horn) return;
    u.horn = null;
    u.thinkT = 0;
    u.stun = Math.max(u.stun, u.type.horn.stagger);
    b.emit({ type: 'block', unit: u, broken: true });
    b.emit({ type: 'shout', unit: u, text: '호령이 끊겼다!' });
  };
})();
