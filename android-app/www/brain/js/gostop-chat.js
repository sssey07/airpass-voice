/* ============================================================
   gostop-chat.js — 마음On v2.9 대화 패널 · 말풍선 토스트 · TTS · 음성 대화
   - 시니어 원터치 간편 인사 6종 + 직접 입력 전송
   - 메시지가 오면 화면 상단에 큰 말풍선 토스트 + TTS(또는 효과음)
   - 🎤 실시간 음성 대화: WebRTC Audio(PeerJS MediaStream) ON/OFF
     · 마이크 권한 안내 · 받아 듣기(상대가 걸면 자동 수신) · 켜면 내 목소리 전송
   ============================================================ */
(function () {
  'use strict';

  var QUICK = ['잘 치시네! 👏', '한 판 더! 🎴', '잠깐만요~ ✋', '고! 🔥', '스톱! 🛑', '감사합니다 😊'];

  /* v4.0 프로: 고스톱 QR 컨트롤러(휴대폰) 전용 — 자유 입력·음성 대화 없이 원탭 추천 문장만!
     화면(패)을 가리지 않는 하단 슬라이드형 「💬 간편 한마디」 */
  var QUICK_SENIOR = [
    '좋은거 들고 있나봐요?',
    '못드셔도 고지요!',
    '저는 급한일이생겨서 빠져야 겟습니다.',
    '고!',
    '스톱!',
    '한 판 더 하실래요?',
    '잘 치시네요!',
    '잠깐만요~',
    '운이 좋으시네요!',
    '감사합니다!',
    '조심히 들어가세요!',
    '다음에 또 해요!'
  ];

  function stripEmoji(t) {
    return String(t == null ? '' : t).replace(/[\uD800-\uDFFF\u2600-\u27BF\uFE0F]/g, '').replace(/\s+/g, ' ').trim();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------- 음성 안내(TTS) ---------- */
  function talkEnabled() {
    try {
      if (window.BRAIN_APP && typeof window.BRAIN_APP.isTTSOn === 'function') return window.BRAIN_APP.isTTSOn();
      var v = localStorage.getItem('maeum_gc_tts');
      return v !== '0';
    } catch (e) { return true; }
  }
  function speak(text) {
    if (!talkEnabled()) return;
    var t = stripEmoji(text);
    if (!t) return;
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(t);
        u.lang = 'ko-KR';
        u.rate = 0.95;
        u.pitch = 1.0;
        window.speechSynthesis.speak(u);
      }
    } catch (e) {}
  }

  /* ---------- 알림 효과음 ---------- */
  var AC = null;
  function ding() {
    try {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      if (!AC || AC.state === 'closed') AC = new Ctor();
      if (AC.state === 'suspended' && AC.resume) AC.resume();
      var t0 = AC.currentTime;
      [880, 1320].forEach(function (f, i) {
        var o = AC.createOscillator(), g = AC.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + i * 0.09);
        g.gain.exponentialRampToValueAtTime(0.18, t0 + i * 0.09 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.09 + 0.22);
        o.connect(g); g.connect(AC.destination);
        o.start(t0 + i * 0.09); o.stop(t0 + i * 0.09 + 0.25);
      });
    } catch (e) {}
  }

  /* ---------- 말풍선 토스트 (화면 상단, 크게) ---------- */
  function ensureToastHost() {
    var el = document.getElementById('gcToastHost');
    if (!el) {
      el = document.createElement('div');
      el.id = 'gcToastHost';
      el.className = 'gc-toast-host';
      document.body.appendChild(el);
    }
    return el;
  }
  function showToast(who, text, ms) {
    var host = ensureToastHost();
    var old = host.querySelector('.gc-toast-msg.show');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var d = document.createElement('div');
    d.className = 'gc-toast-msg';
    d.innerHTML = (who ? '<span class="gc-toast-who">💬 ' + esc(who) + '</span>' : '') + '<span class="gc-toast-text">' + esc(text) + '</span>';
    host.appendChild(d);
    /* 다음 프레임에 show → 슬라이드 애니메이션 */
    requestAnimationFrame(function () { d.classList.add('show'); });
    clearTimeout(host.__tm);
    host.__tm = setTimeout(function () {
      d.classList.remove('show');
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 400);
    }, ms || 4500);
  }

  /* ============================================================
     대화 패널
     ============================================================ */
  function mount(container, opts) {
    opts = opts || {};
    var api = {
      log: [], voice: { text: '', on: false, disabled: false }, collapsed: !!opts.collapsed,
      onSend: opts.onSend || null, onVoiceClick: opts.onVoiceClick || null,
      onOpenChange: opts.onOpenChange || null, title: opts.title || '💬 대화'
    };
    var el = document.createElement('div');
    el.className = 'gc-panel' + (api.collapsed ? ' collapsed' : '');
    el.innerHTML =
      '<div class="gc-head">' +
        '<button type="button" class="gc-toggle" data-gc="toggle" aria-expanded="' + (!api.collapsed) + '">' + esc(api.title) + ' <span class="gc-caret">' + (api.collapsed ? '▴ 펼치기' : '▾ 접기') + '</span></button>' +
        '<button type="button" class="gc-voice" data-gc="voice">🎤 음성 대화</button>' +
      '</div>' +
      '<div class="gc-vstatus" data-gc="vstatus">음성 대화 꺼짐</div>' +
      '<div class="gc-body">' +
        '<div class="gc-quick">' +
          QUICK.map(function (q) { return '<button type="button" class="gc-quick-btn" data-gc="quick" data-text="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') +
        '</div>' +
        '<div class="gc-form">' +
          '<input type="text" class="gc-input" maxlength="60" placeholder="할 말을 적어 주세요" aria-label="대화 입력" />' +
          '<button type="button" class="gc-send" data-gc="send">보내기</button>' +
        '</div>' +
        '<div class="gc-log" aria-live="polite"></div>' +
      '</div>';
    container.appendChild(el);

    function renderLog() {
      var logEl = el.querySelector('.gc-log');
      if (!logEl) return;
      var html = api.log.slice(-30).map(function (m) {
        return '<div class="gc-row' + (m.mine ? ' mine' : '') + (m.kind === 'quick' ? ' quick' : '') + '">' +
          '<span class="gc-row-who">' + esc(m.who || '') + '</span><span class="gc-row-text">' + esc(m.text) + '</span></div>';
      }).join('');
      logEl.innerHTML = html;
      logEl.scrollTop = logEl.scrollHeight;
    }
    function updateVoice() {
      var v = api.voice;
      var btn = el.querySelector('[data-gc="voice"]');
      var st = el.querySelector('[data-gc="vstatus"]');
      if (btn) {
        btn.classList.toggle('on', !!v.on);
        btn.disabled = !!v.disabled;
        btn.textContent = v.on ? '🔴 음성 대화 끄기' : '🎤 음성 대화 켜기';
      }
      if (st) {
        st.textContent = v.text || (v.disabled ? '같은 기기 연습 모드에서는 음성 통화를 쓸 수 없어요' : '음성 대화 꺼짐');
        st.classList.toggle('on', !!v.on);
      }
    }
    function setCollapsed(c) {
      api.collapsed = !!c;
      el.classList.toggle('collapsed', api.collapsed);
      var t = el.querySelector('[data-gc="toggle"]');
      if (t) { t.setAttribute('aria-expanded', String(!api.collapsed)); t.innerHTML = esc(api.title) + ' <span class="gc-caret">' + (api.collapsed ? '▴ 펼치기' : '▾ 접기') + '</span>'; }
      if (typeof api.onOpenChange === 'function') api.onOpenChange(!api.collapsed);
    }
    function doSend(text, kind) {
      text = String(text == null ? '' : text).trim();
      if (!text) return;
      if (typeof api.onSend === 'function') api.onSend(text, kind || 'text');
      push({ who: '나', text: text, kind: kind || 'text', mine: true });
    }

    el.querySelector('[data-gc="toggle"]').addEventListener('click', function () { setCollapsed(!api.collapsed); });
    el.querySelector('[data-gc="voice"]').addEventListener('click', function () {
      if (typeof api.onVoiceClick === 'function') api.onVoiceClick();
    });
    el.querySelector('.gc-quick').addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-gc="quick"]') : null;
      if (!b) return;
      doSend(b.getAttribute('data-text'), 'quick');
    });
    el.querySelector('.gc-send').addEventListener('click', function () {
      var inp = el.querySelector('.gc-input');
      doSend(inp.value, 'text');
      inp.value = '';
    });
    el.querySelector('.gc-input').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        var inp = el.querySelector('.gc-input');
        doSend(inp.value, 'text');
        inp.value = '';
      }
    });

    function push(m) { api.log.push(m); renderLog(); }

    api.el = el;
    api.receive = function (msg) {
      /* msg: { from / seat, name, who, text, kind, mine? } */
      if (!msg || !msg.text) return;
      var who = msg.who || msg.name || (msg.seat != null ? (msg.seat + 1) + '번 어르신' : '친구');
      push({ who: who, text: msg.text, kind: msg.kind || 'text', mine: false });
      showToast(who, msg.text);
      ding();
      speak(who + ': ' + msg.text);
    };
    api.local = function (text, kind) { push({ who: '나', text: text, kind: kind || 'text', mine: true }); };
    api.toast = showToast;
    api.setVoice = function (text, on, disabled) {
      api.voice = { text: text || '', on: !!on, disabled: !!disabled };
      updateVoice();
    };
    api.setCollapsed = setCollapsed;
    api.isOpen = function () { return !api.collapsed; };
    api.toggle = function () { setCollapsed(api.collapsed); };
    api.destroy = function () { if (el.parentNode) el.parentNode.removeChild(el); };
    renderLog();
    updateVoice();
    return api;
  }

  /* ============================================================
     v4.0 프로: QR 컨트롤러용 「💬 간편 한마디」 원탭 추천 문장 바
     — 자유 입력(input) 없음 · 음성 대화 버튼/패널 없음
     — 누르면 테이블에 말풍선 토스트로만 표시(패를 가리지 않음)
     ============================================================ */
  function mountController(container, opts) {
    opts = opts || {};
    var api = { open: false, onSend: opts.onSend || null, log: [] };
    var el = document.createElement('div');
    el.className = 'cq-wrap';
    el.innerHTML =
      '<div class="cq-sheet hidden" data-cq="sheet">' +
        '<div class="cq-head"><span>💬 간편 한마디</span><button type="button" class="cq-x" data-cq="close" aria-label="닫기">✕</button></div>' +
        '<div class="cq-grid">' +
          QUICK_SENIOR.map(function (q) { return '<button type="button" class="cq-btn" data-cq="say" data-text="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') +
        '</div>' +
      '</div>';
    container.appendChild(el);
    var sheet = el.querySelector('[data-cq="sheet"]');

    function setOpen(o) {
      api.open = !!o;
      sheet.classList.toggle('hidden', !api.open);
      try { container.classList.toggle('cq-open', api.open); } catch (e) {}
    }
    function doSay(text) {
      text = String(text == null ? '' : text).trim();
      if (!text) return;
      api.log.push({ text: text, at: Date.now() });
      if (typeof api.onSend === 'function') api.onSend(text, 'quick');
      showToast('나', text);
      ding();
    }
    el.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-cq]') : null;
      if (!b) return;
      var act = b.getAttribute('data-cq');
      if (act === 'toggle') { setOpen(!api.open); return; }
      if (act === 'close') { setOpen(false); return; }
      if (act === 'say') { doSay(b.getAttribute('data-text')); return; }
    });
    api.el = el;
    api.setOpen = setOpen;
    api.toggle = function () { setOpen(!api.open); };
    api.say = doSay;
    api.receive = function (msg) {
      if (!msg || !msg.text) return;
      var who = msg.who || msg.name || (msg.seat != null ? (msg.seat + 1) + '번 어르신' : '친구');
      showToast(who, msg.text);
      ding();
      speak(who + ': ' + msg.text);
    };
    api.local = function (text) { showToast('나', text); };
    api.toast = showToast;
    api.destroy = function () { if (el.parentNode) el.parentNode.removeChild(el); };
    setOpen(false);
    return api;
  }

  window.GOSTOP_CHAT = {
    QUICK: QUICK,
    QUICK_SENIOR: QUICK_SENIOR,
    mount: mount,
    mountController: mountController,
    speak: speak,
    ding: ding,
    showToast: showToast,
    talkEnabled: talkEnabled,
    stripEmoji: stripEmoji
  };
})();

