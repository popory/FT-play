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
        // 실제 영입과 같은 순서로 임시 명단에만 배정한다. 앞 카드에서 받은 금화는 이 카드에 더하지 않는다.
        const preview = Object.assign(Object.create(FT.Run.prototype), { party: run.party.slice(), gold: 0 });
        for (const j of before) for (const m of cards[j].members || []) preview.join(m);
        preview.gold = 0;
        const start = preview.party.length;
        const lines = c.members.map(m => {
          const gold = preview.gold;
          const target = preview.join(m) ? `${preview.party.at(-1).squad}군` : `금화 ${preview.gold - gold}`;
          return `${m.name} (${FT.CONFIG.personality[m.personality].name}) → ${target}`;
        });
        const kind = !preview.gold ? '신병 영입' : preview.party.length === start
          ? `자리 부족 · 금화 ${preview.gold}` : '자리 부족 · 일부 영입';
        return `${open}<span class="faces">${c.members.map(m => Icons.portrait(m.type)).join('')}</span>${head(kind)}<b>${c.members.map(m => typeName(m.type) + levelText(m)).join(', ')}</b>
          <span class="desc">${lines.join('<br>')}</span></button>`;
      }).join(''));
      if ($('reward').hidden) this.show('reward');
    }
  });
})();
