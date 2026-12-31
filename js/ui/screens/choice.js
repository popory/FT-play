// 전리품과 전장을 같은 순서로 읽을 수 있게 제목, 분류, 설명을 함께 만든다.
(function () {
  const effects = {
    체력: 'health', 회복: 'health', 치유: 'health', 피로: 'energy', 기세: 'energy',
    이동: 'energy', 방어력: 'energy', 기절: 'control', 둔화: 'control', 관통: 'power',
    피해: 'power', 공격력: 'power', 위력: 'power', 폭발: 'power'
  };
  // 그림과 태그는 그대로 두고 효과 이름과 수치를 본문에서 구분한다.
  const pattern = new RegExp('<[^>]*>|(' + Object.keys(effects).join('|') + ')|([+−-]?[0-9]+(?:[.][0-9]+)?(?:%|px|초|명|배|회|칸)?)', 'g');
  const accent = html => html.replace(pattern, (text, key, amount) => {
    if (amount) return `<span class="amount">${amount}</span>`;
    return key ? `<span class="effect-${effects[key]}">${key}</span>` : text;
  });

  FT.extend(FT.Screens, {
    choiceContent(title, kind, desc, recruit = false) {
      return `<b${recruit ? ' class="recruit-title"' : ''}>${title}</b><span class="kind">${kind}</span>` +
        `<span class="desc">${accent(desc)}</span>`;
    }
  });
})();
