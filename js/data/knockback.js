// 회전베기로 적을 바위, 나무, 물가에 처박을 때의 수치(sim/combat/wall.js). 거리의 단위는 px다.
// 등 뒤의 reach 안에 벽이 있는 적을 그 벽까지 날려 보낸다. reach는 적의 무게(mass)로 나누므로 무거운 적은 벽에 가까워야 하고, 보스는 날아가지 않는다.
FT.WALL_HIT = { reach: 90, damage: 14, stun: 1.2 };
