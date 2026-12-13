/* 공개 베타 동료 인기 순위. 저장 일지에서 명단을 복원하지 않고 영입이 성사될 때만 기록한다. */
(function (G) {
  'use strict';

  // 서버의 공개 이름표도 같은 한국어 게임 자료에서 만든다. 플레이어가 정한 이름은 전송하지 않는다.
  G.recruitPollNames = function () {
    var names = Object.create(null);
    G.MATES.forEach(function (m) { if (!m.wd && !m.kin && !m.sib) names[m.id] = m.name; });
    (G.SEA_PIRATES || []).forEach(function (p) { names['pirate_' + p.id] = p.name; });
    Object.keys(G.WANDER_TYPES).forEach(function (job) { names['wander_' + job] = G.WANDER_TYPES[job].nm; });
    var starters = ['rocco'].concat(G.STORY.mates.map(function (m) { return m.id; }),
      G.JHOOK.mates0, G.GOLD.mates0, G.ARSLAN.mates0, G.SONG.start.mates, G.SONG.joinLater);
    G.ARSLAN.prologue.stages.forEach(function (stage) { starters = starters.concat(stage.join || []); });
    Object.keys(G.NATIONS).forEach(function (nation) { starters.push(G.NATIONS[nation].mate); });
    starters.forEach(function (id) { delete names[id]; });
    return names;
  };

  if (location.protocol === 'file:' || window.PU_WEB_CHANNEL !== 'beta' || !window.PU_TELEMETRY_ENDPOINT) return;
  var endpoint = window.PU_TELEMETRY_ENDPOINT.replace(/\/api\/event(?:\?.*)?$/, '/api/recruits');
  var names = G.recruitPollNames(), database, flushing = false, again = false, remembered = new Map();
  var participant = '@played';

  function openDB() {
    if (!database) database = new Promise(function (resolve, reject) {
      var open = indexedDB.open('pu_beta_recruit_poll', 1);
      open.onupgradeneeded = function () {
        open.result.createObjectStore('votes', { keyPath: 'id' }).createIndex('pending', 'pending');
      };
      open.onsuccess = function () { resolve(open.result); };
      open.onerror = function () { reject(open.error); };
    }).catch(function (e) { database = null; throw e; });
    return database;
  }

  // 같은 브라우저의 여러 탭도 한 표를 쓴다. 전송을 확인한 뒤에도 무작위 표 번호는 보관한다.
  async function record(id, kind) {
    if (remembered.get(id) === kind || remembered.get(id) === 'event') return;
    var db = await openDB();
    await new Promise(function (resolve, reject) {
      var tx = db.transaction('votes', 'readwrite'), votes = tx.objectStore('votes');
      [participant].concat(id === participant ? [] : [id]).forEach(function (key) {
        var read = votes.get(key);
        read.onsuccess = function () {
          if (read.result) {
            if (key === id && kind === 'event' && read.result.kind === 'tavern') {
              votes.put(Object.assign(read.result, { kind: kind, pending: 1 }));
            }
            return;
          }
          var row = { id: key, kind: key === participant ? 'played' : kind, pending: 1 };
          if (key === participant) row.receipt = crypto.randomUUID();
          votes.add(row);
        };
      });
      tx.oncomplete = resolve;
      tx.onabort = function () { reject(tx.error); };
    });
    if (remembered.get(id) !== 'event') remembered.set(id, kind);
    await flush();
  }

  function readRows(db, pending) {
    return new Promise(function (resolve, reject) {
      var votes = db.transaction('votes').objectStore('votes');
      var req = pending ? votes.index('pending').getAll(1) : votes.get(participant);
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function post(body) {
    return new Promise(function (resolve) {
      var xhr = new XMLHttpRequest();
      xhr.open('POST', endpoint);
      xhr.timeout = 10000;
      xhr.onload = function () { resolve(xhr.status === 202); };
      xhr.onerror = xhr.ontimeout = function () { resolve(false); };
      xhr.send(JSON.stringify(body));
    });
  }

  function acknowledge(db, row) {
    var votes = db.transaction('votes', 'readwrite').objectStore('votes'), req = votes.get(row.id);
    req.onsuccess = function () {
      if (req.result && req.result.kind === row.kind) {
        delete req.result.pending;
        votes.put(req.result);
      }
    };
  }

  async function flush() {
    if (flushing) { again = true; return; }
    flushing = true;
    again = false;
    try {
      var db = await openDB(), rows = await readRows(db, true);
      if (!rows.length) return;
      var player = await readRows(db, false);
      // 서버는 참여와 동료마다 다른 해시를 남겨 같은 동료의 중복 고용을 거른다.
      for (var row of rows) {
        var body = { participant: player.receipt };
        if (row.id !== participant) body.vote = { id: row.id, kind: row.kind };
        if (!await post(body)) continue;
        acknowledge(db, row);
      }
    } catch (_) { /* 통신·저장 공간을 쓸 수 없어도 항해는 계속한다. */ }
    finally { flushing = false; if (again) flush(); }
  }

  G.RecruitPoll = {
    played: function () { record(participant, 'played').catch(function () {}); },
    hired: function (s, row, source) {
      var m = G.MATE[row.id];
      if (!m || (s.tut && G.TUTORIAL.mates.indexOf(m.id) >= 0)) return;
      var special = m.pirateRecruit || (s.capFreed && s.capFreed[m.id]) || G.EventMates.is(m) || G.Story.isFreeCast(m);
      var previous = s.mateDismiss && s.mateDismiss[m.id];
      var kind = source === 'event' || row.ev || special || (previous && previous.kept && previous.kept.ev) ? 'event' : 'tavern';
      var id = m.wd ? 'wander_' + m.type : m.id;
      if (names[id]) record(m.wd ? kind + '/' + id : id, kind).catch(function () {});
    }
  };
  window.addEventListener('online', flush);
  window.setInterval(flush, 30000);
  flush();
})(window.G = window.G || {});
