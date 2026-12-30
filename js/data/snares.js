// 숲의 거점 '사냥터'. 우리가 차지한 동안 둘레에 덫이 하나씩 깔리고, 빼앗기면 모두 걷힌다.
// radius: 차지하는 범위(px). count: 한 전장의 사냥터 수. apart와 camp: 사냥터끼리, 그리고 시작 진영과 떨어진 거리(px).
// spots: 덫을 놓는 자리의 수. ring: 가운데에서 덫까지의 거리(px). least: 막히지 않은 자리가 이만큼은 있는 곳만 고른다.
// every: 덫 하나를 까는 간격(초). arm: 벌어지기까지의 시간(초). snare: 밟은 적과 함께 묶이는 범위(px). hold와 loss: 묶이는 시간(초)과 잃는 체력. 덫만으로는 쓰러지지 않는다.
FT.SNARE = { radius: 58, count: 2, apart: 320, camp: 200, spots: 6, ring: 82, least: 5, every: 2, arm: 0.5, snare: 44, hold: 1.6, loss: 20 };
