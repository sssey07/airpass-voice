/* ============================================================
   tts-queue.js — 마음On v4.0 🔊 TTS 직렬 재생 큐 (음성 겹침 방지)
   ------------------------------------------------------------
   · 모든 카메라 게임 · 연결 안내(HDMI/무선/QR) 음성을 하나의 큐로
     순서대로 하나씩만 재생한다. (speechSynthesis·네이티브 TTS 공용)
   · 같은 문구가 이미 재생 중이거나 대기열에 있으면 중복 재생하지 않는다.
   · 긴급 안내(urgent: true)는 이전 대기열을 비우고 현재 음성을 끊은 뒤
     즉시 재생한다. (예: 단계 안내의 [다음 단계] 버튼)
   · 문장이 끝나면 다음 문장까지 최소 간격(180ms)을 두어 겹침·싱크 밀림을 막는다.
   · 엔진이 onend 를 주지 않아도(헤드리스 등) 예상 발화 시간 워치독으로
     대기열이 멈추지 않는다.
   ============================================================ */
(function () {
  'use strict';

  var GAP_MS = 180;          // 문장 사이 최소 간격
  var DEDUPE_MS = 1200;      // 같은 문구 재요청 무시 시간(ms)

  var Q = {
    queue: [],               // [{text, rate, urgent, at}]
    current: null,           // 현재 재생 중 항목
    log: [],                 // 최근 재생 이력(검증용)
    lastText: '',
    lastAt: 0,
    spoken: 0,
    skipped: 0,
    cancelled: 0
  };

  function clean(t) {
    return String(t == null ? '' : t)
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function ttsEnabled() {
    try {
      if (window.BRAIN_APP && typeof window.BRAIN_APP.isTTSOn === 'function') return window.BRAIN_APP.isTTSOn();
      var v = localStorage.getItem('maeum_brain_tts_v1');
      return v !== '0';
    } catch (e) { return true; }
  }

  /* 한 문장을 실제 엔진으로 재생하고, 끝나면 onDone 을 정확히 한 번 호출 */
  function synthSpeak(text, rate, onDone) {
    var done = false;
    var wd = null;
    function finish() {
      if (done) return;
      done = true;
      if (wd) clearTimeout(wd);
      onDone();
    }
    // 예상 발화 시간(한국어 약 5자/초) + 여유. 엔진이 onend 를 안 줘도 진행.
    var est = Math.max(900, Math.round(text.length * 185 / Math.max(0.5, rate || 0.95)) + 500);
    wd = setTimeout(finish, est + 1400);
    try {
      var MA = window.MaeumAudio;
      if (MA && typeof MA.speak === 'function') {
        // interrupt:false → 큐가 순서를 직접 관리하므로 엔진이 앞 문장을 끊지 않는다
        MA.speak(text, { rate: rate || 0.95, interrupt: false, onend: finish, onerror: finish });
        return;
      }
      if (typeof window.speechSynthesis !== 'undefined' && window.speechSynthesis && typeof window.speechSynthesis.speak === 'function') {
        var u = new SpeechSynthesisUtterance(text);
        u.lang = 'ko-KR';
        u.rate = rate || 0.95;
        u.onend = finish;
        u.onerror = finish;
        try { window.speechSynthesis.resume(); } catch (e) {}
        window.speechSynthesis.speak(u);
        return;
      }
      setTimeout(finish, est);
    } catch (e) { finish(); }
  }

  function pump() {
    if (Q.current) return;
    if (!Q.queue.length) return;
    var item = Q.queue.shift();
    Q.current = item;
    Q.spoken++;
    Q.lastText = item.text;
    Q.lastAt = Date.now();
    Q.log.push({ text: item.text, at: Q.lastAt, urgent: !!item.urgent });
    if (Q.log.length > 80) Q.log.shift();
    synthSpeak(item.text, item.rate, function () {
      // 취소 후 새 항목이 들어온 경우 등 항목이 바뀌었으면 무시
      if (Q.current !== item) return;
      Q.current = null;
      setTimeout(pump, GAP_MS);
    });
  }

  /**
   * speak(text, opts)
   *   opts.rate      말하기 속도(기본 0.95)
   *   opts.urgent    true → 대기열 비우고 현재 음성 중단 후 즉시 재생
   *   opts.repeat    true → 같은 문구라도 중복 재생 허용(dedupe 해제)
   *   opts.dedupeMs  같은 문구 무시 시간(기본 1200ms)
   * @returns {boolean} 실제로 큐에 들어갔으면 true
   */
  function speak(text, opts) {
    opts = opts || {};
    var t = clean(text);
    if (!t) return false;
    if (!ttsEnabled()) return false;
    if (opts.urgent) {
      // 이전 대기열 취소 + 현재 음성 중단
      Q.queue.length = 0;
      if (Q.current) { Q.current = null; Q.cancelled++; }
      try { if (window.MaeumAudio && window.MaeumAudio.stop) window.MaeumAudio.stop(); } catch (e) {}
      try { if (window.speechSynthesis && window.speechSynthesis.cancel) window.speechSynthesis.cancel(); } catch (e) {}
    }
    // 중복 방지: 현재 재생 문구 / 대기열에 같은 문구
    if (Q.current && Q.current.text === t) { Q.skipped++; return false; }
    for (var i = 0; i < Q.queue.length; i++) { if (Q.queue[i].text === t) { Q.skipped++; return false; } }
    if (!opts.repeat) {
      var dm = opts.dedupeMs == null ? DEDUPE_MS : opts.dedupeMs;
      if (Q.lastText === t && Date.now() - Q.lastAt < dm) { Q.skipped++; return false; }
    }
    Q.queue.push({ text: t, rate: opts.rate || 0.95, urgent: !!opts.urgent, at: Date.now() });
    pump();
    return true;
  }

  /** 대기열 비우기 + 현재 음성 중단 */
  function cancel() {
    Q.queue.length = 0;
    if (Q.current) { Q.current = null; Q.cancelled++; }
    try { if (window.MaeumAudio && window.MaeumAudio.stop) window.MaeumAudio.stop(); } catch (e) {}
    try { if (window.speechSynthesis && window.speechSynthesis.cancel) window.speechSynthesis.cancel(); } catch (e) {}
  }

  function pending() { return Q.queue.length + (Q.current ? 1 : 0); }
  function state() {
    return {
      current: Q.current ? Q.current.text : null,
      queue: Q.queue.map(function (x) { return x.text; }),
      spoken: Q.spoken,
      skipped: Q.skipped,
      cancelled: Q.cancelled,
      log: Q.log.slice(-30)
    };
  }

  window.TTSQueue = {
    speak: speak,
    say: speak,
    cancel: cancel,
    clear: cancel,
    pending: pending,
    isBusy: function () { return !!Q.current || Q.queue.length > 0; },
    state: state
  };
})();