/* ============================================================
   GOSTOP_VOICE — WebRTC 음성 대화 (PeerJS MediaStream)
   ============================================================ */
(function () {
  'use strict';
  var V = {
    peer: null, myPeerId: '', myKey: null, roster: [], enabled: false,
    localStream: null, calls: {}, audios: {}, recvOnly: {},
    onStatus: null, lastError: ''
  };

  function emit() { if (typeof V.onStatus === 'function') V.onStatus(info()); }

  function info() {
    var n = Object.keys(V.calls).length;
    var text;
    if (V.enabled) text = n > 0 ? '🎤 내 목소리 켜짐 · 대화 중 ' + n + '명' : '🎤 내 목소리 켜짐 · 상대가 켜면 바로 연결돼요';
    else if (n > 0) text = '👂 상대 목소리를 듣는 중 (내 목소리를 보내려면 [음성 대화 켜기])';
    else if (V.lastError) text = V.lastError;
    else text = '음성 대화 꺼짐';
    return { enabled: V.enabled, calls: n, listening: n > 0, text: text, error: V.lastError };
  }

  function attachAudio(pid, stream) {
    var a = V.audios[pid];
    if (!a) {
      a = document.createElement('audio');
      a.autoplay = true;
      a.playsInline = true;
      a.setAttribute('data-gv-peer', pid);
      a.style.display = 'none';
      document.body.appendChild(a);
      V.audios[pid] = a;
    }
    try {
      a.srcObject = stream;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
    emit();
  }

  function dropCall(pid) {
    var c = V.calls[pid];
    if (c) { try { c.close(); } catch (e) {} }
    delete V.calls[pid];
    delete V.recvOnly[pid];
    var a = V.audios[pid];
    if (a) {
      try { a.srcObject = null; if (a.parentNode) a.parentNode.removeChild(a); } catch (e) {}
      delete V.audios[pid];
    }
    emit();
  }

  function bindCall(call, pid) {
    call.on('stream', function (stream) { attachAudio(pid, stream); });
    call.on('close', function () { dropCall(pid); });
    call.on('error', function () { dropCall(pid); });
  }

  function handleCall(call) {
    var pid = call && call.peer;
    if (!pid) return;
    if (V.calls[pid]) { try { call.close(); } catch (e) {} return; }
    V.calls[pid] = call;
    if (V.enabled && V.localStream) {
      try { call.answer(V.localStream); } catch (e) {}
    } else {
      /* 듣기만 받기: 상대 목소리는 들리고 내 목소리는 아직 안 보냄 */
      try { call.answer(); } catch (e) {}
      V.recvOnly[pid] = true;
    }
    bindCall(call, pid);
    emit();
  }

  function callPeer(pid) {
    if (!V.enabled || !V.localStream || !V.peer || !V.peer.open) return;
    if (!pid || pid === V.myPeerId || V.calls[pid]) return;
    try {
      var call = V.peer.call(pid, V.localStream);
      if (!call) return;
      V.calls[pid] = call;
      bindCall(call, pid);
      emit();
    } catch (e) {}
  }

  function callRoster() {
    if (!V.enabled) return;
    V.roster.forEach(function (r) {
      if (!r || !r.peerId) return;
      if (r.peerId === V.myPeerId) return;
      if (r.voice) callPeer(r.peerId);
    });
  }

  function init(opts) {
    opts = opts || {};
    V.peer = opts.peer || null;
    V.myPeerId = opts.myPeerId || '';
    V.myKey = opts.myKey == null ? null : opts.myKey;
    V.roster = opts.roster || [];
    V.onStatus = opts.onStatus || null;
    if (V.peer && !V.peer.__gvHooked) {
      V.peer.__gvHooked = true;
      V.peer.on('call', handleCall);
    }
    emit();
  }

  function enable() {
    return new Promise(function (resolve) {
      if (V.enabled) { resolve({ ok: true }); return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        V.lastError = '이 브라우저에서는 마이크를 쓸 수 없어요';
        emit(); resolve({ ok: false, error: 'unsupported', text: V.lastError }); return;
      }
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream) {
        V.localStream = stream;
        V.enabled = true;
        V.lastError = '';
        /* 듣기만 하던 통화는 끊고 내 목소리와 함께 다시 연결 */
        Object.keys(V.calls).forEach(function (pid) { if (V.recvOnly[pid]) dropCall(pid); });
        callRoster();
        emit();
        resolve({ ok: true });
      }).catch(function (err) {
        var name = (err && err.name) || 'error';
        if (name === 'NotAllowedError' || name === 'SecurityError') V.lastError = '마이크 권한이 필요해요 — 주소창 옆 자물쇠 → 마이크 [허용]을 눌러 주세요';
        else if (name === 'NotFoundError') V.lastError = '마이크를 찾을 수 없어요';
        else V.lastError = '마이크를 켤 수 없어요 (' + name + ')';
        emit();
        resolve({ ok: false, error: name, text: V.lastError });
      });
    });
  }

  function disable() {
    V.enabled = false;
    if (V.localStream) {
      try { V.localStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      V.localStream = null;
    }
    Object.keys(V.calls).forEach(dropCall);
    emit();
  }

  function setRoster(list) {
    V.roster = list || [];
    callRoster();
    emit();
  }

  function reset() {
    disable();
    V.peer = null; V.myPeerId = ''; V.roster = []; V.lastError = '';
    Object.keys(V.calls).forEach(dropCall);
  }

  window.GOSTOP_VOICE = {
    init: init, enable: enable, disable: disable, setRoster: setRoster,
    handleCall: handleCall, reset: reset, info: info,
    isEnabled: function () { return V.enabled; }
  };
})();
