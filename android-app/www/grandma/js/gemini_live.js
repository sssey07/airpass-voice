/* ============================================================
   gemini_live.js — Gemini 4 Live 실시간 양방향 음성 대화 (WebSocket)
   - 입력: 브라우저 마이크 -> 16kHz 16-bit PCM mono -> BidiGenerateContent
   - 출력: 24kHz 16-bit PCM mono -> Web Audio API 큐 재생 (즉시 끼어들기 지원)
   ============================================================ */
(function (global) {
  'use strict';

  const WS_ENDPOINT =
    'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';
  const LIVE_MODEL = 'models/gemini-2.5-flash-native-audio-latest';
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
    if (!opts.apiKey) {
      if (cb.onError) cb.onError('no_key', '⚙ 관리자에서 Gemini 무료 API 키를 먼저 입력해 주세요.');
      return;
    }

    stop();
    active = true;
    outTranscript = '';
    inTranscript = '';
    connectTimer = setTimeout(function () {
      if (active && !setupDone) {
        stop();
        if (cb.onError) cb.onError('timeout', 'Gemini Live 연결이 지연되어 기존 음성(TTS)으로 전환했어요.');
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
      const url = WS_ENDPOINT + '?key=' + encodeURIComponent(opts.apiKey);
      ws = new global.WebSocket(url);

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
        let msg;
        try { msg = JSON.parse(String(ev.data)); } catch (e) { return; }

        if (msg.error) {
          stop();
          if (cb.onError) cb.onError('api', (msg.error.message || 'Gemini Live 오류'));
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
      };

      ws.onerror = function () {
        if (!active) return;
        stop();
        if (cb.onError) cb.onError('ws', 'Gemini Live 연결에 문제가 생겼어요. API 키와 인터넷을 확인해 주세요.');
      };

      ws.onclose = function (ev) {
        const wasActive = active;
        stop();
        if (wasActive && cb.onClose) {
          cb.onClose(ev.code, ev.reason || '');
        }
      };
    }).catch(function (err) {
      stop();
      if (cb.onError) cb.onError('mic', micErrorMessage(err));
    });
  }

  global.GeminiLive = {
    supported: supported,
    isActive: isActive,
    start: start,
    stop: stop,
    sendText: sendText,
    micErrorMessage: micErrorMessage,
    buildSystemPrompt: buildSystemPrompt
  };
})(window);
