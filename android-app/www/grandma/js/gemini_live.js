/* ============================================================
   gemini_live.js — Gemini Live 실시간 양방향 음성 대화 (WebSocket)
   - 입력: 브라우저 마이크 -> 16kHz 16-bit PCM mono -> BidiGenerateContent
   - 출력: 24kHz 16-bit PCM mono -> Web Audio API 큐 재생 (즉시 끼어들기 지원)
   - v4.2.1: 모델을 현행 'gemini-live-1'(무료 티어 Google 검색 지원)로 올리고,
             키 정규화·형식 검사·서버 오류(400/401/429/404) 안내를 추가
   - v4.2.2: AIza… 접두어 하드 차단 제거 — 접두어와 무관하게 정규화한 키를
             그대로 서버로 보내고 실제 서버 오류(401/403/400)로만 안내
   - v4.2.3: Gemini Live 서버는 JSON 프레임을 '바이너리(Blob/ArrayBuffer)'로 보낸다.
             v4.2.2 이전에는 String(ev.data) → "[object Blob]" 이 되어 JSON.parse 가 실패,
             setupComplete 를 놓친 채 6초 타임아웃 → TTS 전환으로만 보였다.
             binaryType='arraybuffer' + 문자열/Blob/ArrayBuffer 프레임 파서로 수정.
             close 코드·서버 사유·모델 오류를 항상 raw code/reason 과 함께 표시.
   ============================================================ */
