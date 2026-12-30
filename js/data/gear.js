// 개인 강화 금액은 이번에 올릴 단계의 값이다. 대원마다, 부위마다 별도로 센다.
FT.GEAR = {
  prices: { hero: [35, 60, 90], mercenary: [20, 35, 55] },
  legacy: [25, 45, 70],
  salvage: 0.3,
  weapon: { atk: 2 },
  armor: { hp: 12, defense: 1 },
  skill: { reduction: 0.06, damage: 1.12, radius: 14, knock: 1.15, echo: 0.45, delay: 0.22,
    steps: ['고유 스킬 피해 +12%', '범위 +14 · 밀치기 +15%', '잔광 추가타 · 피해 45%'] }
};
