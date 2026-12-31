// 약탈 짐꾼이 나오는 때와 지나가는 길. 짐값은 data/units.js의 raiderPorter.loot, 규칙은 sim/loot.js에 있다.
// chance: 보스전이 아닌 스테이지의 후보 가운데 한 곳에 짐꾼이 나올 확률, at: 전장에 들어서는 시각(초)의 범위
// near, far: 지나가는 길이 시작 진영에서 떨어진 거리(칸), apart: 들어온 곳과 나갈 곳의 최소 거리(칸)
// exit: 나갈 곳에 이만큼(px) 가까워지면 달아난 것으로 친다. limit: 길이 막혀 헤매더라도 이 시간(초)이 지나면 떠난다
FT.LOOT = { chance: 0.6, at: [22, 34], near: 9, far: 14, apart: 22, exit: 26, limit: 60, notice: 5 };
