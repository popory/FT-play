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
      const sub = $('reward-sub'), take = $('take');
      const left = picks - picked.length;
      // 신병 자리를 배정하고 카드를 교체하는 순서대로 번호를 보여 준다.
      const chosen = picked.map(i => `${i + 1}번`).join(' · ');
      sub.setAttribute('aria-live', 'polite');
      if (!picked.length) sub.textContent = `카드 ${cards.length}장 중 ${picks}장을 고르세요.`;
      else if (left) sub.textContent = `${chosen} 선택 · ${left}장 더 고르세요.`;
      else if (picks > 1 && cards.length === picks + 1) {
        const other = cards.findIndex((_, i) => !picked.includes(i));
        sub.textContent = `${other + 1}번을 고르면 ${picked[0] + 1}번이 빠집니다.`;
      } else sub.textContent = `${chosen} 선택 · 다시 누르면 취소됩니다.`;
      take.disabled = left > 0;
      take.textContent = left ? `받기 (${picked.length}/${picks})` : `${chosen} 받기`;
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
      if ($('reward').hidden) this.show('reward');
    }
  });
})();
