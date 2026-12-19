/* ============================================================
   voice_engine.js — 음성 인식(STT) · 음성 합성(TTS) · 설정 저장
   - 브라우저/WebView에서 마이크가 막혀도 멈추지 않고 안내한다.
   - F8 / Space : 대화 시작·종료,  Esc : 처음화면
   ============================================================ */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'airpass_senior_voice_settings_v1';

  /* v4.2.1: API 키 자동 정규화 — 앞뒤·중간 공백, 줄바꿈, 전각공백(U+3000), 제로폭 문자(U+200B~U+200D·U+FEFF)를 모두 제거한다. */
  function normalizeApiKey(raw) {
    return String(raw == null ? '' : raw)
      .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
      .replace(/[\s\u00A0\u3000]+/g, '');
  }

  /* OpenAI 키 형식: sk-… / sk-proj-… (영문·숫자·-·_ 만 허용) */
  function isOpenAIKeyFormat(key) {
    return /^sk-[A-Za-z0-9_\-]{8,}$/.test(String(key || ''));
  }

  /* v4.2.2: Gemini 키는 AIza… 외의 접두어(AQ.… 등)도 정상 동작한다.
     접두어를 강제하지 않고 빈 값·너무 짧은 값(8자 미만)만 로컬에서 거른다. */
  function isGeminiKeyFormat(key) {
    return String(key || '').length >= 8;
  }

  /* v4.2.1 Gemini 대화 모델 — 2026-12-19 공식 문서(ai.google.dev/gemini-api/docs/models) 기준
     실제로 존재하는 현행 모델만 쓴다. (gemini-2.0-flash 는 2026-06-01 종료, gemini-2.5-flash 는
     2026-12-01 deprecated → gemini-3.5-flash-lite 로 자동 라우팅)
     - gemini-2.5-flash-lite : 무료 티어에서도 Google 검색(grounding, 무료 500 RPD) 지원 → 검색 기본값
     - gemini-3.5-flash-lite : 최신 · 무료 대화 가능 (검색은 유료 티어)
     - gemini-3.8-flash      : 최신 고성능 (검색은 유료 티어) */
  const GEMINI_MODELS = ['gemini-2.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.8-flash'];
  const GEMINI_MODEL_DEFAULT = 'gemini-2.5-flash-lite';

  const DEFAULTS = {
    rate: 0.88,
    pitch: 1.0,
    volume: 1.0,
    voiceURI: '',
    greetOnStart: true,
    autoListen: true,
    wakeEnabled: false,
    wakeWord: '이보게',
    oneButton: true,
    dailyLimit: 200,
    provider: 'gemini_live',
    openaiKey: '',
    geminiKey: '',
    openaiModel: 'gpt-4o-mini',
    geminiModel: GEMINI_MODEL_DEFAULT
  };

  const SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition || null;
  const hasSynth = typeof global.speechSynthesis !== 'undefined' &&
    typeof global.SpeechSynthesisUtterance !== 'undefined';
  const isSecure = global.isSecureContext !== false;

  let settings = loadSettings();
  let voices = [];
  let recog = null;
  let listening = false;
  let listeningStartedAt = 0;
  let capturedFinal = '';
  let micBlocked = false;
  let listenTimer = null;
  let wakeTimer = null;
  let wakeErrors = 0;
  let wakeActive = false;

  let speaking = false;
  let speakCancelled = false;
  let speakTimer = null;
  let activeUtterance = null;
  let previewBackup = null;

  let cb = { onInterim: null, onFinal: null, onError: null, onEnd: null, onStart: null };

  /* ── 설정 ───────────────────────────────────── */
  function clamp(n, min, max, fallback) {
    const v = Number(n);
    if (!isFinite(v)) return fallback;
    return Math.min(max, Math.max(min, v));
  }

  function normalizeGeminiModel(name) {
    const v = String(name || '').trim();
    return GEMINI_MODELS.indexOf(v) >= 0 ? v : GEMINI_MODEL_DEFAULT;
  }

  function loadSettings() {
    const base = Object.assign({}, DEFAULTS);
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return base;
      Object.keys(base).forEach(function (k) {
        if (typeof o[k] !== 'undefined') base[k] = o[k];
      });
    } catch (e) { /* 저장소를 못 쓰는 화면이면 기본값 */ }
    base.rate = clamp(base.rate, 0.75, 1.15, DEFAULTS.rate);
    base.pitch = clamp(base.pitch, 0.8, 1.25, DEFAULTS.pitch);
    base.volume = clamp(base.volume, 0, 1, DEFAULTS.volume);
    if (['gemini_live', 'openai_live', 'openai', 'gemini', 'chatgpt_web'].indexOf(base.provider) < 0) base.provider = 'gemini_live';
    base.oneButton = base.oneButton !== false;
    base.dailyLimit = clamp(Math.floor(Number(base.dailyLimit) || 200), 50, 1000, 200);
    /* v4.2.1: 예전에 공백·줄바꿈이 섞여 저장된 API 키도 불러올 때 바로 정리한다. */
    base.openaiKey = normalizeApiKey(base.openaiKey);
    base.geminiKey = normalizeApiKey(base.geminiKey);
    /* 목록에 없는(종료된) 모델명은 검색 지원 기본 모델로 옮긴다. */
    base.geminiModel = normalizeGeminiModel(base.geminiModel);
    return base;
  }

  function saveSettings(patch) {
    previewBackup = null;
    settings = Object.assign({}, settings, patch || {});
    settings.rate = clamp(settings.rate, 0.75, 1.15, DEFAULTS.rate);
    settings.pitch = clamp(settings.pitch, 0.8, 1.25, DEFAULTS.pitch);
    settings.volume = clamp(settings.volume, 0, 1, DEFAULTS.volume);
    settings.oneButton = settings.oneButton !== false;
    settings.dailyLimit = clamp(Math.floor(Number(settings.dailyLimit) || 200), 50, 1000, 200);
    settings.geminiModel = normalizeGeminiModel(settings.geminiModel);
    /* v4.2.1: API 키는 저장할 때 공백·줄바꿈·전각공백·제로폭 문자를 자동으로 제거한다. */
    settings.openaiKey = normalizeApiKey(settings.openaiKey);
    settings.geminiKey = normalizeApiKey(settings.geminiKey);
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (e) { /* 저장 실패해도 이번 실행에는 적용 */ }
    return settings;
  }

  function getSettings() {
    return Object.assign({}, settings);
  }

  /* ── 목소리 목록 ─────────────────────────────── */
  function refreshVoices() {
    if (!hasSynth) return [];
    try {
      const all = global.speechSynthesis.getVoices() || [];
      const ko = all.filter(function (v) { return (v.lang || '').toLowerCase().indexOf('ko') === 0; });
      voices = ko.length ? ko : all;
    } catch (e) { voices = []; }
    return voices;
  }

  function pickVoice(uri) {
    if (!voices.length) refreshVoices();
    if (!voices.length) return null;
    if (uri) {
      for (let i = 0; i < voices.length; i++) {
        if (voices[i].voiceURI === uri || voices[i].name === uri) return voices[i];
      }
    }
    for (let j = 0; j < voices.length; j++) {
      if ((voices[j].lang || '').toLowerCase().indexOf('ko') === 0) return voices[j];
    }
    return voices[0];
  }

  /* ── 음성 인식 ──────────────────────────────── */
  function sttSupported() {
    return !!SpeechRec && isSecure;
  }

  function isMicBlocked() {
    return micBlocked;
  }

  function errorMessage(code) {
    switch (code) {
      case 'not-allowed':
      case 'service-not-allowed':
        return '마이크 사용이 허락되지 않았어요. 주소창의 자물쇠에서 마이크를 허용해 주세요.';
      case 'audio-capture':
        return '마이크를 찾지 못했어요. 마이크가 꽂혀 있는지 확인해 주세요.';
      case 'network':
        return '음성 인식 서버에 연결하지 못했어요. 인터넷을 확인해 주세요.';
      case 'no-speech':
        return '말씀을 못 들었어요. 마이크에 조금 가까이 대고 다시 말씀해 주세요.';
      default:
        return '이 화면에서는 마이크가 제한되어 있어요. 글로 쓰셔도 대화할 수 있어요.';
    }
  }

  function startListening(handlers) {
    if (handlers && typeof handlers === 'object') {
      cb = Object.assign({}, cb, handlers);
    }
    if (listening) return true;
    if (!sttSupported()) {
      micBlocked = true;
      if (cb.onError) cb.onError('unsupported', errorMessage('unsupported'));
      return false;
    }
    if (micBlocked) {
      if (cb.onError) cb.onError('blocked', '이 화면에서는 마이크가 제한되어 있어요. 글로 쓰셔도 대화할 수 있어요.');
      return false;
    }

    try {
      recog = new SpeechRec();
      recog.lang = 'ko-KR';
      recog.interimResults = true;
      recog.continuous = false;
      recog.maxAlternatives = 1;

      capturedFinal = '';
      listening = true;
      listeningStartedAt = Date.now();

      recog.onstart = function () {
        listening = true;
        if (cb.onStart) cb.onStart();
        listenTimer = setTimeout(function () {
          if (listening && !capturedFinal) stopListening(true);
        }, 12000);
      };

      recog.onresult = function (ev) {
        if (!ev || !ev.results) return;
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const r = ev.results[i];
          const txt = r[0] ? r[0].transcript : '';
          if (r.isFinal) capturedFinal += txt;
          else interim += txt;
        }
        if (cb.onInterim) cb.onInterim((capturedFinal + ' ' + interim).trim());
      };

      recog.onerror = function (ev) {
        const code = (ev && ev.error) || 'unknown';
        listening = false;
        clearTimeout(listenTimer);
        if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
          micBlocked = true;
        }
        if (cb.onError) cb.onError(code, errorMessage(code));
      };

      recog.onend = function () {
        listening = false;
        clearTimeout(listenTimer);
        const text = capturedFinal.trim();
        capturedFinal = '';
        if (text) {
          if (cb.onFinal) cb.onFinal(text);
        } else if (cb.onEnd) {
          cb.onEnd('silent');
        }
      };

      recog.start();
      return true;
    } catch (e) {
      listening = false;
      micBlocked = true;
      if (cb.onError) cb.onError('unsupported', errorMessage('unsupported'));
      return false;
    }
  }

  function stopListening(silent) {
    clearTimeout(listenTimer);
    if (!recog) {
      listening = false;
      return;
    }
    try { recog.stop(); } catch (e) { /* 이미 멈춤 */ }
    if (silent && cb.onEnd) {
      // onend가 오지 않는 환경을 대비한 안전장치
      setTimeout(function () {
        if (listening) {
          listening = false;
          if (cb.onEnd) cb.onEnd('silent');
        }
      }, 1400);
    }
  }

  /* ── 음성 합성 ──────────────────────────────── */
  function splitChunks(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    if (clean.length <= 120) return [clean];
    const parts = clean.split(/(?<=[.!?。])\s+/);
    const out = [];
    let buf = '';
    parts.forEach(function (p) {
      if ((buf + ' ' + p).trim().length <= 140) {
        buf = (buf + ' ' + p).trim();
      } else {
        if (buf) out.push(buf);
        buf = p;
      }
    });
    if (buf) out.push(buf);
    return out.length ? out : [clean];
  }

  function estimateMs(text) {
    const chars = String(text || '').length;
    const base = chars * 150 / Math.max(0.6, settings.rate);
    return Math.max(1400, Math.min(16000, base));
  }

  function finishSpeak(handlers) {
    speaking = false;
    clearTimeout(speakTimer);
    if (handlers && handlers.onEnd) handlers.onEnd();
  }

  function simulateSpeak(text, handlers) {
    speakCancelled = false;
    speaking = true;
    if (handlers && handlers.onStart) handlers.onStart();
    const ms = estimateMs(text);
    speakTimer = setTimeout(function () {
      if (speakCancelled) return;
      finishSpeak(handlers);
    }, ms);
  }

  function speak(text, handlers) {
    handlers = handlers || {};
    const clean = String(text || '').trim();
    cancelSpeaking();
    if (!clean) { if (handlers.onEnd) handlers.onEnd(); return; }

    if (!hasSynth) {
      simulateSpeak(clean, handlers);
      return;
    }

    refreshVoices();
    const chunks = splitChunks(clean);
    let idx = 0;
    let started = false;
    speakCancelled = false;
    speaking = true;

    const startWatch = setTimeout(function () {
      if (!started && !speakCancelled) {
        // 목소리가 없는 환경(일부 WebView·헤드리스): 무음으로 시간만 흘려보낸다.
        try { global.speechSynthesis.cancel(); } catch (e) {}
        simulateSpeak(clean, handlers);
      }
    }, 1300);

    function next() {
      if (speakCancelled) return;
      if (idx >= chunks.length) { finishSpeak(handlers); return; }

      const chunk = chunks[idx++];
      const u = new global.SpeechSynthesisUtterance(chunk);
      u.lang = 'ko-KR';
      u.rate = settings.rate;
      u.pitch = settings.pitch;
      u.volume = settings.volume;
      const v = pickVoice(settings.voiceURI);
      if (v) u.voice = v;

      u.onstart = function () {
        if (speakCancelled) return;
        if (!started) {
          started = true;
          clearTimeout(startWatch);
          if (handlers.onStart) handlers.onStart();
        }
      };
      u.onend = function () {
        if (speakCancelled) return;
        next();
      };
      u.onerror = function () {
        if (speakCancelled) return;
        clearTimeout(startWatch);
        if (!started) {
          started = true;
          simulateSpeak(chunks.slice(idx - 1).join(' '), handlers);
        } else {
          next();
        }
      };

      activeUtterance = u;
      try {
        global.speechSynthesis.speak(u);
      } catch (e) {
        clearTimeout(startWatch);
        simulateSpeak(clean, handlers);
      }
    }

    next();
  }

  function cancelSpeaking() {
    speakCancelled = true;
    speaking = false;
    clearTimeout(speakTimer);
    if (hasSynth) {
      try { global.speechSynthesis.cancel(); } catch (e) {}
    }
    activeUtterance = null;
  }

  /* 설정 미리듣기: 저장하지 않고 이번 발화에만 적용한다. */
  function restorePreview() {
    if (previewBackup) {
      settings = previewBackup;
      previewBackup = null;
    }
  }

  function previewSpeak(text, overrides) {
    if (!previewBackup) previewBackup = Object.assign({}, settings);
    settings = Object.assign({}, settings, overrides || {});
    speak(text, { onEnd: restorePreview });
  }

  function isSpeaking() {
    return speaking;
  }

  function stopAll() {
    cancelSpeaking();
    stopListening(false);
    stopWakeWatch();
  }

  /* ── 호출어 감지 ─────────────────────────────── */
  function stopWakeWatch() {
    wakeActive = false;
    clearTimeout(wakeTimer);
    if (wakeRecog) {
      try { wakeRecog.abort(); } catch (e) {}
      wakeRecog = null;
    }
  }

  let wakeRecog = null;

  function startWakeWatch() {
    if (!settings.wakeEnabled || !sttSupported() || micBlocked || wakeActive) return;
    wakeActive = true;
    scheduleWake(600);
  }

  function scheduleWake(delay) {
    clearTimeout(wakeTimer);
    if (!wakeActive) return;
    wakeTimer = setTimeout(function () {
      if (!wakeActive || listening || speaking || micBlocked) {
        scheduleWake(1200);
        return;
      }
      try {
        wakeRecog = new SpeechRec();
        wakeRecog.lang = 'ko-KR';
        wakeRecog.interimResults = false;
        wakeRecog.continuous = false;
        wakeRecog.maxAlternatives = 1;

        wakeRecog.onresult = function (ev) {
          const heard = ev && ev.results && ev.results[0] ? ev.results[0][0].transcript : '';
          const word = (settings.wakeWord || '').replace(/\s+/g, '');
          const norm = (heard || '').replace(/\s+/g, '');
          if (word && norm.indexOf(word) >= 0) {
            wakeErrors = 0;
            if (cb.onWake) cb.onWake(heard);
          }
        };
        wakeRecog.onerror = function (ev) {
          const code = ev && ev.error;
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            micBlocked = true;
            wakeActive = false;
            if (cb.onError) cb.onError(code, errorMessage(code));
            return;
          }
          wakeErrors += 1;
          if (wakeErrors > 6) wakeActive = false;
        };
        wakeRecog.onend = function () {
          wakeRecog = null;
          if (wakeActive) scheduleWake(900);
        };
        wakeRecog.start();
      } catch (e) {
        wakeErrors += 1;
        if (wakeErrors > 6) { wakeActive = false; return; }
        scheduleWake(1500);
      }
    }, delay);
  }

  /* ── 키보드 단축키 (F8 · Space · Esc) ─────────── */
  function isTypingTarget(el) {
    if (!el) return false;
    const tag = (el.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
    if (el.isContentEditable) return true;
    return false;
  }

  function init(handlers) {
    cb = Object.assign(cb, handlers || {});

    if (hasSynth) {
      refreshVoices();
      try {
        global.speechSynthesis.onvoiceschanged = function () { refreshVoices(); };
      } catch (e) {}
    }

    global.addEventListener('keydown', function (ev) {
      const key = ev.key;
      if (key === 'F8') {
        ev.preventDefault();
        if (cb.onToggle) cb.onToggle('f8');
        return;
      }
      if (key === 'Escape') {
        ev.preventDefault();
        if (cb.onHome) cb.onHome('esc');
        return;
      }
      if (key === ' ' || key === 'Spacebar' || ev.code === 'Space') {
        if (isTypingTarget(ev.target)) return;
        if (document.querySelector('.modal-backdrop:not([hidden])')) return;
        ev.preventDefault();
        if (cb.onToggle) cb.onToggle('space');
      }
    }, true);

    global.addEventListener('beforeunload', function () {
      try { global.speechSynthesis.cancel(); } catch (e) {}
    });
  }

  global.VoiceEngine = {
    init: init,
    getSettings: getSettings,
    saveSettings: saveSettings,
    sttSupported: sttSupported,
    micBlocked: isMicBlocked,
    getVoices: function () { return refreshVoices().slice(); },
    startListening: startListening,
    stopListening: stopListening,
    isListening: function () { return listening; },
    speak: speak,
    previewSpeak: previewSpeak,
    cancelPreview: restorePreview,
    cancelSpeaking: cancelSpeaking,
    isSpeaking: isSpeaking,
    stopAll: stopAll,
    startWakeWatch: startWakeWatch,
    stopWakeWatch: stopWakeWatch,
    errorMessage: errorMessage,
    normalizeApiKey: normalizeApiKey,
    isOpenAIKeyFormat: isOpenAIKeyFormat,
    isGeminiKeyFormat: isGeminiKeyFormat,
    normalizeGeminiModel: normalizeGeminiModel,
    GEMINI_MODELS: GEMINI_MODELS.slice(),
    GEMINI_MODEL_DEFAULT: GEMINI_MODEL_DEFAULT
  };
})(window);
