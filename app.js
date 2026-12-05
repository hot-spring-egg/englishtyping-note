/* =====================================================================
 *  エイタンノート（おんたまドリル）
 *  ---------------------------------------------------------------------
 *  1. たんごの データ        2. キーボード        3. 英語の つづりの よみとり
 *  4. きろく                 5. おと・はつおん    6. 画面の きりかえ
 *  7. タイトル               8. ワードブレイカー  9. けっか
 *  10. たんごカード          11. にがてキー       12. キー入力・ボタン
 * ===================================================================== */
(function () {
  'use strict';

  // ふるい index.html が キャッシュに のこっていて この app.js と あわないときは、
  // 1かいだけ あたらしい URL で よみなおす（そのままだと ゲームが うごかない）
  if (!document.getElementById('g-bg')) {
    try {
      if (!sessionStorage.getItem('etn_reloaded')) {
        sessionStorage.setItem('etn_reloaded', '1');
        location.replace(location.pathname + '?r=' + Date.now());
      }
    } catch (e) { /* よみなおせなくても なにもしない */ }
    return;
  }
  try { sessionStorage.removeItem('etn_reloaded'); } catch (e) { /* なにもしない */ }

  /* =================================================================
   *  1. たんごの データ（words.js）
   * ================================================================= */
  var CATS = (window.ETN_CATS || []).map(function (c, i) { return { id: i, name: c[0], icon: c[1], en: c[2] || '' }; });
  var WORDS = (window.ETN_WORDS || []).map(function (w, i) {
    return { id: i, en: w[0], ja: w[1], yomi: w[2].split('|'), cat: w[3] };
  });
  CATS.forEach(function (c) { c.words = WORDS.filter(function (w) { return w.cat === c.id; }); });

  // （ ）の 中の せつめいを のぞいた みじかい いみ
  function jaShort(w) { return w.ja.replace(/（[^）]*）|\([^)]*\)/g, '').trim(); }
  // おなじ いみの たんご（look / watch など）は どれを うっても せいかい
  var SAME_JA = {};
  WORDS.forEach(function (w) { (SAME_JA[w.ja] = SAME_JA[w.ja] || []).push(w.en); });

  function rand(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = rand(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* =================================================================
   *  2. キーボード（タイピングノートと おなじ ゆびの 色分け）
   * ================================================================= */
  var FINGER_NAME = { 5: 'こゆび', 4: 'くすりゆび', 3: 'なかゆび', 2: 'ひとさしゆび', 1: 'おやゆび' };
  var ROWS = [
    { off: 0,   keys: '1234567890-' },
    { off: 0.5, keys: 'qwertyuiop' },
    { off: 0.8, keys: 'asdfghjkl;' },
    { off: 1.3, keys: 'zxcvbnm,./' }
  ];
  var FINGER_KEYS = {
    L5: '1qaz', L4: '2wsx', L3: '3edc', L2: '45rtfgvb',
    R2: '67yuhjnm', R3: '8ik,', R4: '9ol.', R5: '0p;/-'
  };
  var KEYINFO = {};
  Object.keys(FINGER_KEYS).forEach(function (f) {
    FINGER_KEYS[f].split('').forEach(function (k) { KEYINFO[k] = { f: f }; });
  });
  KEYINFO[' '] = { f: 'T' };
  function fingerNum(f) { return f === 'T' ? 1 : +f.charAt(1); }
  function fingerColor(f) { return 'var(--f' + fingerNum(f) + ')'; }
  function fingerLabel(f) {
    if (f === 'T') return 'おやゆび';
    return (f.charAt(0) === 'L' ? 'ひだりの ' : 'みぎの ') + FINGER_NAME[f.charAt(1)];
  }
  function keyColor(k) { return KEYINFO[k] ? fingerColor(KEYINFO[k].f) : 'var(--navy)'; }
  function keyLabel(k) { return k === ' ' ? 'スペース' : k === '-' ? 'ー' : k; }

  var kbEl = $('kb'), dock = $('dock');
  var keyEls = {};
  ROWS.forEach(function (r, ri) {
    var row = document.createElement('div');
    row.className = 'kb-row';
    row.style.paddingLeft = 'calc(var(--k) * ' + r.off + ')';
    r.keys.split('').forEach(function (k) {
      var el = document.createElement('div');
      el.className = 'key' + (k === 'f' || k === 'j' ? ' bump' : '') + (ri === 0 ? ' dim' : '');
      el.dataset.f = fingerNum(KEYINFO[k].f);
      el.dataset.k = k;
      var s = document.createElement('span');
      s.textContent = k;
      el.appendChild(s);
      keyEls[k] = el;
      row.appendChild(el);
    });
    kbEl.appendChild(row);
  });

  var Dock = {
    target: null,
    mount: function (screenEl) {
      var slot = screenEl.querySelector('.kb-slot');
      var want = !!slot && (screenEl.id !== 's-game' || save.settings.kb);
      dock.hidden = !want;
      if (want) slot.appendChild(dock);
    },
    clear: function () {
      Object.keys(keyEls).forEach(function (k) {
        var el = keyEls[k];
        el.classList.remove('target', 'hit', 'wrong', 'weak');
        el.removeAttribute('data-heat');
        el.style.removeProperty('--h');
      });
      kbEl.classList.remove('heat');
      this.target = null;
    },
    setTarget: function (k) {
      if (this.target === k) return;
      if (this.target && keyEls[this.target]) keyEls[this.target].classList.remove('target');
      this.target = k;
      if (k != null && keyEls[k]) keyEls[k].classList.add('target');
    },
    flash: function (k, cls, ms) {
      var el = keyEls[k];
      if (!el) return;
      el.classList.remove(cls);
      void el.offsetWidth;
      el.classList.add(cls);
      clearTimeout(el['_t' + cls]);
      el['_t' + cls] = setTimeout(function () { el.classList.remove(cls); }, ms || 160);
    }
  };

  /* =================================================================
   *  3. 英語の つづりの よみとり
   *     大文字・小文字は くべつしない。スペース・' - . は うたなくても じどうで とばす
   * ================================================================= */
  // 英語の つづり：アルファベットだけ うつ（スペース・' - . は じどうで とばす）
  function letterUnits(en) {
    return en.toLowerCase().split('').filter(function (c) { return c >= 'a' && c <= 'z'; })
      .map(function (c) { return { kana: c, opts: [c] }; });
  }

  // 1つの こたえを うちすすめる しくみ（タイピングノートの しくみを そのまま つかう）
  function Task(units, label) {
    this.units = units; this.label = label;
    this.ui = 0; this.buf = ''; this.typed = [];
  }
  Task.prototype.clone = function () {
    var t = new Task(this.units, this.label);
    t.ui = this.ui; t.buf = this.buf; t.typed = this.typed.slice();
    return t;
  };
  Task.prototype.done = function () { return this.ui >= this.units.length; };
  Task.prototype.expected = function () {
    var u = this.units[this.ui];
    if (!u) return null;
    var buf = this.buf;
    if (buf && u.opts.indexOf(buf) >= 0) {   // ん を n で うった あと など
      var n = this.units[this.ui + 1];
      return n ? n.opts[0].charAt(0) : null;
    }
    for (var i = 0; i < u.opts.length; i++) {
      if (u.opts[i].indexOf(buf) === 0 && u.opts[i].length > buf.length) return u.opts[i].charAt(buf.length);
    }
    return null;
  };
  Task.prototype.finishUnit = function () { this.typed.push(this.buf); this.ui++; this.buf = ''; };
  Task.prototype.feed = function (ch) {
    var u = this.units[this.ui];
    if (!u) return false;
    var cand = this.buf + ch;
    var m = u.opts.filter(function (o) { return o.indexOf(cand) === 0; });
    if (m.length) {
      this.buf = cand;
      if (m.length === 1 && m[0] === cand) this.finishUnit();
      return true;
    }
    if (this.buf && u.opts.indexOf(this.buf) >= 0) {
      this.finishUnit();
      return this.feed(ch);
    }
    return false;
  };
  Task.prototype.guide = function () {
    var done = this.typed.join('') + this.buf, rest = '';
    var u = this.units[this.ui];
    if (u) {
      if (!(this.buf && u.opts.indexOf(this.buf) >= 0)) {
        var buf = this.buf;
        var o = u.opts.filter(function (x) { return x.indexOf(buf) === 0; })[0] || u.opts[0];
        rest = o.slice(buf.length);
      }
      for (var i = this.ui + 1; i < this.units.length; i++) rest += this.units[i].opts[0];
    }
    return { done: done, rest: rest };
  };
  Task.prototype.length = function () { return this.clone().guide().rest.length; };

  // いくつかの こたえ（見る → look / watch など）を どうじに みて、うった もじに あうものだけ のこす
  function Multi(tasks) { this.tasks = tasks; this.all = tasks; }
  Multi.prototype.primary = function () { return this.tasks[0]; };
  Multi.prototype.done = function () { return this.tasks.some(function (t) { return t.done(); }); };
  Multi.prototype.expected = function () { return this.tasks[0].expected(); };
  Multi.prototype.started = function () { var t = this.tasks[0]; return t.ui > 0 || t.buf.length > 0; };
  Multi.prototype.feed = function (ch) {
    var next = [];
    this.tasks.forEach(function (t) { var c = t.clone(); if (c.feed(ch)) next.push(c); });
    if (!next.length) return false;
    next.sort(function (a, b) { return (b.done() ? 1 : 0) - (a.done() ? 1 : 0); });
    this.tasks = next;
    return true;
  };
  Multi.prototype.progress = function () {
    var t = this.tasks[0], g = t.guide();
    return g.done.length / Math.max(1, g.done.length + g.rest.length);
  };
  // あたらしい こたえを つくる
  function makeAnswer(w) {
    var ens = [w.en].concat((SAME_JA[w.ja] || []).filter(function (e) { return e !== w.en; }));
    return new Multi(ens.map(function (e) { return new Task(letterUnits(e), e); }));
  }
  // にがてキーを さがすための つづり（アルファベットだけ）
  function mainKeys(w) { return w.en.toLowerCase().replace(/[^a-z]/g, ''); }

  /* =================================================================
   *  4. きろく（このノート専用。ポータルの スコアとは べつ）
   * ================================================================= */
  var SAVE_KEY = 'ontama_englishtyping_note_v1';
  function defaults() {
    return {
      best: {},          // 'ja-slow' などごとの さいこうてん
      known: {},         // id → 1（1かいめで わかった／ノーミスで くだいた）
      weakWords: {},     // id → まちがえた かず
      keys: {},          // キー → [せいかい, まちがい]
      decks: {},         // カードの たばごとの きろく
      catVer: 2,         // カテゴリーの わけかた（2 … 13こに まとめた）
      prefs: { mode: 'normal', hint: 'on', speed: 'slow', cat: 'all', dir: 'en', order: 'seq' },
      settings: { sound: true, voice: true, autoSay: true, kb: true }
    };
  }
  function load() {
    var d = defaults();
    try {
      var raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        ['best', 'known', 'weakWords', 'keys', 'decks'].forEach(function (k) {
          if (raw[k] && typeof raw[k] === 'object') d[k] = raw[k];
        });
        if (raw.prefs) Object.keys(d.prefs).forEach(function (k) { if (typeof raw.prefs[k] === 'string') d.prefs[k] = raw.prefs[k]; });
        // カテゴリーの わけかたが かわったので、まえの えらびかたは ぜんぶに もどす
        if (raw.catVer !== d.catVer && /^c\d/.test(d.prefs.cat)) d.prefs.cat = 'all';
        if (raw.settings) Object.keys(d.settings).forEach(function (k) { if (typeof raw.settings[k] === 'boolean') d.settings[k] = raw.settings[k]; });
      }
    } catch (e) { /* こわれていたら はじめから */ }
    return d;
  }
  var save = load();
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 保存できない環境 */ }
  }
  function knownCount() { return WORDS.filter(function (w) { return save.known[w.id]; }).length; }
  function markWeak(w) { save.weakWords[w.id] = Math.min(9, (save.weakWords[w.id] || 0) + 1); delete save.known[w.id]; }
  function markGood(w) {
    save.known[w.id] = 1;
    if (save.weakWords[w.id]) { save.weakWords[w.id]--; if (!save.weakWords[w.id]) delete save.weakWords[w.id]; }
  }
  function weakWordList() {
    return WORDS.filter(function (w) { return save.weakWords[w.id]; })
      .sort(function (a, b) { return save.weakWords[b.id] - save.weakWords[a.id]; });
  }
  function countKey(k, ok) {
    if (!k || !KEYINFO[k] || k === ' ') return;
    var s = save.keys[k] || (save.keys[k] = [0, 0]);
    s[ok ? 0 : 1]++;
  }
  // にがてな キー：まちがいが 2かい いじょうで、まちがう わりあいが たかい じゅん
  function weakKeys() {
    return Object.keys(save.keys).map(function (k) {
      var s = save.keys[k];
      return { k: k, ok: s[0], miss: s[1], rate: s[1] / (s[0] + s[1] + 5) };
    }).filter(function (x) { return x.miss >= 2 && x.rate >= 0.04; })
      .sort(function (a, b) { return b.rate - a.rate; }).slice(0, 5);
  }
  function addPortalScore(p) { if (p > 0 && window.OntamaScore) window.OntamaScore.add(p); }

  /* =================================================================
   *  5. おと（WebAudio）・英語の はつおん（ブラウザの こえ）
   * ================================================================= */
  var actx = null;
  function audio() {
    if (!save.settings.sound) return null;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      return actx;
    } catch (e) { return null; }
  }
  function tone(freq, dur, type, vol, when, slide) {
    var a = audio();
    if (!a) return;
    var t = a.currentTime + (when || 0);
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(dur, vol) {
    var a = audio();
    if (!a) return;
    var len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    var s = a.createBufferSource(), g = a.createGain();
    s.buffer = buf; g.gain.value = vol || 0.2;
    s.connect(g); g.connect(a.destination); s.start();
  }
  var SFX = {
    shot: function (p) { tone(880 + p * 500, 0.06, 'square', 0.035, 0, 1400 + p * 600); },
    miss: function () { tone(150, 0.16, 'square', 0.06); },
    smash: function () { noise(0.35, 0.22); tone(520, 0.14, 'triangle', 0.1, 0, 180); [784, 1047].forEach(function (f, i) { tone(f, 0.1, 'triangle', 0.08, 0.05 + i * 0.06); }); },
    gold: function () { [1047, 1319, 1568, 2093].forEach(function (f, i) { tone(f, 0.1, 'triangle', 0.09, i * 0.05); }); },
    boom: function (big) { tone(big ? 70 : 95, big ? 0.7 : 0.45, 'sine', 0.22, 0, 35); noise(big ? 0.8 : 0.5, big ? 0.3 : 0.2); },
    crash: function () { noise(0.5, 0.3); tone(110, 0.4, 'sawtooth', 0.08, 0, 50); },
    fever: function () { [660, 880, 1175, 1568].forEach(function (f, i) { tone(f, 0.12, 'triangle', 0.12, i * 0.07); }); },
    boss: function () { [220, 196, 220, 196].forEach(function (f, i) { tone(f, 0.18, 'sawtooth', 0.06, i * 0.2); }); },
    hello: function () { [660, 880, 1175].forEach(function (f, i) { tone(f, 0.12, 'sine', 0.12, i * 0.1); }); },
    count: function () { tone(600, 0.12, 'triangle', 0.12); },
    go: function () { tone(900, 0.3, 'triangle', 0.14); },
    clear: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.14, i * 0.12); }); },
    flip: function () { tone(700, 0.05, 'sine', 0.06, 0, 1000); },
    ok: function () { tone(880, 0.08, 'sine', 0.1); tone(1320, 0.1, 'sine', 0.08, 0.06); },
    again: function () { tone(330, 0.12, 'triangle', 0.08); }
  };

  var enVoice = null;
  function pickVoice() {
    if (!window.speechSynthesis) return;
    var en = speechSynthesis.getVoices().filter(function (v) { return /^en[-_]/i.test(v.lang); });
    var us = en.filter(function (v) { return /US/i.test(v.lang); });
    enVoice = us.filter(function (v) { return v.localService; })[0] || en.filter(function (v) { return v.localService; })[0] || us[0] || en[0] || null;
  }
  if (window.speechSynthesis) {
    pickVoice();
    try { speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch (e) { speechSynthesis.onvoiceschanged = pickVoice; }
  }
  function canSpeak() { return !!(window.speechSynthesis && window.SpeechSynthesisUtterance); }
  function sayEn(text, force) {
    if (!canSpeak() || (!force && !save.settings.voice)) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text.replace(/\bP\.E\.$/, 'P.E.'));
      u.lang = 'en-US'; u.rate = 0.9;
      if (enVoice) u.voice = enVoice;
      speechSynthesis.speak(u);
    } catch (e) { /* よめなくても すすめる */ }
  }
  function sayBtn(w) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'say'; b.textContent = '🔊';
    b.setAttribute('aria-label', w.en + ' を きく');
    b.addEventListener('click', function (e) { e.stopPropagation(); sayEn(w.en, true); });
    b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    return b;
  }

  /* =================================================================
   *  6. 画面の きりかえ
   * ================================================================= */
  var screens = {};
  Array.prototype.forEach.call(document.querySelectorAll('.screen'), function (s) { screens[s.id.slice(2)] = s; });
  var current = 'title';
  function show(name) {
    Object.keys(screens).forEach(function (k) { screens[k].hidden = k !== name; });
    current = name;
    Dock.clear();
    Dock.mount(screens[name]);
    window.scrollTo(0, 0);
    if (name !== 'card') stopCardTimer();
    if (name === 'title') renderTitle();
    if (name === 'gsetup') renderGameSetup();
    if (name === 'cards') renderCards();
    if (name === 'weak') renderWeak();
    fitScreen();
  }

  // ゲームの 画面（.fit）を スクロールなしで 1画面に おさめる（キーの 大きさ --k を にぶんたんさく）
  function fitScreen() {
    var el = screens[current];
    document.documentElement.style.setProperty('--app-h', window.innerHeight + 'px');
    if (!el.classList.contains('fit') || dock.hidden || !el.contains(dock)) {
      el.style.removeProperty('--k');
      if (current === 'game' && G) measureField();
      return;
    }
    var slot = el.querySelector('.kb-slot');
    var w = slot ? slot.clientWidth : el.clientWidth;
    var field = $('field'), bottom = el.querySelector('.g-bottom');
    var hi = Math.max(14, Math.min(current === 'game' ? 58 : 44, Math.floor(w / 12.6))), lo = 12;
    function fits(k) {
      el.style.setProperty('--k', k + 'px');
      if (el.scrollHeight > el.clientHeight + 1) return false;
      // ゲームは うえ半分が アニメーション、した半分が こたえと キーボード
      return current !== 'game' || field.offsetHeight >= bottom.offsetHeight - 12;
    }
    if (!fits(hi)) {
      while (hi - lo > 0.5) {
        var mid = (hi + lo) / 2;
        if (fits(mid)) lo = mid; else hi = mid;
      }
      fits(Math.floor(lo * 2) / 2);
    }
    if (current === 'game' && G) measureField();
  }

  /* =================================================================
   *  7. タイトル
   * ================================================================= */
  function renderTitle() {
    var best = 0;
    Object.keys(save.best).forEach(function (k) { if (k.indexOf('en-') === 0 || k.indexOf('sd-') === 0) best = Math.max(best, save.best[k] || 0); });
    $('badge-best').textContent = 'さいこう ' + best + 'てん';
    var kn = knownCount();
    $('badge-known').textContent = 'おぼえた ' + kn + ' / ' + WORDS.length;
    var wk = weakKeys();
    $('badge-weak').textContent = wk.length ? 'にがて：' + wk.slice(0, 3).map(function (x) { return keyLabel(x.k); }).join(' ') : 'にがて なし';
    $('m-known').textContent = kn;
    $('m-total').textContent = WORDS.length;
    $('m-bar').style.width = (kn / WORDS.length * 100) + '%';
  }

  /* =================================================================
   *  8. ワードブレイカー
   * ================================================================= */
  var SPEEDS = {   // travel … とおくから めのまえに くるまでの びょうすう（5もじの たんご）
    slow:   { travel: 10, gap: 1.0, label: 'ゆっくり' },
    normal: { travel: 7.5, gap: 0.75, label: 'ふつう' },
    fast:   { travel: 5.5, gap: 0.55, label: 'はやい' }
  };
  // ボスの しゅるい（n … たんごの かず、travel … ちかづく おそさ、back … 1つ くだいたとき うしろへ とぶ ぶん）
  var BOSS_TYPES = {
    normal: { name: '👾 ボス', n: 3, travel: 1.5, back: 0.35 },
    speed:  { name: '⚡ スピードボス', n: 3, travel: 0.95, back: 0.3 },
    zigzag: { name: '🌀 ジグザグボス', n: 3, travel: 1.5, back: 0.35 },
    armor:  { name: '🛡️ ヨロイボス', n: 4, travel: 1.35, back: 0.2 },
    clone:  { name: '👥 ぶんしんボス', n: 3, travel: 1.6, back: 0 }
  };
  var SD_BOSS_EVERY = 10;      // サドンデス：10たんごごとに ボス
  var SD_LIVES = 3;            // サドンデス：3かい ミスで おわり
  var ROUND_WORDS = 20;        // 1かいで でる たんご（ボスの 3つを ふくむ）
  var BOSS_WORDS = 3;

  function catChoices() {
    var list = [{ key: 'all', icon: '🌟', name: 'ぜんぶ', en: 'All', n: WORDS.length }];
    var ww = weakWordList().length;
    list.push({ key: 'weakwords', icon: '📕', name: 'にがて たんご', en: 'Review', n: ww, special: true, disabled: ww < 3 });
    CATS.forEach(function (c) { list.push({ key: 'c' + c.id, icon: c.icon, name: c.name, en: c.en, n: c.words.length }); });
    list.forEach(function (c) { c.label = c.icon + ' ' + c.name; });
    return list;
  }
  function poolFor(key) {
    if (key === 'weakwords') return weakWordList();
    if (key && key.charAt(0) === 'c') { var c = CATS[+key.slice(1)]; if (c) return c.words; }
    if (key !== 'all' && save.prefs.cat === key) save.prefs.cat = 'all';
    return WORDS;
  }
  // カテゴリーの タイル（えもじ・なまえ・英語の なまえ・かず）
  function fillTile(el, icon, name, en, count) {
    el.innerHTML = '<span class="ic"></span><span class="nm"></span><span class="en"></span><span class="ct"></span>';
    el.children[0].textContent = icon;
    el.children[1].textContent = name;
    el.children[2].textContent = en;
    el.children[3].textContent = count;
  }
  function catLabel(key) {
    var c = catChoices().filter(function (x) { return x.key === key; })[0];
    return c ? c.label : '';
  }

  function renderGameSetup() {
    var p = save.prefs;
    var box = $('g-cats');
    box.textContent = '';
    catChoices().forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tile' + (c.special ? ' special' : '') + (p.cat === c.key ? ' on' : '');
      b.dataset.cat = c.key;
      b.disabled = !!c.disabled;
      fillTile(b, c.icon, c.name, c.en, c.n + 'ご');
      box.appendChild(b);
    });
    if (poolFor(p.cat).length < 3) p.cat = 'all';
    $('g-range-info').textContent = '（' + catLabel(p.cat) + '）';
    [['g-mode', 'mode'], ['g-hint', 'hint'], ['g-speed', 'speed']].forEach(function (pair) {
      Array.prototype.forEach.call($(pair[0]).children, function (b) { b.classList.toggle('on', b.dataset[pair[1]] === p[pair[1]]); });
    });
    var sd = p.mode === 'sudden';
    $('g-mode-note').hidden = !sd;
    $('g-bests').textContent = '🏆 ' + (sd ? 'サドンデスの ' : '') + 'さいこう … ' + ['slow', 'normal', 'fast'].map(function (s) {
      return SPEEDS[s].label + ' ' + (sd ? (save.best['sdw-' + s] || 0) + 'たんご' : (save.best['en-' + s] || 0) + 'てん');
    }).join('　');
  }

  var G = null;
  var fieldEl = $('field'), gunEl = $('gunner');
  var bgCv = $('g-bg'), fxCv = $('g-fx');
  var bgCx = bgCv.getContext('2d'), fxCx = fxCv.getContext('2d');
  var K_FAR = 0.26;   // とおくに いる ときの おおきさ（めのまえ ＝ 1）

  // 1かいぶんの たんごを えらぶ（さいごは ボス）
  function buildRound(pool) {
    var words = [];
    var src = shuffle(pool);
    while (words.length < ROUND_WORDS) {
      if (!src.length) src = shuffle(pool);
      words.push(src.shift());
    }
    var specs = [];
    for (var i = 0; i < ROUND_WORDS - BOSS_WORDS; i++) {
      specs.push({ words: [words[i]], kind: Math.random() < 0.15 ? 'gold' : 'normal' });
    }
    specs.push({ words: words.slice(ROUND_WORDS - BOSS_WORDS), kind: 'boss', variant: 'normal' });
    return specs;
  }

  /* ---------- サドンデス：たんごと ボスを つぎつぎに よういする ---------- */
  function sdPick(short) {
    if (!G.src.length) G.src = shuffle(G.pool);
    if (short) {   // スピードボスは みじかい たんご
      for (var i = 0; i < G.src.length; i++) if (mainKeys(G.src[i]).length <= 5) return G.src.splice(i, 1)[0];
    }
    return G.src.shift();
  }
  function sdRefill() {
    while (G.queue.length < 3) {
      if (G.sdUntilBoss <= 0) {
        if (!G.bossCycle.length) G.bossCycle = shuffle(['speed', 'zigzag', 'armor', 'clone', 'normal']);
        var v = G.bossCycle.shift(), t = BOSS_TYPES[v], words = [];
        for (var i = 0; i < t.n; i++) words.push(sdPick(v === 'speed'));
        if (v === 'clone') words.forEach(function (w, j) { G.queue.push({ words: [w], kind: 'boss', variant: 'clone', clone: j }); });
        else G.queue.push({ words: words, kind: 'boss', variant: v });
        G.sdUntilBoss = SD_BOSS_EVERY;
      } else {
        G.queue.push({ words: [sdPick(false)], kind: Math.random() < 0.15 ? 'gold' : 'normal' });
        G.sdUntilBoss--;
      }
    }
  }

  var countingDown = false;
  function startGame(opts) {
    // opts: { pool, label, hint, speed }
    if (opts.pool.length < 1) return;
    show('game');
    Array.prototype.forEach.call(fieldEl.querySelectorAll('.block, .floaty, .learn, .banner'), function (e) { e.remove(); });
    fieldEl.classList.remove('fever');
    var sudden = opts.mode === 'sudden' && !opts.weakMode;
    var g = G = {
      hint: opts.hint === 'on', speedKey: opts.speed, sp: SPEEDS[opts.speed], label: opts.label,
      weakMode: !!opts.weakMode, catKey: opts.catKey, sudden: sudden,
      queue: sudden ? [] : buildRound(opts.pool), blocks: [], fx: [], beams: [], cracks: [],
      pool: opts.pool, src: [], sdUntilBoss: SD_BOSS_EVERY, bossCycle: ['normal'], bossKills: 0, lastMissT: -9, cloneGroup: null,
      total: sudden ? 0 : ROUND_WORDS, processed: 0, smashed: 0, hearts: sudden ? SD_LIVES : 3,
      score: 0, combo: 0, maxCombo: 0, okKeys: 0, missKeys: 0, missBy: {},
      missedWords: [], level: 1, spawnIn: 0.4, running: false, time: 0, target: null,
      scroll: 0, aim: 0, muzzle: 0, flashA: 0, hurtA: 0, dangerA: 0, danger: false
    };
    if (sudden) sdRefill();
    makeScenery(g);
    measureField();
    updateHud();
    renderTypebox();
    runLoop(g);
    hello(g, function () {
      countdown(function () { if (G === g) g.running = true; });
    });
  }

  // はじまる まえに おんたまが ふりむいて ニコニコ
  var HELLO_LINES = ['いくよ！ いっしょに がんばろう！', 'えいごで うちおとそう！', 'まかせて！ ねらいは ばっちり！'];
  function hello(g, done) {
    countingDown = true;   // このあいだは キーを うけつけない
    gunEl.classList.remove('intro'); void gunEl.offsetWidth; gunEl.classList.add('intro');
    var bub = document.createElement('div');
    bub.className = 'hello';
    bub.textContent = HELLO_LINES[rand(HELLO_LINES.length)];
    fieldEl.appendChild(bub);
    setTimeout(function () { if (G === g) SFX.hello(); }, 330);
    setTimeout(function () {
      bub.remove();
      gunEl.classList.remove('intro');
      if (G !== g) { countingDown = false; return; }
      done();
    }, 2300);
  }

  function countdown(done) {
    countingDown = true;
    var el = document.createElement('div');
    el.className = 'countdown';
    document.body.appendChild(el);
    var n = 3;
    (function step() {
      if (current !== 'game' || !G) { el.remove(); countingDown = false; return; }
      if (n < 0) { el.remove(); countingDown = false; done(); return; }
      el.innerHTML = '<div><span>' + (n > 0 ? n : 'GO!') + '</span><p>' +
        (n > 0 ? 'ひだりの ひとさしゆびは f、みぎの ひとさしゆびは j に おこう' : '') + '</p></div>';
      if (n > 0) SFX.count(); else SFX.go();
      n--;
      setTimeout(step, n < 0 ? 450 : 700);
    })();
  }

  function measureField() {
    if (!G) return;
    var w = fieldEl.clientWidth, h = fieldEl.clientHeight;
    G.w = w; G.h = h;
    G.hy = Math.round(h * 0.3);   // ちへいせん
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    [bgCv, fxCv].forEach(function (c) {
      c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    G.gunH = gunEl.offsetHeight;
    G.blocks.forEach(function (b) { sizeBlock(b); });
  }

  // とおくの けしき（ほし・やま）
  function makeScenery(g) {
    g.stars = [];
    for (var i = 0; i < 70; i++) g.stars.push({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 1.3, tw: Math.random() * 6 });
    g.hills = [];
    for (var j = 0; j <= 24; j++) g.hills.push(0.35 + 0.65 * Math.abs(Math.sin(j * 1.7 + Math.random())) * (0.4 + Math.random() * 0.6));
    g.warp = [];
    for (var k = 0; k < 26; k++) g.warp.push(newWarp(true));
  }
  function newWarp(any) {
    var a = -Math.PI * (0.06 + Math.random() * 0.88);   // うえはんぶん
    return { a: a, d: any ? 0.05 + Math.random() * 0.9 : 0.03, v: 0.35 + Math.random() * 0.5 };
  }

  function levelParams() {
    var lv = G.level;
    return { speedMul: Math.max(0.5, 1 - 0.06 * (lv - 1)), gap: G.sp.gap * Math.max(0.5, 1 - 0.1 * (lv - 1)), maxActive: lv >= 3 ? 2 : 1 };
  }

  function sizeBlock(b) {
    b.w = b.el.offsetWidth; b.h = b.el.offsetHeight;
    b.near = Math.min(b.variant === 'armor' ? 1.6 : b.kind === 'boss' ? 1.45 : 1.3, G.w * 0.62 / b.w, G.h * 0.6 / b.h);
  }
  function travelTime(b) {
    var len = b.ans.primary().length();
    var t = G.sp.travel * levelParams().speedMul * Math.max(0.85, Math.min(1.6, 0.65 + len * 0.07));
    if (!G.hint) t *= 1.25;
    if (b.kind === 'boss') t *= BOSS_TYPES[b.variant].travel * (1 + 0.12 * (b.spec.clone || 0));
    return t;
  }

  // ぶんしんボス：3つ いっしょに でてくる
  function spawnClones() {
    var lats = shuffle([-0.72, 0, 0.72]), i = 0;
    G.cloneGroup = { left: 0, failed: false };
    while (G.queue.length && G.queue[0].variant === 'clone' && i < 3) { G.cloneGroup.left++; spawnBlock({ lat: lats[i], quiet: i > 0 }); i++; }
  }
  function spawnBlock(opt) {
    opt = opt || {};
    if (fieldEl.clientHeight !== G.h || fieldEl.clientWidth !== G.w) measureField();
    var spec = G.queue.shift();
    var b = { spec: spec, wi: 0, kind: spec.kind, variant: spec.variant || 'normal', alive: true, p: 0, seed: Math.random() * 6 };
    b.word = spec.words[0];
    b.ans = makeAnswer(b.word);
    b.hintShown = G.hint;
    var el = document.createElement('div');
    el.className = 'block' + (b.kind !== 'normal' ? ' ' + b.kind : '') + (b.kind === 'boss' ? ' v-' + b.variant : '');
    el.innerHTML = '<svg class="cracks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
      '<path class="c1" d="M52 0 L46 22 L56 36 L48 54"/>' +
      '<path class="c2" d="M0 58 L18 52 L30 64 L44 58 M100 30 L83 38 L76 52 L63 50"/>' +
      '<path class="c3" d="M48 54 L40 74 L47 100 M63 50 L72 70 L65 90 M30 64 L23 86"/></svg>' +
      (b.kind === 'gold' ? '<span class="tag">✨ 2ばい</span>' : b.kind === 'boss' ? '<span class="tag">' + BOSS_TYPES[b.variant].name + '</span>' : '') +
      '<div class="word"></div><div class="yomi"></div>' + (b.kind === 'boss' && b.spec.words.length > 1 ? '<div class="hp"></div>' : '');
    b.el = el;
    fieldEl.insertBefore(el, fxCv);
    fillBlock(b);
    sizeBlock(b);
    // ほかの ブロックと はんたいがわから くる
    var other = G.blocks.filter(function (o) { return o.alive; })[0];
    if (opt.lat != null) b.lat = opt.lat;
    else if (b.kind === 'boss') b.lat = 0;
    else if (other) b.lat = (other.lat > 0 ? -1 : 1) * (0.45 + Math.random() * 0.4);
    else b.lat = (Math.random() * 2 - 1) * 0.6;
    b.travel = travelTime(b);
    G.blocks.push(b);
    placeBlock(b);
    if (b.kind === 'boss' && !opt.quiet) { banner('⚠ ' + BOSS_TYPES[b.variant].name.replace(/^\S+ /, '') + ' せっきん！', false); SFX.boss(); }
  }

  // ふかさ p（0 … とおく、1 … めのまえ）から がめんの いち・おおきさを きめる
  function placeBlock(b) {
    if (b.variant === 'zigzag') b.lat = 0.72 * Math.sin(G.time * 1.7 + b.seed);   // ジグザグボスは ひだり・みぎに ゆれる
    var p = Math.min(1, b.p);
    var k = K_FAR + (1 - K_FAR) * (0.35 * p + 0.65 * p * p * p);   // さいごに ぐっと ちかづく
    var s = b.near * k;
    var x = G.w / 2 + b.lat * G.w * 0.32 * k;
    var hw = b.w * s / 2 + 6;
    x = Math.max(hw, Math.min(G.w - hw, x));
    var y = G.hy + (G.h * 0.47 - G.hy) * (k - K_FAR * 0.6) / (1 - K_FAR * 0.6) + Math.sin(G.time * 2.2 + b.seed) * 5 * k;
    y = Math.max(b.h * s / 2 + 4, y);
    b.sx = x; b.sy = y; b.s = s;
    var st = b.el.style;
    st.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + s.toFixed(3) + ')';
    st.zIndex = String(10 + Math.round(b.p * 100));
    st.opacity = String(0.3 + 0.7 * Math.min(1, b.p / 0.1));
  }

  // ブロックの 文字を かきかえる
  function fillBlock(b) {
    b.el.querySelector('.word').textContent = jaShort(b.word);   // せまってくるのは 和訳
    renderBlockYomi(b);
    var hp = b.el.querySelector('.hp');
    if (hp) {
      hp.innerHTML = '';
      for (var i = 0; i < b.spec.words.length; i++) {
        var s = document.createElement('i');
        if (i < b.wi) s.className = 'off';
        hp.appendChild(s);
      }
    }
  }
  function renderBlockYomi(b) {
    var y = b.el.querySelector('.yomi');
    y.textContent = '';
    var t = b.ans.primary();
    y.classList.add('en');
    y.appendChild(enProgress(t.label, t.ui, false, !b.hintShown));
  }
  // 英語の つづり：うった ところまで 色を かえる（アルファベット いがいは そのまま）
  // masked … ヒントなし：まだ うっていない もじは ＿ に する（もじの かずだけ わかる）
  function enProgress(en, doneLetters, curColor, masked) {
    var frag = document.createDocumentFragment(), n = 0;
    en.split('').forEach(function (c) {
      var s = document.createElement('span');
      s.textContent = c;
      if (/[A-Za-z]/.test(c)) {
        if (masked && n >= doneLetters) { s.textContent = '_'; s.classList.add('blank'); }
        if (n < doneLetters) s.classList.add('done');
        else if (n === doneLetters && curColor) s.classList.add('cur');
        n++;
      } else if (n <= doneLetters) s.className = 'done';
      frag.appendChild(s);
    });
    return frag;
  }

  function currentTarget() {
    // うちはじめた ブロックは そのまま ねらう。それ いがいは いちばん ちかい ブロック
    if (G.target && G.target.alive && G.target.ans.started()) return G.target;
    var t = null;
    G.blocks.forEach(function (b) { if (b.alive && (!t || b.p > t.p)) t = b; });
    return t;
  }

  function runLoop(g) {
    g.last = performance.now();
    function frame(now) {
      if (G !== g) return;
      var dt = Math.min(0.05, Math.max(0, (now - g.last) / 1000));
      g.last = now;
      if (g.running && step(dt)) return;
      drawBg(dt);
      drawFx(dt);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // ゲームを 1コマ すすめる（おわったら true）
  function step(dt) {
    G.time += dt;
    var lp = levelParams();
    if (fieldEl.clientHeight !== G.h || fieldEl.clientWidth !== G.w) measureField();

    // あたらしい ブロック
    var alive = G.blocks.filter(function (b) { return b.alive; });
    if (G.sudden) sdRefill();
    if (G.queue.length) {
      var nextBoss = G.queue[0].kind === 'boss';
      if (!alive.length) {
        G.spawnIn -= dt;
        if (G.spawnIn <= 0) { if (G.queue[0].variant === 'clone') spawnClones(); else spawnBlock(); }
      } else if (!nextBoss && alive.length < lp.maxActive && alive[alive.length - 1].p > 0.5) {
        spawnBlock();
      }
    }

    // ちかづける
    var danger = false;
    G.blocks.forEach(function (b) {
      if (!b.alive) return;
      b.p += dt / b.travel;
      if (b.p >= 1) { blockPass(b); return; }
      if (b.p > 0.74) danger = true;
      placeBlock(b);
    });
    G.blocks = G.blocks.filter(function (b) { return b.alive; });
    G.danger = danger;

    // ねらう ブロック
    var t = currentTarget();
    if (t !== G.target) setTarget(t);

    updateHud();
    if (G.hearts <= 0) { endGame(false); return false; }
    if (!G.queue.length && !G.blocks.length) { endGame(true); return false; }
    return false;
  }

  function setTarget(b) {
    if (G.target && G.target.el) G.target.el.classList.remove('target');
    G.target = b;
    if (b) {
      b.el.classList.add('target');
      var exp = b.ans.expected();
      b.color = b.hintShown && exp ? cssColor(keyColor(exp)) : '#F2B544';
      b.el.style.setProperty('--c', b.color);
    }
    renderTypebox();
  }
  var cssVarCache = {};
  function cssColor(c) {   // 'var(--f1)' → '#xxxxxx'（canvas でも つかえるように）
    var m = /^var\((--[\w-]+)\)$/.exec(c);
    if (!m) return c;
    if (!cssVarCache[m[1]]) cssVarCache[m[1]] = getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || '#F2B544';
    return cssVarCache[m[1]];
  }

  // した の わく：いま うっている こたえ
  function renderTypebox(missed) {
    var q = $('t-q'), spell = $('t-spell'), note = $('t-note');
    var b = G && G.target;
    q.textContent = ''; spell.textContent = ''; note.textContent = '';
    if (!b) {
      if (G && G.running) note.textContent = 'つぎの たんごが くるよ…';
      Dock.setTarget(null);
      return;
    }
    var t = b.ans.primary();
    var exp = b.ans.expected();
    var color = exp ? keyColor(exp) : 'var(--navy)';
    spell.style.setProperty('--c', color);
    q.textContent = jaShort(b.word);
    if (/[一-龥]/.test(q.textContent)) {   // かんじには よみを そえる
      var k = document.createElement('small');
      k.className = 'kana';
      k.textContent = '（' + b.word.yomi[0] + '）';
      q.appendChild(k);
    }
    spell.classList.add('en');
    spell.appendChild(enProgress(t.label, t.ui, true, !b.hintShown));
    if (!b.hintShown) note.textContent = '英語で うとう（' + mainKeys(b.word).length + 'もじ。まちがえると こたえが でるよ）';
    else if (b.ans.all.length > 1) note.textContent = 'おなじ いみの ' + b.ans.all.slice(1, 4).map(function (x) { return x.label; }).join('・') + ' でも OK';
    spell.classList.remove('miss');
    if (missed) { void spell.offsetWidth; spell.classList.add('miss'); }
    Dock.setTarget(b.hintShown ? exp : null);
  }

  function gameKey(k) {
    if (!G || !G.running) return;
    var b = G.target;
    if (!b || !b.alive) return;
    var exp = b.ans.expected();
    if (b.ans.feed(k)) {
      G.okKeys++;
      countKey(k, true);
      Dock.flash(k, 'hit', 110);
      fireBeam(b);
      if (b.ans.done()) { wordDone(b); return; }
      var p = b.ans.progress();
      b.el.dataset.crack = p >= 0.75 ? 3 : p >= 0.45 ? 2 : p >= 0.2 ? 1 : 0;
      SFX.shot(p);
      renderBlockYomi(b);
      setTarget(b);
    } else {
      G.missKeys++;
      // ヒントなしで こたえを しらない ときの まちがいは「キーの にがて」には かぞえない
      if (exp && b.hintShown) { countKey(exp, false); G.missBy[exp] = (G.missBy[exp] || 0) + 1; }
      b.missed = true;
      if (G.combo) setCombo(0);
      SFX.miss();
      if (G.sudden && G.time - G.lastMissT > 0.5) {   // サドンデス：まちがえた キーも ミス 1かい（つづけて おしても 1かい）
        G.lastMissT = G.time;
        G.hearts = Math.max(0, G.hearts - 1);
        G.hurtA = Math.max(G.hurtA, 0.55);
        shake();
      }
      Dock.flash(k, 'wrong', 300);
      b.el.classList.remove('miss'); void b.el.offsetWidth; b.el.classList.add('miss');
      if (!b.hintShown) {   // ヒントなし：まちがえたら こたえを みせる（とくてんは ふつうに なる）
        b.hintShown = true;
        renderBlockYomi(b);
      }
      setTarget(b);
      renderTypebox(true);
    }
  }

  function feverMult(c) { return c >= 10 ? 3 : c >= 5 ? 2 : 1; }
  function setCombo(n) {
    var before = feverMult(G.combo);
    G.combo = n;
    if (n > G.maxCombo) G.maxCombo = n;
    var m = feverMult(n);
    fieldEl.classList.toggle('fever', m > 1);
    if (m > before) { banner('🔥 フィーバー ×' + m + '！', true); SFX.fever(); }
  }

  function wordDone(b) {
    var w = b.word;
    var clean = !b.missed;
    // とくてん
    var len = b.ans.primary().typed.join('').length;
    var pts = 100 + len * 10;
    if (!G.hint && !b.missed) pts *= 2;   // ヒントなしで ノーミスなら 2ばい
    if (b.kind === 'gold') pts *= 2;
    if (b.kind === 'boss') pts *= 2;
    if (clean) setCombo(G.combo + 1);
    pts = Math.round(pts * feverMult(G.combo));
    G.score += pts;
    G.smashed++; G.processed++;
    if (clean) markGood(w); else markWeak(w);
    b.missed = false;
    sayEn(w.en);
    learn(jaShort(w) + ' ＝ ' + w.en, false);
    floaty(b, '+' + pts);
    if (b.kind === 'gold') SFX.gold();

    if (b.kind === 'boss' && b.wi < b.spec.words.length - 1) {
      // ボス：つぎの たんごへ。うしろへ ふっとぶ
      b.wi++;
      b.word = b.spec.words[b.wi];
      b.ans = makeAnswer(b.word);
      b.hintShown = G.hint;
      SFX.smash();
      explode(b.sx, b.sy, b.s, b.kind, false);
      b.p = Math.max(0, b.p - BOSS_TYPES[b.variant].back);
      b.el.dataset.crack = b.wi;
      fillBlock(b);
      sizeBlock(b);
      b.travel = travelTime(b);
      placeBlock(b);
      G.target = null;
      setTarget(b);
      shake();
    } else {
      b.alive = false;
      SFX.smash(); SFX.boom(b.kind === 'boss');
      explode(b.sx, b.sy, b.s, b.kind, b.kind === 'boss');
      b.el.remove();
      if (b.kind === 'boss') bossDone(b, true);
      G.target = null;
      setTarget(currentTarget());
      if (!G.blocks.some(function (o) { return o.alive; })) G.spawnIn = levelParams().gap;
      shake();
    }
    updateHud();
  }

  // ボスを たおした／にがした（ぶんしんボスは 3つ ぜんぶ たおして げきは）
  function bossDone(b, won) {
    if (b.variant === 'clone' && G.cloneGroup) {
      var cg = G.cloneGroup;
      cg.left--;
      if (!won) cg.failed = true;
      if (cg.left > 0) return;
      G.cloneGroup = null;
      won = !cg.failed;
    }
    if (won) { G.bossKills++; banner(BOSS_TYPES[b.variant].name.replace(/^\S+ /, '') + ' げきは！', true); }
  }

  // めのまえまで きて しまった
  function blockPass(b) {
    b.alive = false;
    var dmg = G.sudden ? 1 : b.kind === 'boss' ? 2 : 1;
    if (b.kind === 'boss') bossDone(b, false);
    G.hearts = Math.max(0, G.hearts - dmg);
    var rest = b.spec.words.slice(b.wi);
    G.processed += rest.length;
    rest.forEach(function (w) { markWeak(w); G.missedWords.push(w); });
    setCombo(0);
    SFX.crash();
    sayEn(b.word.en);
    learn('💥 ' + jaShort(b.word) + ' ＝ ' + b.word.en, true);
    b.el.remove();
    G.hurtA = 1;
    addCracks(b.sx, b.sy);
    burst(b.sx, b.sy, b.s, b.kind, 12);
    shake();
    if (G.target === b) { G.target = null; setTarget(null); }
    if (!G.blocks.some(function (o) { return o.alive; })) G.spawnIn = levelParams().gap + 0.4;
  }

  /* ---------- えんしゅつ（canvas） ---------- */
  function muzzlePos() {
    var L = G.gunH * 0.92;
    return { x: G.w / 2 + Math.sin(G.aim) * L, y: G.h - Math.cos(G.aim) * L };
  }
  function fireBeam(b) {
    var m = muzzlePos();
    var tx = b.sx + (Math.random() - 0.5) * b.w * b.s * 0.5, ty = b.sy + (Math.random() - 0.5) * b.h * b.s * 0.4;
    G.beams.push({ x0: m.x, y0: m.y, x1: tx, y1: ty, t: 0, life: 0.13, c: b.color || '#F2B544' });
    G.muzzle = 1;
    gunEl.classList.remove('recoil'); void gunEl.offsetWidth; gunEl.classList.add('recoil');
    b.el.classList.remove('hit'); void b.el.offsetWidth; b.el.classList.add('hit');
    for (var i = 0; i < 5; i++) {
      var a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 160;
      addFx({ type: 'spark', x: tx, y: ty, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.25 + Math.random() * 0.2, c: b.color || '#ffe7a8', w: 2 });
    }
  }
  function addFx(p) { p.t = 0; if (G.fx.length < 420) G.fx.push(p); }

  var SHARD_COLORS = { normal: ['#8a8fb0', '#5d6288', '#c9cce0'], gold: ['#ffe08a', '#e3a93f', '#fff3c4'], boss: ['#c0607a', '#8e3b5d', '#ffd1dc'] };
  function burst(x, y, k, kind, n) {   // はへん
    var cols = SHARD_COLORS[kind] || SHARD_COLORS.normal;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = (160 + Math.random() * 380) * Math.max(0.5, k);
      var pts = [], m = 3 + rand(3);
      for (var j = 0; j < m; j++) { var aa = j / m * Math.PI * 2 + Math.random() * 0.8; pts.push([Math.cos(aa) * (0.5 + Math.random() * 0.5), Math.sin(aa) * (0.5 + Math.random() * 0.5)]); }
      addFx({ type: 'shard', x: x + (Math.random() - 0.5) * 40 * k, y: y + (Math.random() - 0.5) * 24 * k,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140 * k, r: Math.random() * 6, vr: -9 + Math.random() * 18,
        size: (10 + Math.random() * 18) * Math.max(0.6, k), pts: pts, c: cols[i % cols.length], life: 0.8 + Math.random() * 0.5 });
    }
  }
  function explode(x, y, k, kind, big) {
    k = Math.max(0.9, k);
    var n = big ? 1.7 : 1;
    G.flashA = Math.min(0.75, G.flashA + (big ? 0.65 : 0.38));
    addFx({ type: 'ring', x: x, y: y, r: 12 * k, vr: 560 * k * n, life: 0.45, c: kind === 'gold' ? '#ffe08a' : '#fff' });
    if (big) addFx({ type: 'ring', x: x, y: y, r: 6 * k, vr: 360 * k, life: 0.6, c: '#F2CC8F', delay: 0.12 });
    addFx({ type: 'core', x: x, y: y, r: 46 * k * n, life: 0.22 });
    var i, a, v;
    for (i = 0; i < 14 * n; i++) {   // けむり（さきに かいて ほのおの うしろに）
      a = Math.random() * Math.PI * 2; v = (30 + Math.random() * 90) * k;
      addFx({ type: 'smoke', x: x + Math.cos(a) * 20 * k, y: y + Math.sin(a) * 14 * k, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 40 * k,
        r: (22 + Math.random() * 20) * k, grow: (60 + Math.random() * 50) * k, life: 1.3 + Math.random() * 0.9, delay: 0.1 + Math.random() * 0.15 });
    }
    for (i = 0; i < 22 * n; i++) {   // ほのお
      a = Math.random() * Math.PI * 2; v = (60 + Math.random() * 260) * k;
      addFx({ type: 'fire', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.75 - 30 * k,
        r: (18 + Math.random() * 26) * k, grow: (50 + Math.random() * 50) * k, life: 0.5 + Math.random() * 0.45 });
    }
    for (i = 0; i < 26 * n; i++) {   // ひばな
      a = Math.random() * Math.PI * 2; v = (220 + Math.random() * 520) * k;
      addFx({ type: 'spark', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * k, life: 0.45 + Math.random() * 0.45,
        c: Math.random() < 0.5 ? '#fff3c4' : '#F2B544', w: 2.5 });
    }
    burst(x, y, k, kind, Math.round(14 * n));
  }
  function addCracks(x, y) {   // めのまえで ぶつかった ひび
    G.cracks = [];
    for (var i = 0; i < 9; i++) {
      var a = i / 9 * Math.PI * 2 + Math.random() * 0.5, px = x, py = y, pts = [[px, py]];
      var segs = 3 + rand(3), len = Math.min(G.w, G.h) * (0.08 + Math.random() * 0.1);
      for (var j = 0; j < segs; j++) { a += (Math.random() - 0.5) * 0.7; px += Math.cos(a) * len; py += Math.sin(a) * len; pts.push([px, py]); }
      G.cracks.push(pts);
    }
    G.crackT = 0;
  }

  function drawBg(dt) {
    var c = bgCx, W = G.w, H = G.h, hy = G.hy;
    var fever = feverMult(G.combo) > 1;
    G.scroll += dt * (G.running ? (fever ? 2.6 : 1.3) : 0.4);
    // そら
    var sky = c.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#161a33'); sky.addColorStop(0.65, '#2c3056'); sky.addColorStop(1, fever ? '#a8644c' : '#6b5a7a');
    c.fillStyle = sky; c.fillRect(0, 0, W, hy + 1);
    // ほし
    G.stars.forEach(function (s) {
      c.globalAlpha = 0.45 + 0.4 * Math.sin(G.time * 2 + s.tw + G.scroll * 0.3);
      c.fillStyle = '#fff';
      c.fillRect(s.x * W, s.y * hy * 0.9, s.r, s.r);
    });
    c.globalAlpha = 1;
    // ワープの ほし（まえに すすんでいる かんじ）
    c.strokeStyle = 'rgba(220,235,255,.55)'; c.lineWidth = 1.2;
    var R = Math.hypot(W / 2, hy);
    G.warp.forEach(function (p, i) {
      p.d += p.v * p.d * dt * (G.running ? (fever ? 3.2 : 1.7) : 0.5) + dt * 0.01;
      if (p.d > 1.1) G.warp[i] = p = newWarp(false);
      var x0 = W / 2 + Math.cos(p.a) * p.d * R, y0 = hy + Math.sin(p.a) * p.d * R;
      var x1 = W / 2 + Math.cos(p.a) * p.d * 1.12 * R, y1 = hy + Math.sin(p.a) * p.d * 1.12 * R;
      c.globalAlpha = Math.min(1, p.d * 2);
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    });
    c.globalAlpha = 1;
    // とおくの やま
    c.fillStyle = '#23264a';
    c.beginPath(); c.moveTo(0, hy);
    G.hills.forEach(function (v, i) { c.lineTo(i / (G.hills.length - 1) * W, hy - v * hy * 0.16); });
    c.lineTo(W, hy); c.closePath(); c.fill();
    // ちへいせんの ひかり
    var glow = c.createLinearGradient(0, hy - 14, 0, hy + 14);
    glow.addColorStop(0, 'rgba(242,204,143,0)'); glow.addColorStop(0.5, fever ? 'rgba(242,181,68,.9)' : 'rgba(242,204,143,.55)'); glow.addColorStop(1, 'rgba(242,204,143,0)');
    c.fillStyle = glow; c.fillRect(0, hy - 14, W, 28);
    // じめん
    var gr = c.createLinearGradient(0, hy, 0, H);
    gr.addColorStop(0, '#2a2d4c'); gr.addColorStop(1, '#3b3f63');
    c.fillStyle = gr; c.fillRect(0, hy, W, H - hy);
    // グリッド
    var col = fever ? '242,181,68' : '129,178,154';
    c.lineWidth = 1.5;
    for (var i = -12; i <= 12; i++) {
      c.strokeStyle = 'rgba(' + col + ',.35)';
      c.beginPath(); c.moveTo(W / 2 + i * W * 0.004, hy); c.lineTo(W / 2 + i * W * 0.19, H); c.stroke();
    }
    var fr = G.scroll % 1;
    for (var j = 0; j < 22; j++) {
      var z = j + 1 - fr;
      if (z < 0.35) continue;
      var y = hy + (H - hy) * 0.45 / z;
      if (y > H) continue;
      c.strokeStyle = 'rgba(' + col + ',' + Math.min(0.75, 0.9 / z).toFixed(3) + ')';
      c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
    }
  }

  function drawFx(dt) {
    var c = fxCx, W = G.w, H = G.h;
    c.clearRect(0, 0, W, H);
    // ほうだいの むき
    var t = G.target, want = 0;
    if (t && t.alive) want = Math.atan2(t.sx - W / 2, H - t.sy);
    G.aim += (want - G.aim) * Math.min(1, dt * 14);
    gunEl.style.setProperty('--aim', G.aim.toFixed(3) + 'rad');

    // ねらいの マーク
    if (t && t.alive && G.running) {
      var hw = t.w * t.s / 2 + 10, hh = t.h * t.s / 2 + 10, L = Math.min(18, hw * 0.5);
      var pulse = 1 + Math.sin(G.time * 10) * 0.04;
      hw *= pulse; hh *= pulse;
      c.strokeStyle = t.color || '#F2B544'; c.lineWidth = 3; c.lineCap = 'round';
      c.shadowColor = c.strokeStyle; c.shadowBlur = 10;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (d) {
        var cx = t.sx + d[0] * hw, cy = t.sy + d[1] * hh;
        c.beginPath(); c.moveTo(cx - d[0] * L, cy); c.lineTo(cx, cy); c.lineTo(cx, cy - d[1] * L); c.stroke();
      });
      c.shadowBlur = 0;
    }

    // ビーム
    G.beams = G.beams.filter(function (b) {
      b.t += dt;
      if (b.t >= b.life) return false;
      var f = 1 - b.t / b.life;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.lineCap = 'round';
      c.strokeStyle = b.c; c.globalAlpha = 0.55 * f; c.lineWidth = 12 * f + 2;
      c.beginPath(); c.moveTo(b.x0, b.y0); c.lineTo(b.x1, b.y1); c.stroke();
      c.strokeStyle = '#fff'; c.globalAlpha = f; c.lineWidth = 4 * f + 1;
      c.beginPath(); c.moveTo(b.x0, b.y0); c.lineTo(b.x1, b.y1); c.stroke();
      var g = c.createRadialGradient(b.x1, b.y1, 0, b.x1, b.y1, 26);
      g.addColorStop(0, 'rgba(255,255,255,' + f + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.globalAlpha = 1;
      c.beginPath(); c.arc(b.x1, b.y1, 26, 0, Math.PI * 2); c.fill();
      c.restore();
      return true;
    });
    // ほうだいの ひかり
    if (G.muzzle > 0) {
      var m = muzzlePos();
      var mg = c.createRadialGradient(m.x, m.y, 0, m.x, m.y, 30);
      mg.addColorStop(0, 'rgba(255,255,230,' + G.muzzle + ')'); mg.addColorStop(1, 'rgba(255,200,80,0)');
      c.fillStyle = mg; c.beginPath(); c.arc(m.x, m.y, 30, 0, Math.PI * 2); c.fill();
      G.muzzle = Math.max(0, G.muzzle - dt * 9);
    }

    // ばくはつの つぶ
    var order = { smoke: 0, shard: 1, fire: 2, spark: 3, ring: 4, core: 5 };
    G.fx = G.fx.filter(function (p) {
      p.t += dt;
      if (p.delay) { if (p.t < p.delay) return true; p.t -= p.delay; p.delay = 0; }
      return p.t < p.life;
    });
    G.fx.sort(function (a, b) { return order[a.type] - order[b.type]; });
    G.fx.forEach(function (p) {
      if (p.delay) return;
      var f = p.t / p.life, a = 1 - f, r;
      switch (p.type) {
        case 'smoke':
          p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.97;
          r = p.r + p.grow * p.t;
          var sg = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          sg.addColorStop(0, 'rgba(84,80,96,' + (0.8 * Math.min(1, a * 1.4)).toFixed(3) + ')'); sg.addColorStop(0.6, 'rgba(70,68,86,' + (0.45 * a).toFixed(3) + ')'); sg.addColorStop(1, 'rgba(60,60,80,0)');
          c.fillStyle = sg; c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill();
          break;
        case 'fire':
          p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.93; p.vy = p.vy * 0.93 - 30 * dt;
          r = p.r + p.grow * p.t;
          c.globalCompositeOperation = 'lighter';
          var fg = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          fg.addColorStop(0, 'rgba(255,250,220,' + (a * (f < 0.3 ? 1 : 0.6)).toFixed(3) + ')');
          fg.addColorStop(0.35, 'rgba(255,190,70,' + (0.8 * a).toFixed(3) + ')');
          fg.addColorStop(0.7, 'rgba(230,90,40,' + (0.45 * a).toFixed(3) + ')');
          fg.addColorStop(1, 'rgba(200,50,30,0)');
          c.fillStyle = fg; c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill();
          c.globalCompositeOperation = 'source-over';
          break;
        case 'spark':
          var px = p.x, py = p.y;
          p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985;
          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = p.c; c.globalAlpha = a; c.lineWidth = p.w; c.lineCap = 'round';
          c.beginPath(); c.moveTo(px - p.vx * 0.02, py - p.vy * 0.02); c.lineTo(p.x, p.y); c.stroke();
          c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
          break;
        case 'shard':
          p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
          c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.globalAlpha = Math.min(1, a * 1.6);
          c.fillStyle = p.c; c.strokeStyle = 'rgba(30,30,50,.5)'; c.lineWidth = 1;
          c.beginPath();
          p.pts.forEach(function (q, i) { var qx = q[0] * p.size, qy = q[1] * p.size; if (i) c.lineTo(qx, qy); else c.moveTo(qx, qy); });
          c.closePath(); c.fill(); c.stroke();
          c.restore();
          break;
        case 'ring':
          r = p.r + p.vr * p.t;
          c.strokeStyle = p.c; c.globalAlpha = a * 0.9; c.lineWidth = 2 + 10 * a;
          c.beginPath(); c.ellipse(p.x, p.y, r, r * 0.62, 0, 0, Math.PI * 2); c.stroke();
          c.globalAlpha = 1;
          break;
        case 'core':
          r = p.r * (0.6 + f);
          var cg = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          cg.addColorStop(0, 'rgba(255,255,255,' + a + ')'); cg.addColorStop(0.5, 'rgba(255,240,190,' + (a * 0.8) + ')'); cg.addColorStop(1, 'rgba(255,200,100,0)');
          c.globalCompositeOperation = 'lighter';
          c.fillStyle = cg; c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill();
          c.globalCompositeOperation = 'source-over';
          break;
      }
    });

    // めのまえの ひび
    if (G.cracks.length) {
      G.crackT += dt;
      var ca = Math.max(0, 1 - G.crackT / 1.3);
      if (!ca) G.cracks = [];
      c.strokeStyle = 'rgba(255,255,255,' + (0.85 * ca).toFixed(3) + ')'; c.lineWidth = 2.5; c.lineJoin = 'round';
      G.cracks.forEach(function (pts) {
        c.beginPath();
        pts.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
        c.stroke();
      });
    }
    // あぶない！（ちかい ブロック）
    G.dangerA += ((G.danger && G.running ? 1 : 0) - G.dangerA) * Math.min(1, dt * 6);
    var vig = G.dangerA * (0.55 + 0.45 * Math.sin(G.time * 9)) * 0.6 + G.hurtA * 0.9;
    if (vig > 0.01) {
      var R = Math.hypot(W, H) / 2;
      var vg = c.createRadialGradient(W / 2, H / 2, R * 0.45, W / 2, H / 2, R);
      vg.addColorStop(0, 'rgba(214,69,69,0)'); vg.addColorStop(1, 'rgba(214,69,69,' + Math.min(0.9, vig).toFixed(3) + ')');
      c.fillStyle = vg; c.fillRect(0, 0, W, H);
    }
    if (G.hurtA > 0) {
      c.fillStyle = 'rgba(214,69,69,' + (G.hurtA * 0.35).toFixed(3) + ')'; c.fillRect(0, 0, W, H);
      G.hurtA = Math.max(0, G.hurtA - dt * 1.8);
    }
    // ばくはつの せんこう
    if (G.flashA > 0) {
      c.fillStyle = 'rgba(255,250,235,' + G.flashA.toFixed(3) + ')'; c.fillRect(0, 0, W, H);
      G.flashA = Math.max(0, G.flashA - dt * 3.2);
    }
  }

  function floaty(b, text) {
    var f = document.createElement('div');
    f.className = 'floaty';
    f.textContent = text;
    f.style.left = b.sx + 'px'; f.style.top = Math.max(0, b.sy - b.h * b.s / 2 - 10) + 'px';
    fieldEl.appendChild(f);
    setTimeout(function () { f.remove(); }, 950);
  }
  var learnEl = null;
  function learn(text, bad) {
    if (learnEl) learnEl.remove();
    var el = document.createElement('div');
    el.className = 'learn' + (bad ? ' bad' : '');
    el.textContent = text;
    fieldEl.appendChild(el);
    learnEl = el;
    setTimeout(function () { el.remove(); if (learnEl === el) learnEl = null; }, 1850);
  }
  function banner(text, good) {
    var el = document.createElement('div');
    el.className = 'banner' + (good ? ' good' : '');
    el.textContent = text;
    fieldEl.appendChild(el);
    setTimeout(function () { el.remove(); }, 1650);
  }
  function shake() { fieldEl.classList.remove('shake'); void fieldEl.offsetWidth; fieldEl.classList.add('shake'); }

  function updateHud() {
    var lv = G.sudden ? Math.min(12, 1 + Math.floor(G.processed / 8)) : Math.min(4, 1 + Math.floor(G.processed / 5));
    if (lv !== G.level) { G.level = lv; if (lv > 1) banner('レベル ' + lv + '！', true); }
    var sig = [G.hearts, G.processed, G.combo, G.score].join(',');
    if (sig === G.hudSig) return;
    G.hudSig = sig;
    var h = '';
    for (var i = 0; i < 3; i++) h += i < G.hearts ? '❤️' : '🤍';
    $('g-hearts').textContent = h;
    $('g-left').textContent = G.sudden ? '💀 ' + G.smashed + 'たんご' : 'のこり ' + (G.total - G.processed);
    var c = $('g-combo');
    c.textContent = '🔥 ' + G.combo;
    var m = feverMult(G.combo);
    if (m > 1) { var s = document.createElement('span'); s.className = 'mult'; s.textContent = '×' + m; c.appendChild(s); }
    $('g-score').textContent = G.score + ' てん';
  }

  function endGame(cleared) {
    G.running = false;
    fieldEl.classList.remove('danger');
    Dock.setTarget(null);
    var g = G;
    if (g.sudden) { endSudden(g); return; }
    var bestKey = 'en-' + g.speedKey;
    var best = save.best[bestKey] || 0;
    var newRecord = g.score > best;
    if (newRecord) save.best[bestKey] = g.score;
    persist();
    var acc = g.okKeys / Math.max(1, g.okKeys + g.missKeys);
    var ratio = g.smashed / g.total;
    var rank = ratio >= 1 && acc >= 0.95 ? 'S' : ratio >= 0.9 && acc >= 0.85 ? 'A' : ratio >= 0.6 ? 'B' : 'C';
    // おんたまドリルの ポイント：くだいた たんごの かず（ぜんぶ くだいたら +5。1かい さいだい 25）
    var points = Math.min(25, g.smashed + (cleared && g.smashed === g.total ? 5 : 0));
    addPortalScore(points);
    var mins = Math.max(0.1, g.time / 60);
    setTimeout(function () {
      if (G !== g) return;
      G = null;
      showResult({
        title: cleared ? (g.hearts === 3 ? 'パーフェクト ディフェンス！' : 'ミッション クリア！') : 'きちが やられた…',
        rank: rank,
        msg: rank === 'S' ? 'さいこうランク！ 英単語マスターだ！' : rank === 'A' ? 'すごい！ あと すこしで S ランク！' : rank === 'B' ? 'いいね！ まちがえた たんごを おぼえなおそう' : 'カードで おぼえてから もういちど ちょうせん！',
        stats: [
          ['スコア', g.score + ' てん' + (newRecord && g.score > 0 ? '<span class="newrec">しんきろく！</span>' : '')],
          ['くだいた たんご', g.smashed + ' / ' + g.total],
          ['キーの せいかく さ', Math.round(acc * 100) + '%（ミス ' + g.missKeys + '）'],
          ['さいだい れんぞく', g.maxCombo + ' たんご'],
          ['はやさ', '1ぷんに ' + Math.round(g.okKeys / mins) + ' キー']
        ],
        weak: g.missBy,
        review: g.missedWords,
        reviewTitle: '📕 とおしてしまった たんご',
        points: points,
        back: g.weakMode ? 'weak' : 'gsetup',
        actions: [
          { text: 'もういちど', cls: 'btn terra', fn: function () { replayGame(g); } },
          g.missedWords.length ? { text: '🃏 カードで おぼえる', cls: 'btn navy', fn: function () { startCards(uniqueWords(g.missedWords), 'とおした たんご', null); } } : null,
          { text: 'せっていを かえる', cls: 'linkish', fn: function () { show(g.weakMode ? 'weak' : 'gsetup'); } }
        ]
      });
    }, cleared ? 700 : 900);
  }
  function endSudden(g) {
    var kScore = 'sd-' + g.speedKey, kWords = 'sdw-' + g.speedKey;
    var newScore = g.score > (save.best[kScore] || 0), newWords = g.smashed > (save.best[kWords] || 0);
    if (newScore) save.best[kScore] = g.score;
    if (newWords) save.best[kWords] = g.smashed;
    persist();
    var acc = g.okKeys / Math.max(1, g.okKeys + g.missKeys);
    var rank = g.smashed >= 50 ? 'S' : g.smashed >= 30 ? 'A' : g.smashed >= 15 ? 'B' : 'C';
    // おんたまドリルの ポイント：くだいた たんごの かず（1かい さいだい 30）
    var points = Math.min(30, g.smashed);
    addPortalScore(points);
    var mins = Math.max(0.1, g.time / 60);
    var sec = Math.round(g.time);
    var rec = '<span class="newrec">しんきろく！</span>';
    setTimeout(function () {
      if (G !== g) return;
      G = null;
      showResult({
        title: '💀 サドンデス しゅうりょう！',
        rank: rank,
        msg: rank === 'S' ? 'でんせつの ブレイカーだ！ すごすぎる！' : rank === 'A' ? 'すごい！ ボスも どんどん たおせたね！' : rank === 'B' ? 'いいね！ つぎは 30たんごを めざそう' : 'まずは 15たんごを めざそう！',
        stats: [
          ['スコア', g.score + ' てん' + (newScore && g.score > 0 ? rec : '')],
          ['くだいた たんご', g.smashed + ' たんご' + (newWords && g.smashed > 0 ? rec : '')],
          ['たおした ボス', g.bossKills + ' たい'],
          ['つづいた じかん', Math.floor(sec / 60) + 'ふん ' + (sec % 60) + 'びょう'],
          ['キーの せいかく さ', Math.round(acc * 100) + '%（ミス ' + g.missKeys + '）'],
          ['さいだい れんぞく', g.maxCombo + ' たんご'],
          ['はやさ', '1ぷんに ' + Math.round(g.okKeys / mins) + ' キー']
        ],
        weak: g.missBy,
        review: g.missedWords,
        reviewTitle: '📕 とおしてしまった たんご',
        points: points,
        back: 'gsetup',
        actions: [
          { text: 'もういちど', cls: 'btn terra', fn: function () { replayGame(g); } },
          g.missedWords.length ? { text: '🃏 カードで おぼえる', cls: 'btn navy', fn: function () { startCards(uniqueWords(g.missedWords), 'とおした たんご', null); } } : null,
          { text: 'せっていを かえる', cls: 'linkish', fn: function () { show('gsetup'); } }
        ]
      });
    }, 900);
  }
  function uniqueWords(list) {
    var seen = {};
    return list.filter(function (w) { if (seen[w.id]) return false; seen[w.id] = 1; return true; });
  }
  function replayGame(g) {
    if (g.weakMode) startWeakGame();
    else startGame({ pool: poolFor(g.catKey), label: g.label, hint: g.hint ? 'on' : 'off', speed: g.speedKey, catKey: g.catKey, mode: g.sudden ? 'sudden' : 'normal' });
  }
  function startGameFromPrefs() {
    var p = save.prefs;
    var pool = poolFor(p.cat);
    if (pool.length < 3) { p.cat = 'all'; pool = WORDS; }
    persist();
    startGame({ pool: pool, label: catLabel(p.cat), hint: p.hint, speed: p.speed, catKey: p.cat, mode: p.mode });
  }

  /* =================================================================
   *  9. けっか
   * ================================================================= */
  var resultBack = 'title';
  function showResult(r) {
    resultBack = r.back || 'title';
    show('result');
    $('r-title').textContent = r.title;
    var rank = $('r-rank');
    rank.className = 'rank' + (r.emoji ? ' emoji' : '');
    rank.removeAttribute('data-r');
    rank.textContent = r.emoji ? '🃏' : '?';
    $('r-msg').textContent = '';

    var dl = $('r-stats');
    dl.innerHTML = '';
    r.stats.forEach(function (row) {
      var dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = row[0];
      dd.innerHTML = String(row[1]);
      dl.appendChild(dt); dl.appendChild(dd);
    });

    var weakEl = $('r-weak');
    var weak = Object.keys(r.weak || {}).sort(function (a, b) { return r.weak[b] - r.weak[a]; }).slice(0, 4);
    weakEl.hidden = !weak.length;
    if (weak.length) {
      weakEl.innerHTML = 'まちがえた キー：';
      weak.forEach(function (k) {
        var s = document.createElement('span');
        s.className = 'wk';
        s.style.background = keyColor(k);
        s.textContent = keyLabel(k);
        s.title = KEYINFO[k] ? fingerLabel(KEYINFO[k].f) : '';
        weakEl.appendChild(s);
      });
    }

    var rv = $('r-review'), ul = $('r-review-list');
    var list = uniqueWords(r.review || []);
    rv.hidden = !list.length;
    ul.innerHTML = '';
    if (list.length) {
      $('r-review-title').textContent = r.reviewTitle || '';
      list.forEach(function (w) {
        var li = document.createElement('li');
        li.innerHTML = '<span class="e en"></span><span class="j"></span>';
        li.firstChild.textContent = w.en;
        li.children[1].textContent = w.ja + '（' + w.yomi[0] + '）';
        li.appendChild(sayBtn(w));
        ul.appendChild(li);
      });
    }

    var pts = $('r-points');
    pts.hidden = !r.points;
    if (r.points) pts.innerHTML = '🥚 おんたまドリルに <b>+' + r.points + '</b> てん！';

    var acts = $('r-actions');
    acts.innerHTML = '';
    var first = null;
    r.actions.forEach(function (a) {
      if (!a) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = a.cls; b.textContent = a.text;
      b.addEventListener('click', a.fn);
      acts.appendChild(b);
      if (!first) first = b;
    });

    setTimeout(function () {
      if (current !== 'result') return;
      if (r.emoji) rank.textContent = r.emoji;
      else { rank.textContent = r.rank; rank.dataset.r = r.rank; }
      rank.classList.add('pop');
      SFX.clear();
      if (r.rank === 'S' || r.rank === 'A' || r.emoji === '🏆') confetti();
      $('r-msg').textContent = r.msg;
      if (first) first.focus();
    }, 700);
  }

  function confetti() {
    var colors = ['#E07A5F', '#81B29A', '#F2CC8F', '#6C8EBF', '#A68BB8'];
    for (var i = 0; i < 40; i++) {
      var c = document.createElement('span');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
      c.style.animationDelay = Math.random() * 0.4 + 's';
      document.body.appendChild(c);
      setTimeout(c.remove.bind(c), 3600);
    }
  }

  /* =================================================================
   *  10. たんごカード（けいさんカードと おなじ そうさ）
   * ================================================================= */
  var DECK_MAX = 15;   // 1かいに めくる まいすう
  // カテゴリーの たば：まだ おぼえていない たんごから じゅんばんに。ぜんぶ おぼえたら ランダムに ふくしゅう
  function deckWords(c) {
    var notYet = c.words.filter(function (w) { return !save.known[w.id]; });
    return notYet.length ? notYet.slice(0, DECK_MAX) : shuffle(c.words).slice(0, DECK_MAX);
  }

  function renderCards() {
    var p = save.prefs;
    Array.prototype.forEach.call($('c-dir').children, function (b) { b.classList.toggle('on', b.dataset.dir === p.dir); });
    Array.prototype.forEach.call($('c-order').children, function (b) { b.classList.toggle('on', b.dataset.order === p.order); });
    var kn = knownCount();
    $('cards-summary').textContent = '🏅 ' + kn + ' / ' + WORDS.length;
    var box = $('decks');
    box.textContent = '';

    // とくべつな たば
    var weak = weakWordList();
    var notYet = WORDS.filter(function (w) { return !save.known[w.id]; });
    box.appendChild(deckTile('📕', 'にがて たんご', 'Review', weak.length ? weak.length + 'ご' : 'まだ ないよ', null, true,
      weak.length ? function () { startCards(weak.slice(0, 20), 'にがて たんご', null); } : null));
    box.appendChild(deckTile('🎲', 'ランダム', 'Random', 'のこり ' + notYet.length + 'ご', null, true,
      notYet.length ? function () { startCards(shuffle(notYet).slice(0, DECK_MAX), 'ランダム', null); } : null));

    CATS.forEach(function (c) {
      var known = c.words.filter(function (w) { return save.known[w.id]; }).length;
      box.appendChild(deckTile(c.icon, c.name, c.en, '🏅 ' + known + ' / ' + c.words.length, known / c.words.length, false,
        function () { startCards(deckWords(c), c.name, 'k' + c.id); }));
    });
  }
  function deckTile(icon, name, en, count, ratio, special, fn) {
    var d = document.createElement('button');
    d.type = 'button';
    d.className = 'tile deck' + (special ? ' special' : '') + (ratio === 1 ? ' done' : '');
    fillTile(d, icon, name, en, count);
    if (ratio != null) {
      var bar = document.createElement('span');
      bar.className = 'bar';
      bar.innerHTML = '<i></i>';
      bar.firstChild.style.width = (ratio * 100) + '%';
      d.appendChild(bar);
    }
    if (fn) d.addEventListener('click', fn); else d.disabled = true;
    return d;
  }

  var C = null, cardTimer = null;
  function startCards(words, label, deckId) {
    if (!words.length) return;
    var p = save.prefs;
    var order = p.order === 'rand' ? shuffle(words) : words.slice();
    C = {
      words: words, label: label, deckId: deckId, dir: p.dir,
      queue: order, done: 0, firstOk: 0, tried: {}, revealed: false,
      start: performance.now(), total: words.length
    };
    $('card-label').textContent = '🃏 ' + label;
    show('card');
    renderCard();
    stopCardTimer();
    cardTimer = setInterval(updateCardTime, 250);
  }
  function stopCardTimer() { if (cardTimer) { clearInterval(cardTimer); cardTimer = null; } }
  function updateCardTime() {
    if (!C) return;
    $('card-time').textContent = '⏱ ' + Math.floor((performance.now() - C.start) / 1000);
  }
  function curCard() { return C.queue[0]; }

  function renderCard() {
    var w = curCard();
    C.revealed = false;
    var flip = $('flip');
    flip.classList.remove('revealed');
    flip.style.transform = '';
    var catName = CATS[w.cat] ? CATS[w.cat].icon + ' ' + CATS[w.cat].name : '';
    var front = $('face-front'), back = $('face-back');
    var enFace = function (el, withJa) {
      el.innerHTML = '<span class="cat"></span><span class="num"></span><div class="big en"></div>';
      el.querySelector('.cat').textContent = catName;
      el.querySelector('.num').textContent = 'No.' + (w.id + 1);
      var big = el.querySelector('.big');
      big.textContent = w.en;
      if (w.en.length > 11) big.classList.add('small');
      el.appendChild(sayBtn(w));
      if (withJa) {
        var j = document.createElement('div'); j.className = 'sub'; j.textContent = w.ja; el.appendChild(j);
      }
    };
    var jaFace = function (el, withEn) {
      el.innerHTML = '<span class="cat"></span><span class="num"></span><div class="big ja"></div><div class="kana"></div>';
      el.querySelector('.cat').textContent = catName;
      el.querySelector('.num').textContent = 'No.' + (w.id + 1);
      var big = el.querySelector('.big');
      big.textContent = jaShort(w);
      if (jaShort(w).length > 9) big.classList.add('small');
      el.querySelector('.kana').textContent = w.yomi.join('・');
      var m = w.ja.match(/（[^）]*）|\([^)]*\)/);
      if (m) { var n = document.createElement('div'); n.className = 'note'; n.textContent = m[0]; el.appendChild(n); }
      if (withEn) {
        var e = document.createElement('div'); e.className = 'sub en'; e.textContent = w.en; el.appendChild(e);
        el.appendChild(sayBtn(w));
      }
    };
    if (C.dir === 'en') { enFace(front, false); jaFace(back, true); }
    else { jaFace(front, false); enFace(back, true); }
    var tap = document.createElement('div'); tap.className = 'tap'; tap.textContent = 'タップ（スペース）で めくる';
    front.appendChild(tap);
    if (C.dir === 'en' && save.settings.autoSay) sayEn(w.en);

    $('card-count').textContent = (C.done + 1 <= C.total ? C.done + 1 : C.total) + ' / ' + C.total + (C.queue.length > C.total - C.done ? '（もういちど ' + (C.queue.length - (C.total - C.done)) + '）' : '');
    $('card-first').textContent = '🏅 ' + C.firstOk;
    $('card-progress').style.width = (C.done / C.total * 100) + '%';
    renderCardButtons();
  }
  function renderCardButtons() {
    var box = $('c-buttons');
    box.innerHTML = '';
    var add = function (text, cls, fn) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ' + cls; b.textContent = text;
      b.addEventListener('click', fn);
      box.appendChild(b);
    };
    if (!C.revealed) {
      add('こたえを みる', 'navy', revealCard);
      $('c-keys').textContent = 'スペース／Enter で めくる';
    } else {
      add('✓ わかった', 'sage', cardOk);
      add('✕ もういちど', 'terra', cardAgain);
      $('c-keys').textContent = 'スペース／Enter・← で わかった　／　→ で もういちど';
    }
  }
  function revealCard() {
    if (!C || C.revealed) return;
    C.revealed = true;
    $('flip').classList.add('revealed');
    SFX.flip();
    if (C.dir === 'ja') sayEn(curCard().en);
    renderCardButtons();
  }
  function cardOk() {
    if (!C || !C.revealed) return;
    var w = C.queue.shift();
    if (!C.tried[w.id]) { C.firstOk++; markGood(w); }
    C.tried[w.id] = true;
    C.done++;
    SFX.ok();
    persist();
    nextCard('left');
  }
  function cardAgain() {
    if (!C || !C.revealed) return;
    var w = C.queue.shift();
    C.tried[w.id] = true;
    markWeak(w);
    C.queue.push(w);
    SFX.again();
    persist();
    nextCard('right');
  }
  function nextCard(dir) {
    var flip = $('flip');
    flip.classList.remove('dragging');
    flip.style.transform = 'translateX(' + (dir === 'left' ? -120 : 120) + '%) rotate(' + (dir === 'left' ? -12 : 12) + 'deg)';
    flip.style.opacity = '0';
    hideSwipeLabels();
    var c = C;
    setTimeout(function () {
      if (C !== c || current !== 'card') return;
      flip.classList.add('dragging');
      flip.style.transform = '';
      flip.style.opacity = '';
      if (!C.queue.length) { finishCards(); return; }
      // うらがえしの まま つぎの カードを かくと、もどる とちゅうで こたえが 見えてしまう
      var inner = flip.querySelector('.flip-inner');
      inner.style.transition = 'none';
      renderCard();
      void flip.offsetWidth;
      inner.style.transition = '';
      flip.classList.remove('dragging');
    }, 220);
  }
  function hideSwipeLabels() { $('sw-left').classList.remove('shown'); $('sw-right').classList.remove('shown'); }

  function finishCards() {
    stopCardTimer();
    var c = C;
    C = null;
    var secs = Math.round((performance.now() - c.start) / 1000);
    var rec = c.deckId ? (save.decks[c.deckId] || { plays: 0, best: 0 }) : null;
    var newRecord = false;
    if (rec) {
      rec.plays++;
      if (c.firstOk === c.total && (!rec.best || secs < rec.best)) { newRecord = !!rec.best; rec.best = secs; }
      save.decks[c.deckId] = rec;
    }
    persist();
    var points = Math.min(20, c.total);
    addPortalScore(points);
    var ratio = c.firstOk / c.total;
    var missed = c.words.filter(function (w) { return !save.known[w.id]; });
    showResult({
      title: 'カード クリア！',
      emoji: ratio === 1 ? '🏆' : ratio >= 0.8 ? '🎉' : '📘',
      msg: ratio === 1 ? 'ぜんぶ 1かいめで わかった！ すごい！' : ratio >= 0.8 ? 'もう すこしで ぜんぶ おぼえられるね！' : 'くりかえすと だんだん おぼえられるよ！',
      stats: [
        ['1かいめで わかった', c.firstOk + ' / ' + c.total + ' まい'],
        ['かかった じかん', secs + ' びょう' + (newRecord ? '<span class="newrec">しんきろく！</span>' : '')],
        rec && rec.best ? ['ベスト（ぜんぶ 1かいめ）', rec.best + ' びょう'] : ['れんしゅうした かいすう', rec ? rec.plays + ' かい' : '—']
      ],
      review: missed,
      reviewTitle: '📕 もういちど おぼえよう',
      points: points,
      back: 'cards',
      actions: [
        { text: 'もういちど', cls: 'btn terra', fn: function () { startCards(c.words, c.label, c.deckId); } },
        { text: '☄️ ゲームで ちょうせん', cls: 'btn navy', fn: function () {
          startGame({ pool: c.words, label: c.label, hint: missed.length ? 'on' : save.prefs.hint, speed: missed.length ? 'slow' : save.prefs.speed, catKey: save.prefs.cat });
        } },
        { text: 'カードの たばへ', cls: 'linkish', fn: function () { show('cards'); } }
      ]
    });
  }

  /* ---------- スワイプ（ひだり＝わかった／みぎ＝もういちど） ---------- */
  (function () {
    var flip = $('flip'), sx = 0, sy = 0, dx = 0, down = false, moved = false;
    flip.addEventListener('pointerdown', function (e) {
      if (!C) return;
      down = true; moved = false; sx = e.clientX; sy = e.clientY; dx = 0;
      flip.classList.add('dragging');
      try { flip.setPointerCapture(e.pointerId); } catch (err) {}
    });
    flip.addEventListener('pointermove', function (e) {
      if (!down || !C) return;
      dx = e.clientX - sx;
      if (Math.abs(dx) > 6 || Math.abs(e.clientY - sy) > 6) moved = true;
      if (!C.revealed) return;
      flip.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 22) + 'deg)';
      $('sw-left').classList.toggle('shown', dx <= -50);
      $('sw-right').classList.toggle('shown', dx >= 50);
    });
    function end() {
      if (!down) return;
      down = false;
      flip.classList.remove('dragging');
      if (!C) return;
      if (!moved) { if (!C.revealed) revealCard(); else { flip.classList.remove('revealed'); C.revealed = false; renderCardButtons(); } return; }
      if (C.revealed && dx <= -90) { cardOk(); return; }
      if (C.revealed && dx >= 90) { cardAgain(); return; }
      flip.style.transform = '';
      hideSwipeLabels();
    }
    flip.addEventListener('pointerup', end);
    flip.addEventListener('pointercancel', end);
  })();

  /* =================================================================
   *  11. にがてキー
   * ================================================================= */
  function weakPool(keys) {
    var scored = WORDS.map(function (w) {
      var s = mainKeys(w), n = 0;
      keys.forEach(function (k, i) { n += (s.split(k).length - 1) * (keys.length - i); });
      return { w: w, n: n };
    }).filter(function (x) { return x.n > 0; });
    scored.sort(function (a, b) { return b.n - a.n; });
    return shuffle(scored.slice(0, 60)).map(function (x) { return x.w; });
  }
  function renderWeak() {
    var p = save.prefs;
    var wk = weakKeys();
    Dock.clear();
    kbEl.classList.add('heat');
    var maxRate = 0;
    Object.keys(save.keys).forEach(function (k) {
      var s = save.keys[k], r = s[1] / (s[0] + s[1] + 5);
      if (r > maxRate) maxRate = r;
    });
    Object.keys(save.keys).forEach(function (k) {
      var s = save.keys[k], el = keyEls[k];
      if (!el || !s[1]) return;
      el.dataset.heat = 1;
      el.style.setProperty('--h', (s[1] / (s[0] + s[1] + 5)) / Math.max(0.01, maxRate));
    });
    wk.forEach(function (x) { if (keyEls[x.k]) keyEls[x.k].classList.add('weak'); });

    var list = $('weak-list');
    list.textContent = '';
    if (!wk.length) {
      $('weak-lead').innerHTML = 'まだ にがてな キーは みつかっていないよ。<br>ワードブレイカーで あそぶと、まちがえた キーが ここに たまるよ。';
    } else {
      $('weak-lead').innerHTML = 'まちがえることが おおい キーだよ（あかい キーほど にがて）。<br>この キーが たくさん 入った たんごで とっくんしよう！';
      wk.forEach(function (x) {
        var d = document.createElement('div');
        d.className = 'weak-item';
        d.innerHTML = '<span class="wk"></span><span><span class="t"></span><small></small></span>';
        d.querySelector('.wk').style.background = keyColor(x.k);
        d.querySelector('.wk').textContent = keyLabel(x.k);
        d.querySelector('.t').textContent = fingerLabel(KEYINFO[x.k].f);
        d.querySelector('small').textContent = 'まちがい ' + x.miss + 'かい ／ ' + Math.round(x.miss / (x.ok + x.miss) * 100) + '%';
        list.appendChild(d);
      });
    }
    var pool = wk.length ? weakPool(wk.map(function (x) { return x.k; })) : [];
    var sample = $('weak-sample');
    sample.innerHTML = '';
    if (pool.length) {
      sample.innerHTML = 'たとえば：';
      pool.slice(0, 6).forEach(function (w, i) {
        var s = document.createElement('span');
        s.innerHTML = (i ? '、' : '') + '<b class="en"></b>（<span></span>）';
        s.querySelector('b').textContent = w.en;
        s.lastElementChild.textContent = jaShort(w);
        sample.appendChild(s);
      });
    }
    $('weak-start').disabled = !pool.length;
    $('weak-words').disabled = !weakWordList().length;
  }
  function startWeakGame() {
    var wk = weakKeys();
    if (!wk.length) return;
    var pool = weakPool(wk.map(function (x) { return x.k; }));
    if (!pool.length) return;
    startGame({ pool: pool, label: '🎯 にがてキー', hint: 'on', speed: 'slow', weakMode: true });
  }

  /* =================================================================
   *  12. キー入力・ボタン
   * ================================================================= */
  var CODE_MAP = { Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Minus: '-', Space: ' ' };
  function keyFromEvent(e) {
    var c = e.code || '';
    if (/^Key[A-Z]$/.test(c)) return c.slice(3).toLowerCase();
    if (/^Digit[0-9]$/.test(c)) return c.slice(5);
    if (CODE_MAP[c]) return CODE_MAP[c];
    var k = (e.key || '').toLowerCase();
    if (k.length === 1 && KEYINFO[k]) return k;
    return null;
  }

  var settingsEl = $('settings');
  document.addEventListener('keydown', function (e) {
    if (!settingsEl.hidden) { if (e.key === 'Escape') closeSettings(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (current === 'game') {
      if (e.key === 'Escape') { quitGame(); return; }
      var k = keyFromEvent(e);
      if (k == null) return;
      e.preventDefault();
      if (e.repeat || countingDown) return;
      gameKey(k);
      return;
    }
    if (current === 'card' && C) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (e.repeat) return;
        if (!C.revealed) revealCard(); else cardOk();
      } else if (e.key === 'ArrowLeft') { e.preventDefault(); if (C.revealed) cardOk(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (C.revealed) cardAgain(); }
      else if (e.key === 'Escape') { quitCards(); }
    }
  });

  // タブを はなれたら ゲームを とめる（もどったら つづきから）
  document.addEventListener('visibilitychange', function () {
    if (!G || current !== 'game' || countingDown) return;
    if (document.hidden) { if (G.running) { G.running = false; G.paused = true; } }
    else if (G.paused) {
      G.paused = false;
      countdown(function () { if (G) G.running = true; });
    }
  });
  var fitPending = false;
  function refit() {
    if (fitPending) return;
    fitPending = true;
    requestAnimationFrame(function () { fitPending = false; fitScreen(); });
  }
  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', refit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);

  function quitGame() {
    if (G) { G.running = false; var w = G.weakMode; G = null; show(w ? 'weak' : 'gsetup'); }
    else show('gsetup');
  }
  function quitCards() { C = null; stopCardTimer(); show('cards'); }

  function openSettings() {
    Array.prototype.forEach.call(settingsEl.querySelectorAll('[data-set]'), function (b) {
      var on = !!save.settings[b.dataset.set];
      b.setAttribute('aria-pressed', on);
      b.querySelector('.sw').textContent = on ? 'ON' : 'OFF';
    });
    settingsEl.hidden = false;
  }
  function closeSettings() { settingsEl.hidden = true; }
  settingsEl.addEventListener('click', function (e) {
    if (e.target === settingsEl) { closeSettings(); return; }
    var b = e.target.closest('[data-set]');
    if (!b) return;
    save.settings[b.dataset.set] = !save.settings[b.dataset.set];
    persist();
    openSettings();
  });
  $('btn-reset').addEventListener('click', function () {
    // ポータルの スコア（gogo_drill_score）は けさない。このノートの きろくだけ。
    if (!confirm('おぼえた たんご・さいこうてん・にがてキーの きろくを ぜんぶ けします。いいですか？\n（おんたまドリルの スコアは きえません）')) return;
    var keep = save.settings, prefs = save.prefs;
    save = defaults();
    save.settings = keep; save.prefs = prefs;
    persist();
    closeSettings();
    show('title');
  });

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (b) {
      var act = b.dataset.act;
      if (act === 'settings') openSettings();
      else if (act === 'close-settings') closeSettings();
      else if (act === 'gsetup' && current === 'title') {
        // タイトルから ひらいたときは、いつも「ヒントあり・ゆっくり」から はじめる
        save.prefs.hint = 'on'; save.prefs.speed = 'slow'; persist();
        show(act);
      }
      else if (act === 'title' || act === 'gsetup' || act === 'cards' || act === 'weak') show(act);
      else if (act === 'result-back') show(resultBack);
      else if (act === 'game-start') startGameFromPrefs();
      else if (act === 'quit-game') quitGame();
      else if (act === 'quit-card') quitCards();
      else if (act === 'weak-start') startWeakGame();
      else if (act === 'weak-words') { var ww = weakWordList(); if (ww.length) startCards(ww.slice(0, 20), 'にがて たんご', null); }
      return;
    }
    var p = save.prefs, t;
    if ((t = e.target.closest('[data-cat]'))) { p.cat = t.dataset.cat; persist(); renderGameSetup(); }
    else if ((t = e.target.closest('[data-mode]'))) { p.mode = t.dataset.mode; persist(); renderGameSetup(); }
    else if ((t = e.target.closest('[data-hint]'))) { p.hint = t.dataset.hint; persist(); renderGameSetup(); }
    else if ((t = e.target.closest('[data-speed]'))) { p.speed = t.dataset.speed; persist(); renderGameSetup(); }
    else if ((t = e.target.closest('[data-dir]'))) { p.dir = t.dataset.dir; persist(); renderCards(); }
    else if ((t = e.target.closest('[data-order]'))) { p.order = t.dataset.order; persist(); renderCards(); }
  });

  // テスト用（ブラウザの コンソールから よびだせる）
  window.__ETN = { makeAnswer: makeAnswer, WORDS: WORDS, CATS: CATS, Task: Task, game: function () { return G; } };

  if (window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
    $('touch-notice').hidden = false;
  }
  show('title');
})();
