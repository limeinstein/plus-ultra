/* 싱어롱 자막 — 공연 음원(G.SONG_RECORDINGS)의 재생 시각에 맞춰 지금 부르는 줄을 밝힌다.
   · 줄 시각은 곡마다 cues: [[시작초, 끝초], …] (가사의 줄과 같은 차례, 부르지 않는 줄은 null). 없으면 글자 수로 어림한다.
   · 지금 줄은 크게, 부른 만큼 금빛으로 차오른다. 아래에는 다음 줄, 간주에는 「♪ 간주 ♪」와 다음 줄까지 남은 박(●●●).
   · 공연 무대(.song-stage)에서는 바닥에 반투명 자막 띠(css/concert-dice.css), 창 안에서는 boxed 로 상자처럼 놓인다.
   · 누름은 받지 않는다(pointer-events: none) — 주사위 놀이를 막지 않게.
   조정값: G.FX.singAlong */
(function (G) {
  'use strict';

  function fx() {
    var d = { lead: 0.12, hold: 1.2, breakMin: 5, count: 3, tail: 2.5 }, f = (G.FX && G.FX.singAlong) || {}, o = {}, k;
    for (k in d) o[k] = f[k] == null ? d[k] : f[k];
    return o;
  }

  /** 한 줄의 소리 마디 수 — 한글·한자·가나는 글자마다, 로마자·키릴 문자는 모음 묶음마다 */
  function beats(text) {
    var n = 0, s = String(text);
    n += (s.match(/[가-힣぀-ヿ一-鿿]/g) || []).length;
    n += (s.replace(/[가-힣぀-ヿ一-鿿]/g, ' ').match(/[aeiouyáéíóúãõâêôàаеёиоуыэюяөү]+/gi) || []).length;
    return Math.max(2, n);
  }

  function lyricText(text) {
    var lang = G.I18N && G.I18N.lang;
    return lang === 'zh-Hans' || lang === 'zh-Hant' ? G.T(text) : text;
  }

  /** 곡의 줄 목록 — [{ text, verse, t0, t1 }] (부르지 않는 줄은 빠진다) */
  function lines(track, duration) {
    var out = [], cues = track.cues || null;
    track.lyrics.forEach(function (verse, vi) {
      String(verse).split('\n').forEach(function (text) { out.push({ text: text, verse: vi }); });
    });
    if (cues && cues.length === out.length) {
      out.forEach(function (ln, i) { var c = cues[i]; if (c) { ln.t0 = c[0]; ln.t1 = c[1]; } });
      return out.filter(function (ln) { return ln.t0 != null; });
    }
    // 시각이 없는 곡: 곡 길이 안에 글자 수만큼 나눠 놓는다 (절 사이에는 두 줄만큼 쉰다)
    var dur = duration > 0 ? duration : 180, a = dur * 0.05, b = dur * 0.93, total = 0;
    out.forEach(function (ln, i) { ln.w = beats(ln.text); ln.gap = i && out[i - 1].verse !== ln.verse ? 4 : 1; total += ln.w + ln.gap; });
    var k = (b - a) / total, t = a;
    out.forEach(function (ln) { t += ln.gap * k; ln.t0 = t; t += ln.w * k; ln.t1 = t - k * 0.5; });
    return out;
  }

  var CSS = '.song-singalong{position:absolute;left:50%;bottom:10px;z-index:2;width:min(860px,84%);transform:translateX(-50%);padding:10px 22px 9px;' +
      'border-radius:14px;background:linear-gradient(180deg,rgba(14,10,22,0),rgba(14,10,22,.55) 30%,rgba(14,10,22,.66));color:#fff6dc;text-align:center;pointer-events:none;' +
      'opacity:0;transition:opacity .45s ease}' +
    '.song-singalong.on{opacity:1}' +
    '.song-singalong .sa-head{display:flex;justify-content:center;align-items:center;gap:10px;height:18px;font-size:12px;letter-spacing:.12em;color:#d8c28e}' +
    '.song-singalong .sa-count{display:inline-flex;gap:5px}.song-singalong .sa-count i{width:8px;height:8px;border-radius:50%;background:#ffd774;box-shadow:0 0 6px #ffb547;transition:opacity .2s}' +
    '.song-singalong .sa-count i.off{opacity:.18;box-shadow:none}.song-singalong .sa-count[hidden]{display:none}' +
    '.song-singalong .sa-line{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.38}' +
    '.song-singalong .sa-prev{font-size:14px;color:rgba(255,246,220,.42)}' +
    '.song-singalong .sa-cur{font-size:26px;font-weight:700;letter-spacing:.02em;filter:drop-shadow(0 2px 3px rgba(0,0,0,.95)) drop-shadow(0 0 10px rgba(0,0,0,.6))}' +
    '.song-singalong .sa-cur b{--p:0;font-weight:inherit;color:transparent;-webkit-background-clip:text;background-clip:text;' +
      'background-image:linear-gradient(90deg,#ffd166,#ffe7a3 calc(var(--p) * 100%),var(--sa-pending,rgba(255,246,220,.6)) calc(var(--p) * 100%))}' +
    '.song-singalong .sa-cur.rest b{color:#e6d3a2;background:none;font-size:20px;letter-spacing:.3em}' +
    '.song-singalong .sa-cur.in{animation:saIn .32s ease-out both}' +
    '.song-singalong .sa-next{font-size:16px;color:rgba(255,246,220,.66);filter:drop-shadow(0 1px 2px #000)}' +
    '.song-singalong .sa-bar{height:2px;margin:7px auto 0;width:62%;background:rgba(255,246,220,.16);border-radius:1px;overflow:hidden}' +
    '.song-singalong .sa-bar i{display:block;height:100%;width:100%;transform-origin:0 50%;transform:scaleX(0);background:#d9b065}' +
    '@keyframes saIn{from{opacity:0;transform:translateY(9px)}to{opacity:1;transform:none}}' +
    '.song-singalong.compact .sa-prev{display:none}' +
    '.song-singalong.boxed{position:relative;left:auto;bottom:auto;width:auto;transform:none;margin:12px 0 4px;padding:12px 18px 10px;' +
      'border:1px solid #8b6a3e;border-radius:8px;background:radial-gradient(ellipse at 50% 120%,#3a2a3c,#15111f 70%);box-shadow:inset 0 0 18px rgba(0,0,0,.6)}' +
    '.song-singalong.boxed .sa-cur{font-size:24px}' +
    '@media (prefers-reduced-motion:reduce){.song-singalong,.song-singalong .sa-cur.in{animation:none;transition:none}}';
  var cssOn = false;
  function css() {
    if (cssOn) return; cssOn = true;
    var el = document.createElement('style'); el.id = 'singalong-css'; el.textContent = CSS; document.head.appendChild(el);
  }

  /** host 안에 자막을 붙인다. o.boxed: 창 안 상자 / o.compact: 지난 줄을 감춘다 (무대) */
  function mount(host, track, o) {
    o = o || {}; css();
    var F = fx(), el = document.createElement('div');
    el.className = 'song-singalong' + (o.boxed ? ' boxed' : '') + (o.compact ? ' compact' : '');
    var title = lyricText(track.title);
    el.setAttribute('role', 'group'); el.setAttribute('aria-label', lyricText('노래 가사 — {title}').replace('{title}', title));
    el.innerHTML = '<div class="sa-head"><span class="sa-title"></span><span class="sa-count" hidden><i></i><i></i><i></i></span></div>' +
      '<div class="sa-line sa-prev"></div><div class="sa-line sa-cur"><b></b></div><div class="sa-line sa-next"></div>' +
      '<div class="sa-bar"><i></i></div>';
    host.appendChild(el);
    var q = function (s) { return el.querySelector(s); };
    var titleEl = q('.sa-title'), countEl = q('.sa-count'), dots = el.querySelectorAll('.sa-count i'),
      prevEl = q('.sa-prev'), curEl = q('.sa-cur'), fillEl = q('.sa-cur b'), nextEl = q('.sa-next'), barEl = q('.sa-bar i');
    titleEl.textContent = '♪ ' + title;
    var L = null, audio = null, raf = 0, key = '', lastP = -1;

    function show(state, i) {
      var k = state + ':' + i; if (k === key) return; key = k;
      var cur = L[i], nx = state === 'intro' ? L[0] : L[i + 1], pv = state === 'intro' ? null : state === 'sing' ? L[i - 1] : L[i];
      prevEl.textContent = pv ? lyricText(pv.text) : '';
      nextEl.textContent = nx ? lyricText(nx.text) : '';
      curEl.className = 'sa-line sa-cur' + (state === 'sing' ? '' : ' rest');
      fillEl.textContent = state === 'sing' ? lyricText(cur.text) : state === 'end' ? '♪' : state === 'intro' ? '♪ ♪ ♪' : lyricText('♪ 간주 ♪');
      fillEl.style.setProperty('--p', 0); lastP = 0;
      void curEl.offsetWidth; curEl.classList.add('in');
      el.dataset.line = state === 'sing' ? String(i) : '';
      el.dataset.state = state;
    }
    function countdown(left) {
      var n = left > 0 && left <= F.count ? Math.ceil(left) : 0;
      countEl.hidden = !n;
      for (var d = 0; d < dots.length; d++) dots[d].classList.toggle('off', d >= n);
    }
    /** t: 곡의 지금 초, dur: 곡 길이 */
    function tick(t, dur) {
      if (t == null) { if (!audio) return; t = audio.currentTime; dur = audio.duration; }
      if (!L) L = lines(track, dur);
      if (!L.length) return;
      barEl.style.transform = 'scaleX(' + (dur > 0 ? Math.min(1, t / dur) : 0) + ')';
      var tt = t + F.lead, i = -1;
      for (var j = 0; j < L.length && L[j].t0 <= tt; j++) i = j;
      var state, p = 0, nextAt = null;
      if (i < 0) { state = 'intro'; nextAt = L[0].t0; }
      else {
        var ln = L[i], nx = L[i + 1];
        if (nx && t > ln.t1 + F.hold && nx.t0 - ln.t1 > F.breakMin) { state = 'break'; nextAt = nx.t0; }   // 줄 사이가 길면 간주
        else if (!nx && t > ln.t1 + F.tail) state = 'end';                                                  // 마지막 줄 뒤
        else state = 'sing';
        if (state === 'sing') p = Math.max(0, Math.min(1, (tt - ln.t0) / Math.max(0.3, ln.t1 - ln.t0)));
      }
      show(state, Math.max(0, i));
      countdown(nextAt == null ? 0 : nextAt - t);
      if (state === 'sing' && Math.abs(p - lastP) > 0.004) { lastP = p; fillEl.style.setProperty('--p', p.toFixed(3)); }
    }
    function follow() { raf = 0; if (!audio) return; tick(); raf = requestAnimationFrame(follow); }
    return {
      el: el,
      lines: function (dur) { return L || (L = lines(track, dur)); },
      bind: function (a) { audio = a; el.classList.add('on'); tick(); if (!raf) raf = requestAnimationFrame(follow); },
      unbind: function () { audio = null; if (raf) cancelAnimationFrame(raf); raf = 0; el.classList.remove('on'); },
      tick: tick,
      dispose: function () { this.unbind(); if (el.parentNode) el.parentNode.removeChild(el); }
    };
  }

  G.SingAlong = { mount: mount, lines: lines, beats: beats, lyricText: lyricText };
})(window.G = window.G || {});
