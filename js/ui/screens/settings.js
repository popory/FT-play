// 설정: 이미지 대비, 소리, 화면 흔들림, 숫자와 막대, 장면 보기. 타이틀의 창과 일시정지 창이 함께 쓴다.
(function () {
  const { Icons } = FT.ScreenParts;

  FT.extend(FT.Screens, {
    // 두 설정 창이 음량과 그림의 대비를 공유한다.
    settings(onChange) {
      const boxes = [...document.querySelectorAll('.settings')], S = FT.Settings;
      const slider = (name, label, min) => `<label>${label}
        <input type="range" min="${min}" max="100" step="5" data-set="${name}"><output></output></label>`;
      for (const box of boxes) {
        const preview = box.closest('#options')
          ? `<div class="tone-sample" aria-hidden="true">${Icons.portrait('hero')}${Icons.portrait('archer')}${Icons.img('charm')}${Icons.portrait('bossGordan')}</div>` : '';
        box.innerHTML = `${preview}${slider('contrast', '이미지 대비', 60)}${slider('volume', '소리', 0)}
          <label class="tick"><input type="checkbox" data-set="shake"> 화면 흔들림</label>
          <label class="tick"><input type="checkbox" data-set="details"> 숫자와 막대 모두 보기</label>
          <label>이야기 장면 <select data-set="scenes"><option value="once">처음 볼 때만</option><option value="always">매번</option><option value="off">보지 않기</option></select></label>`;
        box.oninput = ({ target }) => {
          const key = target.dataset.set;
          if (key === 'volume') onChange({ volume: target.valueAsNumber / 100, muted: false });
          else if (key === 'contrast') onChange({ contrast: target.valueAsNumber / 100 });
          else if (key === 'scenes') onChange({ scenes: target.value });
          else onChange({ [key]: target.checked });
        };
      }
      return () => {
        document.documentElement.style.setProperty('--contrast', S.contrast);
        for (const box of boxes) {
          for (const slider of box.querySelectorAll('input[type=range]')) {
            const key = slider.dataset.set;
            slider.value = key === 'volume' && S.muted ? 0 : Math.round(S[key] * 100);
            slider.nextElementSibling.textContent = slider.value + '%';
          }
          for (const check of box.querySelectorAll('input[type=checkbox]')) check.checked = S[check.dataset.set];
          box.querySelector('[data-set=scenes]').value = S.scenes;
        }
      };
    }
  });
})();