(function (global) {
  'use strict';

  const WS_ENDPOINT =
    'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';
  /* v4.2.1: 2026-12-16 출시 현행 프로덕션 Live 모델(무료 티어에서 Google 검색 grounding 지원).
     레거시 'gemini-2.5-flash-native-audio-latest' 는 2027-03-31 종료 예정이라 교체했다. */
  const LIVE_MODEL = 'models/gemini-live-1';
  const INPUT_RATE = 16000;
  const OUTPUT_RATE = 24000;

  (function initGeo() {
    if (global.__AIRPASS_LOC_INIT) return;
    global.__AIRPASS_LOC_INIT = true;
    global.__AIRPASS_LOC = global.__AIRPASS_LOC || '';
    if (!global.navigator || !global.navigator.geolocation) return;
    function fetchLoc() {
      try {
        global.navigator.geolocation.getCurrentPosition(function (pos) {
          const lat = pos.coords.latitude.toFixed(4);
          const lon = pos.coords.longitude.toFixed(4);
          global.__AIRPASS_LOC = '위도 ' + lat + ', 경도 ' + lon;
          global.fetch('https://nominatim.openstreetmap.org/reverse?format=json&lat=' + lat + '&lon=' + lon + '&accept-language=ko')
            .then(function (r) { return r.json(); })
            .then(function (d) {
              if (d && d.address) {
                const a = d.address;
                const name = [a.province || a.state, a.city || a.county, a.borough || a.town || a.village || a.suburb].filter(Boolean).join(' ');
                if (name) global.__AIRPASS_LOC = name + ' (' + lat + ', ' + lon + ')';
              }
            }).catch(function () {});
        }, function () {}, { enableHighAccuracy: false, timeout: 5000, maximumAge: 600000 });
      } catch (e) {}
    }
    if (global.navigator.permissions && global.navigator.permissions.query) {
      global.navigator.permissions.query({ name: 'geolocation' }).then(function (st) {
        if (st && st.state === 'granted') fetchLoc();
      }).catch(function () {});
    }
  })();

  function buildSystemPrompt() {
    const now = new Date();
    const dateStr = now.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
    const timeStr = now.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    const locLine = global.__AIRPASS_LOC
      ? ('현재 사용자 위치는 ' + global.__AIRPASS_LOC + '입니다. 지역을 따로 말하지 않으면 이 위치 기준으로 날씨·주변 정보를 답하세요.')
      : '';
    const memLine = (global.MemoryStore && global.MemoryStore.buildPrompt)
      ? global.MemoryStore.buildPrompt()
      : '';
    return [
      '당신은 대한민국 경로당 어르신의 다정하고 공손한 손녀 같은 AI 말벗 "할머니비서"입니다.',
      '현재 한국 기준 날짜는 ' + dateStr + ', 시각은 ' + timeStr + '입니다.',
      locLine,
      '날씨·날짜·뉴스 같은 실시간 정보가 필요하면 반드시 검색 도구를 사용해 정확한 최신 정보로 답하세요.',
      '중요: 오늘 날짜 기준 현재 대통령·정치인·최신 뉴스·날씨·주가 등 시점에 따라 변하는 질문은 절대 학습 당시 예전 기억으로 대답하지 마세요. 반드시 googleSearch/웹 검색 도구로 현재 사실을 먼저 확인한 뒤 답하고, 검색이 불가능하거나 확실하지 않으면 \'지금은 최신 정보를 확인할 수 없어요\'라고 솔직하게 답하세요.',
      '항상 따뜻한 한국어 존댓말을 쓰고, 한 번에 2~3문장 이내로 또박또박 쉽게 말씀하세요.',
      '어르신의 건강, 식사, 잠자리, 날씨, 기분을 살뜰히 챙기고, 어르신이 말씀하시는 도중에 부르면 바로 멈추고 귀 기울이세요.',
      memLine
    ].filter(Boolean).join('\n');
  }

  let ws = null;
  let active = false;
  let setupDone = false;
  let connectTimer = null;
  let micStream = null;
  let capCtx = null;
  let capSource = null;
  let capProc = null;
  let playCtx = null;
  let nextPlayTime = 0;
  let activeSources = [];
  let outTranscript = '';
  let inTranscript = '';
  let wsErrorReported = false;

  let cb = {
    onReady: null,
    onState: null,
    onUserText: null,
    onBotText: null,
    onError: null,
    onClose: null
  };

  function supported() {
    return !!(
      global.WebSocket &&
      global.navigator &&
      global.navigator.mediaDevices &&
      global.navigator.mediaDevices.getUserMedia &&
      (global.AudioContext || global.webkitAudioContext)
    );
  }

  function isActive() {
    return active;
  }

  /* v4.2: 마이크 오류를 원인별로 정확하게 구분해 안내한다 (err.name 기준) */
  function micErrorMessage(err) {
    var name = (err && err.name) ? String(err.name) : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return '마이크 권한이 꺼져 있어요. 설정 → 앱 → 마음On 프로 → 권한 → 마이크를 허용해 주세요.';
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return '연결된 마이크를 찾을 수 없어요. USB 마이크/웹캠 연결을 확인해 주세요.';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return '다른 앱이 마이크를 사용 중이에요. 닫고 다시 눌러 주세요.';
    }
    return '마이크를 열지 못했어요' + (name ? ' (' + name + ')' : '') + '. 다시 눌러 주세요.';
  }

  /* v4.2.1: API 키 정규화 — 공백·줄바꿈·전각공백·제로폭 문자를 모두 제거 */
  function normalizeApiKey(raw) {
    return String(raw == null ? '' : raw)
      .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
      .replace(/[\s\u00A0\u3000]+/g, '');
  }

  /* v4.2.2: Gemini 키는 AIza… 외의 접두어(AQ.… 등)도 정상 동작한다.
     접두어를 강제하지 않고 빈 값·너무 짧은 값(8자 미만)만 로컬에서 거른다.
     나머지는 정규화한 그대로 Gemini 서버로 보내고, 실제 서버 오류(401/403/400)로 안내한다. */
  function isGeminiKeyFormat(key) {
    return String(key || '').length >= 8;
  }

  function keyErrorMessage(key) {
    if (!key) return '⚙ 관리자에서 Gemini 무료 API 키를 먼저 입력해 주세요.';
    return 'Gemini API 키가 너무 짧아요 (' + String(key).length + '자 · 공백·줄바꿈 제거 후 ⚙ 관리자에서 다시 확인해 주세요).';
  }

  /* 서버 error 페이로드(400 · 401 · 429 · 404 등)를 구체적인 안내 문구로 바꾼다. */
  function describeGeminiError(e) {
    e = e || {};
    var code = Number(e.code || e.status || 0) || 0;
    var st = String(e.status || '');
    var msg = String(e.message || '').slice(0, 140);
    var all = (st + ' ' + msg).toLowerCase();
    if (/api key not valid|api_key_invalid|api key expired|401|unauthenticated|unauthorized/.test(all) || code === 401) {
      return 'Gemini API 키가 거부되었어요 (401 · ⚙ 관리자에서 키를 다시 확인해 주세요' + (msg ? ' · ' + msg : '') + ')';
    }
    if (/429|resource_exhausted|quota|rate limit|한도/.test(all) || code === 429) {
      return 'Gemini 호출 한도에 도달했어요 (429' + (msg ? ' · ' + msg : ' · 잠시 후 다시 시도해 주세요') + ')';
    }
    if (/403|permission denied|forbidden/.test(all) || code === 403) {
      return '이 Gemini 키로는 쓸 수 없어요 (403' + (msg ? ' · ' + msg : ' · 권한·무료 한도 확인') + ')';
    }
    if (/404|not found|not supported|does not exist/.test(all) || code === 404) {
      return 'Gemini Live 모델을 사용할 수 없어요 (404 · ' + (msg || LIVE_MODEL) + ')';
    }
    if (code === 400 || /invalid_argument/.test(all)) return 'Gemini 요청 오류 (400 · ' + (msg || st || '요청 형식 확인') + ')';
    return 'Gemini Live 오류' + (code ? ' (' + code + ')' : '') + (msg ? ': ' + msg : '');
  }

  /* WebSocket close 코드·사유 → 안내 문구 (실제 코드와 서버 사유를 항상 함께 표시) */
  function describeLiveClose(code, reason) {
    var r = String(reason || '').trim();
    var suffix = r ? ' · ' + r : '';
    if (code === 1007) {
      if (/api key|not valid|unauthenticated/i.test(r)) {
        return 'Gemini Live 연결 실패 (1007 · API 키가 거부되었어요' + suffix + ')';
      }
      return 'Gemini Live 연결 실패 (1007 · 잘못된 요청/프레임' + suffix + ')';
    }
    if (/invalid api key|api_key_invalid|api key not valid|unauthorized|unauthenticated/i.test(r)) {
      return 'Gemini Live 연결 실패 (401 · API 키가 거부되었어요' + suffix + ')';
    }
    if (/quota|limit|429|exhausted|한도/i.test(r)) {
      return 'Gemini Live 호출 한도에 도달했어요 (429' + suffix + ')';
    }
    if (code === 1008) return 'Gemini Live 연결이 거부되었어요 (1008' + (r ? ' · ' + r : ' · 정책 위반 — API 키·무료 한도 확인') + ')';
    if (code === 1006) return 'Gemini Live에 연결하지 못했어요 (1006 · 네트워크·API 키·무료 한도 확인' + (r ? ' · ' + r : '') + ')';
    if (code === 1011) return 'Gemini Live 서버 오류 (1011' + suffix + ')';
    return 'Gemini Live 연결이 닫혔어요 (코드 ' + code + suffix + ')';
  }

  /* v4.2.3: 서버 프레임(문자열 · Blob · ArrayBuffer)을 모두 UTF-8 문자열로 읽는다. */
  function decodeFrame(data) {
    if (typeof data === 'string') return Promise.resolve(data);
    if (data && typeof data.text === 'function') {
      try { return data.text().catch(function () { return ''; }); } catch (e) { return Promise.resolve(''); }
    }
    if (typeof ArrayBuffer !== 'undefined' && data instanceof ArrayBuffer) {
      try { return Promise.resolve(new TextDecoder('utf-8').decode(new Uint8Array(data))); } catch (e) { return Promise.resolve(''); }
    }
    if (typeof ArrayBuffer !== 'undefined' && typeof ArrayBuffer.isView === 'function' && ArrayBuffer.isView(data)) {
      try { return Promise.resolve(new TextDecoder('utf-8').decode(new Uint8Array(data.buffer, data.byteOffset, data.byteLength))); } catch (e) { return Promise.resolve(''); }
    }
    return Promise.resolve(String(data == null ? '' : data));
  }

  function b64FromInt16(int16) {
    const bytes = new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return global.btoa(bin);
  }

  function int16FromB64(b64) {
    const bin = global.atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Int16Array(bytes.buffer);
  }

  function downsampleTo16k(float32, srcRate) {
    if (srcRate === INPUT_RATE) {
      const out = new Int16Array(float32.length);
      for (let i = 0; i < float32.length; i++) {
        const s = Math.max(-1, Math.min(1, float32[i]));
        out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      return out;
    }
    const ratio = srcRate / INPUT_RATE;
    const len = Math.max(1, Math.floor(float32.length / ratio));
    const out = new Int16Array(len);
    for (let i = 0; i < len; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(float32.length, Math.floor((i + 1) * ratio));
      let sum = 0;
      let count = 0;
      for (let j = start; j < end; j++) {
        sum += float32[j];
        count += 1;
      }
      const avg = count ? sum / count : 0;
      const s = Math.max(-1, Math.min(1, avg));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  function clearPlayback() {
    activeSources.forEach(function (src) {
      try { src.stop(); } catch (e) {}
    });
    activeSources = [];
    if (playCtx) nextPlayTime = playCtx.currentTime;
  }

  function playPcm24k(b64) {
    if (!playCtx) return;
    if (playCtx.state === 'suspended') {
      try { playCtx.resume(); } catch (e) {}
    }
    const pcm = int16FromB64(b64);
    if (!pcm.length) return;
    const float32 = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) {
      float32[i] = pcm[i] / 32768;
    }
    const buf = playCtx.createBuffer(1, float32.length, OUTPUT_RATE);
    buf.getChannelData(0).set(float32);

    const src = playCtx.createBufferSource();
    src.buffer = buf;
    src.connect(playCtx.destination);

    const now = playCtx.currentTime;
    if (nextPlayTime < now + 0.02) nextPlayTime = now + 0.02;
    src.start(nextPlayTime);
    nextPlayTime += buf.duration;
    activeSources.push(src);

    src.onended = function () {
      const idx = activeSources.indexOf(src);
      if (idx >= 0) activeSources.splice(idx, 1);
      if (active && !activeSources.length && cb.onState) {
        cb.onState('listening');
      }
    };
  }

  function startMicCapture() {
    if (!capCtx || !micStream) return;
    if (capCtx.state === 'suspended') {
      try { capCtx.resume(); } catch (e) {}
    }
    capSource = capCtx.createMediaStreamSource(micStream);
    capProc = capCtx.createScriptProcessor(4096, 1, 1);
    const srcRate = capCtx.sampleRate || 48000;

    capProc.onaudioprocess = function (ev) {
      if (!active || !setupDone || !ws || ws.readyState !== global.WebSocket.OPEN) return;
      const input = ev.inputBuffer.getChannelData(0);
      const pcm16 = downsampleTo16k(input, srcRate);
      if (!pcm16.length) return;
      try {
        ws.send(JSON.stringify({
          realtimeInput: {
            audio: {
              data: b64FromInt16(pcm16),
              mimeType: 'audio/pcm;rate=16000'
            }
          }
        }));
      } catch (e) {}
    };

    capSource.connect(capProc);
    capProc.connect(capCtx.destination);
  }

  function sendText(text) {
    const clean = String(text || '').trim();
    if (!clean || !active || !setupDone || !ws || ws.readyState !== global.WebSocket.OPEN) return false;
    outTranscript = '';
    try {
      ws.send(JSON.stringify({
        realtimeInput: { text: clean }
      }));
      if (cb.onState) cb.onState('thinking');
      return true;
    } catch (e) {
      return false;
    }
  }

  function stop() {
    active = false;
    setupDone = false;
    if (connectTimer) {
      clearTimeout(connectTimer);
      connectTimer = null;
    }
    clearPlayback();
    if (capProc) {
      try { capProc.disconnect(); } catch (e) {}
      capProc.onaudioprocess = null;
      capProc = null;
    }
    if (capSource) {
      try { capSource.disconnect(); } catch (e) {}
      capSource = null;
    }
    if (capCtx) {
      try { capCtx.close(); } catch (e) {}
      capCtx = null;
    }
    if (playCtx) {
      try { playCtx.close(); } catch (e) {}
      playCtx = null;
    }
    if (micStream) {
      try {
        micStream.getTracks().forEach(function (t) { t.stop(); });
      } catch (e) {}
      micStream = null;
    }
    if (ws) {
      try {
        if (ws.readyState === global.WebSocket.OPEN || ws.readyState === global.WebSocket.CONNECTING) {
          ws.close(1000, 'user_stop');
        }
      } catch (e) {}
      ws = null;
    }
  }

  function start(opts) {
    opts = opts || {};
    cb = {
      onReady: opts.onReady || null,
      onState: opts.onState || null,
      onUserText: opts.onUserText || null,
      onBotText: opts.onBotText || null,
      onError: opts.onError || null,
      onClose: opts.onClose || null
    };

    if (!supported()) {
      if (cb.onError) cb.onError('no_support', '이 브라우저에서는 실시간 음성 대화를 지원하지 않아요.');
      return;
    }
    /* v4.2.2: 키를 먼저 정리한다 — 공백·줄바꿈·제로폭 문자는 자동으로 지우고,
       빈 값·너무 짧은 값만 바로 안내. AIza… 접두어 여부는 막지 않고 서버가 판단한다. */
    const apiKey = normalizeApiKey(opts.apiKey);
    if (!apiKey) {
      if (cb.onError) cb.onError('no_key', '⚙ 관리자에서 Gemini 무료 API 키를 먼저 입력해 주세요.');
      return;
    }
    if (!isGeminiKeyFormat(apiKey)) {
      if (cb.onError) cb.onError('bad_key', keyErrorMessage(apiKey));
      return;
    }

    stop();
    active = true;
    outTranscript = '';
    inTranscript = '';
    connectTimer = setTimeout(function () {
      if (active && !setupDone) {
        stop();
        if (cb.onError) cb.onError('timeout', 'Gemini Live 연결 시간 초과 (6초 안에 setupComplete 응답 없음 · 네트워크·API 키 확인)');
      }
    }, 6000);

    const AudioCtx = global.AudioContext || global.webkitAudioContext;
    try {
      capCtx = new AudioCtx();
      playCtx = new AudioCtx({ sampleRate: OUTPUT_RATE });
      nextPlayTime = playCtx.currentTime;
    } catch (e) {
      stop();
      if (cb.onError) cb.onError('audio', '오디오 장치를 열 수 없어요.');
      return;
    }

    global.navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    }).then(function (stream) {
      if (!active) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        return;
      }
      micStream = stream;
      const url = WS_ENDPOINT + '?key=' + encodeURIComponent(apiKey);
      try {
        ws = new global.WebSocket(url);
      } catch (err) {
        stop();
        if (cb.onError) cb.onError('bad_key', keyErrorMessage(apiKey) + (err && err.name ? ' [' + err.name + ']' : ''));
        return;
      }
      wsErrorReported = false;
      try { ws.binaryType = 'arraybuffer'; } catch (e) {}

      /* v4.2.3: 서버 메시지 처리 (문자열·Blob·ArrayBuffer 를 decodeFrame 으로 읽은 뒤) */
      function handleServerMessage(msg) {
        if (!active || !msg) return;

        if (msg.error) {
          wsErrorReported = true;
          var errText = describeGeminiError(msg.error);
          stop();
          if (cb.onError) cb.onError('api', errText);
          return;
        }

        if (msg.setupComplete) {
          if (connectTimer) {
            clearTimeout(connectTimer);
            connectTimer = null;
          }
          setupDone = true;
          startMicCapture();
          if (cb.onReady) cb.onReady();
          if (opts.greetOnStart) {
            sendText('어르신께 따뜻하게 첫인사를 한 문장으로 건네 주세요.');
          } else if (cb.onState) {
            cb.onState('listening');
          }
          return;
        }

        const sc = msg.serverContent;
        if (!sc) return;

        if (sc.interrupted) {
          clearPlayback();
          outTranscript = '';
          if (cb.onState) cb.onState('listening');
        }

        if (sc.inputTranscription && sc.inputTranscription.text) {
          inTranscript += sc.inputTranscription.text;
          if (cb.onUserText) cb.onUserText(inTranscript.trim());
        }

        if (sc.outputTranscription && sc.outputTranscription.text) {
          outTranscript += sc.outputTranscription.text;
          if (cb.onBotText) cb.onBotText(outTranscript.trim(), inTranscript.trim());
        }

        if (sc.modelTurn && Array.isArray(sc.modelTurn.parts)) {
          sc.modelTurn.parts.forEach(function (part) {
            if (part.inlineData && part.inlineData.data) {
              if (cb.onState) cb.onState('speaking');
              playPcm24k(part.inlineData.data);
            }
          });
        }

        if (sc.turnComplete) {
          if (global.MemoryStore && (inTranscript.trim() || outTranscript.trim())) {
            global.MemoryStore.addTurn(inTranscript.trim(), outTranscript.trim());
          }
          inTranscript = '';
          outTranscript = '';
          if (!activeSources.length && cb.onState) {
            cb.onState('listening');
          }
        }
      }

      ws.onopen = function () {
        if (!active) return;
        const voiceName = opts.voiceName || 'Aoede';
        const setupMsg = {
          setup: {
            model: LIVE_MODEL,
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: voiceName }
                }
              }
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            realtimeInputConfig: {
              activityHandling: 'START_OF_ACTIVITY_INTERRUPTS'
            },
            tools: [{ googleSearch: {} }],
            systemInstruction: {
              parts: [{ text: buildSystemPrompt() }]
            }
          }
        };
        ws.send(JSON.stringify(setupMsg));
      };

      ws.onmessage = function (ev) {
        if (!active) return;
        decodeFrame(ev ? ev.data : null).then(function (text) {
          if (!active || !text) return;
          var msg;
          try { msg = JSON.parse(text); } catch (e) { return; }
          handleServerMessage(msg);
        });
      };

      ws.onerror = function () {
        /* 브라우저 WebSocket error 이벤트에는 상태 코드가 없다. close 이벤트의 코드·사유로 안내한다. */
      };

      ws.onclose = function (ev) {
        const wasActive = active;
        const code = ev ? ev.code : 0;
        const reason = (ev && ev.reason) ? String(ev.reason) : '';
        stop();
        if (!wasActive || wsErrorReported) return;
        if (code !== 1000) {
          if (cb.onError) {
            cb.onError('ws', describeLiveClose(code, reason));
            return;
          }
        }
        if (cb.onClose) cb.onClose(code, reason);
      };
    }, function (err) {
      /* getUserMedia 실패만 여기로 온다 — 마이크 오류로 안내 */
      stop();
      if (cb.onError) cb.onError('mic', micErrorMessage(err));
    }).catch(function (err) {
      if (!active) return;
      stop();
      if (cb.onError) cb.onError('bad_key', keyErrorMessage(apiKey) + (err && err.name ? ' [' + err.name + ']' : ''));
    });
  }

  global.GeminiLive = {
    supported: supported,
    isActive: isActive,
    start: start,
    stop: stop,
    sendText: sendText,
    micErrorMessage: micErrorMessage,
    keyErrorMessage: keyErrorMessage,
    describeGeminiError: describeGeminiError,
    describeLiveClose: describeLiveClose,
    normalizeApiKey: normalizeApiKey,
    isGeminiKeyFormat: isGeminiKeyFormat,
    decodeFrame: decodeFrame,
    LIVE_MODEL: LIVE_MODEL,
    buildSystemPrompt: buildSystemPrompt
  };
})(window);
