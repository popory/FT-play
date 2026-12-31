// 원정 동안 유지되는 영웅의 길과 병사별 전적. 전투 도중에는 원정 기록을 수정하지 않는다.
(function () {
  FT.PATHS = {
    fury: { name: '광전사', art: 'vengeance', ranks: ['직접 처치할 때 체력 6 회복', '4초 안에 연속 처치하면 회전베기 2초 단축', '회전베기 피해 25% 증가'] },
    blade: { name: '검성', art: 'dagger', ranks: ['완벽 회피 시 구르기 0.7초 단축', '반격 피해 2배 → 2.7배', '반격 후 0.2초 뒤 추가 베기'] },
    marshal: { name: '지휘관', art: 'banner', ranks: ['영웅 주변 병사의 피로 누적 15% 감소', '지원병 체류 시간 8초 연장', '교대 투입 시 4초간 기세 부여 (재사용 12초)'] }
  };
  FT.pathRank = stage => stage >= 7 ? 3 : stage >= 4 ? 2 : 1;
  FT.traits = {
    brave: { name: '선봉', desc: '공격력 +2' },
    loyal: { name: '철벽', desc: '방어력 +2' },
    cautious: { name: '기민', desc: '이동 속도 +10%' }
  };
  FT.service = m => m && !FT.isHero(m.type) ? m.battles || 0 : 0;
  FT.veteranTrait = m => FT.service(m) >= FT.GROWTH.veteran.battles ? FT.GROWTH.veteran[m.personality] : null;
  FT.veteranType = (base, m) => {
    if (FT.service(m) < 2) return base;
    const t = { ...base };
    if (m.personality === 'brave') t.atk += 2;
    if (m.personality === 'loyal') t.armor += 2;
    if (m.personality === 'cautious') t.speed *= 1.1;
    if (m.battles >= 4) t.interval *= 0.92;
    const trait = FT.veteranTrait(m);
    if (trait) {
      t.atk += trait.atk || 0;
      t.armor += trait.armor || 0;
      t.interval *= trait.interval || 1;
    }
    return t;
  };

  FT.Honors = {
    kill(b, u) {
      u.kills++;
      if (u.team !== 'ally') return; // 보스의 기술에 휘말린 부하는 아군의 연속 처치로 세지 않는다
      const chain = b.time - b.lastKill <= 3 ? b.chain + 1 : 1;
      b.chain = chain;
      b.lastKill = b.time;
      b.stats.bestChain = Math.max(b.stats.bestChain, chain);
      if (chain >= 2) b.emit({ type: 'chain', count: chain, unit: u });
      if (!u.isHero || u.dead) return;
      const spec = FT.GROWTH.mastery.power;
      if (FT.mastered(b, 'power') && b.time - u.lastKill <= spec.window) {
        if (!(u.flurryUntil > b.time)) b.emit({ type: 'shout', unit: u, text: '무예 · 속공' });
        u.flurryUntil = b.time + spec.time;
      }
      if (b.path !== 'fury') { u.lastKill = b.time; return; }
      FT.Combat.heal(b, u, 6, u);
      if (b.rank >= 2 && b.time - u.lastKill <= 4) u.skillCd = Math.max(0, u.skillCd - 2);
      u.lastKill = b.time;
    },
    // 지원병은 전투 집계에만 포함하고 정규 병사에게만 전적과 승급을 남긴다.
    record(b, won) {
      const roster = b.allies.filter(u => !u.summoned).map(u => {
        const m = u.member;
        const battles = FT.service(m) + (won && !u.dead && !u.isHero ? 1 : 0);
        const promotion = battles === FT.service(m) ? '' :
          battles === FT.GROWTH.veteran.battles ? FT.GROWTH.veteran[u.personality]?.name || '' : battles === 4 ? '정예' :
          battles === 2 ? FT.traits[u.personality].name : '';
        return { name: u.name, type: u.typeId, damage: Math.round(u.damage), healed: Math.round(u.healed),
          kills: u.kills, total: (m?.kills || 0) + u.kills, battles, promotion, dead: u.dead,
          killer: u.dead && u.hitBy?.team === 'enemy' ? u.hitBy.typeId : undefined };
      });
      const score = m => m.damage + m.healed + m.kills * 30;
      const mvp = roster.filter(m => !FT.isHero(m.type) && score(m) > 0).sort((a, c) => score(c) - score(a))[0];
      const { dodges, counters, rotations, bestChain } = b.stats;
      return { roster, mvp: mvp?.name, dodges, counters, rotations, bestChain,
        damage: Math.round(b.allies.reduce((sum, u) => sum + u.damage, 0)) };
    }
  };
})();
