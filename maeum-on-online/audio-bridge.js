/* ============================================================
   마음On 오디오 브리지 (v2.5) — 안드로이드 WebView 무음 문제 해결
   1) Capacitor 네이티브 TTS(TtsPlugin)가 있으면 speechSynthesis를
      네이티브 한국어 TTS로 자동 라우팅 (onstart/onend 콜백 호환)
   2) AudioContext / <audio> 자동 resume (WebView 자동재생 정책 대응)
   3) speechSynthesis / SpeechSynthesisUtterance 가 없는 WebView용 shim
   ============================================================ */
(function () {
  'use strict';
  var g = window;

  function nativeTts() {
    try {
      return (g.Capacitor && g.Capacitor.Plugins && g.Capacitor.Plugins.Tts) || null;
    } catch (e) { return null; }
  }

  /* ---------- 1. AudioContext 추적 + 자동 resume ---------- */
  var OrigAC = g.AudioContext || g.webkitAudioContext;
  var trackedContexts = [];
  g.__maeumAudioContexts = trackedContexts;

  function resumeAllContexts() {
    for (var i = 0; i < trackedContexts.length; i++) {
      try {
        var c = trackedContexts[i];
        if (c && c.state === 'suspended' && typeof c.resume === 'function') c.resume();
      } catch (e) {}
    }
    try {
      if (g.speechSynthesis && typeof g.speechSynthesis.resume === 'function') g.speechSynthesis.resume();
    } catch (e) {}
  }
  g.MaeumResumeAudio = resumeAllContexts;

  if (OrigAC && !OrigAC.__maeumPatched) {
    var PatchedAC = function () {
      var args = Array.prototype.slice.call(arguments);
      var ctx;
      if (args.length) {
        ctx = new (Function.prototype.bind.apply(OrigAC, [null].concat(args)))();
      } else {
        ctx = new OrigAC();
      }
      trackedContexts.push(ctx);
      try {
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume();
      } catch (e) {}
      return ctx;
    };
    PatchedAC.prototype = OrigAC.prototype;
    PatchedAC.__maeumPatched = true;
    try { g.AudioContext = PatchedAC; } catch (e) {}
    if (g.webkitAudioContext === OrigAC) {
      try { g.webkitAudioContext = PatchedAC; } catch (e) {}
    }
    var gestureEvents = ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'click'];
    for (var gi = 0; gi < gestureEvents.length; gi++) {
      try {
        g.addEventListener(gestureEvents[gi], resumeAllContexts, { capture: true, passive: true });
      } catch (e) {
        try { g.addEventListener(gestureEvents[gi], resumeAllContexts, true); } catch (e2) {}
      }
    }
  }

  /* ---------- 2. <audio>/<video> play() 실패 시 자동 재시도 ---------- */
  try {
    var origPlay = HTMLMediaElement.prototype.play;
    if (origPlay && !origPlay.__maeumPatched) {
      var patchedPlay = function () {
        var self = this;
        try { self.muted = false; } catch (e) {}
        var p = origPlay.apply(self, arguments);
        if (p && p.catch) {
          p.catch(function () {
            resumeAllContexts();
            var retry = function () {
              try { var p2 = origPlay.apply(self, []); if (p2 && p2.catch) p2.catch(function () {}); } catch (e) {}
            };
            self.__maeumRetryPlay = retry;
            g.addEventListener('pointerdown', retry, { once: true, capture: true });
            g.addEventListener('touchstart', retry, { once: true, capture: true });
          });
        }
        return p;
      };
      patchedPlay.__maeumPatched = true;
      HTMLMediaElement.prototype.play = patchedPlay;
    }
  } catch (e) {}

  /* ---------- 3. speechSynthesis → 네이티브 Tts 라우팅 ---------- */
  var hasSynth = (typeof g.speechSynthesis !== 'undefined' && g.speechSynthesis && typeof g.speechSynthesis.speak === 'function');
  var hasUtter = (typeof g.SpeechSynthesisUtterance !== 'undefined');

  if (!hasUtter) {
    g.SpeechSynthesisUtterance = function (text) {
      this.text = text == null ? '' : String(text);
      this.lang = 'ko-KR'; this.rate = 1; this.pitch = 1; this.volume = 1;
      this.voice = null; this.onstart = null; this.onend = null; this.onerror = null;
    };
  }

  var nativeSeq = 0;
  var nativeBusy = false;

  function clearNativeTimers() {
    // 예약된 콜백은 nativeSeq 증가로 무효화된다
    nativeBusy = false;
  }

  function callUtter(u, name, arg) {
    try { if (u && typeof u[name] === 'function') u[name](arg); } catch (e) {}
  }

  function nativeSpeakUtterance(u) {
    var tts = nativeTts();
    if (!tts) return false;
    var text = u && u.text != null ? String(u.text) : '';
    if (!text.trim()) {
      setTimeout(function () { callUtter(u, 'onstart', {}); callUtter(u, 'onend', {}); }, 20);
      return true;
    }
    var rate = (u.rate && u.rate > 0) ? Math.max(0.5, Math.min(2.0, Number(u.rate))) : 1.0;
    var pitch = (u.pitch && u.pitch > 0) ? Math.max(0.5, Math.min(2.0, Number(u.pitch))) : 1.0;
    var seq = ++nativeSeq;
    nativeBusy = true;
    try {
      var promise = tts.speak({ text: text, rate: rate, pitch: pitch });
      setTimeout(function () {
        if (seq !== nativeSeq) return;
        callUtter(u, 'onstart', {});
      }, 30);
      // 대략적인 발화 시간 추정(한국어 약 5~6자/초) 후 onend 호출
      var estMs = Math.max(650, Math.round(text.length * 175 / rate) + 300);
      setTimeout(function () {
        if (seq !== nativeSeq) return;
        nativeBusy = false;
        callUtter(u, 'onend', {});
      }, estMs);
      if (promise && typeof promise.catch === 'function') {
        promise.catch(function () {
          if (seq !== nativeSeq) return;
          nativeSeq++;
          nativeBusy = false;
          callUtter(u, 'onerror', { error: 'native-tts-failed' });
        });
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function nativeStop() {
    var tts = nativeTts();
    if (!tts) return;
    nativeSeq++;
    nativeBusy = false;
    try {
      var p = tts.stop();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) {}
  }

  var synth = g.speechSynthesis;
  if (!synth) {
    synth = {
      speaking: false, pending: false, paused: false,
      onvoiceschanged: null,
      getVoices: function () { return []; },
      speak: function () {}, cancel: function () {}, pause: function () {}, resume: function () {}
    };
    try { Object.defineProperty(g, 'speechSynthesis', { value: synth, configurable: true, writable: true }); }
    catch (e) { try { g.speechSynthesis = synth; } catch (e2) {} }
  }

  if (!synth.__maeumPatched) {
    var origSpeak = typeof synth.speak === 'function' ? synth.speak.bind(synth) : null;
    var origCancel = typeof synth.cancel === 'function' ? synth.cancel.bind(synth) : function () {};
    var origResume = typeof synth.resume === 'function' ? synth.resume.bind(synth) : function () {};

    synth.speak = function (u) {
      if (nativeTts()) {
        if (nativeSpeakUtterance(u)) return;
      }
      if (origSpeak) {
        try { origResume(); origSpeak(u); } catch (e) { callUtter(u, 'onerror', { error: 'speak-failed' }); }
      } else {
        setTimeout(function () { callUtter(u, 'onstart', {}); setTimeout(function () { callUtter(u, 'onend', {}); }, Math.max(600, (u && u.text ? u.text.length : 4) * 170)); }, 30);
      }
    };
    synth.cancel = function () {
      if (nativeTts()) nativeStop();
      try { origCancel(); } catch (e) {}
    };
    synth.resume = function () {
      try { origResume(); } catch (e) {}
    };
    if (typeof synth.pause === 'function') {
      synth.pause = function () { try { synth.pause && origCancel(); } catch (e) {} };
    }
    synth.__maeumPatched = true;
  }

  /* ---------- 4. 공용 헬퍼: MaeumAudio ---------- */
  g.MaeumAudio = {
    hasNativeTts: function () { return !!nativeTts(); },
    speak: function (text, opts) {
      opts = opts || {};
      if (!text) return;
      try {
        if (opts.interrupt !== false) synth.cancel();
        var u = new g.SpeechSynthesisUtterance(String(text));
        u.lang = 'ko-KR';
        u.rate = opts.rate || 0.95;
        u.pitch = opts.pitch || 1.0;
        u.volume = opts.volume == null ? 1.0 : opts.volume;
        if (opts.onend) u.onend = opts.onend;
        if (opts.onerror) u.onerror = opts.onerror;
        synth.resume();
        synth.speak(u);
      } catch (e) {}
    },
    stop: function () {
      try { synth.cancel(); } catch (e) {}
      nativeStop();
    },
    resume: resumeAllContexts,
    // Web Audio 간단 효과음 (AudioContext가 없거나 실패해도 조용히 무시)
    tone: function (freq, durationMs, type, volume) {
      try {
        var AC = g.AudioContext || g.webkitAudioContext;
        if (!AC) return;
        if (!g.__maeumToneCtx) g.__maeumToneCtx = new AC();
        var ctx = g.__maeumToneCtx;
        if (ctx.state === 'suspended') ctx.resume();
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.value = freq || 660;
        var now = ctx.currentTime;
        var dur = (durationMs || 150) / 1000;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(volume == null ? 0.22 : volume, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + dur + 0.03);
      } catch (e) {}
    }
  };
})();
