// 사기: 약탈대장이 쓰러지면 곁에 있던 부하들이 놀라 잠시 기절한다. 휘두르던 공격이 끊기고 방어력이 0이 된다.
// 부하부터 정리할지, 위험을 안고 대장부터 노릴지를 고르게 하는 규칙이다. 수치는 data/config.js의 morale에 있다.
(function () {
  const M = FT.CONFIG.morale;

  // 다른 대장과 보스는 흔들리지 않는다. 수풀에 숨은 적은 위치가 드러나지 않게 뺀다.
  const followers = (b, lead) => b.units.filter(e => e !== lead && e.team === lead.team && !e.dead && !e.hidden && !e.type.boss &&
    e.typeId !== M.leader && FT.dist(e, lead) <= M.radius);

  FT.Combat.leaderFell = function (b, lead) {
    if (lead.typeId !== M.leader || !M.stun) return;
    const crew = followers(b, lead);
    if (!crew.length) return;
    for (const e of crew) {
      e.stun = Math.max(e.stun, M.stun);
      e.swing = null;
    }
    // 가장 가까운 부하가 외치고, 대장의 자리에서 깨지는 소리가 난다.
    const near = crew.reduce((a, e) => (FT.dist(e, lead) < FT.dist(a, lead) ? e : a));
    b.emit({ type: 'block', unit: lead, broken: true });
    b.emit({ type: 'shout', unit: near, text: '대장이 당했다!' });
    b.emit({ type: 'notice', text: `대장이 쓰러져 부하 ${crew.length}명 기절! 지금 몰아치세요`, within: M.stun });
  };
})();
