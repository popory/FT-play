// 영웅과 원정을 바꿔도 유지하는 직업 숙련도. 새 전투는 출전 때 고른 직업만 본다.
(function () {
  const { JOB_IDS: ids, JOBS: jobs } = FT;
  const open = (levels, id) => ids.includes(id) && Object.entries(jobs[id].needs).every(([key, lv]) => levels[key] >= lv);
  FT.jobProfile = function (raw) {
    const levels = {};
    for (const id of ids) {
      const lv = raw?.levels?.[id];
      levels[id] = Number.isInteger(lv) && lv >= 1 && lv <= FT.JOB_MAX ? lv : 1;
    }
    // 잘못된 선행 직업에서 잠금 해제가 연쇄로 일어나지 않게 한다.
    for (let n = 0; n < ids.length; n++) {
      let changed = false;
      for (const id of ids) if (levels[id] > 1 && !open(levels, id)) { levels[id] = 1; changed = true; }
      if (!changed) break;
    }
    const id = open(levels, raw?.id) ? raw.id : ids[0];
    // 무기 정보가 없던 저장은 전직한 기록이 있을 때만 직업 무기를 장착한다.
    const armed = raw?.armed === true || (raw?.armed == null && (id !== ids[0] || raw?.original === false));
    return { levels, id, armed, look: raw?.look === 1 ? 1 : 0, original: raw?.original !== false };
  };

  FT.extend(FT.Run, class {
    get outfit() {
      const outfit = { jobId: this.jobs.id, jobLook: this.jobs.original ? -1 : this.jobs.look };
      if (this.skin) outfit.skin = this.skin;
      return outfit;
    }
    jobOpen(id) { return open(this.jobs.levels, id); }
    changeJob(id, look, original = false) {
      if (!this.jobOpen(id) || ![0, 1].includes(look)) return false;
      Object.assign(this.jobs, { id, look, original, armed: true });
      return true;
    }
    trainJob(record) {
      const { id, levels } = this.jobs, before = levels[id];
      const locked = ids.filter(k => !this.jobOpen(k));
      levels[id] = Math.min(before + 1, FT.JOB_MAX);
      const fresh = locked.filter(k => this.jobOpen(k)).map(k => jobs[k].name);
      if (record && fresh.length) record.jobUnlocks = fresh;
      if (record && before < FT.JOB_MAX && levels[id] === FT.JOB_MAX) record.jobMaster = id;
      return jobs[id].name + ' ' + (before === levels[id] ? '최고 레벨' : 'Lv.' + before + ' → ' + levels[id]) +
        (fresh.length ? ' · 전직 가능 ' + fresh.join(', ') : '');
    }
  });
})();
