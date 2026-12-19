/* ============================================================
   openai_live.js — OpenAI Realtime API (GPT Live) 실시간 양방향 음성 대화
   - 입력: 브라우저 마이크 -> 24kHz 16-bit PCM mono -> input_audio_buffer.append
   - 출력: 24kHz 16-bit PCM mono -> Web Audio API 큐 재생 (즉시 끼어들기 지원)
   - v4.2.2: Realtime GA 스펙에 맞게 turn_detection 에 필수 type:'server_vad' 를 포함
             (v4.2.1 의 { model:'server_vad' } 는 missing_required_parameter:
              session.audio.input.turn_detection.type 오류를 냈다)
   - v4.2.3: 실제 웹검색 도구 'web_search'(function) 를 session.tools 에 등록(Realtime GA
             session.tools · tool_choice:'auto') · 모델이 web_search 를 호출하면 같은 OpenAI 키로
             Responses API(POST /v1/responses · tools:[{type:'web_search'}]) 를 실행해 최신 결과를
             conversation.item.create(function_call_output) 로 돌려주고 response.create 로
             바로 음성 답변을 받는다. 실패(401/429/네트워크)도 오류 내용을 돌려보내 멈추지 않는다.
             (gpt-realtime 세션에는 내장 web_search 가 없어 말로만 '확인해볼게요' 하고 멈추던 문제)
   ============================================================ */
