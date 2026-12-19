/* ============================================================
   app.js — 화면 상태 · 캐릭터 애니메이션 · 원버튼 말벗 · 설정 모달
   ============================================================ */
(function (global) {
  'use strict';

  const STAGE_W = 1600;
  const STAGE_H = 900;

  const el = {};
  let state = 'idle';
  let busy = false;
  let greeted = false;
  let toastTimer = null;
  let clockTimer = null;
  let answerToken = 0;
  let protectedTimer = null;
  let sessionFallbackProvider = null;

  const STATUS = {
    idle: '버튼을 누르고 말씀하세요',
    listening: '지금은 듣고 있어요...',
    thinking: '생각하고 있어요...',
    speaking: '답변 드리고 있어요...'
  };

  /* 원버튼: idle이면 시작, 그 밖의 상태면 대화 끝내기 */
  const BTN_LABEL = {
    idle: '말씀하세요',
    listening: '대화 끝내기',
    thinking: '대화 끝내기',
    speaking: '대화 끝내기'
  };

  const BTN_ARIA = {
    idle: '말벗에게 말하기',
    listening: '대화 끝내기',
    thinking: '대화 끝내기',
    speaking: '대화 끝내기'
  };

  /* ── 무대 스케일 (16:9 고정 · 세로 화면은 흐름 배치) ── */
  function fitStage() {
    const vw = global.innerWidth || STAGE_W;
    const vh = global.innerHeight || STAGE_H;
    const portrait = vh > vw * 1.02 && vw < 900;

    el.stage.classList.toggle('portrait', portrait);

    if (portrait) {
      el.stage.style.transform = 'none';
      return;
    }
    const scale = Math.min(vw / STAGE_W, vh / STAGE_H);
    el.stage.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
  }

  /* ── 상태 ──────────────────────────────────── */
  function setState(next, statusText) {
    state = next;
    el.stage.classList.remove('state-idle', 'state-listening', 'state-thinking', 'state-speaking');
    el.stage.classList.add('state-' + next);
    el.statusText.textContent = statusText || STATUS[next] || STATUS.idle;
    el.micLabel.textContent = BTN_LABEL[next] || BTN_LABEL.idle;
    el.micBtn.setAttribute('aria-label', BTN_ARIA[next] || BTN_ARIA.idle);
  }

  function setBubble(text, opts) {
    opts = opts || {};
    const t = String(text || '');
    el.bubbleText.classList.remove('long', 'xlong', 'say', 'thinking');
    if (opts.cls) el.bubbleText.classList.add(opts.cls);
    if (t.length > 150) el.bubbleText.classList.add('xlong');
    else if (t.length > 78) el.bubbleText.classList.add('long');

    if (opts.sub) {
      el.bubbleSub.hidden = false;
      el.bubbleSub.textContent = opts.sub;
    } else {
      el.bubbleSub.hidden = true;
      el.bubbleSub.textContent = '';
    }
    el.bubbleText.textContent = t;
  }

  function showToast(msg, ms) {
    clearTimeout(toastTimer);
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, ms || 5000);
  }

  /* ── 시계 ──────────────────────────────────── */
  function tickClock() {
    const d = new Date();
    const week = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
    el.clockDate.textContent = (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + week + ')';
    let h = d.getHours();
    const period = h < 12 ? '오전' : '오후';
    let hh = h % 12;
    if (hh === 0) hh = 12;
    const mm = d.getMinutes() < 10 ? '0' + d.getMinutes() : String(d.getMinutes());
    el.clockTime.textContent = period + ' ' + hh + ':' + mm;
  }

  /* ── 엔진 표시 ───────────────────────────────── */
  function updateEngineBadge() {
    if (protectedTimer) return;
    const s = VoiceEngine.getSettings();
    const hasKey = (s.provider === 'gemini_live' && s.geminiKey) ||
      (s.provider === 'openai_live' && s.openaiKey) ||
      (s.provider === 'gemini' && s.geminiKey) ||
      (s.provider === 'openai' && s.openaiKey) ||
      s.provider === 'chatgpt_web';
    el.engineBadge.textContent = ChatBrain.engineLabel(s);
    el.engineBadge.classList.toggle('external', !!hasKey);
  }

  /* 한도 보호로 내장 말벗이 답한 사실을 배지에도 잠깐 보여 준다. */
  function markProtected() {
    clearTimeout(protectedTimer);
    el.engineBadge.textContent = '일일 한도 도달';
    el.engineBadge.classList.remove('external');
    protectedTimer = setTimeout(function () {
      protectedTimer = null;
      updateEngineBadge();
    }, 9000);
  }

  function engineName(id) {
    if (id === 'openai_live') return 'GPT Live';
    if (id === 'openai') return 'OpenAI GPT';
    if (id === 'gemini_live') return 'Gemini Live';
    if (id === 'gemini') return 'Gemini';
    if (id === 'chatgpt_web') return 'ChatGPT 크롬';
    return 'AI';
  }

  /* ── 원버튼 모드 ─────────────────────────────── */
  function applyMode() {
    const s = VoiceEngine.getSettings();
    el.stage.classList.toggle('mode-onebutton', s.oneButton !== false);
    if (s.oneButton !== false) {
      setState(state);
    }
  }

  /* ── 마이크를 쓸 수 없을 때의 글 입력 ─────────── */
  function openQuickAsk() {
    if (!el.quickAsk) return;
    el.quickAsk.hidden = false;
    setTimeout(function () {
      try { el.qaInput.focus(); } catch (e) {}
    }, 60);
  }

  function closeQuickAsk() {
    if (!el.quickAsk) return;
    el.quickAsk.hidden = true;
    el.qaInput.value = '';
  }

  function showMicFallback() {
    setBubble('이 화면에서는 마이크를 쓸 수 없어요. 화면에 글로 쓰시면 제가 읽어 드릴게요.');
    setState('idle', '글로 쓰셔도 대화할 수 있어요');
    openQuickAsk();
    showToast('마이크 대신 글로 쓰실 수 있어요. 큰 버튼을 누르면 다시 열립니다.', 6000);
  }

  /* ── 대화 ──────────────────────────────────── */
  function handleUserText(text) {
    const clean = String(text || '').trim();
    if (!clean) return;
    if (busy) {
      // 인사말·답변을 읽는 중에 다른 말을 걸면 그 답변을 멈추고 새로 듣는다.
      if (VoiceEngine.isSpeaking()) {
        VoiceEngine.cancelSpeaking();
        busy = false;
      } else {
        return;
      }
    }

    closeQuickAsk();
    busy = true;
    greeted = true;
    const token = ++answerToken;

    VoiceEngine.cancelSpeaking();
    if (VoiceEngine.isListening()) VoiceEngine.stopListening(false);

    setState('thinking');
    setBubble('생각하고 있어요...', { sub: '“' + clean + '”', cls: 'thinking' });

    const startedAt = Date.now();
    /* v4.2.3: Live 실패로 TTS 로 전환된 세션이면 REST 대화도 전환된 provider(gemini/openai)로 보낸다.
       (예전에는 settings.provider 가 gemini_live 로 남아 무조건 '키 없음'으로 끝났다) */
    const askSettings = VoiceEngine.getSettings();
    if (sessionFallbackProvider) askSettings.provider = sessionFallbackProvider;
    ChatBrain.ask(clean, askSettings).then(function (res) {
      if (token !== answerToken) return;
      const wait = Math.max(0, 480 - (Date.now() - startedAt));
      setTimeout(function () {
        if (token !== answerToken) return;
        deliver(res, clean);
      }, wait);
    }).catch(function () {
      if (token !== answerToken) return;
      deliver({ text: '잠시 연결이 원활하지 않아요. 다시 한 번 말씀해 주시겠어요?', source: 'error' }, clean);
    });
  }

  function deliver(res, userText) {
    if (res && res.missingKey) {
      showToast(engineName(res.missingKey) + ' API 키를 ⚙ 관리자에서 입력해 주세요.', 6500);
    } else if (res && res.quotaBlocked) {
      showToast('오늘 AI 호출 한도(' + res.limit + '회)를 다 썼어요. (오늘 ' + res.used + ' / ' + res.limit + '회)', 6500);
      markProtected();
    } else if (res && res.rateLimited) {
      showToast('AI 호출 한도(429)에 도달했어요.' + (res.errorDetail ? ' ' + res.errorDetail : '') + ' 잠시 후 다시 시도해 주세요.', 8000);
    } else if (res && res.fallbackFrom === 'chatgpt_web') {
      showToast('ChatGPT 크롬 연결이 안 되었어요. ' + (res.reason || '확장프로그램과 chatgpt.com 탭을 확인해 주세요.'), 8000);
    } else if (res && res.fallbackFrom) {
      /* v4.2.1: 실제 HTTP 상태·사유(HTTP 400 · HTTP 429 · 키 없음 등)를 배너에 함께 표시 */
      showToast('AI 연결이 안 되었어요. (' + engineName(res.fallbackFrom) + (res.errorDetail ? ' · ' + res.errorDetail : ' 키·인터넷 확인') + ')', 8000);
    }
    if (res && typeof res.used === 'number') updateUsageUI();

    setBubble(res.text, { sub: '“' + userText + '”' });
    setState('speaking');

    VoiceEngine.speak(res.text, {
      onEnd: function () {
        busy = false;
        const s = VoiceEngine.getSettings();
        if (s.autoListen && VoiceEngine.sttSupported() && !VoiceEngine.micBlocked()) {
          setTimeout(function () {
            if (!busy && state === 'speaking') {
              setState('idle');
              startVoice();
            }
          }, 380);
        } else {
          setState('idle');
        }
      }
    });
  }

  /* v4.2.3: Live 오류 문구에서 원인 유형(한도/키·권한/모델)을 판별한다. */
  function liveReasonFlags(msg) {
    const m = String(msg || '');
    const quota = /429|RESOURCE_EXHAUSTED|quota|rate.?limit|호출 한도|사용 한도|한도 초과|한도에 도달/i.test(m);
    const auth = !quota && /(^|[^0-9])(401|403)([^0-9]|$)|API 키가 거부|키가 거부|권한|PERMISSION_DENIED|UNAUTHENTICATED|invalid_api_key|invalid api key/i.test(m);
    const modelMissing = !quota && !auth && /(^|[^0-9])404([^0-9]|$)|모델을 사용할 수 없|모델 없음|not_found|not found/i.test(m);
    return { quota: quota, auth: auth, modelMissing: modelMissing };
  }

  /* v4.2.3: TTS 로 전환할 때도 실제 실패 사유를 지우지 않고 말풍선과 토스트에 그대로 보여 준다. */
  function fallbackToTts(reasonText, opts) {
    opts = opts || {};
    const cur = VoiceEngine.getSettings();
    const curProv = sessionFallbackProvider || cur.provider;
    sessionFallbackProvider = curProv === 'openai_live' ? 'openai' : 'gemini';
    updateEngineBadge();
    const text = reasonText || '실시간 음성 한도에 도달해 기존 음성(TTS)으로 자동 전환했어요.';
    showToast(text, opts.toastMs || 9000);
    setBubble(text);
    setState('idle', opts.status || '실시간 음성 연결 실패 → 기존 음성(TTS)으로 전환');
    /* 이 기기에서 브라우저 음성인식(STT)을 쓸 수 없으면 실패 사유 말풍선을 덮지 않고 글 입력을 연다. */
    if (!VoiceEngine.sttSupported() || VoiceEngine.micBlocked()) {
      showToast(text + ' 이 화면에서는 음성인식을 쓸 수 없어 글로 쓰시면 답해 드려요.', opts.toastMs || 9000);
      openQuickAsk();
      return;
    }
    startVoice({ keepBubble: true });
  }

  /* ── 음성 인식 시작 ──────────────────────────── */
  function startVoice(opts) {
    opts = opts || {};
    if (busy) return;
    const s = VoiceEngine.getSettings();
    const activeProvider = sessionFallbackProvider || s.provider;

    if (activeProvider === 'gemini_live' && global.GeminiLive) {
      if (!s.geminiKey) {
        setState('idle', '오른쪽 아래 ⚙ 관리자에서 Gemini 키를 입력해 주세요');
        setBubble('오른쪽 아래 ⚙ 관리자에서 무료 Gemini API 키를 입력하시면 사람처럼 자연스러운 음성으로 대화해요.');
        return;
      }
      const shouldGreet = s.greetOnStart && !greeted;
      greeted = true;
      closeQuickAsk();
      setState('thinking', '실시간 음성 연결 중...');
      setBubble('잠시만요, 말씀 들을 준비를 하고 있어요...');
      global.GeminiLive.start({
        apiKey: s.geminiKey,
        voiceName: 'Aoede',
        greetOnStart: shouldGreet,
        onReady: function () {
          if (!shouldGreet) {
            setState('listening');
            setBubble('네, 듣고 있어요. 편하게 말씀하세요.');
          }
        },
        onState: function (st, statusText) {
          setState(st, statusText);
          if (statusText && st === 'thinking') setBubble(statusText, { cls: 'thinking' });
        },
        onUserText: function (txt) {
          if (txt) setBubble(txt, { cls: 'say' });
        },
        onBotText: function (txt, userTxt) {
          if (txt) setBubble(txt, userTxt ? { sub: '“' + userTxt + '”' } : {});
        },
        onError: function (code, msg) {
          const m = String(msg || '').trim() || '알 수 없는 오류';
          if (code === 'ws' || code === 'timeout' || code === 'api') {
            const f = liveReasonFlags(m);
            if (f.quota) {
              fallbackToTts('Gemini Live 연결 실패 [' + m + '] → Gemini TTS로 전환했어요. 같은 키의 무료 한도(429)라면 Gemini TTS도 막힐 수 있으니 잠시 후 또는 내일 다시 시도해 주세요.');
              return;
            }
            if (f.auth || f.modelMissing) {
              showToast('Gemini Live 연결 실패 [' + m + ']' + (f.auth ? ' — ⚙ 관리자에서 Gemini 키를 확인해 주세요.' : ''), 9000);
              setBubble('Gemini Live 연결 실패 [' + m + ']' + (f.auth ? ' ⚙ 관리자에서 Gemini 키를 확인해 주세요.' : ''));
              setState('idle', 'Gemini Live 연결 실패 — 원인을 확인해 주세요');
              return;
            }
            fallbackToTts('Gemini Live 연결 실패 [' + m + '] → 기존 음성(TTS)으로 전환했어요.');
            return;
          }
          showToast(m, 9000);
          setBubble(m);
          setState('idle');
        },
        onClose: function (code, reason) {
          if (state !== 'idle') setState('idle');
        }
      });
      return;
    }

    if (activeProvider === 'openai_live' && global.OpenAILive) {
      if (!s.openaiKey) {
        setState('idle', '오른쪽 아래 ⚙ 관리자에서 OpenAI 키를 입력해 주세요');
        setBubble('오른쪽 아래 ⚙ 관리자에서 OpenAI API 키를 입력하시면 GPT Live 실시간 음성으로 대화해요.');
        return;
      }
      const shouldGreet = s.greetOnStart && !greeted;
      greeted = true;
      closeQuickAsk();
      setState('thinking', 'GPT Live 연결 중...');
      setBubble('잠시만요, 말씀 들을 준비를 하고 있어요...');
      global.OpenAILive.start({
        apiKey: s.openaiKey,
        voiceName: 'coral',
        greetOnStart: shouldGreet,
        onReady: function () {
          if (!shouldGreet) {
            setState('listening');
            setBubble('네, 듣고 있어요. 편하게 말씀하세요.');
          }
        },
        onState: function (st, statusText) {
          setState(st, statusText);
          if (statusText && st === 'thinking') setBubble(statusText, { cls: 'thinking' });
        },
        onUserText: function (txt) {
          if (txt) setBubble(txt, { cls: 'say' });
        },
        onBotText: function (txt, userTxt) {
          if (txt) setBubble(txt, userTxt ? { sub: '“' + userTxt + '”' } : {});
        },
        onError: function (code, msg) {
          const m = String(msg || '').trim() || '알 수 없는 오류';
          if (code === 'ws' || code === 'timeout' || code === 'api') {
            const f = liveReasonFlags(m);
            if (f.quota || /billing|insufficient|크레딧|잔액|결제/i.test(m)) {
              fallbackToTts('GPT Live 연결 실패 [' + m + '] → 기존 음성(TTS)으로 전환했어요. OpenAI 크레딧·결제 상태를 확인해 주세요.');
              return;
            }
            if (f.auth || f.modelMissing) {
              showToast('GPT Live 연결 실패 [' + m + ']' + (f.auth ? ' — ⚙ 관리자에서 OpenAI 키를 확인해 주세요.' : ''), 9000);
              setBubble('GPT Live 연결 실패 [' + m + ']' + (f.auth ? ' ⚙ 관리자에서 OpenAI API 키를 확인해 주세요.' : ''));
              setState('idle', 'GPT Live 연결 실패 — 원인을 확인해 주세요');
              return;
            }
            fallbackToTts('GPT Live 연결 실패 [' + m + '] → 기존 음성(TTS)으로 전환했어요.');
            return;
          }
          showToast(m, 9000);
          setBubble(m);
          setState('idle');
        },
        onClose: function (code, reason) {
          if (state !== 'idle') setState('idle');
        }
      });
      return;
    }

    if (!VoiceEngine.sttSupported() || VoiceEngine.micBlocked()) {
      showMicFallback();
      return;
    }
    greeted = true;
    closeQuickAsk();
    setState('listening', opts.keepBubble ? '기존 음성(TTS)으로 전환했어요 — 말씀하세요' : undefined);
    if (!opts.keepBubble) setBubble('네, 듣고 있어요. 편하게 말씀하세요.', { cls: '' });

    const ok = VoiceEngine.startListening({
      onInterim: function (txt) {
        if (txt) setBubble(txt, { cls: 'say' });
      },
      onFinal: function (txt) {
        handleUserText(txt);
      },
      onError: function (code, msg) {
        if (code === 'no-speech') {
          setState('idle', '말씀을 못 들었어요. 다시 한 번 눌러 주세요');
          return;
        }
        if (code === 'unsupported' || code === 'not-allowed' || code === 'service-not-allowed' ||
            code === 'audio-capture' || code === 'blocked') {
          showMicFallback();
        } else {
          showToast(msg, 5000);
          setState('idle');
        }
      },
      onEnd: function () {
        if (state === 'listening') setState('idle');
      }
    });

    if (!ok) setState('idle');
  }

  function stopVoice() {
    VoiceEngine.stopListening(false);
    if (state === 'listening') setState('idle');
  }

  function toggleConversation() {
    if (document.querySelector('.modal-backdrop:not([hidden])')) return;
    if (state === 'listening') { stopVoice(); return; }
    if (VoiceEngine.isSpeaking()) {
      VoiceEngine.cancelSpeaking();
      busy = false;
      setState('idle');
      return;
    }
    if (busy) return;
    startVoice();
  }

  function interruptAll() {
    answerToken += 1;
    busy = false;
    if (global.GeminiLive) global.GeminiLive.stop();
    if (global.OpenAILive) global.OpenAILive.stop();
    VoiceEngine.stopAll();
  }

  /* ── 원버튼 하나로 시작·대화·종료 ─────────────── */
  function onMainButton() {
    if (document.querySelector('.modal-backdrop:not([hidden])')) return;

    if (state === 'idle') {
      if (!VoiceEngine.sttSupported() || VoiceEngine.micBlocked()) {
        openExplainOrAsk();
        return;
      }
      startVoice();
      return;
    }
    endConversation();
  }

  function openExplainOrAsk() {
    if (!el.quickAsk.hidden) {
      try { el.qaInput.focus(); } catch (e) {}
      return;
    }
    showMicFallback();
  }

  /* ── 첫인사 ────────────────────────────────── */
  function speakGreeting(andListen) {
    const line = ChatBrain.greeting();
    setBubble(line);
    setState('speaking');
    busy = true;
    VoiceEngine.speak(line, {
      onEnd: function () {
        busy = false;
        if (andListen && VoiceEngine.sttSupported() && !VoiceEngine.micBlocked()) {
          startVoice();
        } else {
          setState('idle');
        }
      }
    });
  }

  /* ── 처음화면 / 대화 종료 ────────────────────── */
  function goHome() {
    interruptAll();
    ChatBrain.reset();
    greeted = true;
    const s = VoiceEngine.getSettings();
    if (s.greetOnStart) {
      speakGreeting();
    } else {
      setBubble('무엇이든 편하게 말씀하세요!');
      setState('idle');
      showToast('처음 화면으로 돌아왔어요', 2600);
    }
    if (s.wakeEnabled) VoiceEngine.startWakeWatch();
  }

  function endConversation() {
    interruptAll();
    ChatBrain.reset();
    greeted = true;
    closeQuickAsk();
    setBubble('대화를 마쳤어요. 다시 하시려면 가운데 큰 버튼을 눌러 주세요.');
    setState('idle', '대화를 종료했어요');
    showToast('듣기와 말하기를 멈췄어요', 2600);
  }

  function exitToLauncher() {
    interruptAll();
    VoiceEngine.stopWakeWatch();
    try {
      global.postMessage({ source: 'AIRPASS_APP', type: 'CLOSE_CHATGPT' }, '*');
    } catch (e) {}
    try {
      // 통합 앱(PWA·APK)의 하위 화면: 처음 화면(통합 UI)으로 돌아간다
      if (/^https?:$/.test(global.location.protocol) && global.parent === global) {
        global.location.href = '../index.html';
        return;
      }
    } catch (e) {}
    try {
      const params = new URLSearchParams(global.location.search || '');
      const ret = params.get('return');
      if (global.parent && global.parent !== global) {
        global.parent.postMessage({ type: 'airpass:close', source: 'airpass' }, '*');
        return;
      }
      if (ret) {
        global.location.href = ret;
        return;
      }
      if (global.opener && !global.opener.closed) {
        global.close();
        return;
      }
      global.close();
      if (global.history && global.history.length > 1) {
        global.history.back();
        return;
      }
    } catch (e) {}
    showToast('창을 닫아 통합 화면으로 돌아가 주세요.', 3000);
  }

  /* ── 설정 모달 ──────────────────────────────── */
  function updateUsageUI() {
    if (!el.usageNow) return;
    const s = VoiceEngine.getSettings();
    const limit = parseInt(el.limitRange.value, 10) || s.dailyLimit;
    const q = ChatBrain.usageInfo(Object.assign({}, s, { dailyLimit: limit }));
    el.usageNow.textContent = q.count + ' / ' + q.limit + '회';
    el.limitVal.textContent = q.limit + '회';
    const pct = Math.min(100, Math.round((q.count / q.limit) * 100));
    el.usageBar.style.width = pct + '%';
    el.usageBarWrap.classList.toggle('warn', q.reached);
  }

  const ADMIN_PIN_KEY = 'airpass_admin_pin_v1';
  let secretClicks = 0;
  let secretTimer = null;

  function getAdminPin() {
    try { return global.localStorage.getItem(ADMIN_PIN_KEY) || '1234'; } catch (e) { return '1234'; }
  }

  function setAdminPin(pin) {
    try { global.localStorage.setItem(ADMIN_PIN_KEY, pin); } catch (e) {}
  }

  function openSettings() {
    const s = VoiceEngine.getSettings();
    el.rateRange.value = s.rate;
    el.pitchRange.value = s.pitch;
    el.volumeRange.value = s.volume;
    el.rateVal.textContent = Number(s.rate).toFixed(2) + 'x';
    el.pitchVal.textContent = Number(s.pitch).toFixed(2);
    el.volumeVal.textContent = Math.round(Number(s.volume) * 100) + '%';
    el.greetOnStart.checked = !!s.greetOnStart;
    el.autoListen.checked = !!s.autoListen;
    el.wakeEnabled.checked = !!s.wakeEnabled;
    el.wakeWord.value = s.wakeWord || '';
    el.oneButtonMode.checked = s.oneButton !== false;
    setProviderSeg(s.provider);

    const voices = VoiceEngine.getVoices();
    el.voiceSelect.innerHTML = '';
    const auto = document.createElement('option');
    auto.value = '';
    auto.textContent = voices.length ? '자동 (한국어 목소리)' : '자동 (이 기기의 기본 목소리)';
    el.voiceSelect.appendChild(auto);
    voices.forEach(function (v) {
      const o = document.createElement('option');
      o.value = v.voiceURI;
      o.textContent = v.name + (v.lang ? ' · ' + v.lang : '');
      el.voiceSelect.appendChild(o);
    });
    el.voiceSelect.value = s.voiceURI || '';

    el.settingsModal.hidden = false;
    el.rateRange.focus();
  }

  function closeSettings() {
    VoiceEngine.cancelSpeaking();
    if (VoiceEngine.cancelPreview) VoiceEngine.cancelPreview();
    el.settingsModal.hidden = true;
  }

  function openPinModal() {
    if (!el.pinModal) return;
    el.adminPinInput.value = '';
    el.pinModal.hidden = false;
    setTimeout(function () { el.adminPinInput.focus(); }, 60);
  }

  function closePinModal() {
    if (el.pinModal) el.pinModal.hidden = true;
  }

  function updateMemoryCount() {
    if (!global.MemoryStore) return;
    if (el.memoryCount) el.memoryCount.textContent = String(global.MemoryStore.count());
    if (el.permCount) el.permCount.textContent = String(global.MemoryStore.permanentCount ? global.MemoryStore.permanentCount() : 0);
    if (el.memTabHistoryCount) el.memTabHistoryCount.textContent = String(global.MemoryStore.count());
    if (el.memTabPermanentCount) el.memTabPermanentCount.textContent = String(global.MemoryStore.permanentCount ? global.MemoryStore.permanentCount() : 0);
  }

  var memTab = 'history';
  function setMemoryTab(tab) {
    memTab = tab === 'permanent' ? 'permanent' : 'history';
    if (el.memoryListBox) el.memoryListBox.style.display = memTab === 'history' ? 'flex' : 'none';
    if (el.memPermanentPane) el.memPermanentPane.style.display = memTab === 'permanent' ? 'block' : 'none';
    if (el.memTabHistory) { el.memTabHistory.style.background = memTab === 'history' ? '#0d9488' : ''; el.memTabHistory.style.color = memTab === 'history' ? '#fff' : ''; el.memTabHistory.style.borderColor = memTab === 'history' ? '#0d9488' : ''; }
    if (el.memTabPermanent) { el.memTabPermanent.style.background = memTab === 'permanent' ? '#0d9488' : ''; el.memTabPermanent.style.color = memTab === 'permanent' ? '#fff' : ''; el.memTabPermanent.style.borderColor = memTab === 'permanent' ? '#0d9488' : ''; }
    if (el.memoryModalClear) el.memoryModalClear.style.display = memTab === 'history' ? '' : 'none';
    if (memTab === 'permanent') renderPermanentList(); else renderMemoryList();
    updateMemoryCount();
  }

  function renderPermanentList() {
    if (!el.memPermanentList) return;
    var list = (global.MemoryStore && global.MemoryStore.permanentList) ? global.MemoryStore.permanentList() : [];
    el.memPermanentList.innerHTML = '';
    if (!list.length) {
      var empty = document.createElement('div');
      empty.style.cssText = 'padding:30px 16px;text-align:center;color:#94a3b8;font-size:19px;';
      empty.textContent = '아직 영구 기억이 없어요. 대화 중 “다음 주 화요일 2시 서울병원 진료”처럼 일정을 말씀하시면 자동으로 여기에 저장됩니다.';
      el.memPermanentList.appendChild(empty);
      return;
    }
    list.slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); }).forEach(function (item) {
      var card = document.createElement('div');
      card.style.cssText = 'background:#fffbeb;border:2px solid #fde68a;border-radius:14px;padding:14px 16px;display:flex;align-items:flex-start;gap:12px;';
      var txt = document.createElement('div');
      txt.style.cssText = 'flex:1;display:flex;flex-direction:column;gap:4px;';
      var k = document.createElement('div');
      k.style.cssText = 'font-size:14px;font-weight:900;color:#b45309;';
      k.textContent = '📌 ' + (item.kind || '중요 메모') + (item.t ? ' · ' + item.t : '') + (item.src === 'auto' ? ' · 자동 저장' : ' · 직접 추가');
      var t = document.createElement('div');
      t.style.cssText = 'font-size:20px;font-weight:800;color:#0f172a;line-height:1.4;';
      t.textContent = item.text;
      txt.appendChild(k); txt.appendChild(t);
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'ghost-btn tiny';
      del.textContent = '🗑 삭제';
      del.addEventListener('click', function () {
        if (global.MemoryStore) global.MemoryStore.removePermanent(item.id);
        renderPermanentList();
        updateMemoryCount();
        showToast('영구 기억에서 지웠어요.', 2500);
      });
      card.appendChild(txt); card.appendChild(del);
      el.memPermanentList.appendChild(card);
    });
  }

  function renderMemoryList() {
    if (!el.memoryListBox) return;
    const list = (global.MemoryStore && global.MemoryStore.list) ? global.MemoryStore.list() : [];
    el.memoryListBox.innerHTML = '';
    if (!list.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'padding:36px 16px;text-align:center;color:#94a3b8;font-size:20px;';
      empty.textContent = '아직 저장된 대화 기록이 없어요.';
      el.memoryListBox.appendChild(empty);
      return;
    }
    list.slice().reverse().forEach(function (item) {
      const card = document.createElement('div');
      card.style.cssText = 'background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:14px 18px;display:flex;flex-direction:column;gap:6px;';
      const tm = document.createElement('div');
      tm.style.cssText = 'font-size:15px;color:#64748b;font-weight:700;';
      tm.textContent = item.t || '';
      card.appendChild(tm);
      if (item.u) {
        const u = document.createElement('div');
        u.style.cssText = 'font-size:19px;color:#0f172a;';
        u.textContent = '어르신: ' + item.u;
        card.appendChild(u);
      }
      if (item.b) {
        const b = document.createElement('div');
        b.style.cssText = 'font-size:19px;color:#1d4ed8;';
        b.textContent = '비서: ' + item.b;
        card.appendChild(b);
      }
      el.memoryListBox.appendChild(card);
    });
  }

  function openMemoryModal() {
    if (!el.memoryModal) return;
    if (global.MemoryStore && global.MemoryStore.syncFromServer) { try { global.MemoryStore.syncFromServer(); } catch (e) {} }
    setMemoryTab('history');
    el.memoryModal.hidden = false;
  }

  function closeMemoryModal() {
    if (el.memoryModal) el.memoryModal.hidden = true;
  }

  function openAdminModal() {
    if (!el.adminModal) return;
    const s = VoiceEngine.getSettings();
    if (el.openaiKey) el.openaiKey.value = s.openaiKey || '';
    if (el.geminiKey) el.geminiKey.value = s.geminiKey || '';
    if (el.geminiModel) el.geminiModel.value = s.geminiModel || VoiceEngine.GEMINI_MODEL_DEFAULT;
    if (el.limitRange) el.limitRange.value = s.dailyLimit;
    if (el.newAdminPin) el.newAdminPin.value = '';
    updateUsageUI();
    updateMemoryCount();
    checkBridgeStatus(true);
    el.adminModal.hidden = false;
  }

  function closeAdminModal() {
    if (el.adminModal) el.adminModal.hidden = true;
  }

  function submitPin() {
    const val = (el.adminPinInput && el.adminPinInput.value || '').trim();
    if (val === getAdminPin()) {
      closePinModal();
      openAdminModal();
    } else {
      showToast('비밀번호가 맞지 않아요.', 3000);
      if (el.adminPinInput) { el.adminPinInput.value = ''; el.adminPinInput.focus(); }
    }
  }

  function saveAdminForm() {
    /* v4.2.1: API 키에 섞인 공백·줄바꿈·전각공백·제로폭 문자를 저장 전에 자동으로 지운다. */
    const rawOpenAI = el.openaiKey ? el.openaiKey.value : '';
    const rawGemini = el.geminiKey ? el.geminiKey.value : '';
    const cleanOpenAI = VoiceEngine.normalizeApiKey(rawOpenAI);
    const cleanGemini = VoiceEngine.normalizeApiKey(rawGemini);
    const patch = {
      openaiKey: cleanOpenAI,
      geminiKey: cleanGemini,
      geminiModel: (el.geminiModel && el.geminiModel.value) || VoiceEngine.GEMINI_MODEL_DEFAULT,
      dailyLimit: el.limitRange ? (parseInt(el.limitRange.value, 10) || 200) : 200
    };
    const newPin = el.newAdminPin ? el.newAdminPin.value.trim() : '';
    if (newPin) {
      setAdminPin(newPin);
    }
    sessionFallbackProvider = null;
    VoiceEngine.saveSettings(patch);
    updateEngineBadge();
    closeAdminModal();
    const notes = [];
    if ((rawOpenAI && rawOpenAI !== cleanOpenAI) || (rawGemini && rawGemini !== cleanGemini)) {
      notes.push('API 키의 공백·줄바꿈을 자동으로 지웠어요.');
    }
    if (cleanOpenAI && !VoiceEngine.isOpenAIKeyFormat(cleanOpenAI)) notes.push('OpenAI 키 형식을 확인해 주세요(sk-…).');
    if (cleanGemini && !VoiceEngine.isGeminiKeyFormat(cleanGemini)) notes.push('Gemini 키가 너무 짧아요(' + cleanGemini.length + '자) — 다시 확인해 주세요.');
    showToast('관리자 설정을 저장했어요.' + (notes.length ? ' ' + notes.join(' ') : ''), notes.length ? 6500 : 3500);
  }

  function setProviderSeg(provider) {
    Array.prototype.forEach.call(el.providerSeg.querySelectorAll('button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-provider') === provider);
    });
    el.provider = provider;
  }

  /* ── ChatGPT 크롬(무료) 연결 상태 ─────────────── */
  let bridgeChecking = false;

  function setBridgeStatus(kind, text) {
    if (!el.bridgeStatus) return;
    el.bridgeStatus.textContent = text;
    el.bridgeDot.className = 'bridge-dot ' + kind;
    el.chatgptBridge.classList.toggle('connected', kind === 'ok');
  }

  function checkBridgeStatus(quiet) {
    if (!el.bridgeStatus) return Promise.resolve(null);
    if (bridgeChecking) return Promise.resolve(null);
    bridgeChecking = true;
    if (el.bridgeCheckBtn) el.bridgeCheckBtn.disabled = true;
    setBridgeStatus('checking', '연결 확인 중...');

    return ChatBrain.checkBridge().then(function (st) {
      if (!st || !st.bridgeReady) {
        setBridgeStatus('off', '확장프로그램 미감지 · 설치와 “파일 URL 액세스 허용”을 확인해 주세요');
      } else if (!st.ok) {
        setBridgeStatus('off', '확장프로그램이 응답하지 않아요 · 새로고침(F5)해 주세요');
      } else if (!st.connectedChatGptTabs) {
        setBridgeStatus('warn', st.chatGptTabsOpen
          ? 'chatgpt.com 탭 ' + st.chatGptTabsOpen + '개 열림 · 그 창을 새로고침(F5)해 주세요'
          : '연결 대기 · 크롬에 chatgpt.com 로그인 창을 열어 주세요');
      } else {
        setBridgeStatus('ok', '연결됨 (ChatGPT 탭 ' + st.connectedChatGptTabs + '개)');
      }
      if (!quiet) {
        showToast(st && st.connected ? 'ChatGPT 크롬에 연결되었어요.' : '아직 연결되지 않았어요. 안내 순서대로 확인해 주세요.', 4500);
      }
      return st;
    }).catch(function () {
      setBridgeStatus('off', '연결을 확인하지 못했어요 · 새로고침(F5)해 주세요');
      return null;
    }).then(function (st) {
      bridgeChecking = false;
      if (el.bridgeCheckBtn) el.bridgeCheckBtn.disabled = false;
      return st;
    });
  }

  function readForm() {
    return {
      rate: parseFloat(el.rateRange.value),
      pitch: parseFloat(el.pitchRange.value),
      volume: parseFloat(el.volumeRange.value),
      voiceURI: el.voiceSelect.value,
      greetOnStart: el.greetOnStart.checked,
      autoListen: el.autoListen.checked,
      wakeEnabled: el.wakeEnabled.checked,
      wakeWord: el.wakeWord.value.trim() || '이보게',
      oneButton: el.oneButtonMode.checked,
      provider: el.provider || 'gemini_live'
    };
  }

  function saveForm() {
    const next = readForm();
    sessionFallbackProvider = null;
    const saved = VoiceEngine.saveSettings(next);
    updateEngineBadge();
    applyMode();
    closeSettings();

    if (saved.provider === 'chatgpt_web') {
      try { global.postMessage({ source: 'AIRPASS_APP', type: 'ENSURE_CHATGPT' }, '*'); } catch (e) {}
      showToast('설정을 저장했어요. ChatGPT 크롬(무료)으로 답합니다.', 4500);
      checkBridgeStatus(true);
    } else {
      const key = (saved.provider === 'gemini' || saved.provider === 'gemini_live') ? saved.geminiKey : saved.openaiKey;
      if (!key) {
        showToast('설정을 저장했어요. ' + engineName(saved.provider) + ' API 키가 필요하면 상단 왼쪽 로고를 5번 눌러 입력하세요.', 5000);
      } else {
        showToast('설정을 저장했어요. ' + engineName(saved.provider) + '로 답합니다.', 3500);
      }
    }

    if (saved.wakeEnabled && !VoiceEngine.micBlocked()) VoiceEngine.startWakeWatch();
    else VoiceEngine.stopWakeWatch();
  }

  /* ── 이벤트 연결 ─────────────────────────────── */
  function bind() {
    el.micBtn.addEventListener('click', onMainButton);

    el.homeBtn.addEventListener('click', goHome);
    el.stopBtn.addEventListener('click', endConversation);
    el.settingsBtn.addEventListener('click', openSettings);
    el.adminBtn.addEventListener('click', openSettings);
    if (el.exitBtn) el.exitBtn.addEventListener('click', exitToLauncher);
    el.engineBadge.addEventListener('click', openSettings);

    el.settingsClose.addEventListener('click', closeSettings);
    el.settingsCancel.addEventListener('click', closeSettings);

    if (el.brandSecretTrigger) {
      el.brandSecretTrigger.addEventListener('click', function () {
        secretClicks += 1;
        clearTimeout(secretTimer);
        if (secretClicks >= 5) {
          secretClicks = 0;
          openPinModal();
        } else {
          secretTimer = setTimeout(function () { secretClicks = 0; }, 2200);
        }
      });
    }
    if (el.pinClose) el.pinClose.addEventListener('click', closePinModal);
    if (el.pinCancel) el.pinCancel.addEventListener('click', closePinModal);
    if (el.pinConfirm) el.pinConfirm.addEventListener('click', submitPin);
    if (el.adminPinInput) {
      el.adminPinInput.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') { ev.preventDefault(); submitPin(); }
      });
    }
    if (el.adminClose) el.adminClose.addEventListener('click', closeAdminModal);
    if (el.adminCancel) el.adminCancel.addEventListener('click', closeAdminModal);
    if (el.adminSave) el.adminSave.addEventListener('click', saveAdminForm);

    global.addEventListener('beforeunload', function () {
      try { global.postMessage({ source: 'AIRPASS_APP', type: 'CLOSE_CHATGPT' }, '*'); } catch (e) {}
    });
    el.settingsModal.addEventListener('click', function (ev) {
      if (ev.target === el.settingsModal) closeSettings();
    });

    Array.prototype.forEach.call(el.providerSeg.querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        const p = b.getAttribute('data-provider');
        setProviderSeg(p);
        if (p === 'gemini' || p === 'gemini_live') el.geminiKey.focus();
        if (p === 'openai' || p === 'openai_live') el.openaiKey.focus();
        if (p === 'openai') el.openaiKey.focus();
      });
    });

    if (el.bridgeCheckBtn) {
      el.bridgeCheckBtn.addEventListener('click', function () { checkBridgeStatus(false); });
    }

    el.rateRange.addEventListener('input', function () {
      el.rateVal.textContent = parseFloat(el.rateRange.value).toFixed(2) + 'x';
    });
    el.pitchRange.addEventListener('input', function () {
      el.pitchVal.textContent = parseFloat(el.pitchRange.value).toFixed(2);
    });
    el.volumeRange.addEventListener('input', function () {
      el.volumeVal.textContent = Math.round(parseFloat(el.volumeRange.value) * 100) + '%';
    });
    el.limitRange.addEventListener('input', function () {
      updateUsageUI();
    });

    el.usageResetBtn.addEventListener('click', function () {
      ChatBrain.resetUsage();
      updateUsageUI();
      showToast('오늘 AI 호출 수를 0으로 되돌렸어요.', 3000);
    });
    if (el.memoryResetBtn) {
      el.memoryResetBtn.addEventListener('click', function () {
        if (global.MemoryStore) global.MemoryStore.clear();
        updateMemoryCount();
        showToast('저장된 이전 대화 기억을 깨끗이 지웠어요.', 3000);
      });
    }
    if (el.memoryViewBtn) {
      el.memoryViewBtn.addEventListener('click', openMemoryModal);
    }
    if (el.memoryClose) el.memoryClose.addEventListener('click', closeMemoryModal);
    if (el.memoryModalClose) el.memoryModalClose.addEventListener('click', closeMemoryModal);
    if (el.memoryModalClear) {
      el.memoryModalClear.addEventListener('click', function () {
        if (global.MemoryStore) global.MemoryStore.clear();
        updateMemoryCount();
        renderMemoryList();
        showToast('저장된 이전 대화 기억을 깨끗이 지웠어요.', 3000);
      });
    }
    if (el.memoryModal) {
      el.memoryModal.addEventListener('click', function (ev) {
        if (ev.target === el.memoryModal) closeMemoryModal();
      });
    }
    if (el.memTabHistory) el.memTabHistory.addEventListener('click', function () { setMemoryTab('history'); });
    if (el.memTabPermanent) el.memTabPermanent.addEventListener('click', function () { setMemoryTab('permanent'); });
    if (el.memPermAddBtn) el.memPermAddBtn.addEventListener('click', function () {
      var v = (el.memPermInput && el.memPermInput.value || '').trim();
      if (!v) { showToast('영구 기억에 저장할 내용을 적어 주세요.', 3000); return; }
      if (global.MemoryStore) global.MemoryStore.addPermanent(v, (el.memPermKind && el.memPermKind.value) || '중요 메모', 'manual');
      if (el.memPermInput) el.memPermInput.value = '';
      renderPermanentList();
      updateMemoryCount();
      showToast('📌 영구 기억에 저장했어요.', 3000);
    });
    if (el.memPermInput) el.memPermInput.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); if (el.memPermAddBtn) el.memPermAddBtn.click(); }
    });
    global.addEventListener('maeumon-grandma-memory-synced', function () {
      updateMemoryCount();
      if (el.memoryModal && !el.memoryModal.hidden) { if (memTab === 'permanent') renderPermanentList(); else renderMemoryList(); }
    });

    el.testVoiceBtn.addEventListener('click', function () {
      const next = readForm();
      VoiceEngine.previewSpeak('안녕하세요, 오늘도 건강하세요. 저는 어르신 말벗이에요.', next);
    });

    el.settingsSave.addEventListener('click', saveForm);

    Array.prototype.forEach.call(el.quickChips.querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        handleUserText(b.getAttribute('data-q'));
      });
    });

    el.textForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      const txt = el.textInput.value;
      el.textInput.value = '';
      handleUserText(txt);
    });

    el.qaForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      const txt = el.qaInput.value;
      el.qaInput.value = '';
      closeQuickAsk();
      handleUserText(txt);
    });
    el.qaClose.addEventListener('click', closeQuickAsk);

    global.addEventListener('resize', fitStage);
    global.addEventListener('orientationchange', function () { setTimeout(fitStage, 120); });

    VoiceEngine.init({
      onToggle: toggleConversation,
      onHome: goHome,
      onWake: function (heard) {
        const word = VoiceEngine.getSettings().wakeWord || '';
        showToast('“' + (heard || word) + '” 하고 불러 주셨어요', 2500);
        startVoice();
      },
      onError: function () {}
    });
  }

  /* ── 시작 ──────────────────────────────────── */
  function cache() {
    el.stage = document.getElementById('stage');
    el.clockDate = document.getElementById('clockDate');
    el.clockTime = document.getElementById('clockTime');
    el.engineBadge = document.getElementById('engineBadge');
    el.bubble = document.getElementById('bubble');
    el.bubbleSub = document.getElementById('bubbleSub');
    el.bubbleText = document.getElementById('bubbleText');
    el.statusText = document.getElementById('statusText');
    el.micBtn = document.getElementById('micBtn');
    el.micLabel = document.getElementById('micLabel');
    el.homeBtn = document.getElementById('homeBtn');
    el.stopBtn = document.getElementById('stopBtn');
    el.settingsBtn = document.getElementById('settingsBtn');
    el.adminBtn = document.getElementById('adminBtn');
    el.exitBtn = document.getElementById('exitBtn');
    el.quickAsk = document.getElementById('quickAsk');
    el.qaForm = document.getElementById('qaForm');
    el.qaInput = document.getElementById('qaInput');
    el.qaClose = document.getElementById('qaClose');
    el.toast = document.getElementById('toast');
    el.textForm = document.getElementById('textForm');
    el.textInput = document.getElementById('textInput');
    el.quickChips = document.getElementById('quickChips');
    el.settingsModal = document.getElementById('settingsModal');
    el.settingsClose = document.getElementById('settingsClose');
    el.settingsCancel = document.getElementById('settingsCancel');
    el.settingsSave = document.getElementById('settingsSave');
    el.providerSeg = document.getElementById('providerSeg');
    el.rateRange = document.getElementById('rateRange');
    el.rateVal = document.getElementById('rateVal');
    el.pitchRange = document.getElementById('pitchRange');
    el.pitchVal = document.getElementById('pitchVal');
    el.volumeRange = document.getElementById('volumeRange');
    el.volumeVal = document.getElementById('volumeVal');
    el.voiceSelect = document.getElementById('voiceSelect');
    el.greetOnStart = document.getElementById('greetOnStart');
    el.autoListen = document.getElementById('autoListen');
    el.wakeEnabled = document.getElementById('wakeEnabled');
    el.wakeWord = document.getElementById('wakeWord');
    el.oneButtonMode = document.getElementById('oneButtonMode');
    el.openaiKey = document.getElementById('openaiKey');
    el.geminiKey = document.getElementById('geminiKey');
    el.testVoiceBtn = document.getElementById('testVoiceBtn');
    el.openaiField = document.getElementById('openaiField');
    el.geminiField = document.getElementById('geminiField');
    el.geminiModel = document.getElementById('geminiModel');
    el.geminiModelField = document.getElementById('geminiModelField');
    el.geminiGuide = document.getElementById('geminiGuide');
    el.openaiNote = document.getElementById('openaiNote');
    el.chatgptBridge = document.getElementById('chatgptBridge');
    el.bridgeStatus = document.getElementById('bridgeStatus');
    el.bridgeDot = document.getElementById('bridgeDot');
    el.bridgeCheckBtn = document.getElementById('bridgeCheckBtn');
    el.limitRange = document.getElementById('limitRange');
    el.limitVal = document.getElementById('limitVal');
    el.usageNow = document.getElementById('usageNow');
    el.usageBar = document.getElementById('usageBar');
    el.usageBarWrap = document.getElementById('usageBarWrap');
    el.usageResetBtn = document.getElementById('usageResetBtn');
    el.memoryResetBtn = document.getElementById('memoryResetBtn');
    el.memoryViewBtn = document.getElementById('memoryViewBtn');
    el.memoryCount = document.getElementById('memoryCount');
    el.memoryModal = document.getElementById('memoryModal');
    el.memoryListBox = document.getElementById('memoryListBox');
    el.memoryClose = document.getElementById('memoryClose');
    el.memoryModalClose = document.getElementById('memoryModalClose');
    el.memoryModalClear = document.getElementById('memoryModalClear');
    el.permCount = document.getElementById('permCount');
    el.memTabHistory = document.getElementById('memTabHistory');
    el.memTabPermanent = document.getElementById('memTabPermanent');
    el.memTabHistoryCount = document.getElementById('memTabHistoryCount');
    el.memTabPermanentCount = document.getElementById('memTabPermanentCount');
    el.memPermanentPane = document.getElementById('memPermanentPane');
    el.memPermanentList = document.getElementById('memPermanentList');
    el.memPermInput = document.getElementById('memPermInput');
    el.memPermKind = document.getElementById('memPermKind');
    el.memPermAddBtn = document.getElementById('memPermAddBtn');
    el.brandSecretTrigger = document.getElementById('brandSecretTrigger');
    el.pinModal = document.getElementById('pinModal');
    el.pinClose = document.getElementById('pinClose');
    el.pinCancel = document.getElementById('pinCancel');
    el.pinConfirm = document.getElementById('pinConfirm');
    el.adminPinInput = document.getElementById('adminPinInput');
    el.adminModal = document.getElementById('adminModal');
    el.adminClose = document.getElementById('adminClose');
    el.adminCancel = document.getElementById('adminCancel');
    el.adminSave = document.getElementById('adminSave');
    el.newAdminPin = document.getElementById('newAdminPin');
  }

  function boot() {
    cache();
    fitStage();
    tickClock();
    clockTimer = setInterval(tickClock, 1000);
    bind();
    updateEngineBadge();
    applyMode();
    setState('idle');
    setBubble('무엇이든 편하게 말씀하세요!');

    const s = VoiceEngine.getSettings();
    if (s.provider === 'chatgpt_web') {
      setTimeout(function () {
        try { global.postMessage({ source: 'AIRPASS_APP', type: 'ENSURE_CHATGPT' }, '*'); } catch (e) {}
      }, 300);
    }
    setTimeout(function () {
      if (state !== 'idle' || busy) return;
      if (s.provider === 'gemini_live' || s.provider === 'openai_live') {
        startVoice();
      } else if (s.greetOnStart && !greeted) {
        greeted = true;
        speakGreeting(true);
      } else if (VoiceEngine.sttSupported() && !VoiceEngine.micBlocked()) {
        startVoice();
      }
    }, 450);
    if (s.wakeEnabled) {
      setTimeout(function () {
        if (!VoiceEngine.micBlocked()) VoiceEngine.startWakeWatch();
      }, 2500);
    }
  }

  global.__AIRPASS = {
    getState: function () { return state; },
    getSettings: function () { return VoiceEngine.getSettings(); },
    handleUserText: handleUserText,
    goHome: goHome,
    endConversation: endConversation,
    openSettings: openSettings,
    applyMode: applyMode,
    updateUsageUI: updateUsageUI,
    checkBridgeStatus: checkBridgeStatus,
    sttSupported: function () { return VoiceEngine.sttSupported(); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
