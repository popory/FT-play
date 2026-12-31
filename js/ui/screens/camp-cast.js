// 야영지의 좌표는 768×432 그림 위에서 발이 닿는 곳이다. 전투 화면의 그림과 무기 동작만 빌린다.
(function () {
  const scenes = new WeakMap();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fire = { x: 386, y: 269 }, target = { x: 735, y: 203 };
  // 왼쪽에 허수아비, 오른쪽에 과녁, 위쪽 천막에 부상병을 둔다. 모닥불 주변은 비워 둔다.
  const spots = [
    [323, 292, 'chief'], [80, 242, 'drill'], [563, 248, 'range'], [241, 343, 'walk'],
    [454, 282, 'rest'], [634, 337, 'walk'], [131, 188, 'tent'], [346, 181, 'tent'],
    [479, 201, 'read'], [189, 270], [392, 371], [260, 217], [572, 185], [499, 349],
    [655, 270], [120, 322], [312, 374], [559, 311], [182, 380], [693, 386],
    [419, 214], [202, 186], [122, 386]
  ];

  function arrange(scene, run, members) {
    const previous = scene.run === run ? scene.actors : null;
    const free = spots.slice();
    scene.run = run;
    scene.view.b = { def: run.outfit, birds: [] };
    scene.actors = members.map((m, id) => {
      const hero = FT.isHero(m.type), type = { ...run.typeOf(m), scale: hero ? 1.67 : 4 / 3 };
      if (hero && run.jobs.armed) type.attackProfile = FT.JOB_ATTACKS[run.jobs.id];
      const tired = m.hp < type.hp * 0.5 || m.fatigue >= FT.CONFIG.fatigue.tired;
      const duty = hero ? 'chief' : tired ? 'tent' : type.weapon === 'bow' ? 'range'
        : !type.ranged ? 'drill' : type.support === 'heal' ? 'tent' : 'read';
      const slot = free.find(s => s[2] === duty) || free.find(s => !s[2] || s[2] === 'walk' || s[2] === 'rest') || free.find(s => s[2] !== 'chief');
      free.splice(free.indexOf(slot), 1);
      const [x, y, spot] = slot;
      const unit = { id, isHero: hero, typeId: m.type, type, team: 'ally', x, y, px: x, py: y, facing: 0, walked: 0 };
      if (hero) scene.view.b.controlled = unit;
      // 전투가 끝나면 생존자도 새 객체가 되므로 원정에서 고유한 이름으로 합류 여부를 구분한다.
      const old = previous?.find(a => a.member.name === m.name);
      return { member: m, unit, x, y, tired: !hero && tired, spot, joining: previous && !old ? scene.clock : old?.joining };
    });
    if (!members.includes(scene.selected)) scene.selected = null;
  }

  function flames(g, t) {
    const { x, y } = fire;
    const light = g.createRadialGradient(x, y, 4, x, y, 54 + 4 * Math.sin(t * 7));
    light.addColorStop(0, '#ffaf4c69');
    light.addColorStop(1, '#ffb34200');
    g.fillStyle = light;
    g.fillRect(x - 60, y - 60, 120, 120);
    // 세 겹의 불꽃은 두 칸씩 그려서 장작과 같은 도트 크기를 유지한다.
    const step = Math.floor(t * 10);
    for (let i = -5; i <= 5; i++) {
      const h = Math.max(2, 20 - Math.abs(i) * 3 + 2 * Math.round(2 * Math.sin(i * 2 + step) + Math.cos(step * 0.7 + i)));
      const left = x + i * 2 - 1, mid = Math.round(h * 0.65), core = Math.round(h * 0.35);
      g.fillStyle = '#ff7531'; g.fillRect(left, y - h, 2, h);
      g.fillStyle = '#ffca50'; g.fillRect(left, y - mid, 2, mid);
      g.fillStyle = '#fff4b7'; g.fillRect(left, y - core, 2, core);
    }
    for (let i = 0; i < 7; i++) {
      const f = (t * 0.65 + i / 7) % 1;
      g.fillStyle = f < 0.65 ? '#ffeb89' : '#ff9b59';
      g.fillRect(x + Math.round(12 * Math.sin(i * 7 + f * 4)), y - 9 - Math.round(f * 47), 2, 2);
    }
  }

  function move(a, t) {
    const { unit: u, spot, tired } = a;
    const phase = t + u.id * 1.7;
    const entering = a.joining == null ? 0 : Math.max(0, 1 - (t - a.joining) / 2);
    const walk = !reduced.matches && !tired && spot === 'walk' && !entering;
    const stride = walk ? FT.clamp(Math.sin(phase * 0.74) * 1.4, -1, 1) : 0;
    u.x = a.x + Math.round(stride * 25);
    u.y = a.y + Math.round((466 - a.y) * entering);
    const moving = entering > 0 || (walk && Math.abs(stride) < 1);
    u.walked = t * 68;
    u.px = u.x - (moving ? 1 : 0);
    u.py = u.y;
    u.swing = null;
    const drill = spot === 'drill' && !u.type.ranged;
    const shoot = spot === 'range' && u.type.weapon === 'bow';
    u.facing = entering ? -Math.PI / 2 : walk ? (Math.cos(phase * 0.74) < 0 ? Math.PI : 0)
      : drill ? Math.PI : shoot ? Math.atan2(target.y - u.y + 13, target.x - u.x)
      : u.isHero ? 0.28 : Math.atan2(fire.y + 25 - u.y, fire.x - u.x);
    if (entering || tired || reduced.matches || (!drill && !shoot && u.type.weapon !== 'lute')) return;
    const f = phase % (shoot ? 4.2 : 2.9);
    if (f < 0.49) u.swing = { t: f, windup: 0.32, done: f >= 0.32 };
    if (shoot && f >= 0.32 && f < 0.67) return (f - 0.32) / 0.35;
  }

  function drawActor(scene, a) {
    const { g, view, clock } = scene, u = a.unit, { x, y } = u;
    g.fillStyle = '#251b3877';
    g.beginPath(); g.ellipse(x, y, u.isHero ? 22 : 17, 5, 0, 0, 2 * Math.PI); g.fill();
    view.drawUnit(g, u, x, y);
    if (a.arrow != null) {
      const f = a.arrow;
      g.save();
      g.translate(x + 15 + (target.x - x - 15) * f, y - 13 + (target.y - y + 13) * f - 10 * Math.sin(f * Math.PI));
      g.rotate(u.facing - 0.2 * Math.cos(f * Math.PI));
      g.drawImage(FT.Sprites.weapon('arrow'), -11, -7);
      g.restore();
    }
    // 마법사와 강령술사는 모닥불 쪽을 보고 주문서를 읽는다.
    if (!a.tired && !u.isHero && u.px === x && (u.typeId === 'mage' || u.typeId === 'necromancer')) {
      const left = x + (Math.cos(u.facing) < 0 ? -15 : -6), top = y - 16;
      g.fillStyle = '#64334c'; g.fillRect(left - 2, top, 21, 10);
      g.fillStyle = '#ffefbb'; g.fillRect(left, top - 2, 8, 9);
      g.fillStyle = '#ffdf96'; g.fillRect(left + 9, top - 2, 8, 9);
      g.fillStyle = '#b87754';
      for (const dx of [1, 10]) for (const dy of [0, 3]) g.fillRect(left + dx, top + dy, 6, 1);
    }
    // 요양 중에는 작은 십자가, 주문을 익힐 때는 손끝의 별빛을 표시한다.
    const pulse = Math.round(Math.sin(clock * 3 + u.id) * 2);
    if (a.tired || (a.spot === 'read' && u.type.ranged)) {
      const sx = x + (Math.cos(u.facing) < 0 ? -19 : 19), sy = y - 35 + pulse;
      g.fillStyle = a.tired ? '#c0ffb8' : '#bdf5ff';
      g.fillRect(sx - 1, sy - 4, 3, 9); g.fillRect(sx - 4, sy - 1, 9, 3);
    }
    const selected = scene.selected === a.member;
    if (!selected && !u.isHero) return;
    const top = y - (u.isHero ? 62 : 53) + pulse;
    g.fillStyle = '#442a35'; g.fillRect(x - 8, top - 2, 16, 11);
    g.fillStyle = selected ? '#84fff1' : '#ffd774';
    if (selected) {
      for (let i = 0; i < 4; i++) g.fillRect(x - 7 + 2 * i, top + i * 2, 14 - i * 4, 2);
    } else {
      g.fillRect(x - 6, top + 3, 12, 4);
      for (const dx of [-6, -1, 4]) g.fillRect(x + dx, top, 2, 4);
    }
  }

  function create(canvas) {
    canvas.width = 768; canvas.height = 432;
    const g = canvas.getContext('2d'), view = Object.create(FT.Game.renderer);
    g.imageSmoothingEnabled = false;
    view.k = 1;
    const scene = { g, view, clock: 0, actors: [], selected: null };
    let frame, last = 0, visible = false;
    function draw(now) {
      cancelAnimationFrame(frame);
      if (!visible) return;
      const still = reduced.matches;
      if (!still && last) scene.clock += FT.clamp((now - last) / 1000, 0, 0.1);
      last = now;
      const t = still ? 0 : scene.clock;
      view.b.time = view.clock = t;
      g.clearRect(0, 0, canvas.width, canvas.height);
      const night = document.getElementById('haven').dataset.light === 'night';
      if (night) {
        const light = g.createRadialGradient(fire.x, fire.y, 26, fire.x, fire.y, 150 + 6 * Math.sin(t * 4));
        light.addColorStop(0, '#ff903675'); light.addColorStop(1, '#ff8c2800');
        g.fillStyle = light; g.fillRect(fire.x - 160, fire.y - 160, 320, 320);
      }
      flames(g, t);
      for (const a of scene.actors) {
        if (still) a.joining = undefined;
        a.arrow = move(a, t);
      }
      scene.actors.sort((a, b) => a.unit.y - b.unit.y);
      for (const a of scene.actors) drawActor(scene, a);
      for (let i = 0; i < 18; i++) {
        const phase = (t * (night ? 0.32 : 0.13) + i * 0.37) % 1;
        const x = night ? fire.x + 28 * Math.sin(i * 37 + phase * 3) : (i * 127 + phase * 70) % 768;
        const y = night ? fire.y - 18 - 80 * phase : 90 + 140 * phase + 36 * Math.sin(i * 7);
        g.globalAlpha = Math.sin(phase * Math.PI) * 0.8;
        g.fillStyle = night ? '#ffcd66' : '#fff1aa';
        g.fillRect(Math.round(x), Math.round(y), 3, 2);
      }
      g.globalAlpha = 1;
      if (!still) frame = requestAnimationFrame(draw);
    }
    scene.refresh = () => draw(performance.now());
    canvas.addEventListener('comrade', e => { scene.selected = e.detail; scene.refresh(); });
    canvas.addEventListener('camp-clear', () => { scene.selected = null; scene.refresh(); });
    canvas.addEventListener('click', e => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * canvas.width / r.width, y = (e.clientY - r.top) * canvas.height / r.height;
      let closest, distance = 32;
      for (const a of scene.actors) {
        const d = Math.hypot(a.unit.x - x, a.unit.y - 20 - y);
        if (d < distance) { distance = d; closest = a.member; }
      }
      if (closest) canvas.dispatchEvent(new CustomEvent('comrade', { detail: closest }));
    });
    // 정비 창이 가려지거나 화면에서 벗어나면 프레임 요청을 멈춘다.
    new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) reduced.addEventListener('change', scene.refresh);
      else reduced.removeEventListener('change', scene.refresh);
      last = 0;
      scene.refresh();
    }).observe(canvas);
    return scene;
  }

  FT.extend(FT.Screens, {
    campCast(canvas, run, visibleMembers = run.party) {
      if (!scenes.has(canvas)) scenes.set(canvas, create(canvas));
      const scene = scenes.get(canvas);
      arrange(scene, run, visibleMembers);
      scene.refresh();
    }
  });
})();