(function (global) {
  'use strict';

  const WS_URL = 'wss://api.openai.com/v1/realtime?model=gpt-realtime';
  const SAMPLE_RATE = 24000;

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
      '중요: 오늘 날짜 기준 현재 대통령·정치인·최신 뉴스·날씨·주가 등 시점에 따라 변하는 질문은 절대 학습 당시 예전 기억으로 대답하지 마세요. 반드시 web_search 도구로 현재 사실을 먼저 확인한 뒤 답하고, 검색이 불가능하거나 확실하지 않으면 \'지금은 최신 정보를 확인할 수 없어요\'라고 솔직하게 답하세요.',
      '실시간 정보가 필요하면 말로만 "확인해볼게요" 하고 멈추지 마세요. 반드시 web_search 도구를 즉시 호출하고, 검색 결과(function_call_output)가 오면 그 결과를 근거로 어르신께 바로 2~3문장으로 말씀하세요. 검색이 실패했다는 결과가 오면 실패한 이유를 솔직하게 짧게 말씀하세요.',
      '항상 따뜻한 한국어 존댓말을 쓰고, 한 번에 2~3문장 이내로 또박또박 쉽게 말씀하세요.',
      '어르신의 건강, 식사, 잠자리, 날씨, 기분을 살뜰히 챙기고, 어르신이 말씀하시는 도중에 부르면 바로 멈추고 귀 기울이세요.',
      memLine
    ].filter(Boolean).join('\n');
  }

  let ws = null;
  let active = false;
  let sessionReady = false;
  let connectTimer = null;
  let micStream = null;
  let capCtx = null;
  let capSource = null;
  let capProc = null;
  let playCtx = null;
  let nextPlayTime = 0;
  let activeSources = [];
  let botTranscript = '';
  let userTranscript = '';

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

  function downsampleTo24k(float32, srcRate) {
    if (srcRate === SAMPLE_RATE) {
      const out = new Int16Array(float32.length);
      for (let i = 0; i < float32.length; i++) {
        const s = Math.max(-1, Math.min(1, float32[i]));
        out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      return out;
    }
    const ratio = srcRate / SAMPLE_RATE;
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
    for (let i = 0; i < pcm.length; i++) float32[i] = pcm[i] / 32768;

    const buf = playCtx.createBuffer(1, float32.length, SAMPLE_RATE);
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
      if (active && !activeSources.length && cb.onState) cb.onState('listening');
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
      if (!active || !sessionReady || !ws || ws.readyState !== global.WebSocket.OPEN) return;
      const input = ev.inputBuffer.getChannelData(0);
      const pcm16 = downsampleTo24k(input, srcRate);
      if (!pcm16.length) return;
      try {
        ws.send(JSON.stringify({
          type: 'input_audio_buffer.append',
          audio: b64FromInt16(pcm16)
        }));
      } catch (e) {}
    };

    capSource.connect(capProc);
    capProc.connect(capCtx.destination);
  }

  function sendText(text) {
    const clean = String(text || '').trim();
    if (!clean || !active || !sessionReady || !ws || ws.readyState !== global.WebSocket.OPEN) return false;
    botTranscript = '';
    lastUserQuery = clean;
    try {
      ws.send(JSON.stringify({
        type: 'conversation.item.create',
        item: {
          type: 'message',
          role: 'user',
          content: [{ type: 'input_text', text: clean }]
        }
      }));
      ws.send(JSON.stringify({ type: 'response.create' }));
      if (cb.onState) cb.onState('thinking');
      return true;
    } catch (e) {
      return false;
    }
  }

  function stop() {
    active = false;
    sessionReady = false;
    sessionApiKey = '';
    handledCallIds = {};
    searchBusy = false;
    searchTask = null;
    responseActive = false;
    pendingResponseCreate = false;
    lastUserQuery = '';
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
      try { micStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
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

  /* ── v4.2.1: API 키 정규화 · 형식 검사 · 오류 문구 ──────────────────────
     - 키에 섞인 공백·줄바꿈·전각공백·제로폭 문자를 먼저 지운다.
     - 마이크 오류(getUserMedia)와 키/웹소켓 오류를 완전히 분리해 안내한다. */
  function normalizeApiKey(raw) {
    return String(raw == null ? '' : raw)
      .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
      .replace(/[\s\u00A0\u3000]+/g, '');
  }

  function isOpenAIKeyFormat(key) {
    return /^sk-[A-Za-z0-9_\-]{8,}$/.test(String(key || ''));
  }

  function keyErrorMessage(key) {
    if (!key) return '⚙ 관리자에서 OpenAI API 키를 먼저 입력해 주세요.';
    return 'OpenAI API 키 형식이 맞지 않아요 (공백·줄바꿈 제거 후 ⚙ 관리자에서 다시 저장해 주세요). sk-… 로 시작하는 키여야 해요.';
  }

  /* 서버 error 이벤트(401 · 429 · quota 등)를 구체적인 안내 문구로 바꾼다. */
  function describeServerError(e) {
    e = e || {};
    var code = String(e.code || e.type || '');
    var msg = String(e.message || '');
    var all = (code + ' ' + msg).toLowerCase();
    if (/invalid_api_key|invalid api key|incorrect api key|unauthorized|401/.test(all)) {
      return 'OpenAI API 키가 거부되었어요 (401 · ⚙ 관리자에서 키를 다시 확인해 주세요).';
    }
    if (/insufficient_quota|quota|billing|payment|credit|429|rate_limit/.test(all)) {
      return 'OpenAI 사용 한도·선불 크레딧이 부족해요 (429 · 결제/한도를 확인해 주세요).';
    }
    if (/403|permission|forbidden|country|region/.test(all)) {
      return '이 OpenAI 키로는 GPT Live를 쓸 수 없어요 (403 · 권한·지역을 확인해 주세요).';
    }
    if (/404|not_found|model.*(not|invalid|unsupported)/.test(all)) {
      return 'GPT Live 모델을 사용할 수 없어요 (404 · ' + (msg || code) + ')';
    }
    if (/timeout/.test(all)) {
      return 'GPT Live 응답 시간이 초과되었어요 (timeout). 다시 눌러 주세요.';
    }
    return 'GPT Live 오류' + (code ? ' [' + code + ']' : '') + (msg ? ': ' + msg : '');
  }

  /* WebSocket close 이벤트 코드·사유를 사람이 읽을 수 있는 문구로 바꾼다. */
  function describeClose(code, reason) {
    var r = String(reason || '').trim();
    if (/invalid_api_key|invalid api key|incorrect api key|unauthorized|401/i.test(r)) {
      return 'OpenAI API 키가 거부되었어요 (401 · ⚙ 관리자에서 키를 다시 확인해 주세요).';
    }
    if (/quota|billing|429|rate_limit|insufficient/i.test(r)) {
      return 'OpenAI 사용 한도·선불 크레딧이 부족해요 (429 · ' + r + ').';
    }
    if (code === 4004 || code === 4401) return 'OpenAI API 키가 거부되었어요 (401 · ⚙ 관리자에서 키를 다시 확인해 주세요).';
    if (code === 4402 || code === 4403) return '이 OpenAI 키로는 GPT Live를 쓸 수 없어요 (403 · 권한을 확인해 주세요).';
    if (code === 4408) return 'GPT Live 연결 시간이 초과되었어요 (timeout). 다시 눌러 주세요.';
    if (code === 4429) return 'OpenAI 호출 한도에 도달했어요 (429 · 잠시 후 다시 시도해 주세요).';
    if (r) return 'GPT Live 연결이 닫혔어요 (' + code + ' · ' + r + ')';
    if (code === 1006) return 'GPT Live에 연결하지 못했어요 (네트워크·API 키·결제 상태를 확인하고 다시 눌러 주세요).';
    if (code === 1008) return 'GPT Live 연결이 거부되었어요 (1008 · API 키·결제 상태를 확인해 주세요).';
    return 'GPT Live 연결이 닫혔어요 (code ' + code + ').';
  }

  let lastMint = { status: 0, message: '' };

  /* ── v4.2.2: Realtime GA 세션 설정(turn_detection 포함) ─────────────────
     OpenAI Realtime GA 스펙에서 turn_detection 은 type 필수('server_vad' | 'semantic_vad')다.
     v4.2.1 은 { model: 'server_vad' } 로 보내 서버가
     "Missing required parameter: 'session.audio.input.turn_detection.type'" 오류를 냈다. */
  function buildTurnDetection() {
    return {
      type: 'server_vad',
      threshold: 0.5,
      prefix_padding_ms: 300,
      silence_duration_ms: 500,
      create_response: true,
      interrupt_response: true
    };
  }

  /* client_secrets(세션 생성)와 session.update 가 같은 설정을 쓰도록 한 곳에서 만든다.
     v4.2.3: Realtime GA 의 session.tools(함수 도구) + session.tool_choice 를 포함한다. */
  function buildSessionConfig() {
    return {
      type: 'realtime',
      instructions: buildSystemPrompt(),
      tools: [buildWebSearchTool()],
      tool_choice: 'auto',
      audio: {
        input: {
          format: { type: 'audio/pcm', rate: SAMPLE_RATE },
          transcription: { model: 'gpt-4o-mini-transcribe' },
          turn_detection: buildTurnDetection()
        },
        output: {
          format: { type: 'audio/pcm', rate: SAMPLE_RATE },
          voice: cbVoiceName || 'coral'
        }
      }
    };
  }

  function mintEphemeralOrKey(apiKey) {
    lastMint = { status: 0, message: '' };
    return global.fetch('https://api.openai.com/v1/realtime/client_secrets', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ session: Object.assign({ model: 'gpt-realtime' }, buildSessionConfig()) })
    }).then(function (r) {
      if (!r.ok) {
        lastMint.status = r.status || 0;
        if (typeof r.text === 'function') {
          return r.text().then(function (t) {
            lastMint.message = String(t || '').slice(0, 200);
            return apiKey;
          }, function () { return apiKey; });
        }
        return apiKey;
      }
      return r.json().then(function (d) { return (d && d.value) || apiKey; });
    }).catch(function () {
      return apiKey;
    });
  }

  function openMic() {
    try {
      return Promise.resolve(global.navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      })).then(function (stream) {
        if (!active) {
          try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
          return null;
        }
        micStream = stream;
        return stream;
      });
    } catch (err) {
      return Promise.reject(err);
    }
  }

  let wsErrorReported = false;

  /* ── v4.2.3: web_search 함수 도구 실행 상태 ─────────────────────────── */
  const RESPONSES_URL = 'https://api.openai.com/v1/responses';
  /* Responses API web_search 를 지원하는 최저가 모델(2026-12 공식 문서: gpt-6-luna $0.10/$0.50 per 1M,
     web_search 도구 지원). 웹검색은 호출당 $10/1k calls($0.01) + 검색 토큰. */
  const WEB_SEARCH_MODEL = 'gpt-6-luna';
  let sessionApiKey = '';
  let handledCallIds = {};        /* arguments.done 과 response.done 중복 처리 방지 */
  let callSeq = 0;
  let searchBusy = false;         /* 검색 중에는 '듣고 있어요' 상태로 덮지 않는다 */
  let searchTask = null;          /* { query, promise } — 같은 검색어 중복 호출 방지 */
  let responseActive = false;     /* 응답 생성 중에는 response.create 를 보내지 않고 response.done 뒤에 보낸다 */
  let pendingResponseCreate = false;
  let lastUserQuery = '';

  /* OpenAI Realtime(gpt-realtime) 세션에는 내장 웹검색 도구가 없다.
     session.tools 에 function 도구 'web_search' 를 등록하고, 모델이 호출하면
     같은 OpenAI API 키로 Responses API(web_search 도구)를 실행해 결과를 돌려준다. */
  function buildWebSearchTool() {
    return {
      type: 'function',
      name: 'web_search',
      description: "Search the web for current, up-to-date facts such as the current president of South Korea, today's weather, latest news, stock prices, or recent events.",
      parameters: {
        type: 'object',
        properties: { query: { type: 'string', description: 'Korean or English search query' } },
        required: ['query']
      }
    };
  }

  /* Responses API 응답에서 답변 텍스트와 출처 URL 을 꺼낸다. */
  function extractResponsesText(data) {
    var texts = [];
    var urls = [];
    var out = (data && Array.isArray(data.output)) ? data.output : [];
    out.forEach(function (item) {
      if (!item || item.type !== 'message' || !Array.isArray(item.content)) return;
      item.content.forEach(function (c) {
        if (!c) return;
        if ((c.type === 'output_text' || c.type === 'text') && c.text) texts.push(String(c.text));
        if (Array.isArray(c.annotations)) {
          c.annotations.forEach(function (a) {
            if (a && a.type === 'url_citation' && a.url && urls.indexOf(a.url) < 0) urls.push(String(a.url));
          });
        }
      });
    });
    if (!texts.length && data && typeof data.output_text === 'string' && data.output_text.trim()) {
      texts.push(data.output_text.trim());
    }
    return { text: texts.join('\n').trim(), urls: urls.slice(0, 4) };
  }

  function shortFetchError(status, body) {
    var detail = String(body || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    try {
      var j = JSON.parse(String(body || ''));
      if (j && j.error && j.error.message) detail = String(j.error.message).replace(/\s+/g, ' ').slice(0, 160);
    } catch (e) {}
    if (status === 401) return 'OpenAI API 키가 거부되었어요 (401' + (detail ? ' · ' + detail : '') + ')';
    if (status === 429) return 'OpenAI 사용 한도·선불 크레딧이 부족해요 (429' + (detail ? ' · ' + detail : '') + ')';
    if (status === 403) return '이 OpenAI 키로는 웹 검색을 쓸 수 없어요 (403' + (detail ? ' · ' + detail : '') + ')';
    if (status === 404) return '웹 검색 모델을 사용할 수 없어요 (404' + (detail ? ' · ' + detail : '') + ')';
    return 'HTTP ' + status + (detail ? ' · ' + detail : '');
  }

  /* 같은 OpenAI API 키로 Responses API web_search 를 실행한다. 실패도 정직하게 돌려준다. */
  function performWebSearch(query) {
    var key = sessionApiKey;
    if (!key) return Promise.resolve({ ok: false, error: 'OpenAI API 키가 없어요.' });
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) { try { ctrl.abort(); } catch (e) {} } }, 20000);
    var body = {
      model: WEB_SEARCH_MODEL,
      tools: [{ type: 'web_search' }],
      tool_choice: 'required',
      instructions: '당신은 할머니비서의 웹 검색 도우미입니다. 반드시 웹 검색을 해서 질문에 대한 최신 사실을 한국어로 간결하게 정리하세요. 날짜와 핵심 사실, 가능하면 출처를 포함하세요.',
      input: query,
      reasoning: { effort: 'low' },
      max_output_tokens: 400,
      store: false
    };
    var opt = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
      body: JSON.stringify(body)
    };
    if (ctrl) opt.signal = ctrl.signal;
    return global.fetch(RESPONSES_URL, opt).then(function (r) {
      if (!r || !r.ok) {
        var status = (r && r.status) || 0;
        if (r && typeof r.text === 'function') {
          return r.text().then(function (t) { return { ok: false, error: shortFetchError(status, t) }; }, function () { return { ok: false, error: shortFetchError(status, '') }; });
        }
        return { ok: false, error: shortFetchError(status, '') };
      }
      return r.json().then(function (data) {
        var ex = extractResponsesText(data);
        if (!ex.text) return { ok: false, error: '웹 검색 결과가 비어 있어요.' };
        return { ok: true, text: ex.text.slice(0, 4000), urls: ex.urls };
      }, function () { return { ok: false, error: '웹 검색 응답을 읽지 못했어요.' }; });
    }).catch(function (err) {
      var nm = (err && err.name) ? String(err.name) : '';
      if (nm === 'AbortError') return { ok: false, error: '웹 검색 시간 초과 (20초)' };
      return { ok: false, error: '네트워크 오류' + (err && err.message ? ' · ' + String(err.message).slice(0, 80) : '') };
    }).then(function (res) { clearTimeout(timer); return res; });
  }

  /* function_call_output 으로 돌려보낼 검색 결과(또는 실패 사유) 문자열. */
  function buildSearchOutput(query, result) {
    var stamp = new Date().toLocaleString('ko-KR', { hour12: false });
    if (result && result.ok) {
      var lines = ['[웹 검색 결과 · ' + stamp + ']', '검색어: ' + query, result.text];
      if (result.urls && result.urls.length) lines.push('출처: ' + result.urls.join(' , '));
      lines.push('위 최신 검색 결과만 근거로 어르신께 2~3문장으로 간결하게 한국어 존댓말로 바로 답하세요.');
      return lines.join('\n');
    }
    var reason = (result && result.error) || '알 수 없는 오류';
    return '[웹 검색 실패 · ' + stamp + '] 검색어: ' + query + '\n사유: ' + reason +
      '\n검색에 실패했어요. 어르신께 검색이 실패한 이유를 솔직하게 짧게 말씀드리고, 추측으로 답하지 마세요.';
  }

  function sendResponseCreate(label) {
    if (!active || !ws || ws.readyState !== global.WebSocket.OPEN) return;
    try { ws.send(JSON.stringify({ type: 'response.create' })); } catch (e) { return; }
    if (cb.onState) cb.onState('thinking', label || '검색 결과로 답변을 준비하고 있어요...');
  }

  function requestResponseAfterTool() {
    if (!active || !ws || ws.readyState !== global.WebSocket.OPEN) return;
    if (responseActive) { pendingResponseCreate = true; return; }
    pendingResponseCreate = false;
    sendResponseCreate('검색 결과로 답변을 준비하고 있어요...');
  }

  function sendToolOutput(callId, output) {
    if (!active || !ws || ws.readyState !== global.WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify({
        type: 'conversation.item.create',
        item: { type: 'function_call_output', call_id: callId, output: output }
      }));
    } catch (e) { return; }
    requestResponseAfterTool();
  }

  function handleFunctionCall(name, callId, rawArgs) {
    if (String(name || '') !== 'web_search' || !active) return;
    var id = String(callId || ('call_' + Date.now() + '_' + (++callSeq)));
    if (handledCallIds[id]) return;   /* arguments.done 과 response.done 양쪽에서 와도 한 번만 실행 */
    handledCallIds[id] = true;
    var query = '';
    try {
      var args = (typeof rawArgs === 'string') ? JSON.parse(rawArgs || '{}') : (rawArgs || {});
      query = String((args && args.query) || '').trim();
    } catch (e) { query = ''; }
    if (!query) query = lastUserQuery || '최신 정보';

    searchBusy = true;
    if (cb.onState) cb.onState('thinking', '🔍 최신 정보 찾는 중...');
    if (cbOnSearch) { try { cbOnSearch(query); } catch (e) {} }

    var p;
    if (searchTask && searchTask.query === query) {
      p = searchTask.promise;    /* 같은 검색어가 이미 진행 중이면 중복 요청하지 않고 같은 결과를 쓴다 */
    } else {
      p = performWebSearch(query);
      searchTask = { query: query, promise: p };
      var taskRef = searchTask;
      p.then(function () { if (searchTask === taskRef) searchTask = null; }, function () { if (searchTask === taskRef) searchTask = null; });
    }
    p.then(function (result) {
      if (!active || !ws || ws.readyState !== global.WebSocket.OPEN) { searchBusy = false; return; }
      var output = buildSearchOutput(query, result);
      searchBusy = false;
      sendToolOutput(id, output);
    });
  }

  function connectRealtime(apiKey) {
    mintEphemeralOrKey(apiKey).then(function (token) {
      if (!active) return;
      const cleanToken = normalizeApiKey(token);
      if (!cleanToken || cleanToken.length < 4) {
        stop();
        if (cb.onError) cb.onError('bad_key', keyErrorMessage(apiKey));
        return;
      }
      let socket = null;
      try {
        /* v4.2.1: API 키가 서브프로토콜에 들어간다 — 공백·줄바꿈·이상 문자가 있으면 여기서 SyntaxError 가 난다.
           이 오류는 마이크 오류가 아니라 키/연결 오류로 안내한다. */
        socket = new global.WebSocket(WS_URL, ['realtime', 'openai-insecure-api-key.' + cleanToken]);
      } catch (err) {
        stop();
        var ename = (err && err.name) ? String(err.name) : '';
        if (cb.onError) cb.onError('bad_key', keyErrorMessage(apiKey) + (ename ? ' [' + ename + ']' : ''));
        return;
      }
      ws = socket;
      bindSocket(socket);
    }).catch(function (err) {
      if (!active) return;
      stop();
      var ename = (err && err.name) ? String(err.name) : '';
      if (cb.onError) cb.onError('bad_key', keyErrorMessage(apiKey) + (ename ? ' [' + ename + ']' : ''));
    });
  }

  function bindSocket(socket) {
    wsErrorReported = false;

    socket.onmessage = function (ev) {
      if (!active) return;
      let msg;
      try { msg = JSON.parse(String(ev.data)); } catch (e) { return; }

      if (msg.type === 'response.created') {
        responseActive = true;
        return;
      }

      /* v4.2.3: 모델이 web_search 함수를 호출하면 즉시 실행한다 (arguments.done 우선). */
      if (msg.type === 'response.function_call_arguments.done') {
        handleFunctionCall(msg.name, msg.call_id, msg.arguments);
        return;
      }

      if (msg.type === 'session.created') {
        socket.send(JSON.stringify({
          type: 'session.update',
          session: buildSessionConfig()
        }));
        return;
      }

      if (msg.type === 'session.updated') {
        if (connectTimer) {
          clearTimeout(connectTimer);
          connectTimer = null;
        }
        if (!sessionReady) {
          sessionReady = true;
          startMicCapture();
          if (cb.onReady) cb.onReady();
          if (cbGreetOnStart) {
            sendText('어르신께 따뜻하게 첫인사를 한 문장으로 건네 주세요.');
          } else if (cb.onState) {
            cb.onState('listening');
          }
        }
        return;
      }

      if (msg.type === 'input_audio_buffer.speech_started') {
        clearPlayback();
        botTranscript = '';
        if (cb.onState) cb.onState('listening');
        return;
      }

      if (msg.type === 'conversation.item.input_audio_transcription.completed' && msg.transcript) {
        userTranscript = String(msg.transcript).trim();
        if (userTranscript) lastUserQuery = userTranscript;
        if (cb.onUserText && userTranscript) cb.onUserText(userTranscript);
        return;
      }

      if ((msg.type === 'response.output_audio_transcript.delta' || msg.type === 'response.audio_transcript.delta') && msg.delta) {
        botTranscript += msg.delta;
        if (cb.onBotText) cb.onBotText(botTranscript.trim(), userTranscript);
        return;
      }

      if ((msg.type === 'response.output_audio.delta' || msg.type === 'response.audio.delta') && msg.delta) {
        if (cb.onState) cb.onState('speaking');
        playPcm24k(msg.delta);
        return;
      }

      if (msg.type === 'response.done') {
        responseActive = false;
        var outItems = (msg.response && Array.isArray(msg.response.output)) ? msg.response.output : [];
        var hadFunctionCall = false;
        outItems.forEach(function (item) {
          if (item && item.type === 'function_call') {
            hadFunctionCall = true;
            handleFunctionCall(item.name, item.call_id, item.arguments);
          }
        });
        if (!hadFunctionCall) {
          if (global.MemoryStore && (userTranscript.trim() || botTranscript.trim())) {
            global.MemoryStore.addTurn(userTranscript.trim(), botTranscript.trim());
          }
          botTranscript = '';
          userTranscript = '';
        } else {
          /* '확인해볼게요' 같은 안내 멘트는 답변 기억으로 저장하지 않고, 질문(userTranscript)은 유지한다 */
          botTranscript = '';
        }
        if (pendingResponseCreate && !searchBusy) {
          pendingResponseCreate = false;
          sendResponseCreate('검색 결과로 답변을 준비하고 있어요...');
          return;
        }
        if (searchBusy || pendingResponseCreate) return;
        if (!activeSources.length && cb.onState) cb.onState('listening');
        return;
      }

      if (msg.type === 'error') {
        wsErrorReported = true;
        stop();
        if (cb.onError) cb.onError('api', describeServerError(msg.error));
      }
    };

    socket.onerror = function () {
      /* 브라우저 WebSocket error 이벤트에는 상태 코드가 없다. close 이벤트에서 코드·사유로 안내한다. */
    };

    socket.onclose = function (ev) {
      const wasActive = active;
      const code = ev ? ev.code : 0;
      const reason = (ev && ev.reason) ? String(ev.reason) : '';
      stop();
      if (!wasActive || wsErrorReported) return;
      if (code !== 1000) {
        let text = describeClose(code, reason);
        if (!reason && lastMint.status) {
          text = 'OpenAI 연결 오류 (HTTP ' + lastMint.status + ') · ' + text;
        }
        if (cb.onError) {
          cb.onError('ws', text);
          return;
        }
      }
      if (cb.onClose) cb.onClose(code, reason);
    };
  }

  let cbVoiceName = 'coral';
  let cbGreetOnStart = false;
  let cbOnSearch = null;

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
    cbVoiceName = opts.voiceName || 'coral';
    cbGreetOnStart = !!opts.greetOnStart;
    cbOnSearch = opts.onSearch || null;

    if (!supported()) {
      if (cb.onError) cb.onError('no_support', '이 브라우저에서는 실시간 음성 대화를 지원하지 않아요.');
      return;
    }

    /* v4.2.1: 키를 먼저 정리·검사한다. 빈 키·형식 오류는 마이크를 열기 전에 키 오류로 안내. */
    const apiKey = normalizeApiKey(opts.apiKey);
    if (!apiKey) {
      if (cb.onError) cb.onError('no_key', '⚙ 관리자에서 OpenAI API 키를 먼저 입력해 주세요.');
      return;
    }
    if (!isOpenAIKeyFormat(apiKey)) {
      if (cb.onError) cb.onError('bad_key', keyErrorMessage(apiKey));
      return;
    }

    stop();
    active = true;
    sessionApiKey = apiKey;
    botTranscript = '';
    userTranscript = '';
    lastUserQuery = '';
    wsErrorReported = false;
    connectTimer = setTimeout(function () {
      if (active && !sessionReady) {
        stop();
        if (cb.onError) cb.onError('timeout', 'GPT Live 연결 시간 초과 (6초 안에 응답 없음 · 네트워크·API 키 확인)');
      }
    }, 6000);

    const AudioCtx = global.AudioContext || global.webkitAudioContext;
    try {
      capCtx = new AudioCtx();
      playCtx = new AudioCtx({ sampleRate: SAMPLE_RATE });
      nextPlayTime = playCtx.currentTime;
    } catch (e) {
      stop();
      if (cb.onError) cb.onError('audio', '오디오 장치를 열 수 없어요.');
      return;
    }

    /* 1단계: 마이크만 따로 연다. 여기서 실패한 것만 "마이크를 열지 못했어요" 로 안내한다. */
    openMic().then(function (stream) {
      if (!stream) return;
      /* 2단계: 키 확인(client_secrets) → WebSocket 연결. 키/서버 오류는 connectRealtime 안에서 키 오류로 안내. */
      connectRealtime(apiKey);
    }).catch(function (err) {
      if (!active) return;
      stop();
      if (cb.onError) cb.onError('mic', micErrorMessage(err));
    });
  }

  global.OpenAILive = {
    supported: supported,
    isActive: isActive,
    start: start,
    stop: stop,
    sendText: sendText,
    micErrorMessage: micErrorMessage,
    keyErrorMessage: keyErrorMessage,
    describeServerError: describeServerError,
    describeClose: describeClose,
    normalizeApiKey: normalizeApiKey,
    isOpenAIKeyFormat: isOpenAIKeyFormat,
    buildSystemPrompt: buildSystemPrompt,
    buildTurnDetection: buildTurnDetection,
    buildSessionConfig: buildSessionConfig,
    buildWebSearchTool: buildWebSearchTool,
    extractResponsesText: extractResponsesText,
    buildSearchOutput: buildSearchOutput,
    RESPONSES_URL: RESPONSES_URL,
    WEB_SEARCH_MODEL: WEB_SEARCH_MODEL
  };
})(window);
