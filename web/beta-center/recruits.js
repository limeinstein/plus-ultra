(function () {
  'use strict';
  var status = document.getElementById('recruit-status');
  if (location.protocol === 'file:') {
    status.textContent = '누적 고용률은 온라인 베타 센터에서 확인할 수 있습니다.';
    return;
  }
  var api = 'https://plus-ultra-telemetry.luminary121284.chatgpt.site/api/recruits';
  var percent = new Intl.NumberFormat('ko-KR', { style: 'percent', maximumFractionDigits: 1 });
  function score(row, total) { return row.count.toLocaleString('ko-KR') + '명 · ' + percent.format(row.count / total); }
  function cell(tag, text) { var node = document.createElement(tag); node.textContent = text; return node; }

  function render(data) {
    var total = data.participants, rows = data.ranking;
    ['tavern', 'event'].forEach(function (kind) {
      var list = document.getElementById(kind + '-recruits'), last, rank;
      list.replaceChildren();
      rows.filter(function (r) { return r.kind === kind && !r.generated; }).forEach(function (row, i) {
        if (row.count !== last) rank = i + 1;
        last = row.count;
        var li = document.createElement('li');
        li.append(cell('b', rank + '위'), cell('span', row.name), cell('strong', score(row, total)));
        list.appendChild(li);
      });
      if (!list.childElementCount) {
        var empty = cell('li', '아직 영입한 동료가 없습니다.'); empty.className = 'ranking-empty'; list.appendChild(empty);
      }
    });
    var details = document.getElementById('wanderer-recruits'), jobs = details.querySelector('ul');
    jobs.replaceChildren();
    rows.filter(function (r) { return r.generated; }).forEach(function (row) {
      jobs.appendChild(cell('li', (row.kind === 'event' ? '이벤트' : '일반 주점') + ' · ' + row.name + ' · ' + score(row, total)));
    });
    details.hidden = !jobs.childElementCount;
    status.textContent = '누적 참여 ' + total.toLocaleString('ko-KR') + '명 · 브라우저 기준';
  }
  var loading = false;
  function load() {
    if (loading) return;
    loading = true;
    var xhr = new XMLHttpRequest();
    xhr.open('GET', api);
    xhr.responseType = 'json';
    xhr.timeout = 10000;
    xhr.onloadend = function () {
      loading = false;
      if (xhr.status === 200 && xhr.response && Array.isArray(xhr.response.ranking)) render(xhr.response);
      else status.textContent = '동료 고용률을 갱신하지 못했습니다. 잠시 뒤 다시 불러옵니다.';
    };
    xhr.send();
  }
  load();
  window.setInterval(load, 30000);
})();
