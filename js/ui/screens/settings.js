// 설정: 이미지 대비, 소리, 화면 흔들림. 타이틀의 창과 일시정지 창이 함께 쓴다.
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
          <label><input type="checkbox" data-set="shake"> 화면 흔들림</label>`;
        box.oninput = ({ target }) => {
          const key = target.dataset.set;
          if (key === 'volume') onChange({ volume: target.valueAsNumber / 100, muted: false });
          else if (key === 'contrast') onChange({ contrast: target.valueAsNumber / 100 });
          else onChange({ shake: target.checked });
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
          box.querySelector('[data-set=shake]').checked = S.shake;
        }
      };
    }
  });
})();
