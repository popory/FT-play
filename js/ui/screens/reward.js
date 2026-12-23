// 전리품 고르기.
(function () {
  const { $, Icons, redraw, typeName, levelText } = FT.ScreenParts;

  FT.extend(FT.Screens, {
    rewardText(o) {
      const picks = FT.TIERS[o.tier].picks;
      return `${FT.REWARD_KINDS[o.reward]} 위주 3개 중 ${picks}개, 금화 ${o.gold}`;
    },

    reward(run, picked) {
      const { cards, picks } = run.reward;
      $('reward-sub').textContent = picks > 1 ? `어려운 전장을 돌파했습니다. 3개 중 ${picks}개를 고르세요.` : '3개 중 1개를 고르세요.';
      redraw($('reward-cards'), cards.map((c, i) => {
        const on = picked.includes(i), head = kind => `<span class="kind">${kind}</span>`;
        const open = `<button class="pick" data-kind="${c.kind}" data-act="pick" data-arg="${i}" data-focus="r${i}" data-key="${i + 1}" aria-pressed="${on}">`;
        if (c.kind === 'relic') {
          const r = FT.RELICS[c.id];
          return `${open}${Icons.img(c.id)}${head(`유물 · ${r.style}`)}<b>${r.name}</b><span class="desc">${r.desc}</span></button>`;
        }
        if (c.kind === 'skill') {
          const s = FT.SKILLS[c.id];
          return `${open}${Icons.img('skill')}${head('스킬 강화 · 회전베기')}<b>${s.name}</b><span class="desc">${s.desc}</span></button>`;
        }
        // 고른 카드는 앞서 고른 순서대로 자리를 쓴다. 새 카드를 누르면 가장 먼저 고른 카드부터 빠진다.
        const before = on ? picked.slice(0, picked.indexOf(i)) : [...picked, i].slice(-picks, -1);
        const reserved = before.reduce((sum, j) => sum + (cards[j].members?.length || 0), 0);
        const over = c.members.length - Math.max(0, run.room - reserved);
        return `${open}<span class="faces">${c.members.map(m => Icons.portrait(m.type)).join('')}</span>${head('신병 영입')}<b>${c.members.map(m => typeName(m.type) + levelText(m)).join(', ')}</b>
          <span class="desc">${c.members.map(m => `${m.name} (${FT.CONFIG.personality[m.personality].name})`).join(', ')}
          ${over > 0 ? `<br>빈자리가 모자라 ${over}명은 금화 ${over * FT.CONFIG.run.noRoomGold}으로 받습니다.` : ''}</span></button>`;
      }).join(''));
      $('take').disabled = picked.length < picks;
      if ($('reward').hidden) this.show('reward');
    }
  });
})();
