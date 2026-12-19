/* ============================================================
   display-guide.js — 마음On v4.2 📺 HDMI · 📡 무선 미러링 · 📱 QR 폰 보조 모니터 · 📴 미러링 끄기
   ------------------------------------------------------------
   · 카메라 AR 게임 화면의 [📺 HDMI 연결 안내] [📡 무선 미러링] [📱 폰으로 보기(QR)] [📴 미러링 끄기]
     버튼이 여는 단계별 큰 글씨 카드 + TTS 큐 한 단계씩 음성 안내
   · v4.1 [📴 미러링 끄기] — QR(PeerJS) 즉시 종료 + PC 듀얼화면(TV 팝업 창) 닫기 +
     Android 무선 미러링은 캐스트/무선 디스플레이 설정 화면을 열어 안내 + TTS
   · Android 네이티브 Display.wirelessMirroring() → 캐스트/무선 디스플레이 설정 Intent
   · PC: Win+K 무선 디스플레이 안내 + 듀얼화면(별도 팝업 창 window.open)
   · QR: brain/mirror.html + PeerJS(WebRTC) 상태·카메라 스트림 동기화
   · TV 안내 배너 "오늘 다시 듣지 않기" (maeumon_tv_hint_skip_date_v1)
   ============================================================ */
(function () {
  'use strict';

  var TV_SKIP_KEY = 'maeumon_tv_hint_skip_date_v1';
  var TV_TEXT = '집의 TV에 HDMI나 무선 미러링으로 연결하면 더 크게 보실 수 있어요';

  /* ---------- 날짜(오늘 다시 듣지 않기) ---------- */
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function tvHintSkippedToday() {
    try { return localStorage.getItem(TV_SKIP_KEY) === todayStr(); } catch (e) { return false; }
  }
  function skipTvHintToday() {
    try { localStorage.setItem(TV_SKIP_KEY, todayStr()); } catch (e) {}
  }
  function resetTvHintSkip() {
    try { localStorage.removeItem(TV_SKIP_KEY); } catch (e) {}
  }

  /* ---------- TTS (단일 큐) ---------- */
  function say(text, urgent) {
    if (!text) return;
    try {
      if (window.TTSQueue && window.TTSQueue.speak) {
        window.TTSQueue.speak(text, { rate: 0.94, urgent: urgent !== false });
        return;
      }
      if (window.MaeumAudio && window.MaeumAudio.speak) { window.MaeumAudio.speak(text, { rate: 0.94, interrupt: urgent !== false }); return; }
      if ('speechSynthesis' in window) {
        if (urgent !== false) window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.94;
        window.speechSynthesis.speak(u);
      }
    } catch (e) {}
  }

  /* ---------- 스타일 자체 주입 ---------- */
  function injectStyle() {
    if (document.getElementById('dgStyle')) return;
    var st = document.createElement('style');
    st.id = 'dgStyle';
    st.textContent = [
      '.dg-back{position:fixed;inset:0;z-index:99980;background:rgba(8,15,32,.82);display:flex;align-items:center;justify-content:center;padding:2vh 2vw;font-family:"Malgun Gothic","Apple SD Gothic Neo",sans-serif;}',
      '.dg-card{width:min(96vw,1180px);max-height:96vh;overflow:auto;background:linear-gradient(180deg,#ffffff 0%,#f0fdfa 100%);border-radius:32px;box-shadow:0 30px 90px rgba(0,0,0,.55);padding:clamp(16px,2.6vh,32px) clamp(18px,3vw,48px);color:#0f172a;}',
      '.dg-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px;}',
      '.dg-badge{display:inline-flex;align-items:center;gap:8px;background:#0d9488;color:#fff;border-radius:999px;padding:clamp(6px,1.1vh,12px) clamp(14px,1.8vw,26px);font-size:clamp(17px,2.5vh,28px);font-weight:900;letter-spacing:-.5px;}',
      '.dg-x{border:0;background:#e2e8f0;color:#334155;border-radius:999px;font-weight:900;font-size:clamp(17px,2.3vh,24px);padding:clamp(7px,1.1vh,12px) clamp(14px,1.6vw,24px);cursor:pointer;}',
      '.dg-stepno{text-align:center;font-size:clamp(16px,2.4vh,26px);font-weight:900;color:#0f766e;margin-top:2px;letter-spacing:-.3px;}',
      '.dg-dots{display:flex;justify-content:center;gap:10px;margin:8px 0 4px;}',
      '.dg-dots i{width:14px;height:14px;border-radius:50%;background:#cbd5e1;display:block;}',
      '.dg-dots i.on{background:#0d9488;transform:scale(1.25);}',
      '.dg-dots i.done{background:#5eead4;}',
      '.dg-emoji{text-align:center;font-size:clamp(54px,11vh,120px);line-height:1.05;margin:clamp(4px,1vh,14px) 0;}',
      '.dg-title{text-align:center;font-size:clamp(26px,4.6vh,54px);font-weight:900;letter-spacing:-1px;color:#0f172a;margin-bottom:clamp(6px,1.2vh,16px);word-break:keep-all;}',
      '.dg-desc{text-align:center;font-size:clamp(19px,3vh,34px);font-weight:800;line-height:1.5;color:#334155;max-width:980px;margin:0 auto;word-break:keep-all;}',
      '.dg-extra{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:clamp(10px,1.8vh,22px);}',
      '.dg-extra button{border:0;border-radius:18px;padding:clamp(10px,1.7vh,18px) clamp(16px,2.2vw,30px);font-size:clamp(17px,2.5vh,26px);font-weight:900;cursor:pointer;background:#0f766e;color:#fff;box-shadow:0 4px 0 #115e59;}',
      '.dg-extra button.alt{background:#f59e0b;color:#fff;box-shadow:0 4px 0 #b45309;}',
      '.dg-extra button:active{transform:translateY(2px);box-shadow:none;}',
      '.dg-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:clamp(14px,2.4vh,30px);}',
      '.dg-actions button{border:0;border-radius:20px;padding:clamp(12px,2vh,20px) clamp(18px,2.4vw,36px);font-size:clamp(19px,2.8vh,30px);font-weight:900;cursor:pointer;}',
      '.dg-actions .prev{background:#e2e8f0;color:#334155;}',
      '.dg-actions .next{background:#0d9488;color:#fff;box-shadow:0 5px 0 #0f766e;}',
      '.dg-actions .restart{background:#fef3c7;color:#92400e;}',
      '.dg-actions .close{background:#fee2e2;color:#b91c1c;}',
      '.dg-actions .off{background:#dc2626;color:#fff;box-shadow:0 4px 0 #991b1b;}',
      '.dg-actions .off.on{background:#ea580c;box-shadow:0 0 0 4px rgba(251,146,60,.45),0 4px 0 #9a3412;animation:dgOffPulse 1s ease-in-out infinite;}',
      '@keyframes dgOffPulse{0%,100%{box-shadow:0 0 0 3px rgba(251,146,60,.4),0 4px 0 #9a3412}50%{box-shadow:0 0 0 9px rgba(251,146,60,.75),0 4px 0 #9a3412}}',
      '.dg-actions button:active{transform:translateY(2px);box-shadow:none;}',
      '.dg-actions button[disabled]{opacity:.35;cursor:default;}',
      '.dg-qr-wrap{display:flex;flex-direction:column;align-items:center;gap:6px;}',
      '.dg-qr-box{background:#fff;border:4px solid #0d9488;border-radius:22px;padding:12px;width:300px;height:300px;display:flex;align-items:center;justify-content:center;}',
      '.dg-qr-box img,.dg-qr-box canvas{width:268px!important;height:268px!important;display:block;}',
      '.dg-url{font-size:14px;font-weight:700;color:#475569;word-break:break-all;text-align:center;max-width:92%;background:#f1f5f9;border-radius:10px;padding:6px 10px;margin-top:4px;}',
      '.dg-qr-status{text-align:center;font-size:clamp(16px,2.2vh,22px);font-weight:900;color:#0f766e;margin-top:6px;}',
      '.dg-qr-status.on{color:#15803d;}',
      '.dg-list{font-size:clamp(16px,2.1vh,22px);font-weight:800;color:#334155;line-height:1.55;margin:8px auto 0;max-width:820px;padding-left:22px;}',
      '.dg-keys{display:flex;justify-content:center;align-items:center;gap:14px;margin-top:12px;}',
      '.dg-key{display:inline-block;min-width:1.5em;padding:10px 22px;border-radius:14px;background:#0f172a;color:#fff;font-size:clamp(22px,3.4vh,38px);font-weight:900;box-shadow:0 4px 0 #334155;}',
      '.dg-plus{font-size:clamp(22px,3.2vh,36px);font-weight:900;color:#0f172a;}',
      '.dg-extra button.big{flex:1 1 100%;padding:clamp(14px,2.4vh,26px) clamp(18px,2.4vw,36px);font-size:clamp(20px,3.2vh,36px);border-radius:22px;background:#0d9488;color:#fff;box-shadow:0 6px 0 #0f766e;}',
      '.dg-extra button.win-k{background:linear-gradient(135deg,#0d9488,#0f766e);}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- 화면 크기 / PC 여부 ---------- */
  function isTouch() { try { return ('ontouchstart' in window) || navigator.maxTouchPoints > 0; } catch (e) { return false; } }
  function hasNativeDisplay() {
    try { return !!(window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Display); } catch (e) { return false; }
  }
  function isAndroidNative() { return hasNativeDisplay(); }

  /* ---------- v4.2: 플랫폼 감지 — Android 앱(APK) / Android 웹 / iOS / PC ---------- */
  function uaStr() { try { return String(navigator.userAgent || ''); } catch (e) { return ''; } }
  function isAndroidWeb() { return /Android/i.test(uaStr()); }
  function isIOS() {
    var ua = uaStr();
    if (/iPhone|iPad|iPod/i.test(ua)) return true;
    try { return /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1 && !isCapacitorApp(); } catch (e) { return false; }
  }
  function isPC() { return !isCapacitorApp() && !isAndroidWeb() && !isIOS(); }
  function platform() {
    if (isCapacitorApp()) return (isAndroidWeb() || /Android/i.test(uaStr())) ? 'android-app' : (isIOS() ? 'ios-app' : 'app');
    if (isAndroidWeb()) return 'android-web';
    if (isIOS()) return 'ios';
    return 'pc';
  }

  /* ---------- Android 네이티브 무선 미러링 설정 열기 ---------- */
  function openWirelessMirroringSettings(method, silentToast) {
    try {
      var cap = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Display;
      if (cap) {
        var fn = (method && typeof cap[method] === 'function') ? cap[method] : (typeof cap.wirelessMirroring === 'function' ? cap.wirelessMirroring : null);
        if (fn) {
          Promise.resolve(fn.call(cap)).then(function (res) {
            try { if (res && res.launched && !silentToast) toast('무선 화면 설정을 열었어요. 목록에서 TV를 골라 주세요.'); } catch (e) {}
          }).catch(function () {
            toast('설정 화면을 열지 못했어요. 휴대폰 설정 > 연결 > 화면 공유를 열어 주세요.');
          });
          return true;
        }
      }
    } catch (e) {}
    return false;
  }

  /* ---------- v4.2: PC — 로컬 PC 서버로 무선 디스플레이 창(Win+K) 자동 실행 요청 ---------- */
  function postOpenWirelessDisplay(base) {
    return fetch(base + 'api/open-wireless-display', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'win+k' })
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  function openWirelessDisplayOnPC() {
    var bases = [];
    try {
      if (/^https?:$/i.test(location.protocol)) bases.push(location.origin + '/');
      if (bases.indexOf('http://127.0.0.1:8080/') < 0) bases.push('http://127.0.0.1:8080/');
    } catch (e) { bases.push('http://127.0.0.1:8080/'); }
    var idx = 0;
    function next() {
      if (idx >= bases.length) {
        window.__lastWirelessOpen = { ok: false, error: 'no_server' };
        toast('PC 서버에 연결하지 못했어요. 키보드에서 [Win] 키와 [K] 키를 함께 눌러 주세요.');
        say('윈도우 키와 K 키를 함께 누르면 무선 디스플레이 연결 창이 열립니다.', true);
        return Promise.resolve(window.__lastWirelessOpen);
      }
      var base = bases[idx++];
      return postOpenWirelessDisplay(base).then(function (res) {
        window.__lastWirelessOpen = res;
        var msg = (res && res.message) ? res.message : '무선 디스플레이 연결 창(Win+K)을 열었어요. 목록에서 TV를 골라 주세요.';
        toast(msg);
        say('무선 디스플레이 창을 열었어요. 목록에서 우리 집 TV를 골라 주세요.', true);
        return res;
      }).catch(function () { return next(); });
    }
    return next();
  }

  /* ---------- v4.2: 단계 카드의 [설정 열기] 동작 — 플랫폼별 분기 ---------- */
  function tryAndroidCastIntent() {
    /* Android Chrome 실기기에서만 설정 인텐트 시도 (검증용 데스크톱 브라우저에서는 시도하지 않음) */
    try {
      var ud = navigator.userAgentData;
      if (!ud || !/Android/i.test(String(ud.platform || ''))) return false;
      var a = document.createElement('a');
      a.href = 'intent:#Intent;action=android.settings.CAST_SETTINGS;end';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { try { if (a.parentNode) a.parentNode.removeChild(a); } catch (e) {} }, 600);
      return true;
    } catch (e) { return false; }
  }
  function handleCastAction() {
    var plat = platform();
    if (plat === 'android-app') {
      if (!openWirelessMirroringSettings('wirelessMirroring')) {
        toast('설정 화면을 열지 못했어요. 휴대폰 설정 > 연결 > 화면 공유를 열어 주세요.');
        say('무선 화면 설정을 열지 못했어요. 휴대폰 설정에서 무선 디스플레이를 열어 주세요.', true);
      }
      return;
    }
    if (plat === 'android-web') {
      tryAndroidCastIntent();
      toast('화면 맨 위를 두 번 쓸어내려 Smart View 또는 화면 전송을 눌러 주세요.');
      say('화면 맨 위를 두 번 쓸어내려 Smart View 또는 화면 전송을 누르면 우리 집 TV 목록이 바로 떠요.', true);
      return;
    }
    if (plat === 'ios' || plat === 'ios-app') {
      toast('제어센터에서 [화면 미러링]을 눌러 주세요.');
      say('아이폰과 아이패드는 제어센터에서 화면 미러링을 누르면 TV 목록이 떠요.', true);
      return;
    }
    openWirelessDisplayOnPC();
  }

  function toast(msg) {
    try { if (window.BRAIN_APP && window.BRAIN_APP.toast) { window.BRAIN_APP.toast(msg); return; } } catch (e) {}
    try {
      var t = document.getElementById('toast');
      if (t) { t.textContent = msg; t.classList.add('show'); setTimeout(function () { t.classList.remove('show'); }, 2600); return; }
    } catch (e) {}
  }

  /* ============================================================
     PeerJS 호스트 (QR 폰 보조 모니터로 실시간 상태·화면 전송)
     ============================================================ */
  var host = {
    peer: null, id: '', ready: false, conns: [], calls: [], statusCb: null, lastError: '',
    provider: null,        // () => state JSON
    streamProvider: null,  // () => MediaStream (카메라)
    cmdHandler: null       // v4.3: 폰(mirror.html) → 테이블 원격 명령 { type:'cmd', action:'start'|'stop'|'restart' }
  };
  var dualWin = null;      // v4.1: PC 듀얼화면(TV 팝업 창) 참조 — [📴 미러링 끄기] 즉시 닫기용
  var statusListeners = [];

  function isDualOpen() {
    try { return !!(dualWin && !dualWin.closed); } catch (e) { return false; }
  }
  function getMirrorStatus() {
    var qr = host.conns.length > 0;
    var dual = isDualOpen();
    return { qr: qr, connections: host.conns.length, qrReady: !!host.peer && host.ready, dual: dual, android: hasNativeDisplay(), active: qr || dual };
  }
  function notifyStatus() {
    var st = getMirrorStatus();
    for (var i = 0; i < statusListeners.length; i++) {
      try { statusListeners[i](st); } catch (e) {}
    }
  }
  function onStatusChange(fn) {
    if (typeof fn === 'function' && statusListeners.indexOf(fn) === -1) statusListeners.push(fn);
    try { fn(getMirrorStatus()); } catch (e) {}
  }

  function hostNotify() {
    if (typeof host.statusCb === 'function') {
      try { host.statusCb({ ready: host.ready, connections: host.conns.length, id: host.id, error: host.lastError }); } catch (e) {}
    }
    notifyStatus();
  }

  function ensureHostPeer() {
    if (host.peer) return host.id;
    if (typeof window.Peer !== 'function') { host.lastError = 'PeerJS 없음'; return ''; }
    var id = 'maumon40-' + Math.random().toString(36).slice(2, 7) + Date.now().toString(36).slice(-4);
    try {
      host.peer = new window.Peer(id, { debug: 0 });
      host.id = id;
      host.peer.on('open', function () { host.ready = true; hostNotify(); });
      host.peer.on('error', function (err) { host.lastError = String((err && err.type) || err || 'peer-error'); hostNotify(); });
      host.peer.on('disconnected', function () { host.ready = false; hostNotify(); try { host.peer.reconnect(); } catch (e) {} });
      host.peer.on('connection', function (conn) {
        host.conns.push(conn);
        function hello() {
          try { if (host.provider) conn.send(host.provider()); } catch (e) {}
          try {
            if (host.streamProvider) {
              var st = host.streamProvider();
              if (st && host.peer) {
                var call = host.peer.call(conn.peer, st);
                if (call) {
                  host.calls.push(call);
                  call.on('close', function () { host.calls = host.calls.filter(function (c) { return c !== call; }); });
                  call.on('error', function () {});
                }
              }
            }
          } catch (e) {}
          hostNotify();
        }
        conn.on('open', hello);
        conn.on('data', function (d) {
          if (!d) return;
          if (d.type === 'hello') { hello(); return; }
          if (d.type === 'cmd') {
            /* v4.3: 폰 원격 [▶ 시작하기] / [⏹ 중간에 그만하기] / [↻ 다시 하기] */
            if (typeof host.cmdHandler === 'function') { try { host.cmdHandler(d); } catch (e) {} }
            return;
          }
        });
        conn.on('close', function () { host.conns = host.conns.filter(function (c) { return c !== conn; }); hostNotify(); });
        conn.on('error', function () {});
      });
    } catch (e) { host.lastError = String(e); return ''; }
    return host.id;
  }

  function pushState(state) {
    if (!state) return;
    for (var i = 0; i < host.conns.length; i++) {
      var c = host.conns[i];
      try { if (c.open) c.send(Object.assign({ type: 'state' }, state)); } catch (e) {}
    }
  }

  function setLiveProvider(fn) { host.provider = fn; }
  function setStreamProvider(fn) { host.streamProvider = fn; }
  function setCommandHandler(fn) { host.cmdHandler = (typeof fn === 'function') ? fn : null; }

  /* ---------- QR 주소 (같은 망 URL 파라미터 포함) ---------- */
  var GH_MIRROR_ORIGIN = 'https://sssey07.github.io';
  var GH_MIRROR_PATH = '/airpass-voice/maeum-on-v40/brain/mirror.html';
  var GH_MIRROR_URL = GH_MIRROR_ORIGIN + GH_MIRROR_PATH;

  /* v4.0.1: Android APK(Capacitor)는 https://localhost 로 로컬 번들을 띄운다.
     그 QR 을 폰 카메라로 찍으면 폰의 localhost 로 열려 "사이트에 접근할 수 없음" 이 된다.
     → Capacitor 네이티브 앱 · https://localhost · 로컬 호스트 주소에서는 항상 공개 GitHub Pages 주소를 쓴다. */
  function isCapacitorApp() {
    try {
      var c = window.Capacitor;
      if (c) {
        if (typeof c.isNativePlatform === 'function' && c.isNativePlatform()) return true;
        if (typeof c.getPlatform === 'function' && c.getPlatform() !== 'web') return true;
        if (c.Plugins && Object.keys(c.Plugins).length) return true;
      }
      if (window.androidBridge) return true;
    } catch (e) {}
    return false;
  }
  function isLocalHostName(hn) {
    hn = String(hn || '').trim().toLowerCase();
    return !hn || hn === 'localhost' || hn === '127.0.0.1' || hn === '0.0.0.0' || hn === '::1' || hn === '[::1]' || hn === '::ffff:127.0.0.1';
  }
  function isLanHostName(hn) {
    return /^(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/.test(String(hn || '').trim());
  }
  function mustUsePublicMirror() {
    return isCapacitorApp() || (/^https:$/i.test(location.protocol) && isLocalHostName(location.hostname));
  }
  function fillMirrorUrl(url, opts, hostId) {
    url.search = '';
    url.searchParams.set('game', opts.game || '');
    if (opts.room) url.searchParams.set('room', opts.room);
    if (hostId) url.searchParams.set('host', hostId);
    if (opts.dual) url.searchParams.set('dual', '1');
    if (opts.name) url.searchParams.set('name', opts.name);
    return url.href;
  }
  function buildRelativeMirrorUrl(opts, hostId) {
    var url;
    try { url = new URL('mirror.html', location.href); } catch (e) { url = null; }
    if (!url) return 'mirror.html?game=' + encodeURIComponent(opts.game || '');
    return fillMirrorUrl(url, opts, hostId);
  }
  function buildPublicMirrorUrl(opts, hostId) {
    try { return fillMirrorUrl(new URL(GH_MIRROR_URL), opts, hostId); }
    catch (e) { return GH_MIRROR_URL + '?game=' + encodeURIComponent(opts.game || ''); }
  }
  function buildMirrorUrl(opts, hostId) {
    if (mustUsePublicMirror()) return buildPublicMirrorUrl(opts, hostId);
    return buildRelativeMirrorUrl(opts, hostId);
  }

  /* localhost 로 열었으면 같은 Wi-Fi 폰이 접속할 수 있게 LAN IP 를 찾아 준다 */
  function resolveLanBase(cb) {
    var hn = location.hostname;
    if (hn && !/^(localhost|127\.0\.0\.1|\[?::1\]?|0\.0\.0\.0)$/.test(hn)) { cb(location.origin); return; }
    var called = false;
    function done(origin) { if (called) return; called = true; cb(origin); }
    try {
      var pc = new RTCPeerConnection({ iceServers: [] });
      pc.createDataChannel('probe');
      pc.onicecandidate = function (e) {
        if (!e || !e.candidate) return;
        var m = /(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)/.exec(e.candidate.candidate || '');
        if (m) { try { pc.close(); } catch (e2) {} done(location.protocol + '//' + m[1] + (location.port ? ':' + location.port : '')); }
      };
      pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).catch(function () {});
      setTimeout(function () { try { pc.close(); } catch (e3) {} done(location.origin); }, 1600);
    } catch (e) { done(location.origin); }
  }
  function swapOrigin(url, originStr, pathOverride) {
    try {
      var u = new URL(url), o = new URL(originStr);
      u.protocol = o.protocol; u.hostname = o.hostname; u.port = o.port;
      if (pathOverride) u.pathname = pathOverride;
      return u.href;
    } catch (e) { return url; }
  }
  function reachable(url, ms) {
    try {
      if (typeof fetch !== 'function') return Promise.resolve(false);
      var p = fetch(url, { mode: 'no-cors', cache: 'no-store' }).then(function () { return true; }).catch(function () { return false; });
      if (!ms) return p;
      return Promise.race([p, new Promise(function (res) { setTimeout(function () { res(false); }, ms); })]);
    } catch (e) { return Promise.resolve(false); }
  }
  /* QR 주소 결정 (v4.0.1):
     1) Capacitor 네이티브 앱(Android APK = https://localhost) 또는 https://localhost → 무조건 공개 GitHub Pages mirror.html
     2) 페이지가 진짜 LAN IP(192.168.x / 10.x / 172.16~31.x)나 공개 주소(GitHub Pages)면 그대로
     3) PC 브라우저에서 http://localhost 로 열었을 때만 같은 Wi-Fi LAN IP 를 찾아 보고,
        그 주소의 PC 서버(/health)에 실제로 닿을 때만 LAN 주소 사용 (PC web_server --host 0.0.0.0)
     4) 그 밖(127.0.0.1 전용 서버·오프라인 등)은 공개 GitHub Pages 주소 — localhost 는 절대 넣지 않는다 */
  function buildMirrorUrlWithLan(opts, hostId, cb) {
    var hn = location.hostname || '';
    var publicUrl = buildPublicMirrorUrl(opts, hostId);
    if (mustUsePublicMirror()) { cb(publicUrl); return; }
    if (!isLocalHostName(hn)) { cb(buildMirrorUrl(opts, hostId)); return; }
    resolveLanBase(function (origin) {
      var lanHost = '';
      try { lanHost = new URL(origin).hostname; } catch (e) {}
      if (!isLanHostName(lanHost)) { cb(publicUrl); return; }
      reachable(origin + '/health', 2500).then(function (okLan) {
        cb(okLan ? swapOrigin(publicUrl, origin, '/brain/mirror.html') : publicUrl);
      });
    });
  }

  /* ---------- 듀얼화면: 별도 팝업 창(window.open)으로 TV 모니터에 띄우기 ---------- */
  function openDualWindow(opts) {
    opts = opts || {};
    var hostId = opts.hostId || '';
    var url = buildMirrorUrl({ game: opts.game, room: opts.room || ('d' + Math.floor(Math.random() * 9000 + 1000)), host: hostId, dual: true, name: opts.name }, hostId);
    // 같은 기기 창이면 hostPeerId 로 실시간 미러링, 아니면 해당 게임 가이드 화면을 크게 표시
    var w = 1280, h = 720;
    var left = 80 + Math.round(Math.random() * 60), top = 60 + Math.round(Math.random() * 40);
    var win = null;
    try {
      win = window.open(url, 'maeumon_tv_dual', 'width=' + w + ',height=' + h + ',left=' + left + ',top=' + top + ',menubar=no,toolbar=no,location=no,status=no,scrollbars=yes,resizable=yes');
    } catch (e) {}
    if (win) { dualWin = win; notifyStatus(); }
    if (!win) toast('팝업 창이 차단되었어요. 브라우저 주소창의 [팝업 허용]을 눌러 주세요.');
    return win;
  }

  /* ---------- v4.1: 📴 미러링 끄기 ----------
     1) QR 폰 보조 모니터: PeerJS 연결·미디어 콜 즉시 종료 + '폰 연결을 종료했어요' 안내
     2) PC 듀얼화면(TV 팝업 창): window.open 으로 띄운 창 ref 를 .close() 로 즉시 닫기
     3) Android 무선 미러링: OS 보안상 강제 해제 불가 → Display.wirelessMirroring() 설정 화면 열고 TTS 안내 */
  function stopMirroring(opts) {
    opts = opts || {};
    var did = [];
    var hadQrConn = host.conns.length > 0;
    var hadQrPeer = !!host.peer;
    /* 1) QR PeerJS 연결 종료 + 미디어 콜 정리 */
    try { host.conns.forEach(function (c) { try { c.close(); } catch (e) {} }); } catch (e) {}
    try { host.calls.forEach(function (call) { try { call.close(); } catch (e) {} }); } catch (e) {}
    host.conns = []; host.calls = [];
    try { if (host.peer) host.peer.destroy(); } catch (e) {}
    host.peer = null; host.id = ''; host.ready = false; host.lastError = '';
    if (hadQrConn || hadQrPeer) did.push('qr');
    /* 2) PC 듀얼화면(TV 팝업 창) 닫기 */
    if (isDualOpen()) {
      try { dualWin.close(); } catch (e) {}
      did.push('dual');
    }
    try { dualWin = null; } catch (e) {}
    /* 3) Android 무선 미러링 설정 화면 열기 (앱이 강제로 끌 수 없음) */
    var native = hasNativeDisplay();
    if (native) {
      did.push('android');
      try { openWirelessMirroringSettings('mirroringOff', true); } catch (e) {}
    }
    hostNotify();
    notifyStatus();

    if (!opts.silent) {
      if (did.indexOf('qr') >= 0) { toast('폰 연결을 종료했어요'); say('폰 연결을 종료했어요.', true); }
      if (did.indexOf('dual') >= 0) { toast('TV 듀얼 화면을 닫았어요'); say('TV 화면을 닫았어요.', did.indexOf('qr') < 0); }
      if (native) {
        say('지금 열린 화면 공유 설정에서 연결된 TV를 눌러 연결을 끊어 주세요.', did.length === 1);
        toast('화면 공유 설정이 열렸어요. TV 연결을 눌러 끄면 미러링이 꺼집니다.');
      }
      if (!did.length) { toast('켜져 있는 미러링이 없어요'); say('켜져 있는 미러링이 없어요.', true); }
    }
    return { qr: did.indexOf('qr') >= 0, dual: did.indexOf('dual') >= 0, android: native, actions: did };
  }

  /* ---------- 단계별 카드 ---------- */
  var ui = { modal: null, kind: '', step: 0, steps: [], opts: {}, timer: null };

  function hdmiSteps(opts) {
    var pc = isPC();
    var arr = [
      { emoji: '🔌', title: 'HDMI 케이블로 연결해요', desc: '마음On 기기(태블릿·PC·안드로이드 박스)의 HDMI 단자와 TV의 HDMI 단자를 HDMI 케이블로 연결하세요.' },
      { emoji: '📺', title: 'TV 리모컨으로 입력을 바꿔요', desc: 'TV 리모컨의 [외부입력]·[SOURCE] 버튼을 눌러 방금 연결한 HDMI 번호(예: HDMI 1)를 골라 주세요.' },
      { emoji: '🔊', title: '화면이 그대로 크게 나와요', desc: 'TV에 마음On 화면이 그대로 나오면 성공! TV 리모컨으로 소리 크기를 편하게 조절하세요.' }
    ];
    if (pc) arr.push({ emoji: '💻', title: 'PC·노트북은 Win + P', desc: 'Windows 키보드에서 [Win] 키와 [P] 키를 함께 누르고 [복제]를 고르면 TV에 화면이 그대로 나옵니다.', extra: [{ label: '🖥 TV 모니터 창으로 띄우기 (듀얼화면)', act: 'dual', cls: 'alt' }] });
    arr.push({ emoji: '✅', title: '이제 시작하기를 눌러요', desc: 'TV 큰 화면을 보면서 하시면 훨씬 크고 편하게 운동하실 수 있어요.' });
    return arr;
  }

  function wirelessSteps(opts) {
    var plat = platform();
    var wifiStep = { emoji: '📶', title: 'TV와 같은 Wi-Fi에 있어야 해요', desc: '무선 미러링은 TV와 마음On 기기가 같은 공유기(Wi-Fi)에 연결되어 있어야 화면이 보입니다.' };
    var pickDesc = 'TV 이름(삼성·LG·안드로이드 TV 등)을 누르면 화면이 TV로 넘어갑니다.';
    var missStep = { emoji: '🛠', title: 'TV 목록에 안 보이면', desc: 'TV 설정에서 [화면 공유]·[미러링]·[AirPlay] 메뉴를 켜고, 같은 Wi-Fi인지 다시 확인해 주세요.' };
    var doneStep = { emoji: '✅', title: '연결되면 시작하기를 눌러요', desc: 'TV에 내 모습과 운동 화면이 크게 나와요. 이제 [시작하기]를 눌러 운동을 시작하세요.' };

    if (plat === 'android-app') {
      /* Android 앱(APK): 큰 [📡 TV 미러링 목록 열기] 버튼을 2단계·3단계 모두 노출 → Display.wirelessMirroring() */
      return [
        wifiStep,
        { emoji: '📡', title: 'TV 미러링 목록을 열어요', desc: '[📡 TV 미러링 목록 열기] 버튼을 누르면 휴대폰의 무선 디스플레이(TV) 목록이 바로 열립니다.', extra: [{ label: '📡 TV 미러링 목록 열기', act: 'cast', cls: 'big' }] },
        { emoji: '🔗', title: '목록에서 우리 집 TV를 골라요', desc: pickDesc, extra: [{ label: '📡 TV 미러링 목록 열기', act: 'cast', cls: 'big' }] },
        missStep,
        doneStep
      ];
    }

    if (plat === 'android-web') {
      /* Android 웹(PWA/브라우저): Win + K 절대 노출 금지 → 삼성 Smart View / 화면 전송 안내 + [📡 미러링 설정 열기 시도] */
      var tryBtn = { label: '📡 미러링 설정 열기 시도', act: 'cast', cls: 'big' };
      return [
        wifiStep,
        { emoji: '📱', title: 'Smart View(화면 전송)를 열어요', desc: '화면 맨 위를 두 번 쓸어내려 <b>Smart View</b> 또는 <b>화면 전송</b>을 누르면 우리 집 TV 미러링 목록이 바로 떠요.', extra: [tryBtn] },
        { emoji: '🔗', title: '목록에서 우리 집 TV를 골라요', desc: pickDesc, extra: [{ label: '📡 미러링 설정 열기 시도', act: 'cast', cls: 'big' }] },
        missStep,
        doneStep
      ];
    }

    if (plat === 'ios' || plat === 'ios-app') {
      return [
        wifiStep,
        { emoji: '📱', title: '제어센터에서 [화면 미러링]을 눌러요', desc: 'iPhone·iPad 화면 오른쪽 위에서 아래로 쓸어내려 제어센터를 열고 [화면 미러링]을 누르면 TV 목록이 뜹니다.' },
        { emoji: '🔗', title: '목록에서 우리 집 TV를 골라요', desc: pickDesc },
        missStep,
        doneStep
      ];
    }

    /* PC (Windows): Win + K 안내 문구는 그대로 유지 +
       가상키보드만 있는 시니어 테이블에서도 한 번에 누를 수 있는 큰 [📡 무선 디스플레이 창 바로 열기 (Win+K)] 버튼 추가 */
    var winKBtn = { label: '📡 무선 디스플레이 창 바로 열기 (Win+K)', act: 'open-win-k', cls: 'big win-k' };
    var dualBtn = { label: '🖥 TV 모니터 창으로 띄우기 (듀얼화면)', act: 'dual', cls: 'alt' };
    return [
      wifiStep,
      { emoji: '📡', title: 'Windows: Win + K를 눌러요', desc: '키보드에서 [Win] 키와 [K] 키를 함께 누르면 무선 디스플레이 연결 창이 열립니다.<div class="dg-keys"><span class="dg-key">⊞ Win</span><span class="dg-plus">+</span><span class="dg-key">K</span></div>',
        extra: [winKBtn, dualBtn, { label: '🔊 Win + K 안내 다시 듣기', act: 'win-k-guide', cls: '' }] },
      { emoji: '🔗', title: '목록에서 우리 집 TV를 골라요', desc: pickDesc, extra: [{ label: '📡 무선 디스플레이 창 바로 열기 (Win+K)', act: 'open-win-k', cls: 'big win-k' }] },
      missStep,
      doneStep
    ];
  }

  function injectModal() {
    injectStyle();
    if (ui.modal && ui.modal.parentNode) ui.modal.parentNode.removeChild(ui.modal);
    ui.modal = document.createElement('div');
    ui.modal.className = 'dg-back';
    ui.modal.id = 'dgModal';
    ui.modal.addEventListener('click', function (ev) {
      if (ev.target === ui.modal) { close(); return; }
      var b = ev.target.closest ? ev.target.closest('[data-dg-act]') : null;
      if (!b) return;
      var act = b.getAttribute('data-dg-act');
      if (act === 'close') close();
      else if (act === 'next') gotoStep(ui.step + 1);
      else if (act === 'prev') gotoStep(ui.step - 1);
      else if (act === 'restart') gotoStep(0);
      else if (act === 'cast') {
        handleCastAction();
      } else if (act === 'open-win-k') {
        openWirelessDisplayOnPC();
      } else if (act === 'win-k-guide') {
        say('키보드에서 윈도우 키와 K 키를 함께 누르면 무선 디스플레이 연결 창이 열립니다. 또는 무선 디스플레이 창 바로 열기 버튼을 눌러 주세요.', true);
      } else if (act === 'dual') {
        var hid = ensureHostPeer();
        openDualWindow({ game: ui.opts.game, room: ui.opts.room, name: ui.opts.name, hostId: hid });
      } else if (act === 'mirror-off') {
        stopMirroring();
        if (ui.kind === 'qr') close();
        else renderStep();
      }
    });
    document.body.appendChild(ui.modal);
  }

  function renderStep() {
    if (!ui.modal || !ui.steps.length) return;
    var s = ui.steps[ui.step];
    var n = ui.steps.length;
    var dots = '';
    for (var i = 0; i < n; i++) dots += '<i class="' + (i < ui.step ? 'done' : (i === ui.step ? 'on' : '')) + '"></i>';
    var extra = '';
    (s.extra || []).forEach(function (x) {
      extra += '<button type="button" class="' + (x.cls || '') + '" data-dg-act="' + x.act + '">' + x.label + '</button>';
    });
    ui.modal.innerHTML =
      '<div class="dg-card" role="dialog" aria-modal="true" aria-label="' + (ui.kind === 'hdmi' ? 'HDMI 연결 안내' : '무선 미러링 안내') + '">' +
        '<div class="dg-head">' +
          '<span class="dg-badge">' + (ui.kind === 'hdmi' ? '📺 HDMI 연결 안내' : '📡 무선 미러링') + '</span>' +
          '<button type="button" class="dg-x" data-dg-act="close">✕ 닫기</button>' +
        '</div>' +
        '<div class="dg-stepno">' + (ui.step + 1) + ' / ' + n + ' 단계</div>' +
        '<div class="dg-dots">' + dots + '</div>' +
        '<div class="dg-emoji">' + s.emoji + '</div>' +
        '<div class="dg-title">' + s.title + '</div>' +
        '<div class="dg-desc">' + s.desc + '</div>' +
        (extra ? '<div class="dg-extra">' + extra + '</div>' : '') +
        '<div class="dg-actions">' +
          '<button type="button" class="prev" data-dg-act="prev"' + (ui.step <= 0 ? ' disabled' : '') + '>◀ 이전</button>' +
          '<button type="button" class="next" data-dg-act="next"' + (ui.step >= n - 1 ? ' disabled' : '') + '>다음 단계 ▶</button>' +
          '<button type="button" class="restart" data-dg-act="restart">🔄 처음부터</button>' +
          '<button type="button" class="off" data-dg-act="mirror-off">📴 미러링 끄기</button>' +
          '<button type="button" class="close" data-dg-act="close">✕ 닫기</button>' +
        '</div>' +
      '</div>';
  }

  function speakStep() {
    var s = ui.steps[ui.step];
    if (!s) return;
    say((ui.step + 1) + '단계. ' + s.title + '. ' + s.desc, true);
  }

  function gotoStep(i) {
    if (i < 0 || i >= ui.steps.length) return;
    ui.step = i;
    renderStep();
    speakStep();
  }

  function open(kind, opts) {
    opts = opts || {};
    if (kind === 'qr') { openQr(opts); return; }
    if (ui.modal) close(true);
    injectModal();
    ui.kind = kind;
    ui.opts = opts;
    ui.step = 0;
    ui.steps = kind === 'hdmi' ? hdmiSteps(opts) : wirelessSteps(opts);
    renderStep();
    speakStep();
  }

  /* ---------- QR 스마트폰 보조 모니터 ---------- */
  function openQr(opts) {
    opts = opts || {};
    injectStyle();
    if (ui.modal && ui.modal.parentNode) ui.modal.parentNode.removeChild(ui.modal);
    var room = opts.room || String(Math.floor(1000 + Math.random() * 9000));
    var hostId = ensureHostPeer();
    ui.kind = 'qr'; ui.opts = opts;
    ui.modal = document.createElement('div');
    ui.modal.className = 'dg-back'; ui.modal.id = 'dgModal';
    ui.modal.addEventListener('click', function (ev) {
      if (ev.target === ui.modal) { close(); return; }
      var b = ev.target.closest ? ev.target.closest('[data-dg-act]') : null;
      if (!b) return;
      var act = b.getAttribute('data-dg-act');
      if (act === 'close') close();
      else if (act === 'openHere') { try { window.open(b.getAttribute('data-url'), '_blank'); } catch (e) {} }
      else if (act === 'mirror-off') {
        var r = stopMirroring();
        var st = document.getElementById('dgQrStatus');
        if (st) { st.classList.remove('on'); st.textContent = '📴 폰 연결을 종료했어요.'; }
        close();
      }
      else if (act === 'copy') {
        try {
          var u = b.getAttribute('data-url');
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u);
          toast('주소를 복사했어요.');
        } catch (e) {}
      }
    });
    document.body.appendChild(ui.modal);
    ui.modal.innerHTML =
      '<div class="dg-card" role="dialog" aria-modal="true" aria-label="폰으로 보기 QR">' +
        '<div class="dg-head"><span class="dg-badge">📱 폰으로 보기 — 스마트폰 보조 모니터</span><button type="button" class="dg-x" data-dg-act="close">✕ 닫기</button></div>' +
        '<div class="dg-qr-wrap">' +
          '<div class="dg-qr-box" id="dgQrBox"></div>' +
          '<div class="dg-url" id="dgQrUrl">주소 준비 중…</div>' +
          '<div class="dg-qr-status" id="dgQrStatus">📱 폰 연결 대기 중… 폰 카메라로 QR을 찍어 주세요.</div>' +
        '</div>' +
        '<ul class="dg-list">' +
          '<li>폰 카메라(또는 QR 앱)로 위 QR을 찍으면 <b>폰이 보조 모니터</b>로 열립니다.</li>' +
          '<li>폰을 테이블에 세워 두고 <b>내 자세와 게임 가이드</b>를 크게 보며 운동하세요. (집에 TV가 없어도 OK!)</li>' +
          '<li>같은 Wi-Fi가 아니어도 인터넷만 되면 연결됩니다. 연결되면 테이블의 <b>실시간 자세·점수</b>가 폰에 크게 나옵니다.</li>' +
        '</ul>' +
        '<div class="dg-actions">' +
          '<button type="button" class="prev" data-dg-act="copy">📋 주소 복사</button>' +
          '<button type="button" class="restart" data-dg-act="openHere" id="dgQrOpenHere">📱 이 기기에서 열어보기</button>' +
          '<button type="button" class="off" data-dg-act="mirror-off" id="dgQrOffBtn">📴 미러링 끄기 (폰 연결 종료)</button>' +
          '<button type="button" class="close" data-dg-act="close">✕ 닫기</button>' +
        '</div>' +
      '</div>';

    host.statusCb = function (st) {
      try {
        var el = document.getElementById('dgQrStatus');
        var offB = document.getElementById('dgQrOffBtn');
        if (!el) return;
        if (st.connections > 0) {
          el.classList.add('on'); el.textContent = '✅ 폰 ' + st.connections + '대 연결됨 — 실시간 자세·점수를 보내고 있어요';
          if (offB) offB.classList.add('on');
        } else {
          el.classList.remove('on'); el.textContent = st.ready ? '📱 폰 연결 대기 중… 폰 카메라로 QR을 찍어 주세요.' : '📱 연결 준비 중… (인터넷 연결 확인)';
          if (offB) offB.classList.remove('on');
        }
      } catch (e) {}
    };
    hostNotify();

    buildMirrorUrlWithLan({ game: opts.game, room: room, host: hostId, name: opts.name }, hostId, function (url) {
      if (!ui.modal || ui.kind !== 'qr') return;
      var box = document.getElementById('dgQrBox');
      var urlEl = document.getElementById('dgQrUrl');
      var openBtn = document.getElementById('dgQrOpenHere');
      if (urlEl) urlEl.textContent = url;
      if (openBtn) openBtn.setAttribute('data-url', url);
      if (box) {
        box.innerHTML = '';
        try {
          if (window.QRCode) {
            new window.QRCode(box, { text: url, width: 268, height: 268, colorDark: '#0f172a', colorLight: '#ffffff', correctLevel: window.QRCode.CorrectLevel.M });
          } else { box.textContent = 'QR 라이브러리를 불러오지 못했어요.'; }
        } catch (e) { box.textContent = url; }
      }
      window.__dgQrUrl = url;
    });
    say('폰으로 보기. 폰 카메라로 화면의 QR을 찍으면 폰이 보조 모니터가 됩니다. 폰을 세워 두고 내 자세를 크게 보면서 운동하세요.', true);
  }

  function close(silent) {
    if (ui.modal && ui.modal.parentNode) ui.modal.parentNode.removeChild(ui.modal);
    ui.modal = null; ui.kind = '';
    try { if (window.TTSQueue && window.TTSQueue.cancel) window.TTSQueue.cancel(); } catch (e) {}
  }

  window.DisplayGuide = {
    open: open,
    close: close,
    openQr: openQr,
    openDualWindow: openDualWindow,
    stopMirroring: stopMirroring,
    getMirrorStatus: getMirrorStatus,
    onStatusChange: onStatusChange,
    isDualOpen: isDualOpen,
    ensureHostPeer: ensureHostPeer,
    pushState: pushState,
    setLiveProvider: setLiveProvider,
    setStreamProvider: setStreamProvider,
    setCommandHandler: setCommandHandler,
    _simulatePhoneCmd: function (d) { if (typeof host.cmdHandler === 'function') { try { host.cmdHandler(d); return true; } catch (e) {} } return false; },
    buildMirrorUrl: buildMirrorUrl,
    hostState: function () { return { id: host.id, ready: host.ready, connections: host.conns.length, error: host.lastError }; },
    openWirelessMirroringSettings: openWirelessMirroringSettings,
    hasNativeDisplay: hasNativeDisplay,
    /* v4.2: 플랫폼 감지 · PC Win+K 자동 실행 · 단계 카드(검증용) 노출 */
    platform: platform,
    isCapacitorApp: isCapacitorApp,
    isAndroidWeb: isAndroidWeb,
    isIOS: isIOS,
    isPC: isPC,
    openWirelessDisplayOnPC: openWirelessDisplayOnPC,
    handleCastAction: handleCastAction,
    _wirelessSteps: function () { return wirelessSteps({}); },
    _hdmiSteps: function () { return hdmiSteps({}); },
    TV_SKIP_KEY: TV_SKIP_KEY,
    TV_TEXT: TV_TEXT,
    tvHintSkippedToday: tvHintSkippedToday,
    skipTvHintToday: skipTvHintToday,
    resetTvHintSkip: resetTvHintSkip
  };
})();
