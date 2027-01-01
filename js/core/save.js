// 하던 판과 설정을 브라우저의 localStorage에 저장한다. 판이 끝나도 남는 기록은 meta.js에 있다.
(function () {
  const RUN = 'nanjeon.run', SETTINGS = 'nanjeon.settings';
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
  const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } };

  // 손상됐거나 지금 게임에 없는 병과와 유물이 들어 있으면 쓰지 않는다.
  const usable = d => !!d && d.v === FT.Save.VERSION && d.run.stage >= 1 && d.run.stage <= FT.LAST_STAGE &&
    d.run.party.some(m => FT.isHero(m.type)) && d.run.party.every(m => FT.UNIT_TYPES[m.type] && m.hp > 0) &&
    [...d.run.relics, ...d.run.pool.relics].every(id => FT.RELICS[id]) && d.run.skills.every(id => FT.SKILLS[id]) &&
    d.run.pool.units.every(t => FT.UNIT_TYPES[t]) && (d.run.pool.perils || []).every(id => FT.PERILS[id]) && (d.run.pool.foes || []).every(id => FT.UNIT_TYPES[id]) && !!FT.PARTIES[d.run.partyId];

  FT.Save = {
    VERSION: 1, // 저장 형식이 바뀌면 올린다. 예전 형식은 무시한다.

    // journal이 있으면 전투 도중의 상태까지 저장한다.
    write(run, journal) { return write(RUN, { v: this.VERSION, run: run.toSave(), battle: journal ? journal.toSave() : null }); },
    // { run, battle } 또는 null
    read() {
      try {
        const d = read(RUN);
        return usable(d) ? { run: FT.Run.restore(d.run), battle: d.battle } : null;
      } catch (e) { return null; }
    },
    // 숙련도만 공용이다. 예전 공용 직업은 기술을 유지하되 새 원정은 영웅 본래 모습으로 연다.
    jobs(heroId = 'hero') {
      const raw = read('nanjeon.jobs');
      const own = raw?.heroes?.[heroId];
      return FT.jobProfile({ levels: raw?.levels, id: own?.id ?? raw?.id,
        look: own?.look ?? raw?.look, original: own?.original, armed: own?.armed });
    },
    // 스킨은 직업 숙련도와 진행 중인 원정에 손대지 않고 영웅별로만 저장한다.
    skins() {
      const raw = read('nanjeon.skins');
      return Object.fromEntries(Object.keys(FT.HEROES).filter(id => FT.SKIN_IDS.includes(raw?.[id])).map(id => [id, raw[id]]));
    },
    saveSkin(hero, skin) {
      if (!Object.hasOwn(FT.HEROES, hero) || (skin !== null && !FT.SKIN_IDS.includes(skin))) return false;
      const current = this.skins();
      if (skin === null) delete current[hero];
      else current[hero] = skin;
      return write('nanjeon.skins', current);
    },
    saveJobs(jobs, heroId) {
      const raw = read('nanjeon.jobs'), { levels } = FT.jobProfile(raw);
      for (const id of FT.JOB_IDS) levels[id] = Math.max(levels[id], jobs.levels[id]);
      const { id, look, original, armed } = jobs;
      const heroes = { ...raw?.heroes, [heroId]: { id, look, original, armed } };
      return write('nanjeon.jobs', { levels, heroes, id: raw?.id, look: raw?.look });
    },
    clear() { try { localStorage.removeItem(RUN); } catch (e) { /* 저장할 수 없는 환경 */ } }
  };

  const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  FT.Settings = {
    volume: 0.6, muted: false, shake: !calm, contrast: 0.8, speed: 1,
    details: false, // 난전에서 덜어낸 숫자, 체력 막대, 상태표를 모두 보인다(ui/renderer/focus.js)
    scenes: 'once', // 본편 장면. once는 처음 볼 때만, always는 매번, off는 보여 주지 않는다
    load() {
      const d = read(SETTINGS) || {};
      if (Number.isFinite(d.contrast)) this.contrast = FT.clamp(d.contrast, 0.6, 1);
      if (Number.isFinite(d.volume)) this.volume = FT.clamp(d.volume, 0, 1);
      if (Number.isInteger(d.speed)) this.speed = FT.clamp(d.speed, 1, FT.CONFIG.speed.max);
      for (const k of ['muted', 'shake', 'details']) if (typeof d[k] === 'boolean') this[k] = d[k];
      if (['once', 'always', 'off'].includes(d.scenes)) this.scenes = d.scenes;
    },
    set(change) {
      Object.assign(this, change);
      write(SETTINGS, { volume: this.volume, muted: this.muted, shake: this.shake, contrast: this.contrast, speed: this.speed, details: this.details, scenes: this.scenes });
    }
  };
})();
