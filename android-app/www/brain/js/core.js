/* ============================================================
   core.js — 마음On 두뇌 튼튼 놀이 공통 엔진 (세션·효과음·음성·게임 셸)
   ============================================================ */
(function () {
  'use strict';

  var CONTENTS = window.BRAIN_CONTENTS || [];
  var byId = {};
  CONTENTS.forEach(function (c) { byId[c.id] = c; });

  var SECTION_INFO = {
    special: { label: '스페셜 게임', color: '#b45309', emoji: '⭐' },
    brain:   { label: '뇌운동', color: '#c9471f', emoji: '🧠' },
    body:    { label: '몸운동', color: '#c2507c', emoji: '💪' },
    healing: { label: '힐링', color: '#80350e', emoji: '🌿' },
    play:    { label: '플레이', color: '#1e9ccb', emoji: '🎮' }
  };
  var CAT_COLOR = {
    '스페셜': '#b45309',
    '전두엽': '#DE3F18', '두정엽': '#2E9BC6', '측두엽': '#EE8A12', '후두엽': '#4CA94C',
    '인지복합형': '#E9578E', '신체기능형': '#9366BC'
  };
  var CAT_EMOJI = {
    '스페셜': '⭐',
    '전두엽': '🧠', '두정엽': '📐', '측두엽': '💬', '후두엽': '👁️',
    '인지복합형': '🤹', '신체기능형': '🏃'
  };

  function colorOf(c) {
    if (!c) return '#c9471f';
    if (CAT_COLOR[c.cat]) return CAT_COLOR[c.cat];
    return (SECTION_INFO[c.sec] || { color: '#c9471f' }).color;
  }

  /* ---------------- 유틸리티 ---------------- */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function stripTags(html) { var d = document.createElement('div'); d.innerHTML = html || ''; return (d.textContent || '').trim(); }
  function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function sample(arr, n) { return shuffle(arr).slice(0, n); }
  function uniqueNumbers(answer, count, min, max) {
    var set = [answer], guard = 0;
    var lo = min == null ? Math.max(0, answer - 10) : min;
    var hi = max == null ? answer + 10 : max;
    while (set.length < count && guard++ < 200) {
      var v = randInt(lo, hi);
      if (set.indexOf(v) === -1) set.push(v);
    }
    return shuffle(set);
  }

  /* ---------------- 소리 ---------------- */
  var audioReady = false;
  function ensureAudio() { audioReady = true; }
  function sfx(kind) {
    try {
      var A = window.MaeumAudio;
      if (A && A.tone) {
        if (kind === 'good') { A.tone(660, 110, 'sine', 0.22); setTimeout(function () { A.tone(880, 170, 'sine', 0.22); }, 100); }
        else if (kind === 'bad') { A.tone(190, 220, 'sawtooth', 0.16); }
        else if (kind === 'tap') { A.tone(520, 55, 'square', 0.08); }
        else if (kind === 'pop') { A.tone(880, 70, 'triangle', 0.16); setTimeout(function () { A.tone(1200, 70, 'triangle', 0.12); }, 55); }
        else if (kind === 'win') { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { A.tone(f, 180, 'sine', 0.22); }, i * 130); }); }
        else if (kind === 'tick') { A.tone(440, 60, 'sine', 0.12); }
        else if (kind === 'whistle') { A.tone(1500, 320, 'sine', 0.18); setTimeout(function () { A.tone(1800, 260, 'sine', 0.16); }, 80); }
        return;
      }
    } catch (e) {}
    // MaeumAudio가 없을 때의 자체 폴백
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!window.__brainToneCtx) window.__brainToneCtx = new AC();
      var ctx = window.__brainToneCtx;
      if (ctx.state === 'suspended') ctx.resume();
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      var now = ctx.currentTime;
      var map = { good: [660, 0.16], bad: [190, 0.22], tap: [520, 0.05], pop: [900, 0.07], win: [880, 0.3], tick: [440, 0.05], whistle: [1500, 0.3] };
      var m = map[kind] || map.tap;
      osc.frequency.value = m[0]; osc.type = kind === 'bad' ? 'sawtooth' : 'sine';
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.2, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + m[1]);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now); osc.stop(now + m[1] + 0.03);
    } catch (e) {}
  }

  /* ---------------- 음성 안내 ---------------- */
  var TTS_KEY = 'maeum_brain_tts_v1';
  var ttsOn = true;
  try { var saved = localStorage.getItem(TTS_KEY); if (saved === '0') ttsOn = false; } catch (e) {}

  function speak(text) {
    if (!ttsOn || !text) return;
    var clean = stripTags(String(text));
    if (!clean) return;
    try {
      /* v4.0: 모든 음성은 단일 TTS 직렬 큐로 순서대로 (겹침·중복 방지) */
      if (window.TTSQueue && window.TTSQueue.speak) { window.TTSQueue.speak(clean, { rate: 0.92 }); return; }
      if (window.MaeumAudio && window.MaeumAudio.speak) {
        window.MaeumAudio.speak(clean, { rate: 0.92, interrupt: true });
        return;
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(clean);
        u.lang = 'ko-KR'; u.rate = 0.92;
        window.speechSynthesis.speak(u);
      }
    } catch (e) {}
  }
  function stopSpeak() {
    try {
      if (window.TTSQueue && window.TTSQueue.cancel) { window.TTSQueue.cancel(); return; }
      if (window.MaeumAudio && window.MaeumAudio.stop) { window.MaeumAudio.stop(); return; }
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch (e) {}
  }
  function setTTS(on) {
    ttsOn = !!on;
    try { localStorage.setItem(TTS_KEY, ttsOn ? '1' : '0'); } catch (e) {}
    if (!ttsOn) stopSpeak();
    var b1 = $('ttsToggle'), b2 = $('gTtsBtn');
    if (b1) { b1.classList.toggle('on', ttsOn); b1.innerHTML = ttsOn ? '🔊 음성 안내 켜짐' : '🔇 음성 안내 꺼짐'; }
    if (b2) { b2.classList.toggle('on', ttsOn); b2.textContent = ttsOn ? '🔊' : '🔇'; }
    toast(ttsOn ? '음성 안내를 켰습니다.' : '음성 안내를 껐습니다.');
  }
  function toggleTTS() { setTTS(!ttsOn); }

  /* ---------------- 토스트 ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  /* ---------------- 세션(타이머 정리) ---------------- */
  function Session() {
    this.alive = true;
    this._timeouts = [];
    this._intervals = [];
    this._rafs = [];
    this._listeners = [];
    this._onDestroy = [];
  }
  Session.prototype.onDestroy = function (fn) { this._onDestroy.push(fn); };
  Session.prototype.setTimeout = function (fn, ms) {
    var self = this;
    var id = setTimeout(function () { if (self.alive) fn(); }, ms);
    this._timeouts.push(id);
    return id;
  };
  Session.prototype.clearTimeout = function (id) { clearTimeout(id); };
  Session.prototype.setInterval = function (fn, ms) {
    var self = this;
    var id = setInterval(function () { if (self.alive) fn(); }, ms);
    this._intervals.push(id);
    return id;
  };
  Session.prototype.clearInterval = function (id) { clearInterval(id); };
  Session.prototype.raf = function (fn) {
    var self = this;
    var id = requestAnimationFrame(function step(ts) { if (!self.alive) return; fn(ts); id = requestAnimationFrame(step); });
    this._rafs.push(id);
    return id;
  };
  Session.prototype.on = function (target, ev, fn, opts) {
    target.addEventListener(ev, fn, opts);
    this._listeners.push([target, ev, fn, opts]);
  };
  Session.prototype.destroy = function () {
    this.alive = false;
    this._timeouts.forEach(clearTimeout);
    this._intervals.forEach(clearInterval);
    this._rafs.forEach(cancelAnimationFrame);
    this._listeners.forEach(function (l) { try { l[0].removeEventListener(l[1], l[2], l[3]); } catch (e) {} });
    this._onDestroy.forEach(function (fn) { try { fn(); } catch (e) {} });
    this._timeouts = []; this._intervals = []; this._rafs = []; this._listeners = []; this._onDestroy = [];
  };

  /* ---------------- 게임 셸 상태 ---------------- */
  var state = {
    id: null, content: null, opts: {}, session: null, running: false, introShown: false, mode: null
  };

  var ui = {
    setScore: function (html) { var e = $('gScore'); if (e) e.innerHTML = html == null ? '' : html; },
    setInfo: function (html) { var e = $('gInfo'); if (e) e.innerHTML = html == null ? '' : html; },
    setTime: function (text) { var e = $('gTime'); if (e) { e.textContent = text == null ? '' : text; e.classList.remove('warn'); } },
    say: function (text) { speak(text); },
    stopSay: stopSpeak,
    sfx: sfx,
    toast: toast,
    startTimer: function (seconds, onEnd, opts) {
      opts = opts || {};
      var s = state.session;
      var remain = seconds;
      var stopped = false;
      var timeEl = $('gTime');
      var fmt = opts.format || function (r) {
        var total = Math.max(0, Math.ceil(r));
        var m = Math.floor(total / 60), sec = total % 60;
        return m > 0 ? (m + ':' + String(sec).padStart(2, '0')) : (total + '초');
      };
      function render() {
        if (!timeEl) return;
        timeEl.textContent = fmt(remain);
        timeEl.classList.toggle('warn', remain <= (opts.warnAt == null ? 10 : opts.warnAt) && remain > 0);
      }
      render();
      var iv = s.setInterval(function () {
        if (stopped) return;
        remain -= 0.1;
        if (remain <= 0) {
          remain = 0; render(); stopped = true; s.clearInterval(iv);
          if (onEnd) onEnd();
        } else {
          render();
          if (opts.tick && Math.abs(remain - Math.round(remain)) < 0.05 && remain <= 5 && remain > 0) sfx('tick');
        }
      }, 100);
      return {
        get remain() { return remain; },
        add: function (dt) { remain = Math.max(0, remain + dt); render(); },
        set: function (v) { remain = v; render(); },
        stop: function () { stopped = true; s.clearInterval(iv); }
      };
    },
    finish: function (res) {
      res = res || {};
      finishGame(res);
    },
    flash: function (text, ok) {
      var body = $('gameBody');
      if (!body) return;
      var old = body.querySelector('.q-correct-flash, .q-wrong-flash');
      if (old) old.remove();
      var f = el('div', ok ? 'q-correct-flash' : 'q-wrong-flash', esc(text));
      body.appendChild(f);
      setTimeout(function () { if (f.parentNode) f.remove(); }, 900);
    }
  };

  /* ---------------- 게임 열기 / 시작 / 종료 ---------------- */
  function badgeOf(c) {
    if (!c) return '';
    if (c.special) return c.badge || '⭐ 스페셜 게임';
    if (c.sec === 'brain' || c.sec === 'body') return (CAT_EMOJI[c.cat] || '') + ' ' + c.cat;
    return (SECTION_INFO[c.sec] || { emoji: '' }).emoji + ' ' + (SECTION_INFO[c.sec] || { label: '' }).label;
  }

  function openGame(id, opts) {
    var content = byId[id];
    if (!content) { toast('콘텐츠를 찾을 수 없습니다: ' + id); return; }
    var layer = $('gameLayer');
    var body = $('gameBody');
    var prevScroll = 0;
    if (state.session) { state.session.destroy(); state.session = null; }
    body.innerHTML = '';
    $('resultOverlay').classList.add('hidden');
    $('introOverlay').classList.add('hidden');

    state.id = id; state.content = content; state.opts = opts || {}; state.running = false; state.mode = null;
    state.listScroll = (document.getElementById('listView') || {}).scrollTop || 0;

    layer.classList.remove('hidden');
    $('gTitle').textContent = content.name;
    $('gBadge').textContent = badgeOf(content);
    $('gBadge').style.background = colorOf(content);
    ui.setScore('');
    ui.setInfo('');
    ui.setTime('');

    // ⭐ 스페셜 게임: 상단에 [🏬 노력한 포인트로 백화점 가기] 버튼 + 보유 포인트 배지 항상 표시
    var shopBtn = $('gShopBtn'), ptsBadge = $('gPointsBadge');
    var isSpecial = content.sec === 'special';
    if (shopBtn) shopBtn.classList.toggle('hidden', !isSpecial);
    if (ptsBadge) ptsBadge.classList.toggle('hidden', !isSpecial);
    if (isSpecial && window.MaeumShop) window.MaeumShop.refreshHud();

    // v2.7 법적 적용 버전: 스페셜 게임 상단에 '게임 코인 = 재미·기록용 점수 (상품 교환·할인 불가)' 표시
    var edNotice = $('gEditionNotice');
    if (edNotice) {
      var safeOn = (window.MAEUM_SAFE === true || window.MAEUM_EDITION === 'safe');
      var showEd = safeOn && isSpecial;
      edNotice.classList.toggle('hidden', !showEd);
      if (showEd) edNotice.textContent = '🪙 게임 코인 · 재미·기록용 점수 (상품 교환·할인 불가)';
    }

    // 소개 오버레이 채우기
    var ov = $('introOverlay');
    $('introTitle').textContent = content.name;
    var badge = $('introBadge');
    badge.textContent = badgeOf(content) + (state.opts.measure ? ' · 📊 건강나이 측정' : '');
    badge.style.background = colorOf(content);
    var meta = [];
    if (content.players) meta.push('<span class="cc-chip">👥 ' + esc(content.players) + '</span>');
    (content.cgs || []).forEach(function (g, i) {
      meta.push('<span class="cc-chip ' + (i === 0 ? 'main' : '') + '" style="--ac:' + colorOf(content) + '">' + esc(g) + '</span>');
    });
    meta.push('<span class="cc-chip">No.' + content.no + '</span>');
    // v3.3: 카메라 AR 게임 콘텐츠 — 소개 화면에 카메라 안내 + [📷 카메라로 측정] / [👆 화면 터치로 하기] 버튼
    var camInfo = (window.CameraPose && window.CameraPose.gradeOf) ? window.CameraPose.gradeOf(content.id) : null;
    state.camInfo = camInfo;
    if (camInfo) {
      meta.push('<span class="cc-chip cam-chip ' + camInfo.grade + '">📷 카메라 AR 게임</span>');
    }
    $('introMeta').innerHTML = meta.join('');
    var howHtml = (content.how || []).map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('');
    if (camInfo) {
      howHtml += '<li><b>🎮📷 카메라 AR 게임</b>: 카메라 화면 위에 뜨는 <b>손바닥·발자국·화살표·과녁존</b> 가이드를 따라 몸을 움직이면 카메라가 동작을 자동으로 세어 줍니다. ' +
        '성공할 때마다 초록 테두리 반짝임·점수 팝업·칭찬 음성이 나옵니다. 카메라가 없으면 [👆 화면 터치로 하기]로 그대로 이용할 수 있습니다.</li>' +
        '<li><b>📺 TV에 크게 보기</b>: 카메라 화면 위 <b>[📺 HDMI 연결 안내] · [📡 무선 미러링] · [📱 폰으로 보기(QR)]</b> 버튼으로 TV나 스마트폰을 보조 모니터로 연결해 더 크게 보실 수 있어요.</li>';
    }
    $('introHow').innerHTML = howHtml;
    var introCamBtn = $('introCamBtn'), introStartBtn = $('introStartBtn');
    if (camInfo) {
      if (introCamBtn) { introCamBtn.classList.remove('hidden'); introCamBtn.innerHTML = '📷 카메라로 측정'; }
      if (introStartBtn) introStartBtn.innerHTML = '👆 화면 터치로 하기';
    } else {
      if (introCamBtn) introCamBtn.classList.add('hidden');
      if (introStartBtn) introStartBtn.innerHTML = '▶ 시작하기';
    }
    // v2.7: 실제 화투패 그림(CC BY-SA 4.0) 출처 표기 — 고스톱·섯다 소개 모달
    var creditEl = $('introCredit');
    if (creditEl) {
      var showCredit = (content.id === 'sp01' || content.id === 'sp02');
      creditEl.classList.toggle('hidden', !showCredit);
      if (showCredit) {
        creditEl.innerHTML = '🀄 ' + esc((window.HWATU_ART && window.HWATU_ART.attributionText) || '화투패 그림: Louie Mantia, Jr. · Marcus Richert · Spenĉjo — Wikimedia Commons Category:SVG Hwatu — CC BY-SA 4.0') +
          ' · <span class="ic-url">commons.wikimedia.org/wiki/Category:SVG_Hwatu</span>';
      }
    }
    var shots = $('introShots');
    var ts = content.thumbs || [];
    if (content.camArt && window.CameraCards && window.CameraCards.art) {
      /* v4.3: 카메라 운동 5종 — 커스텀 SVG 일러스트를 소개 화면 그림으로 */
      shots.className = 'intro-shots one camart';
      shots.innerHTML = '<div class="ccv43-art ccv43-art-big">' + window.CameraCards.art(content.camArt) + '</div>';
    } else if (content.special && window.SPECIAL_PREVIEW && window.SPECIAL_PREVIEW[content.id]) {
      shots.className = 'intro-shots one special';
      shots.innerHTML = window.SPECIAL_PREVIEW[content.id].intro();
    } else {
      shots.className = 'intro-shots' + (ts.length === 1 ? ' one' : '');
      shots.innerHTML = ts.map(function (t) { return '<img src="assets/thumbs/' + esc(t) + '" alt="' + esc(content.name) + ' 매뉴얼 그림" />'; }).join('');
      // 그림을 못 불러오면 영역을 줄여 글자가 보이게
      shots.querySelectorAll('img').forEach(function (img) {
        img.onerror = function () { img.style.display = 'none'; };
      });
    }
    ov.classList.remove('hidden');
    state.introShown = true;
    if (state.opts.measure) ui.setInfo('📊 건강나이 측정 모드');
    /* v4.3: 카메라 운동 카드 [▶ 시작하기] → 소개 화면을 건너뛰고 바로 카메라 측정 시작 */
    if (state.opts && state.opts.autoStart && camInfo && (state.opts.autoStart === 'camera' || state.opts.autoStart === 'touch')) {
      startCurrentGame(state.opts.autoStart);
    }
  }

  function startCurrentGame(mode) {
    var content = state.content;
    if (!content) return;
    var camOk = !!(window.CameraPose && window.CameraPose.gradeOf && window.CameraPose.gradeOf(content.id));
    if (camOk && (mode === 'camera' || mode === 'touch')) state.mode = mode;
    else if (!state.mode) state.mode = 'touch';
    var useMode = camOk ? state.mode : 'touch';
    state.opts = Object.assign({}, state.opts || {}, { mode: useMode });
    var gCamBtn = $('gCamBtn');
    if (gCamBtn) {
      if (camOk) {
        gCamBtn.classList.remove('hidden');
        gCamBtn.innerHTML = state.mode === 'camera' ? '👆 화면 터치로 하기' : '📷 카메라로 측정';
      } else {
        gCamBtn.classList.add('hidden');
      }
    }
    $('introOverlay').classList.add('hidden');
    $('resultOverlay').classList.add('hidden');
    if (state.session) state.session.destroy();
    var body = $('gameBody');
    body.innerHTML = '';
    ui.setScore('');
    ui.setInfo(state.opts.measure ? '📊 건강나이 측정 모드' : (content.players || ''));
    ui.setTime('');
    var session = new Session();
    state.session = session;
    state.running = true;
    ensureAudio();
    try {
      if (typeof window.startEngine === 'function') {
        window.startEngine(content.id, body, ui, session, state.opts);
      } else {
        body.innerHTML = '<div class="quiz-wrap"><div class="quiz-question"><div class="q-big">게임 엔진을 불러오지 못했습니다.</div></div></div>';
      }
    } catch (err) {
      console.error('game start error', err);
      body.innerHTML = '<div class="quiz-wrap"><div class="quiz-question"><div class="q-mid">게임을 시작하는 중 문제가 생겼습니다.<br>목록으로 돌아가 다시 눌러 주세요.</div></div></div>';
    }
  }

  function awardAifitParticipation(content) {
    if (!content || content.sec === 'special') return 0;
    try {
      var MP = window.MaeumPoints;
      if (MP) {
        if (!MP.claimDailySlot('aifit_' + content.id)) return 0;
        if (window.MaeumShop && window.MaeumShop.addPoints) {
          window.MaeumShop.addPoints(200, '아이핏 9988 참여 완료: ' + content.name);
        } else {
          MP.addParticipation(MP.AWARD_AIFIT || 200, '아이핏 9988 참여 완료: ' + content.name);
        }
        return 200;
      }
      if (window.MaeumShop && window.MaeumShop.addPoints) {
        window.MaeumShop.addPoints(200, '아이핏 9988 참여 완료: ' + content.name);
        return 200;
      }
    } catch (e) {}
    return 0;
  }

  function finishGame(res) {
    res = res || {};
    if (state.session) { state.session.destroy(); state.session = null; }
    state.running = false;
    stopSpeak();
    $('resultOverlay').classList.remove('hidden');
    $('resultIcon').textContent = res.icon || (res.score >= 0 ? '🎉' : '👏');
    $('resultTitle').textContent = res.title || '참 잘했어요!';
    $('resultScore').innerHTML = res.scoreText != null ? res.scoreText : (res.score != null ? (res.score + '점') : '');
    var msg = res.msg || '';
    if (state.opts.measure) msg = (msg ? msg + ' · ' : '') + '건강나이 측정 기록이 저장되었습니다.';
    // v2.7: 아이핏 9988 핸디형(뇌운동·몸운동·힐링·플레이) 1회 참여 완료 시 참여 누적 포인트 +200P (콘텐츠별 하루 1회)
    var earned = awardAifitParticipation(state.content);
    if (earned > 0) msg = (msg ? msg + ' · ' : '') + '🌱 아이핏 9988 참여 보상 +' + earned + 'P 적립!';
    if ((window.MAEUM_SAFE === true || window.MAEUM_EDITION === 'safe') && state.content && state.content.sec === 'special') {
      msg = (msg ? msg + ' · ' : '') + '🪙 게임 코인은 재미·기록용 점수입니다 (상품 교환·할인 불가).';
    }
    if (state.content && (state.content.id === 'sp01' || state.content.id === 'sp02')) {
      msg = (msg ? msg + ' · ' : '') + '🀄 화투패 그림: Louie Mantia, Jr. · Marcus Richert · Spenĉjo — Wikimedia Commons Category:SVG Hwatu — CC BY-SA 4.0';
    }
    $('resultMsg').textContent = msg;
    if (res.speak !== false) speak((res.title || '참 잘했어요') + (res.score != null ? ', ' + res.score + '점' : ''));
    sfx('win');
  }

  function retryCurrentGame() {
    $('resultOverlay').classList.add('hidden');
    startCurrentGame();
  }

  function closeGame() {
    stopSpeak();
    if (state.session) { state.session.destroy(); state.session = null; }
    state.running = false;
    state.mode = null;
    var gCamBtn = $('gCamBtn');
    if (gCamBtn) gCamBtn.classList.add('hidden');
    $('introOverlay').classList.add('hidden');
    $('resultOverlay').classList.add('hidden');
    $('gameBody').innerHTML = '';
    $('gameLayer').classList.add('hidden');
    ui.setScore(''); ui.setInfo(''); ui.setTime('');
    state.id = null; state.content = null;
    var lv = $('listView');
    if (lv && state.listScroll) lv.scrollTop = state.listScroll;
  }

  function goHome() {
    stopSpeak();
    if (state.session) state.session.destroy();
    location.href = '../index.html';
  }

  function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen || function () {}).call(document.documentElement);
      } else {
        (document.exitFullscreen || document.webkitExitFullscreen || function () {}).call(document);
      }
    } catch (e) {}
  }

  // 전역 노출
  window.BRAIN_APP = {
    CONTENTS: CONTENTS, byId: byId, SECTION_INFO: SECTION_INFO, CAT_COLOR: CAT_COLOR, CAT_EMOJI: CAT_EMOJI,
    colorOf: colorOf, $: $, el: el, esc: esc, stripTags: stripTags,
    randInt: randInt, pick: pick, shuffle: shuffle, sample: sample, uniqueNumbers: uniqueNumbers,
    sfx: sfx, speak: speak, stopSpeak: stopSpeak, toast: toast,
    isTTSOn: function () { return ttsOn; }
  };

  window.Session = Session;
  window.ui = ui;
  window.openGame = openGame;
  window.startCurrentGame = startCurrentGame;
  window.retryCurrentGame = retryCurrentGame;
  window.closeGame = closeGame;
  window.goHome = goHome;
  window.toggleTTS = toggleTTS;
  window.setTTS = setTTS;
  window.toggleFullscreen = toggleFullscreen;
  window.getCurrentGame = function () { return { id: state.id, content: state.content, opts: state.opts, session: state.session, running: state.running, mode: state.mode }; };
  // v3.2: 게임 화면 상단 [📷 카메라로 측정] ↔ [👆 화면 터치로 하기] 전환
  window.toggleCameraMode = function () {
    var content = state.content;
    if (!content) return;
    if (!(window.CameraPose && window.CameraPose.gradeOf && window.CameraPose.gradeOf(content.id))) return;
    var next = state.mode === 'camera' ? 'touch' : 'camera';
    startCurrentGame(next);
  };
  window.switchCameraToTouch = function () { startCurrentGame('touch'); };
  window.switchTouchToCamera = function () { startCurrentGame('camera'); };
})();
