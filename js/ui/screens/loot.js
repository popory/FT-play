// 결과 화면에 잡은 짐꾼의 짐값을 덧붙인다. 여러 작업이 함께 고치는 result.js는 건드리지 않고, 표를 다 그린 뒤에 한 줄만 더한다.
(function () {
  const show = FT.Screens.result;
  FT.Screens.result = function (run, record, ...rest) {
    show.call(this, run, record, ...rest);
    if (record.loot) document.getElementById('result-rows').insertAdjacentHTML('beforeend', `<dt>되찾은 짐</dt><dd>금화 ${record.loot} <span>얻은 금화에 들어 있습니다</span></dd>`);
  };
})();
