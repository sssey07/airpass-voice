/* =========================================================
   AIRPASS · 할머니비서 (PWA 말벗 탭)
   - Gemini Live / GPT Live / Gemini TTS / GPT TTS / Web Speech API
   - API 키는 UI(관리자 설정) → localStorage 에만 저장 (하드코딩 없음)
   ========================================================= */
(function () {
  'use strict';

  const KEY = 'airpass_mobile_web_settings_v1';
  const MEM_KEY = 'airpass_senior_memory_v1';
  const DEFAULTS = {
    provider: 'gemini_live',
    geminiKey: '',
    geminiModel: 'gemini-3.8-flash',
    openaiKey: '',
    greetOnStart: true,
    autoListen: true
  };

  let inited = false;
  let visible = false;
  let userLocationText = '';

  let settings = loadSettings();
  let state = 'idle';
  let busy = false;
  let recog = null;
  let toastTimer = null;
  let liveWs = null;
  let liveActive = false;
  let liveReady = false;
  let liveStream = null;
  let capCtx = null;
  let capProc = null;
  let playCtx = null;
  let nextPlay = 0;
  let playSources = [];
  let liveIn = '';
  let liveOut = '';
  let modalProvider = settings.provider;

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const hasSynth = typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';

  let el = {};

  function $(id) { return document.getElementById(id); }

  function initGeoLocation() {
    if (!navigator.geolocation) return;
    try {
      navigator.geolocation.getCurrentPosition(function (pos) {
        const lat = pos.coords.latitude.toFixed(4);
        const lon = pos.coords.longitude.toFixed(4);
        userLocationText = '위도 ' + lat + ', 경도 ' + lon;
        fetch('https://nominatim.openstreetmap.org/reverse?format=json&lat=' + lat + '&lon=' + lon + '&accept-language=ko')
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.address) {
              const a = d.address;
              const name = [a.province || a.state, a.city || a.county, a.borough || a.town || a.village || a.suburb].filter(Boolean).join(' ');
              if (name) userLocationText = name + ' (' + lat + ', ' + lon + ')';
            }
          }).catch(function () {});
      }, function () {}, { enableHighAccuracy: false, timeout: 5000, maximumAge: 600000 });
    } catch (e) {}
  }

  function loadMem() {
    try {
      const a = JSON.parse(localStorage.getItem(MEM_KEY) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function addMemTurn(u, b) {
    const cu = String(u || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    const cb = String(b || '').replace(/\s+/g, ' ').trim().slice(0, 220);
    if (!cu && !cb) return;
    const arr = loadMem();
    const last = arr[arr.length - 1];
    if (last && last.u === cu && last.b === cb) return;
    const d = new Date();
    const t = (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    arr.push({ t: t, u: cu, b: cb });
    try { localStorage.setItem(MEM_KEY, JSON.stringify(arr.slice(-24))); } catch (e) {}
  }
  function buildMemPrompt() {
    const arr = loadMem();
    if (!arr.length) return '';
    return '\n이전 대화 기록입니다. 이미 나온 정보(사는 곳, 이름, 가족, 관심사 등)는 다시 묻지 말고 자연스럽게 이어서 대화하세요:\n' +
      arr.slice(-12).map(function (m) {
        return '[' + (m.t || '') + '] ' + [m.u ? '어르신: ' + m.u : '', m.b ? '비서: ' + m.b : ''].filter(Boolean).join(' / ');
      }).join('\n');
  }

  function buildSysPrompt() {
    const now = new Date();
    const dateStr = now.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
    const timeStr = now.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    const locLine = userLocationText
      ? ('현재 사용자 위치는 ' + userLocationText + '입니다. 지역을 따로 말하지 않으면 이 위치 기준으로 날씨·주변 정보를 답하세요. ')
      : '';
    return '당신은 대한민국 경로당 어르신의 다정하고 공손한 손녀 같은 AI 말벗 할머니비서입니다. ' +
      '현재 한국 기준 날짜는 ' + dateStr + ', 시각은 ' + timeStr + '입니다. ' + locLine +
      '날씨·날짜·뉴스 같은 실시간 정보가 필요하면 반드시 검색 도구를 사용해 정확한 최신 정보로 답하세요. ' +
      '항상 따뜻한 한국어 존댓말로 2~3문장 이내로 쉽게 말씀하고, 모르는 정보는 지어내지 마세요.' +
      buildMemPrompt();
  }

  function loadSettings() {
    const base = Object.assign({}, DEFAULTS);
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) Object.assign(base, JSON.parse(raw) || {});
    } catch (e) {}
    if (['gemini_live', 'openai_live', 'gemini', 'openai'].indexOf(base.provider) < 0) base.provider = 'gemini_live';
    return base;
  }
  function saveSettings(next) {
    settings = Object.assign({}, settings, next);
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) {}
    const labels = { gemini_live: 'Gemini Live', openai_live: 'GPT Live', gemini: 'Gemini TTS', openai: 'GPT TTS' };
    if (el.engineBadge) el.engineBadge.textContent = labels[settings.provider] || 'Gemini Live';
  }

  function showToast(msg, ms) {
    if (window.App && window.App.toast) { window.App.toast(msg, ms || 4000); return; }
    clearTimeout(toastTimer);
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, ms || 4000);
  }

  function setState(next, msg) {
    state = next;
    if (el.app) el.app.className = 'ap-app state-' + next;
    const labels = { idle: '말씀하세요', listening: '듣는 중', thinking: '생각 중', speaking: '대화 중' };
    const statuses = {
      idle: '버튼을 누르거나 아래에 입력해 주세요',
      listening: '지금 듣고 있어요...',
      thinking: '답변을 생각하고 있어요...',
      speaking: '답변 드리고 있어요...'
    };
    if (el.micLabel) el.micLabel.textContent = labels[next] || '말씀하세요';
    if (el.statusLine) el.statusLine.textContent = msg || statuses[next];
  }
  function setBubble(text, sub) {
    if (!el.bubbleText) return;
    if (sub) { el.bubbleSub.hidden = false; el.bubbleSub.textContent = sub; }
    else { el.bubbleSub.hidden = true; el.bubbleSub.textContent = ''; }
    el.bubbleText.textContent = text;
  }
  function speak(text, onEnd) {
    if (!hasSynth) { if (onEnd) onEnd(); return; }
    let done = false;
    const finish = function () {
      if (done) return;
      done = true;
      clearTimeout(guard);
      if (onEnd) onEnd();
    };
    const guard = setTimeout(finish, Math.max(4000, Math.min(18000, (text || '').length * 220)));
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR';
      u.rate = 0.9;
      u.onend = finish;
      u.onerror = finish;
      window.speechSynthesis.speak(u);
    } catch (e) { finish(); }
  }

  function b64Int16(int16) {
    const u8 = new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength);
    let bin = '';
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function downsample(f32, srcRate, dstRate) {
    const ratio = srcRate / dstRate;
    const len = Math.max(1, Math.floor(f32.length / ratio));
    const out = new Int16Array(len);
    for (let i = 0; i < len; i++) {
      const a = Math.floor(i * ratio), b = Math.min(f32.length, Math.floor((i + 1) * ratio));
      let s = 0, c = 0;
      for (let j = a; j < b; j++) { s += f32[j]; c++; }
      const v = Math.max(-1, Math.min(1, c ? s / c : 0));
      out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
    }
    return out;
  }
  function clearLiveAudio() {
    playSources.forEach(function (s) { try { s.stop(); } catch (e) {} });
    playSources = [];
    if (playCtx) nextPlay = playCtx.currentTime;
  }
  function playPcm24(b64) {
    if (!playCtx) return;
    if (playCtx.state === 'suspended') { try { playCtx.resume(); } catch (e) {} }
    const bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const i16 = new Int16Array(u8.buffer), f32 = new Float32Array(i16.length);
    for (let i = 0; i < i16.length; i++) f32[i] = i16[i] / 32768;
    const buf = playCtx.createBuffer(1, f32.length, 24000);
    buf.getChannelData(0).set(f32);
    const src = playCtx.createBufferSource();
    src.buffer = buf; src.connect(playCtx.destination);
    const now = playCtx.currentTime;
    if (nextPlay < now + 0.02) nextPlay = now + 0.02;
    src.start(nextPlay); nextPlay += buf.duration; playSources.push(src);
    src.onended = function () {
      const idx = playSources.indexOf(src);
      if (idx >= 0) playSources.splice(idx, 1);
      if (liveActive && !playSources.length && visible) setState('listening');
    };
  }
  function stopLive() {
    liveActive = false; liveReady = false;
    clearLiveAudio();
    if (capProc) { try { capProc.disconnect(); } catch (e) {} capProc.onaudioprocess = null; capProc = null; }
    if (capCtx) { try { capCtx.close(); } catch (e) {} capCtx = null; }
    if (playCtx) { try { playCtx.close(); } catch (e) {} playCtx = null; }
    if (liveStream) { try { liveStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} liveStream = null; }
    if (liveWs) { try { liveWs.close(1000, 'stop'); } catch (e) {} liveWs = null; }
  }
  function fallbackToTts(msg) {
    stopLive();
    saveSettings({ provider: settings.provider === 'openai_live' ? 'openai' : 'gemini' });
    showToast(msg || '실시간 음성 한도에 도달해 기존 TTS로 전환했어요.', 5000);
    setState('idle');
    if (visible) startVoice();
  }

  function startLive() {
    const isOpenAI = settings.provider === 'openai_live';
    const key = isOpenAI ? settings.openaiKey : settings.geminiKey;
    if (!key) {
      setState('idle', '⚙ 관리자에서 API 키를 입력해 주세요');
      setBubble('오른쪽 아래 ⚙ 관리자에서 ' + (isOpenAI ? 'OpenAI' : '무료 Gemini') + ' 키를 입력해 주세요.');
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || window.isSecureContext === false) {
      setState('idle', 'HTTPS 웹 주소(크롬)에서 마이크가 작동해요');
      showToast('모바일 브라우저는 HTTPS 주소에서 마이크가 열립니다.', 4500);
      return;
    }
    stopAll();
    liveActive = true; liveIn = ''; liveOut = '';
    let connectTimer = null;
    const AC = window.AudioContext || window.webkitAudioContext;
    capCtx = new AC(); playCtx = new AC({ sampleRate: 24000 }); nextPlay = playCtx.currentTime;
    try { if (capCtx.state === 'suspended') capCtx.resume(); } catch (e) {}
    try { if (playCtx.state === 'suspended') playCtx.resume(); } catch (e) {}
    setState('thinking', '실시간 음성 연결 중...');
    setBubble('잠시만요, 말씀 들을 준비를 하고 있어요...');

    connectTimer = setTimeout(function () {
      if (liveActive && !liveReady) {
        fallbackToTts('실시간 음성 연결이 지연되어 기존 음성(TTS)으로 전환했어요.');
      }
    }, 6000);

    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      .then(function (stream) {
        if (!liveActive) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
        liveStream = stream;
        if (!isOpenAI) {
          liveWs = new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=' + encodeURIComponent(key));
          liveWs.onopen = function () {
            liveWs.send(JSON.stringify({
              setup: {
                model: 'models/gemini-2.5-flash-native-audio-latest',
                generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } } } },
                inputAudioTranscription: {}, outputAudioTranscription: {},
                realtimeInputConfig: { activityHandling: 'START_OF_ACTIVITY_INTERRUPTS' },
                tools: [{ googleSearch: {} }],
                systemInstruction: { parts: [{ text: buildSysPrompt() }] }
              }
            }));
          };
          liveWs.onmessage = function (ev) {
            let m; try { m = JSON.parse(String(ev.data)); } catch (e) { return; }
            if (m.error) {
              clearTimeout(connectTimer);
              fallbackToTts('Gemini Live 오류(' + (m.error.message || m.error.code || '') + ')로 TTS로 전환했어요.');
              return;
            }
            if (m.setupComplete) {
              clearTimeout(connectTimer);
              liveReady = true;
              const src = capCtx.createMediaStreamSource(liveStream);
              capProc = capCtx.createScriptProcessor(4096, 1, 1);
              capProc.onaudioprocess = function (e) {
                if (!liveActive || !liveReady || !liveWs || liveWs.readyState !== 1) return;
                liveWs.send(JSON.stringify({ realtimeInput: { audio: { data: b64Int16(downsample(e.inputBuffer.getChannelData(0), capCtx.sampleRate || 48000, 16000)), mimeType: 'audio/pcm;rate=16000' } } }));
              };
              src.connect(capProc); capProc.connect(capCtx.destination);
              if (settings.greetOnStart) liveWs.send(JSON.stringify({ realtimeInput: { text: '어르신께 따뜻하게 첫인사를 한 문장으로 건네 주세요.' } }));
              else { setState('listening'); setBubble('네, 듣고 있어요. 편하게 말씀하세요.'); }
              return;
            }
            const sc = m.serverContent; if (!sc) return;
            if (sc.interrupted) { clearLiveAudio(); liveOut = ''; setState('listening'); }
            if (sc.inputTranscription && sc.inputTranscription.text) { liveIn += sc.inputTranscription.text; setBubble(liveIn.trim(), '듣는 중...'); }
            if (sc.outputTranscription && sc.outputTranscription.text) { liveOut += sc.outputTranscription.text; setBubble(liveOut.trim(), liveIn.trim() ? '“' + liveIn.trim() + '”' : ''); }
            if (sc.modelTurn && sc.modelTurn.parts) sc.modelTurn.parts.forEach(function (p) { if (p.inlineData && p.inlineData.data) { setState('speaking'); playPcm24(p.inlineData.data); } });
            if (sc.turnComplete) { addMemTurn(liveIn, liveOut); liveIn = ''; liveOut = ''; if (!playSources.length) setState('listening'); }
          };
          liveWs.onerror = function () { clearTimeout(connectTimer); fallbackToTts('Gemini Live 연결 문제로 TTS로 전환했어요.'); };
          liveWs.onclose = function (ev) {
            clearTimeout(connectTimer);
            if (liveActive && !liveReady) {
              fallbackToTts('Gemini Live 연결 종료(' + ev.code + ')로 TTS로 전환했어요.');
            } else if (liveActive && (ev.code === 1008 || ev.code === 1011)) {
              fallbackToTts('Gemini Live 한도에 도달해 TTS로 전환했어요.');
            } else if (liveActive) { stopLive(); setState('idle'); }
          };
        } else {
          fetch('https://api.openai.com/v1/realtime/client_secrets', {
            method: 'POST', headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
            body: JSON.stringify({ session: { type: 'realtime', model: 'gpt-realtime' } })
          }).then(function (r) { return r.ok ? r.json().then(function (d) { return d.value || key; }) : key; }).catch(function () { return key; })
          .then(function (tok) {
            if (!liveActive) return;
            liveWs = new WebSocket('wss://api.openai.com/v1/realtime?model=gpt-realtime', ['realtime', 'openai-insecure-api-key.' + tok]);
            liveWs.onmessage = function (ev) {
              let m; try { m = JSON.parse(String(ev.data)); } catch (e) { return; }
              if (m.type === 'session.created') {
                liveWs.send(JSON.stringify({ type: 'session.update', session: { type: 'realtime', instructions: buildSysPrompt(), audio: { input: { format: { type: 'audio/pcm', rate: 24000 }, transcription: { model: 'gpt-4o-mini-transcribe' }, turn_detection: { type: 'server_vad' } }, output: { format: { type: 'audio/pcm', rate: 24000 }, voice: 'coral' } } } }));
              } else if (m.type === 'session.updated' && !liveReady) {
                clearTimeout(connectTimer);
                liveReady = true;
                const src = capCtx.createMediaStreamSource(liveStream);
                capProc = capCtx.createScriptProcessor(4096, 1, 1);
                capProc.onaudioprocess = function (e) {
                  if (!liveActive || !liveReady || !liveWs || liveWs.readyState !== 1) return;
                  liveWs.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: b64Int16(downsample(e.inputBuffer.getChannelData(0), capCtx.sampleRate || 48000, 24000)) }));
                };
                src.connect(capProc); capProc.connect(capCtx.destination);
                if (settings.greetOnStart) {
                  liveWs.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: '어르신께 따뜻하게 첫인사를 한 문장으로 건네 주세요.' }] } }));
                  liveWs.send(JSON.stringify({ type: 'response.create' }));
                } else { setState('listening'); setBubble('네, 듣고 있어요. 편하게 말씀하세요.'); }
              } else if (m.type === 'input_audio_buffer.speech_started') { clearLiveAudio(); liveOut = ''; setState('listening'); }
              else if (m.type === 'conversation.item.input_audio_transcription.completed' && m.transcript) { liveIn = m.transcript.trim(); setBubble(liveIn, '듣는 중...'); }
              else if ((m.type === 'response.output_audio_transcript.delta' || m.type === 'response.audio_transcript.delta') && m.delta) { liveOut += m.delta; setBubble(liveOut.trim(), liveIn ? '“' + liveIn + '”' : ''); }
              else if ((m.type === 'response.output_audio.delta' || m.type === 'response.audio.delta') && m.delta) { setState('speaking'); playPcm24(m.delta); }
              else if (m.type === 'response.done') { addMemTurn(liveIn, liveOut); liveOut = ''; liveIn = ''; if (!playSources.length) setState('listening'); }
              else if (m.type === 'error') { fallbackToTts('GPT Live 한도 또는 연결 문제로 TTS로 전환했어요.'); }
            };
            liveWs.onerror = function () { clearTimeout(connectTimer); fallbackToTts('GPT Live 연결 문제로 TTS로 전환했어요.'); };
            liveWs.onclose = function (ev) {
              clearTimeout(connectTimer);
              if (liveActive && !liveReady) fallbackToTts('GPT Live 연결 종료(' + ev.code + ')로 TTS로 전환했어요.');
              else if (liveActive && (ev.code === 1008 || ev.code === 1011)) fallbackToTts('GPT Live 한도에 도달해 TTS로 전환했어요.');
              else if (liveActive) { stopLive(); setState('idle'); }
            };
          });
        }
      }).catch(function () {
        clearTimeout(connectTimer);
        stopLive(); setState('idle');
        showToast('마이크 권한을 허용해 주세요.', 4500);
      });
  }

  function stopAll() {
    stopLive();
    if (recog) { try { recog.abort(); } catch (e) {} recog = null; }
    if (hasSynth) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    busy = false;
  }

  function startVoice() {
    if (settings.provider === 'gemini_live' || settings.provider === 'openai_live') {
      startLive();
      return;
    }
    if (!SpeechRec || window.isSecureContext === false) {
      setState('idle', '이 화면에서는 아래 글 입력창을 이용해 주세요');
      showToast('마이크 음성인식은 HTTPS 웹 주소(크롬)에서 작동합니다.', 4500);
      return;
    }
    stopAll();
    let finalTxt = '';
    const r = new SpeechRec();
    r.lang = 'ko-KR';
    r.interimResults = true;
    r.continuous = false;
    recog = r;
    setState('listening');
    r.onresult = function (ev) {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const tr = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) finalTxt += tr;
        else interim += tr;
      }
      if (interim || finalTxt) setBubble(finalTxt || interim, '듣는 중...');
    };
    r.onerror = function (ev) {
      recog = null;
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        showToast('크롬 주소창 왼쪽 자물쇠에서 마이크를 허용해 주세요.', 5000);
      }
      setState('idle');
    };
    r.onend = function () {
      recog = null;
      if (finalTxt.trim()) askAI(finalTxt.trim());
      else if (state === 'listening') setState('idle');
    };
    try { r.start(); } catch (e) { setState('idle'); }
  }

  function askAI(userText) {
    busy = true;
    setState('thinking');
    setBubble('잠시만요, 생각하고 있어요...', '“' + userText + '”');
    const sys = buildSysPrompt();
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const reqTimer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    let req;
    if (settings.provider === 'openai') {
      if (!settings.openaiKey) {
        clearTimeout(reqTimer);
        finishAnswer('⚙ 관리자에서 OpenAI API 키를 먼저 입력해 주세요.', userText);
        return;
      }
      req = fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        signal: ctrl ? ctrl.signal : undefined,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + settings.openaiKey },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [{ role: 'system', content: sys }, { role: 'user', content: userText }],
          max_tokens: 250
        })
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (d.error) throw new Error(d.error.message || 'OpenAI 오류');
        return d.choices[0].message.content.trim();
      });
    } else {
      if (!settings.geminiKey) {
        clearTimeout(reqTimer);
        finishAnswer('⚙ 관리자에서 Gemini 무료 API 키를 먼저 입력해 주세요.', userText);
        return;
      }
      const primary = settings.geminiModel || 'gemini-3.8-flash';
      const candidates = [primary, 'gemini-3.5-flash-lite', 'gemini-2.5-flash'].filter(function (m, i, a) {
        return a.indexOf(m) === i;
      });
      const callGemini = function (idx, withSearch) {
        const model = candidates[idx];
        const payload = {
          contents: [{ role: 'user', parts: [{ text: sys + '\n\n어르신 말씀: ' + userText }] }]
        };
        if (withSearch) payload.tools = [{ google_search: {} }];
        return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(settings.geminiKey), {
          method: 'POST',
          signal: ctrl ? ctrl.signal : undefined,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (d.error) {
            if (withSearch) return callGemini(idx, false);
            if (idx + 1 < candidates.length) return callGemini(idx + 1, true);
            throw new Error(d.error.message || 'Gemini 오류');
          }
          const parts = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
          const txt = parts.map(function (p) { return p.text || ''; }).join('').trim();
          return txt || '잘 듣지 못했어요. 다시 말씀해 주세요.';
        });
      };
      req = callGemini(0, true);
    }
    req.then(function (ans) { clearTimeout(reqTimer); addMemTurn(userText, ans); finishAnswer(ans, userText); })
      .catch(function (err) {
        clearTimeout(reqTimer);
        showToast('연결 오류: ' + (err && err.name === 'AbortError' ? '응답 시간 초과' : (err.message || '네트워크 오류')), 5000);
        finishAnswer('잠시 연결이 원활하지 않아요. 다시 한 번 말씀해 주세요.', userText);
      });
  }

  function finishAnswer(ans, userText) {
    setBubble(ans, '“' + userText + '”');
    setState('speaking');
    speak(ans, function () {
      busy = false;
      if (settings.autoListen && SpeechRec && window.isSecureContext !== false && visible) startVoice();
      else setState('idle');
    });
  }

  function syncSeg() {
    Array.prototype.forEach.call(el.providerSeg.querySelectorAll('button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-provider') === modalProvider);
    });
    const isGem = modalProvider === 'gemini' || modalProvider === 'gemini_live';
    const isOai = modalProvider === 'openai' || modalProvider === 'openai_live';
    el.geminiField.hidden = !isGem;
    el.geminiModelField.hidden = modalProvider !== 'gemini';
    el.openaiField.hidden = !isOai;
  }
  function updateMemCount() { if (el.memCount) el.memCount.textContent = String(loadMem().length); }
  function openModal() {
    modalProvider = settings.provider;
    syncSeg();
    el.geminiKeyEl.value = settings.geminiKey || '';
    el.geminiModelEl.value = settings.geminiModel || 'gemini-3.8-flash';
    el.openaiKeyEl.value = settings.openaiKey || '';
    el.greetOnStartEl.checked = settings.greetOnStart !== false;
    el.autoListenEl.checked = settings.autoListen !== false;
    updateMemCount();
    el.modal.hidden = false;
  }
  function renderMemList() {
    if (!el.memListBox) return;
    const list = loadMem();
    el.memListBox.innerHTML = '';
    if (!list.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'padding:28px 12px;text-align:center;color:#94a3b8;font-size:15px;';
      empty.textContent = '아직 저장된 대화 기록이 없어요.';
      el.memListBox.appendChild(empty);
      return;
    }
    list.slice().reverse().forEach(function (item) {
      const card = document.createElement('div');
      card.style.cssText = 'background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:4px;';
      const tm = document.createElement('div');
      tm.style.cssText = 'font-size:12px;color:#64748b;font-weight:700;';
      tm.textContent = item.t || '';
      card.appendChild(tm);
      if (item.u) {
        const u = document.createElement('div');
        u.style.cssText = 'font-size:15px;color:#0f172a;';
        u.textContent = '어르신: ' + item.u;
        card.appendChild(u);
      }
      if (item.b) {
        const b = document.createElement('div');
        b.style.cssText = 'font-size:15px;color:#1d4ed8;';
        b.textContent = '비서: ' + item.b;
        card.appendChild(b);
      }
      el.memListBox.appendChild(card);
    });
  }

  function init() {
    if (inited) return;
    inited = true;
    el = {
      app: $('apApp'), bubbleSub: $('apBubbleSub'), bubbleText: $('apBubbleText'),
      micBtn: $('apMicBtn'), micLabel: $('apMicLabel'), statusLine: $('apStatusLine'),
      engineBadge: $('apEngineBadge'), textForm: $('apTextForm'), textInput: $('apTextInput'),
      adminBtn: $('apAdminBtn'), clockLine: $('apClockLine'), toast: $('toast'),
      modal: $('apSettingsModal'), providerSeg: $('apProviderSeg'),
      geminiField: $('apGeminiField'), geminiModelField: $('apGeminiModelField'), openaiField: $('apOpenaiField'),
      geminiKeyEl: $('apGeminiKey'), geminiModelEl: $('apGeminiModel'), openaiKeyEl: $('apOpenaiKey'),
      greetOnStartEl: $('apGreetOnStart'), autoListenEl: $('apAutoListen'),
      memCount: $('apMemCount'), memModal: $('apMemoryModal'), memListBox: $('apMemListBox')
    };
    settings = loadSettings();
    saveSettings({});
    setState('idle');

    el.providerSeg.addEventListener('click', function (e) {
      const b = e.target.closest('button[data-provider]');
      if (!b) return;
      modalProvider = b.getAttribute('data-provider');
      syncSeg();
    });
    el.micBtn.addEventListener('click', function () {
      if (state === 'listening' || busy) { stopAll(); setState('idle'); return; }
      startVoice();
    });
    el.textForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const v = el.textInput.value.trim();
      if (!v || busy) return;
      el.textInput.value = '';
      stopAll();
      askAI(v);
    });
    el.adminBtn.addEventListener('click', openModal);
    el.engineBadge.addEventListener('click', openModal);
    $('apSettingsClose').addEventListener('click', function () { el.modal.hidden = true; });
    $('apSettingsCancel').addEventListener('click', function () { el.modal.hidden = true; });
    $('apSettingsSave').addEventListener('click', function () {
      saveSettings({
        provider: modalProvider,
        geminiKey: el.geminiKeyEl.value.trim(),
        geminiModel: el.geminiModelEl.value,
        openaiKey: el.openaiKeyEl.value.trim(),
        greetOnStart: el.greetOnStartEl.checked,
        autoListen: el.autoListenEl.checked
      });
      el.modal.hidden = true;
      showToast('AIRPASS 설정이 저장되었습니다.', 3000);
    });
    $('apMemViewBtn').addEventListener('click', function () { renderMemList(); el.memModal.hidden = false; });
    $('apMemClearBtn').addEventListener('click', function () {
      try { localStorage.removeItem(MEM_KEY); } catch (e) {}
      updateMemCount();
      showToast('저장된 대화 기억을 지웠어요.', 3000);
    });
    $('apMemModalX').addEventListener('click', function () { el.memModal.hidden = true; });
    $('apMemModalClose').addEventListener('click', function () { el.memModal.hidden = true; });
    $('apMemModalClear').addEventListener('click', function () {
      try { localStorage.removeItem(MEM_KEY); } catch (e) {}
      updateMemCount();
      renderMemList();
      showToast('저장된 대화 기억을 지웠어요.', 3000);
    });
    el.memModal.addEventListener('click', function (ev) { if (ev.target === el.memModal) el.memModal.hidden = true; });
    el.modal.addEventListener('click', function (ev) { if (ev.target === el.modal) el.modal.hidden = true; });

    initGeoLocation();
    updateApClock();
  }

  function updateApClock() {
    if (!el.clockLine) return;
    const d = new Date();
    const labels = { gemini_live: 'Gemini Live', openai_live: 'GPT Live', gemini: 'Gemini TTS', openai: 'GPT TTS' };
    el.clockLine.textContent = '음성 말벗 · ' + (labels[settings.provider] || 'Gemini Live') + ' · ' + d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  }

  function onShow() {
    init();
    visible = true;
    updateApClock();
    if (!el._greeted) {
      el._greeted = true;
      const prov = settings.provider;
      const hasKey = (prov === 'gemini_live' || prov === 'gemini') ? !!settings.geminiKey : !!settings.openaiKey;
      if (prov === 'gemini_live' || prov === 'openai_live') {
        setBubble(hasKey ? '반가워요! 아래 마이크 버튼을 한 번 누르시면 바로 실시간 음성 대화가 시작됩니다.' : '오른쪽 아래 ⚙ 관리자에서 API 키를 입력한 뒤, 마이크 버튼을 눌러 주세요.');
        setState('idle', hasKey ? '마이크 버튼을 누르면 바로 대화가 시작돼요' : '⚙ 관리자에서 API 키를 먼저 입력해 주세요');
      } else {
        setBubble('반가워요! 아래 마이크 버튼을 누르거나 글로 입력해 주세요.');
        setState('idle', window.isSecureContext === false ? '이 주소에서는 글 입력을 이용해 주세요 (음성은 HTTPS에서)' : '버튼을 누르거나 아래에 입력해 주세요');
      }
    }
  }
  function onHide() {
    visible = false;
    if (inited) { stopAll(); setState('idle'); }
  }

  window.AirpassPanel = { init: init, onShow: onShow, onHide: onHide, stopAll: function () { if (inited) stopAll(); } };
})();
