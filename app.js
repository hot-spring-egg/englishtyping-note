/* =====================================================================
 *  エイタンノート（おんたまドリル）
 *  ---------------------------------------------------------------------
 *  1. たんごの データ        2. キーボード        3. ローマ字の よみとり
 *  4. きろく                 5. おと・はつおん    6. 画面の きりかえ
 *  7. タイトル               8. ワードブレイカー  9. けっか
 *  10. たんごカード          11. にがてキー       12. キー入力・ボタン
 * ===================================================================== */
(function () {
  'use strict';

  /* =================================================================
   *  1. たんごの データ（words.js）
   * ================================================================= */
  var CATS = (window.ETN_CATS || []).map(function (c, i) { return { id: i, name: c[0], icon: c[1] }; });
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
      el.className = 'key' + (k === 'f' || k === 'j' ? ' bump' : '') + (ri === 0 && k !== '-' ? ' dim' : '');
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
   *  3. ローマ字の よみとり（タイピングノートの しくみを ひろげたもの）
   *     し=shi/si、ん=n/nn、っ=子音2つ/xtu、ティ=thi など よくある うちかたを みとめる
   * ================================================================= */
  var KANA = {
    'あ':'a','い':'i','う':'u|wu','え':'e','お':'o',
    'か':'ka|ca','き':'ki','く':'ku|cu','け':'ke','こ':'ko|co',
    'さ':'sa','し':'shi|si|ci','す':'su','せ':'se|ce','そ':'so',
    'た':'ta','ち':'chi|ti','つ':'tsu|tu','て':'te','と':'to',
    'な':'na','に':'ni','ぬ':'nu','ね':'ne','の':'no',
    'は':'ha','ひ':'hi','ふ':'fu|hu','へ':'he','ほ':'ho',
    'ま':'ma','み':'mi','む':'mu','め':'me','も':'mo',
    'や':'ya','ゆ':'yu','よ':'yo',
    'ら':'ra','り':'ri','る':'ru','れ':'re','ろ':'ro',
    'わ':'wa','を':'wo',
    'が':'ga','ぎ':'gi','ぐ':'gu','げ':'ge','ご':'go',
    'ざ':'za','じ':'ji|zi','ず':'zu','ぜ':'ze','ぞ':'zo',
    'だ':'da','ぢ':'di','づ':'du','で':'de','ど':'do',
    'ば':'ba','び':'bi','ぶ':'bu','べ':'be','ぼ':'bo',
    'ぱ':'pa','ぴ':'pi','ぷ':'pu','ぺ':'pe','ぽ':'po',
    'ゔ':'vu',
    'ぁ':'xa|la','ぃ':'xi|li','ぅ':'xu|lu','ぇ':'xe|le','ぉ':'xo|lo',
    'ゃ':'xya|lya','ゅ':'xyu|lyu','ょ':'xyo|lyo',
    'ー':'-'
  };
  var YOUON = {   // きゃ → ky + a
    'き':'ky','し':'sh|sy','ち':'ch|ty|cy','に':'ny','ひ':'hy','み':'my','り':'ry',
    'ぎ':'gy','じ':'j|zy|jy','び':'by','ぴ':'py'
  };
  var SMALL = { 'ゃ':'a','ゅ':'u','ょ':'o' };
  var SMALL_V = { 'ぁ':1,'ぃ':1,'ぅ':1,'ぇ':1,'ぉ':1 };
  var PAIR = {    // ティ・フォ など ちいさい あいうえおの くみあわせ
    'てぃ':'thi','でぃ':'dhi','てゅ':'thu','でゅ':'dhu','とぅ':'twu','どぅ':'dwu',
    'うぃ':'wi|whi','うぇ':'we|whe','うぉ':'who',
    'ふぁ':'fa','ふぃ':'fi','ふぇ':'fe','ふぉ':'fo','ふゅ':'fyu',
    'しぇ':'she|sye','じぇ':'je|zye|jye','ちぇ':'che|tye|cye',
    'ゔぁ':'va','ゔぃ':'vi','ゔぇ':'ve','ゔぉ':'vo','つぁ':'tsa'
  };

  function toHira(s) {
    return s.replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
  }
  function kanaOpts(c) {
    if (/[A-Za-z]/.test(c)) return [c.toLowerCase()];
    return (KANA[c] || c).split('|');
  }

  // ことば → うちかたの まとまり（units）の ならび
  function tokenize(word) {
    var h = toHira(word), units = [], i, c;
    var shown = word.split('');
    for (i = 0; i < h.length; i++) {
      c = h.charAt(i);
      var nx = h.charAt(i + 1);
      var opts;
      if (PAIR[c + nx]) {
        opts = PAIR[c + nx].split('|');
        kanaOpts(c).forEach(function (b) { kanaOpts(nx).forEach(function (s) { opts.push(b + s); }); });
        units.push({ kana: shown[i] + shown[i + 1], opts: opts });
        i++;
      } else if (SMALL[nx] && YOUON[c]) {
        opts = YOUON[c].split('|').map(function (p) { return p + SMALL[nx]; });
        kanaOpts(c).forEach(function (b) { kanaOpts(nx).forEach(function (s) { opts.push(b + s); }); });
        units.push({ kana: shown[i] + shown[i + 1], opts: opts });
        i++;
      } else if (c === 'っ' || c === 'ん') {
        units.push({ kana: shown[i], special: c });
      } else {
        units.push({ kana: shown[i], opts: kanaOpts(c) });
      }
    }
    // っ と ん は うしろの もじで うちかたが かわるので あとから きめる
    for (i = units.length - 1; i >= 0; i--) {
      var u = units[i], next = units[i + 1];
      if (u.special === 'ん') {
        u.opts = ['nn', 'xn'];
        var canSingle = next && next.opts.every(function (o) { return 'aiueony'.indexOf(o.charAt(0)) < 0; });
        if (canSingle) u.opts.unshift('n');
      } else if (u.special === 'っ') {
        if (next && next.opts.some(function (o) { return 'aiueon-'.indexOf(o.charAt(0)) < 0; })) {
          var merged = [];
          next.opts.forEach(function (o) { if ('aiueon-'.indexOf(o.charAt(0)) < 0) merged.push(o.charAt(0) + o); });
          next.opts.forEach(function (o) { merged.push('xtu' + o, 'ltu' + o, 'xtsu' + o); });
          units.splice(i, 2, { kana: u.kana + next.kana, opts: merged });
        } else {
          u.opts = ['xtu', 'ltu', 'xtsu'];
        }
      }
    }
    return units;
  }
  // 英語の つづり：アルファベットだけ うつ（スペース・' - . は じどうで とばす）
  function letterUnits(en) {
    return en.toLowerCase().split('').filter(function (c) { return c >= 'a' && c <= 'z'; })
      .map(function (c) { return { kana: c, opts: [c] }; });
  }

  // 1つの こたえを うちすすめる しくみ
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

  // いくつかの こたえ（とし／ねん など）を どうじに みて、うった もじに あうものだけ のこす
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
  function makeAnswer(w, mode) {
    if (mode === 'en') {
      var ens = [w.en].concat((SAME_JA[w.ja] || []).filter(function (e) { return e !== w.en; }));
      return new Multi(ens.map(function (e) { return new Task(letterUnits(e), e); }));
    }
    return new Multi(w.yomi.map(function (y) { return new Task(tokenize(y), y); }));
  }
  // にがてキーを さがすための 「ふつうの うちかた」
  var romaCache = {};
  function mainKeys(w, mode) {
    var key = mode + w.id;
    if (!(key in romaCache)) romaCache[key] = makeAnswer(w, mode).primary().guide().rest;
    return romaCache[key];
  }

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
      prefs: { mode: 'ja', hint: 'on', speed: 'slow', cat: 'all', dir: 'en', order: 'seq' },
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
    crash: function () { noise(0.5, 0.3); tone(110, 0.4, 'sawtooth', 0.08, 0, 50); },
    fever: function () { [660, 880, 1175, 1568].forEach(function (f, i) { tone(f, 0.12, 'triangle', 0.12, i * 0.07); }); },
    boss: function () { [220, 196, 220, 196].forEach(function (f, i) { tone(f, 0.18, 'sawtooth', 0.06, i * 0.2); }); },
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
    var field = $('field');
    var hi = Math.max(14, Math.min(44, Math.floor(w / 12.6))), lo = 12;
    function fits(k) {
      el.style.setProperty('--k', k + 'px');
      return el.scrollHeight <= el.clientHeight + 1 && field.clientHeight >= Math.min(260, window.innerHeight * 0.42);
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
    Object.keys(save.best).forEach(function (k) { best = Math.max(best, save.best[k] || 0); });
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
  var SPEEDS = {
    slow:   { travel: 17, gap: 5.2, label: 'ゆっくり' },
    normal: { travel: 12.5, gap: 4.0, label: 'ふつう' },
    fast:   { travel: 9, gap: 3.0, label: 'はやい' }
  };
  var ROUND_WORDS = 20;        // 1かいで でる たんご（ボスの 3つを ふくむ）
  var BOSS_WORDS = 3;

  function catChoices() {
    var list = [{ key: 'all', label: '🌟 ぜんぶ', n: WORDS.length }];
    var ww = weakWordList().length;
    list.push({ key: 'weakwords', label: '📕 にがて たんご', n: ww, special: true, disabled: ww < 3 });
    CATS.forEach(function (c) { list.push({ key: 'c' + c.id, label: c.icon + ' ' + c.name, n: c.words.length }); });
    return list;
  }
  function poolFor(key) {
    if (key === 'weakwords') return weakWordList();
    if (key && key.charAt(0) === 'c') { var c = CATS[+key.slice(1)]; if (c) return c.words; }
    return WORDS;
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
      b.className = 'chip' + (c.special ? ' special' : '') + (p.cat === c.key ? ' on' : '');
      b.dataset.cat = c.key;
      b.disabled = !!c.disabled;
      b.innerHTML = '<span></span><small></small>';
      b.firstChild.textContent = c.label;
      b.lastChild.textContent = c.n;
      box.appendChild(b);
    });
    if (poolFor(p.cat).length < 3) p.cat = 'all';
    $('g-range-info').textContent = '（' + catLabel(p.cat) + '）';
    [['g-mode', 'mode'], ['g-hint', 'hint'], ['g-speed', 'speed']].forEach(function (pair) {
      Array.prototype.forEach.call($(pair[0]).children, function (b) { b.classList.toggle('on', b.dataset[pair[1]] === p[pair[1]]); });
    });
    var mname = { ja: 'いみ', en: '英語' };
    $('g-bests').textContent = '🏆 さいこう（' + mname[p.mode] + '）… ' + ['slow', 'normal', 'fast'].map(function (s) {
      return SPEEDS[s].label + ' ' + (save.best[p.mode + '-' + s] || 0) + 'てん';
    }).join('　');
  }

  var G = null;
  var fieldEl = $('field'), baseEl = $('base');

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
    specs.push({ words: words.slice(ROUND_WORDS - BOSS_WORDS), kind: 'boss' });
    return specs;
  }

  var countingDown = false;
  function startGame(opts) {
    // opts: { pool, label, mode, hint, speed }
    if (opts.pool.length < 1) return;
    show('game');
    Array.prototype.forEach.call(fieldEl.querySelectorAll('.block, .shard, .bolt, .floaty, .learn, .banner, .flash'), function (e) { e.remove(); });
    fieldEl.classList.remove('fever', 'danger');
    G = {
      mode: opts.mode, hint: opts.hint === 'on', speedKey: opts.speed, sp: SPEEDS[opts.speed], label: opts.label,
      weakMode: !!opts.weakMode, catKey: opts.catKey,
      queue: buildRound(opts.pool), blocks: [], parts: [],
      total: ROUND_WORDS, processed: 0, smashed: 0, hearts: 3,
      score: 0, combo: 0, maxCombo: 0, okKeys: 0, missKeys: 0, missBy: {},
      missedWords: [], level: 1, spawnIn: 0, running: false, time: 0, target: null, lanes: []
    };
    measureField();
    updateHud();
    renderTypebox();
    countdown(function () {
      if (!G) return;
      G.running = true; G.last = performance.now();
      requestAnimationFrame(gameTick);
    });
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
    G.w = fieldEl.clientWidth; G.h = fieldEl.clientHeight;
    G.baseX = baseEl.offsetWidth;
    var probe = document.createElement('div');
    probe.className = 'block'; probe.style.visibility = 'hidden';
    probe.innerHTML = '<div class="word">Ag</div><div class="yomi">あ</div>';
    fieldEl.appendChild(probe);
    G.bh = probe.offsetHeight;
    probe.remove();
    var n = Math.max(2, Math.min(5, Math.floor((G.h - 16) / (G.bh + 14))));
    if (G.lanes.length !== n) G.lanes = Array.apply(null, Array(n)).map(function () { return -99; });
    G.laneH = (G.h - 16) / n;
    G.blocks.forEach(function (b) { b.w = b.el.offsetWidth; b.h = b.el.offsetHeight; b.y = laneY(b.lane, b.h); });
  }
  function laneY(lane, h) {
    lane = Math.min(lane, G.lanes.length - 1);
    return 8 + G.laneH * lane + Math.max(0, (G.laneH - h) / 2);
  }

  function levelParams() {
    var lv = G.level;
    return { travel: G.sp.travel * (1 - 0.07 * (lv - 1)), gap: G.sp.gap * (1 - 0.1 * (lv - 1)), maxActive: Math.min(4, 1 + lv) };
  }

  function wordQuestion(w) { return G.mode === 'en' ? jaShort(w) : w.en; }

  function spawnBlock() {
    var spec = G.queue.shift();
    var b = { spec: spec, wi: 0, kind: spec.kind, alive: true };
    b.word = spec.words[0];
    b.ans = makeAnswer(b.word, G.mode);
    b.hintShown = G.hint;
    var el = document.createElement('div');
    el.className = 'block' + (b.kind !== 'normal' ? ' ' + b.kind : '');
    el.innerHTML = '<svg class="cracks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
      '<path class="c1" d="M52 0 L46 22 L56 36 L48 54"/>' +
      '<path class="c2" d="M0 58 L18 52 L30 64 L44 58 M100 30 L83 38 L76 52 L63 50"/>' +
      '<path class="c3" d="M48 54 L40 74 L47 100 M63 50 L72 70 L65 90 M30 64 L23 86"/></svg>' +
      (b.kind === 'gold' ? '<span class="tag">✨ 2ばい</span>' : b.kind === 'boss' ? '<span class="tag">👾 ボス</span>' : '') +
      '<div class="word"></div><div class="yomi"></div>' + (b.kind === 'boss' ? '<div class="hp"></div>' : '');
    b.el = el;
    fieldEl.appendChild(el);
    fillBlock(b);
    // いちばん まえに だした ブロックから とおい レーンを えらぶ
    var best = 0, bestT = Infinity;
    G.lanes.forEach(function (t, i) { var v = t + Math.random() * 0.5; if (v < bestT) { bestT = v; best = i; } });
    if (b.kind === 'boss') best = Math.floor((G.lanes.length - 1) / 2);
    G.lanes[best] = G.time;
    b.lane = best;
    b.w = el.offsetWidth; b.h = el.offsetHeight;
    b.x = G.w - b.w - 8;   // みぎはしに あらわれる（見えないうちに うてないように）
    b.y = laneY(best, b.h);
    var lp = levelParams();
    var len = b.ans.primary().length();
    var t = lp.travel * Math.max(0.85, Math.min(1.45, 0.7 + len * 0.06));
    if (!G.hint) t *= 1.2;
    if (b.kind === 'boss') t *= 1.9;
    b.speed = (b.x - G.baseX) / t;
    el.classList.add('enter');
    el.style.transform = 'translate(' + b.x + 'px,' + b.y + 'px)';
    G.blocks.push(b);
    if (b.kind === 'boss') { banner('⚠ ボス せっきん！', false); SFX.boss(); }
  }

  // ブロックの 文字を かきかえる
  function fillBlock(b) {
    b.el.querySelector('.word').textContent = wordQuestion(b.word);
    if (G.mode === 'en') b.el.querySelector('.word').classList.remove('en');
    else b.el.querySelector('.word').classList.add('en');
    renderBlockYomi(b);
    if (b.kind === 'boss') {
      var hp = b.el.querySelector('.hp');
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
    if (!b.hintShown) { y.textContent = G.mode === 'en' ? blanks(b.word.en) : '？'; return; }
    var t = b.ans.primary();
    if (G.mode === 'en') { y.appendChild(enProgress(t.label, t.ui)); return; }
    t.units.forEach(function (u, i) {
      var s = document.createElement('span');
      s.textContent = u.kana;
      if (i < t.ui) s.className = 'done';
      y.appendChild(s);
    });
  }
  function blanks(en) { return en.replace(/[A-Za-z]/g, '＿').replace(/＿(?=＿)/g, '＿ '); }
  // 英語の つづり：うった ところまで 色を かえる（アルファベット いがいは そのまま）
  function enProgress(en, doneLetters, curColor) {
    var frag = document.createDocumentFragment(), n = 0;
    en.split('').forEach(function (c) {
      var s = document.createElement('span');
      s.textContent = c;
      if (/[A-Za-z]/.test(c)) {
        if (n < doneLetters) s.className = 'done';
        else if (n === doneLetters && curColor) { s.className = 'cur'; }
        n++;
      } else if (n <= doneLetters) s.className = 'done';
      frag.appendChild(s);
    });
    return frag;
  }

  function currentTarget() {
    // うちはじめた ブロックは そのまま ねらう。それ いがいは いちばん きちに ちかい ブロック
    if (G.target && G.target.alive && G.target.ans.started()) return G.target;
    var t = null;
    G.blocks.forEach(function (b) { if (b.alive && (!t || b.x < t.x)) t = b; });
    return t;
  }

  function gameTick(now) {
    if (!G || !G.running) return;
    var dt = Math.min(0.05, (now - G.last) / 1000);
    G.last = now;
    G.time += dt;
    var lp = levelParams();

    // あたらしい ブロック
    G.spawnIn -= dt;
    var alive = G.blocks.filter(function (b) { return b.alive; }).length;
    if (G.queue.length) {
      var nextBoss = G.queue[0].kind === 'boss';
      if (nextBoss ? alive === 0 : (alive === 0 || (G.spawnIn <= 0 && alive < lp.maxActive))) {
        spawnBlock();
        G.spawnIn = lp.gap * (0.85 + Math.random() * 0.3);
      }
    }

    // うごかす
    var danger = false;
    G.blocks.forEach(function (b) {
      if (!b.alive) return;
      b.x -= b.speed * dt;
      if (b.x <= G.baseX) { blockPass(b); return; }
      if (b.x < G.baseX + G.w * 0.18) danger = true;
      b.el.style.transform = 'translate(' + b.x + 'px,' + b.y + 'px)';
    });
    G.blocks = G.blocks.filter(function (b) { return b.alive; });
    fieldEl.classList.toggle('danger', danger);

    // ねらう ブロック
    var t = currentTarget();
    if (t !== G.target) setTarget(t);

    // はへん
    G.parts = G.parts.filter(function (p) {
      p.t += dt;
      if (p.t >= p.life) { p.el.remove(); return false; }
      p.vy += 900 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      p.el.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px) rotate(' + p.r + 'deg)';
      p.el.style.opacity = String(1 - p.t / p.life);
      return true;
    });

    updateHud();
    if (G.hearts <= 0) { endGame(false); return; }
    if (!G.queue.length && !G.blocks.length) { endGame(true); return; }
    requestAnimationFrame(gameTick);
  }

  function setTarget(b) {
    if (G.target && G.target.el) G.target.el.classList.remove('target');
    G.target = b;
    if (b) {
      b.el.classList.add('target');
      var exp = b.ans.expected();
      b.el.style.setProperty('--c', b.hintShown && exp ? keyColor(exp) : '#F2B544');
    }
    renderTypebox();
  }

  // した の わく：いま うっている こたえ
  function renderTypebox(missed) {
    var q = $('t-q'), roma = $('t-roma'), note = $('t-note');
    var b = G && G.target;
    q.textContent = ''; roma.textContent = ''; note.textContent = '';
    if (!b) {
      if (G && G.running) note.textContent = 'つぎの ブロックが くるよ…';
      Dock.setTarget(null);
      return;
    }
    var t = b.ans.primary();
    var exp = b.ans.expected();
    var color = exp ? keyColor(exp) : 'var(--navy)';
    roma.style.setProperty('--c', color);
    if (G.mode === 'en') {
      q.textContent = jaShort(b.word);
      if (b.hintShown) {
        roma.classList.add('en');
        roma.appendChild(enProgress(t.label, t.ui, true));
      } else {
        var typed = t.guide().done;
        roma.textContent = typed + '▁';
        note.textContent = '英語で うとう（まちがえると ヒントが でるよ）';
      }
    } else {
      if (b.hintShown) {
        t.units.forEach(function (u, i) {
          var s = document.createElement('span');
          s.textContent = u.kana;
          if (i < t.ui) s.className = 'done';
          q.appendChild(s);
        });
        var g = t.guide();
        roma.innerHTML = '<span class="done"></span><span class="cur"></span><span class="rest"></span>';
        roma.children[0].textContent = g.done;
        roma.children[1].textContent = g.rest.charAt(0);
        roma.children[2].textContent = g.rest.slice(1);
        if (b.ans.all.length > 1) note.textContent = 'ほかの いみで うっても OK（' + b.ans.all.slice(1, 4).map(function (x) { return x.label; }).join('・') + '）';
      } else {
        q.classList.add('en');
        q.textContent = b.word.en + ' の いみは？';
        roma.textContent = t.guide().done + '▁';
        note.textContent = 'ローマ字で うとう（まちがえると ヒントが でるよ）';
      }
    }
    roma.classList.remove('miss');
    if (missed) { void roma.offsetWidth; roma.classList.add('miss'); }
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
      fireBolt(b);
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
    learn(w.en + ' ＝ ' + jaShort(w), false);
    floaty(b, '+' + pts);
    if (b.kind === 'gold') SFX.gold();

    if (b.kind === 'boss' && b.wi < b.spec.words.length - 1) {
      // ボス：つぎの たんごへ。すこし うしろへ ふっとぶ
      b.wi++;
      b.word = b.spec.words[b.wi];
      b.ans = makeAnswer(b.word, G.mode);
      b.hintShown = G.hint;
      b.x = Math.min(G.w - b.w - 6, b.x + G.w * 0.14);
      b.el.dataset.crack = b.wi;
      SFX.smash();
      flashAt(b.x + b.w / 2, b.y + b.h / 2);
      shatter(b, 6);
      fillBlock(b);
      b.w = b.el.offsetWidth;
      G.target = null;
      setTarget(b);
    } else {
      b.alive = false;
      SFX.smash();
      flashAt(b.x + b.w / 2, b.y + b.h / 2);
      shatter(b, b.kind === 'boss' ? 26 : 14);
      b.el.remove();
      if (b.kind === 'boss') banner('👾 ボス げきは！', true);
      G.target = null;
      setTarget(currentTarget());
      shake();
    }
    updateHud();
  }

  function blockPass(b) {
    b.alive = false;
    var dmg = b.kind === 'boss' ? 2 : 1;
    G.hearts = Math.max(0, G.hearts - dmg);
    var rest = b.spec.words.slice(b.wi);
    G.processed += rest.length;
    rest.forEach(function (w) { markWeak(w); G.missedWords.push(w); });
    setCombo(0);
    SFX.crash();
    sayEn(b.word.en);
    learn('💥 ' + b.word.en + ' ＝ ' + jaShort(b.word) + '（' + (G.mode === 'en' ? b.word.en : b.word.yomi[0]) + '）', true);
    shatter(b, 10);
    b.el.remove();
    baseEl.classList.remove('hurt'); void baseEl.offsetWidth; baseEl.classList.add('hurt');
    shake();
    if (G.target === b) { G.target = null; setTarget(null); }
  }

  /* ---------- えんしゅつ ---------- */
  function fireBolt(b) {
    var x0 = G.baseX - 6, y0 = G.h / 2 - 4;
    var x1 = b.x - 10, y1 = b.y + b.h / 2 - 4;
    var bolt = document.createElement('div');
    bolt.className = 'bolt';
    bolt.style.setProperty('--x0', x0 + 'px'); bolt.style.setProperty('--y0', y0 + 'px');
    bolt.style.setProperty('--x1', x1 + 'px'); bolt.style.setProperty('--y1', y1 + 'px');
    bolt.style.setProperty('--r', Math.atan2(y1 - y0, x1 - x0) + 'rad');
    bolt.style.setProperty('--c', b.el.style.getPropertyValue('--c') || '#F2B544');
    fieldEl.appendChild(bolt);
    setTimeout(function () { bolt.remove(); }, 150);
    baseEl.classList.remove('recoil'); void baseEl.offsetWidth; baseEl.classList.add('recoil');
    b.el.classList.remove('hit'); void b.el.offsetWidth; b.el.classList.add('hit');
  }
  var SHARD_COLORS = { normal: ['#8a8fb0', '#5d6288', '#c9cce0'], gold: ['#ffe08a', '#e3a93f', '#fff3c4'], boss: ['#c0607a', '#8e3b5d', '#ffd1dc'] };
  function shatter(b, n) {
    var cols = SHARD_COLORS[b.kind] || SHARD_COLORS.normal;
    for (var i = 0; i < n; i++) {
      if (G.parts.length > 90) break;
      var el = document.createElement('div');
      el.className = 'shard';
      var s = 8 + Math.random() * (b.kind === 'boss' ? 22 : 15);
      el.style.width = s + 'px'; el.style.height = s + 'px';
      el.style.background = cols[i % cols.length];
      var pts = [];
      for (var j = 0; j < 3 + rand(2); j++) pts.push(rand(100) + '% ' + rand(100) + '%');
      el.style.clipPath = 'polygon(' + pts.join(',') + ')';
      fieldEl.appendChild(el);
      G.parts.push({
        el: el, x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h,
        vx: -80 + Math.random() * 380, vy: -360 + Math.random() * 260, r: rand(360), vr: -400 + Math.random() * 800,
        t: 0, life: 0.7 + Math.random() * 0.5
      });
    }
  }
  function flashAt(x, y) {
    var f = document.createElement('div');
    f.className = 'flash';
    f.style.left = (x - 10) + 'px'; f.style.top = (y - 10) + 'px';
    fieldEl.appendChild(f);
    setTimeout(function () { f.remove(); }, 400);
  }
  function floaty(b, text) {
    var f = document.createElement('div');
    f.className = 'floaty';
    f.textContent = text;
    f.style.left = (b.x + b.w / 2 - 20) + 'px'; f.style.top = Math.max(0, b.y - 10) + 'px';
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
    var lv = Math.min(4, 1 + Math.floor(G.processed / 5));
    if (lv !== G.level) { G.level = lv; if (lv > 1) banner('レベル ' + lv + '！', true); }
    var sig = [G.hearts, G.processed, G.combo, G.score].join(',');
    if (sig === G.hudSig) return;
    G.hudSig = sig;
    var h = '';
    for (var i = 0; i < 3; i++) h += i < G.hearts ? '❤️' : '🤍';
    $('g-hearts').textContent = h;
    $('g-left').textContent = 'のこり ' + (G.total - G.processed);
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
    var bestKey = g.mode + '-' + g.speedKey;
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
        actions: [
          { text: 'もういちど', cls: 'btn terra', fn: function () { replayGame(g); } },
          g.missedWords.length ? { text: '🃏 カードで おぼえる', cls: 'btn navy', fn: function () { startCards(uniqueWords(g.missedWords), 'とおした たんご', null); } } : null,
          { text: 'せっていを かえる', cls: 'linkish', fn: function () { show(g.weakMode ? 'weak' : 'gsetup'); } }
        ]
      });
    }, cleared ? 700 : 900);
  }
  function uniqueWords(list) {
    var seen = {};
    return list.filter(function (w) { if (seen[w.id]) return false; seen[w.id] = 1; return true; });
  }
  function replayGame(g) {
    if (g.weakMode) startWeakGame();
    else startGame({ pool: poolFor(g.catKey), label: g.label, mode: g.mode, hint: g.hint ? 'on' : 'off', speed: g.speedKey, catKey: g.catKey });
  }
  function startGameFromPrefs() {
    var p = save.prefs;
    var pool = poolFor(p.cat);
    if (pool.length < 3) { p.cat = 'all'; pool = WORDS; }
    persist();
    startGame({ pool: pool, label: catLabel(p.cat), mode: p.mode, hint: p.hint, speed: p.speed, catKey: p.cat });
  }

  /* =================================================================
   *  9. けっか
   * ================================================================= */
  function showResult(r) {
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
  var PART_MAX = 16;
  function deckParts(c) {
    var n = Math.ceil(c.words.length / PART_MAX), size = Math.ceil(c.words.length / n), parts = [];
    for (var i = 0; i < n; i++) parts.push(c.words.slice(i * size, (i + 1) * size));
    return parts;
  }
  var CIRCLED = '①②③④⑤⑥⑦⑧⑨';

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
    box.appendChild(deckCard('📕', 'にがて たんご', weak.length ? 'まちがえた たんご ' + weak.length + 'こ' : 'まだ ないよ', [
      weak.length ? { label: 'れんしゅう（' + Math.min(20, weak.length) + 'まい）', fn: function () { startCards(weak.slice(0, 20), 'にがて たんご', null); } } : null
    ], true));
    box.appendChild(deckCard('🎲', 'おぼえていない たんご', 'ランダムに 15まい（のこり ' + notYet.length + '）', [
      notYet.length ? { label: 'れんしゅう', fn: function () { startCards(shuffle(notYet).slice(0, 15), 'おぼえていない たんご', null); } } : null
    ], true));

    CATS.forEach(function (c) {
      var parts = deckParts(c), off = 0;
      var known = c.words.filter(function (w) { return save.known[w.id]; }).length;
      var btns = parts.map(function (ws, i) {
        var from = off + 1; off += ws.length;
        var id = 'c' + c.id + '-' + i;
        return {
          label: parts.length > 1 ? CIRCLED.charAt(i) + ' ' + from + '〜' + off : 'ぜんぶ（' + ws.length + 'まい）',
          done: ws.every(function (w) { return save.known[w.id]; }),
          fn: function () { startCards(ws, c.name + (parts.length > 1 ? ' ' + CIRCLED.charAt(i) : ''), id); }
        };
      });
      box.appendChild(deckCard(c.icon, c.name, '🏅 ' + known + ' / ' + c.words.length, btns, false, known / c.words.length));
    });
  }
  function deckCard(icon, name, count, btns, special, ratio) {
    var d = document.createElement('div');
    d.className = 'deck' + (special ? ' special' : '');
    d.innerHTML = '<div class="top"><span class="ic"></span><span class="nm"></span></div><div class="ct"></div>' +
      (ratio != null ? '<div class="bar"><i></i></div>' : '') + '<div class="parts"></div>';
    d.querySelector('.ic').textContent = icon;
    d.querySelector('.nm').textContent = name;
    d.querySelector('.ct').textContent = count;
    if (ratio != null) d.querySelector('.bar i').style.width = (ratio * 100) + '%';
    var parts = d.querySelector('.parts');
    btns.forEach(function (b) {
      if (!b) return;
      var e = document.createElement('button');
      e.type = 'button';
      e.className = 'part' + (b.done ? ' done' : '');
      e.textContent = b.label;
      e.addEventListener('click', b.fn);
      parts.appendChild(e);
    });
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
      actions: [
        { text: 'もういちど', cls: 'btn terra', fn: function () { startCards(c.words, c.label, c.deckId); } },
        { text: '☄️ ゲームで ちょうせん', cls: 'btn navy', fn: function () {
          startGame({ pool: c.words, label: c.label, mode: save.prefs.mode, hint: missed.length ? 'on' : save.prefs.hint, speed: missed.length ? 'slow' : save.prefs.speed, catKey: save.prefs.cat });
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
  function weakPool(mode, keys) {
    var scored = WORDS.map(function (w) {
      var s = mainKeys(w, mode), n = 0;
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
    var pool = wk.length ? weakPool(p.mode, wk.map(function (x) { return x.k; })) : [];
    var sample = $('weak-sample');
    sample.innerHTML = '';
    if (pool.length) {
      sample.innerHTML = 'たとえば：';
      pool.slice(0, 6).forEach(function (w, i) {
        var s = document.createElement('span');
        s.innerHTML = (i ? '、' : '') + '<b class="en"></b>（<span></span>）';
        s.querySelector('b').textContent = w.en;
        s.lastElementChild.textContent = p.mode === 'en' ? jaShort(w) : w.yomi[0];
        sample.appendChild(s);
      });
    }
    Array.prototype.forEach.call($('w-mode').children, function (b) { b.classList.toggle('on', b.dataset.mode === p.mode); });
    $('weak-start').disabled = !pool.length;
    $('weak-words').disabled = !weakWordList().length;
  }
  function startWeakGame() {
    var wk = weakKeys();
    if (!wk.length) return;
    var pool = weakPool(save.prefs.mode, wk.map(function (x) { return x.k; }));
    if (!pool.length) return;
    startGame({ pool: pool, label: '🎯 にがてキー', mode: save.prefs.mode, hint: 'on', speed: 'slow', weakMode: true });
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
      countdown(function () { if (G) { G.running = true; G.last = performance.now(); requestAnimationFrame(gameTick); } });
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
      else if (act === 'title' || act === 'gsetup' || act === 'cards' || act === 'weak') show(act);
      else if (act === 'game-start') startGameFromPrefs();
      else if (act === 'quit-game') quitGame();
      else if (act === 'quit-card') quitCards();
      else if (act === 'weak-start') startWeakGame();
      else if (act === 'weak-words') { var ww = weakWordList(); if (ww.length) startCards(ww.slice(0, 20), 'にがて たんご', null); }
      return;
    }
    var p = save.prefs, t;
    if ((t = e.target.closest('[data-cat]'))) { p.cat = t.dataset.cat; persist(); renderGameSetup(); }
    else if ((t = e.target.closest('[data-mode]'))) { p.mode = t.dataset.mode; persist(); if (current === 'weak') renderWeak(); else renderGameSetup(); }
    else if ((t = e.target.closest('[data-hint]'))) { p.hint = t.dataset.hint; persist(); renderGameSetup(); }
    else if ((t = e.target.closest('[data-speed]'))) { p.speed = t.dataset.speed; persist(); renderGameSetup(); }
    else if ((t = e.target.closest('[data-dir]'))) { p.dir = t.dataset.dir; persist(); renderCards(); }
    else if ((t = e.target.closest('[data-order]'))) { p.order = t.dataset.order; persist(); renderCards(); }
  });

  // テスト用（ブラウザの コンソールから よびだせる）
  window.__ETN = { tokenize: tokenize, makeAnswer: makeAnswer, WORDS: WORDS, CATS: CATS, Task: Task };

  if (window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
    $('touch-notice').hidden = false;
  }
  show('title');
})();
