/* ============================================================
   gostop-net.js — 마음On v2.9 실시간 P2P 통신 계층 (고스톱 온라인·QR 컨트롤러)
   - PeerJS(WebRTC DataChannel + Audio MediaStream) + 공용 STUN 사용
     (별도 유료 서버 없이 GitHub Pages 정적 웹 · Android APK 에서 바로 동작)
   - 방 코드(4자리)로 호스트(테이블) ↔ 참가자(폰 컨트롤러 / 온라인 게스트) 연결
   - 연결 상태 표시(연결 중 / 연결됨 / 재시도 중 / 대기 중) + 자동 재연결
   - 같은 브라우저 창 2개로 미리 연습해 볼 때를 위한 로컬 채널(BroadcastChannel) 자동 보완:
     WebRTC 연결이 1.2초 안에 열리지 않으면 같은 기기 안에서만 로컬 채널로 잇는다.
     (다른 기기의 진짜 휴대폰/PC 끼리는 항상 WebRTC P2P 로 연결된다.)
   - 라이브러리(peerjs.min.js, qrcode.min.js)는 js/vendor/ 로컬 번들 — CDN 미의존
   ============================================================ */
(function () {
  'use strict';

  var OFFICIAL_BASE = 'https://sssey07.github.io/airpass-voice/maeum-on-v40/';
  var PEER_PREFIX = 'maeumon29-';
  var ICE = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' }
    ]
  };

  function hasPeer() { return typeof window.Peer === 'function'; }

  /* v4.0.1: Android APK(Capacitor)는 https://localhost 로 로컬 번들을 띄운다.
     그 주소로 QR 링크를 만들면 폰 카메라에서 폰의 localhost 로 열려 접속할 수 없다.
     → Capacitor 네이티브 앱 · localhost/127.0.0.1/::1/0.0.0.0 · https://localhost 에서는 항상 공개 GitHub Pages 주소 사용 */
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

  /* 앱이 배포된 기본 주소 (QR 링크용). APK(localhost) 안에서는 공식 GitHub Pages 주소 사용 */
  function baseUrl() {
    try {
      var l = window.location;
      if (isCapacitorApp() || isLocalHostName(l.hostname) || /^https:$/i.test(l.protocol) && /localhost/i.test(String(l.hostname || ''))) {
        return OFFICIAL_BASE;
      }
      if (/^https?:$/.test(l.protocol)) {
        /* 진짜 LAN IP(192.168.x / 10.x / 172.16~31.x) 또는 공개 GitHub Pages 등 도달 가능한 주소면 그 주소 사용 */
        var p = l.pathname || '/';
        var i = p.indexOf('/brain/');
        if (i >= 0) return l.origin + p.slice(0, i + 1);
        if (p.indexOf('/controller') >= 0) return l.origin + p.slice(0, p.lastIndexOf('/') + 1);
        return l.origin + p.replace(/[^\/]*$/, '');
      }
    } catch (e) {}
    return OFFICIAL_BASE;
  }

  function controllerUrl(room) {
    return baseUrl() + 'brain/controller.html?room=' + encodeURIComponent(room) + '&role=controller';
  }

  function genRoomCode() {
    return String(1000 + Math.floor(Math.random() * 9000));
  }
  function normalizeRoom(s) {
    var d = String(s == null ? '' : s).replace(/[^0-9]/g, '');
    if (d.length > 4) d = d.slice(0, 4);
    return d;
  }
  function genRid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function genSuffix(n) {
    var s = 'abcdefghjkmnpqrstuvwxyz23456789', out = '';
    for (var i = 0; i < n; i++) out += s[Math.floor(Math.random() * s.length)];
    return out;
  }

  var STATUS_TEXT = {
    waiting: '대기 중',
    connecting: '연결 중…',
    connected: '연결됨',
    retrying: '재시도 중…',
    rejected: '방이 가득 찼어요',
    error: '연결 오류',
    closed: '연결 끊김'
  };
  function statusText(s) { return STATUS_TEXT[s] || s || ''; }
  function statusEmoji(s) {
    if (s === 'connected') return '🟢';
    if (s === 'waiting' || s === 'connecting') return '🟡';
    if (s === 'retrying') return '🟠';
    return '🔴';
  }

  /* ============================================================
     HOST — 테이블(방을 만든 쪽)
     ============================================================ */
  function createHost(opts) {
    opts = opts || {};
    var room = normalizeRoom(opts.room) || genRoomCode();
    var hostPeerId = PEER_PREFIX + room + '-host';
    var host = {
      room: room, hostPeerId: hostPeerId, peerId: hostPeerId,
      isHost: true, transport: 'webrtc', peer: null,
      clients: {}, clientSeq: 0,
      state: 'waiting', error: '', available: false,
      maxClients: opts.maxClients || 4,
      onJoin: null, onLeave: null, onMessage: null, onStatus: null, onError: null
    };
    var bc = null;
    try { bc = new BroadcastChannel('maeumon29-bc-' + room); } catch (e) { bc = null; }
    var hbTimer = null, closed = false;

    function statusInfo() {
      return {
        state: host.state, room: room, transport: 'webrtc',
        clients: Object.keys(host.clients).length, error: host.error
      };
    }
    function emitStatus() { if (typeof host.onStatus === 'function') host.onStatus(statusInfo()); }
    function setState(s) { if (host.state !== s) { host.state = s; emitStatus(); } }

    function sendRaw(c, msg) {
      if (!c) return;
      if (c.bc) {
        try { if (bc) bc.postMessage({ __bc: true, to: c.rid, from: 'host', msg: msg }); } catch (e) {}
        return;
      }
      try { if (c.conn && c.conn.open) c.conn.send(msg); } catch (e) {}
    }
    function broadcast(msg) {
      for (var k in host.clients) sendRaw(host.clients[k], msg);
    }
    function clientByRid(rid) {
      if (!rid) return null;
      for (var k in host.clients) if (host.clients[k].rid === rid) return host.clients[k];
      return null;
    }
    function clientByConn(conn) {
      for (var k in host.clients) if (host.clients[k].conn === conn) return host.clients[k];
      return null;
    }

    function handleHello(src, msg) {
      var rid = msg && msg.rid ? String(msg.rid) : ('r' + genSuffix(8));
      var c = clientByRid(rid);
      if (c) {
        var wasBc = c.bc;
        if (!src.bc) {
          /* WebRTC 로 다시 들어오면 그쪽을 우선 사용 (로컬 채널 → P2P 자동 업그레이드) */
          c.conn = src.conn;
          c.bc = false;
          if (src.peerId) c.peerId = src.peerId;
        } else if (!c.conn) {
          c.bc = true;
          if (src.peerId && !c.peerId) c.peerId = src.peerId;
        }
        if (msg.role) c.role = msg.role;
        if (msg.name) c.name = msg.name;
        c.lastSeen = Date.now();
        host.state = 'connected';
        sendRaw(c, { t: '__welcome', clientId: c.id, rejoin: true, transport: c.bc ? 'local' : 'webrtc' });
        if (typeof host.onJoin === 'function') host.onJoin(c, true, { transportChanged: wasBc !== c.bc });
        emitStatus();
        return;
      }
      if (Object.keys(host.clients).length >= host.maxClients) {
        var rej = { t: '__reject', reason: 'full' };
        if (src.bc) {
          try { if (bc) bc.postMessage({ __bc: true, to: rid, from: 'host', msg: rej }); } catch (e) {}
        } else if (src.conn) {
          try { src.conn.send(rej); } catch (e) {}
          setTimeout(function () { try { src.conn.close(); } catch (e) {} }, 400);
        }
        return;
      }
      var id = 'c' + (++host.clientSeq);
      c = {
        id: id, rid: rid, role: (msg && msg.role) || 'guest', name: (msg && msg.name) || '',
        peerId: src.peerId || '', bc: !!src.bc, conn: src.bc ? null : src.conn,
        seat: -1, alive: true, joinedAt: Date.now(), lastSeen: Date.now()
      };
      host.clients[id] = c;
      host.state = 'connected';
      sendRaw(c, { t: '__welcome', clientId: id, transport: c.bc ? 'local' : 'webrtc' });
      if (typeof host.onJoin === 'function') host.onJoin(c, false, {});
      emitStatus();
    }

    function handleData(c, msg) {
      if (!c || !msg || typeof msg !== 'object') return;
      c.lastSeen = Date.now();
      if (msg.t === '__hello') {
        handleHello({ bc: false, conn: c.conn, peerId: msg.peerId || (c.conn ? c.conn.peer : '') }, msg);
        return;
      }
      if (msg.t === '__bye') { dropClient(c, 'bye'); return; }
      if (msg.t === '__hb') return;
      if (typeof host.onMessage === 'function') host.onMessage(c, msg);
    }

    function dropClient(c, reason) {
      if (!c || !host.clients[c.id]) return;
      delete host.clients[c.id];
      c.alive = false;
      try { if (c.conn) c.conn.close(); } catch (e) {}
      if (!Object.keys(host.clients).length && host.state === 'connected') host.state = host.available ? 'waiting' : host.state;
      if (typeof host.onLeave === 'function') host.onLeave(c, reason || 'leave');
      emitStatus();
    }

    host.send = function (clientId, msg) { sendRaw(host.clients[clientId], msg); };
    host.sendClient = sendRaw;
    host.broadcast = broadcast;
    host.drop = function (clientId, reason) { dropClient(host.clients[clientId], reason || 'kick'); };
    host.close = function () {
      closed = true;
      if (hbTimer) { clearInterval(hbTimer); hbTimer = null; }
      for (var k in host.clients) { try { if (host.clients[k].conn) host.clients[k].conn.close(); } catch (e) {} }
      host.clients = {};
      try { if (host.peer) host.peer.destroy(); } catch (e) {}
      try { if (bc) bc.close(); } catch (e) {}
      host.state = 'closed';
    };

    function startPeer() {
      if (!hasPeer()) {
        host.state = 'error'; host.error = 'no-peerjs';
        if (typeof host.onError === 'function') host.onError('no-peerjs');
        emitStatus();
        return;
      }
      var p;
      try { p = new window.Peer(hostPeerId, { debug: 0, config: ICE }); }
      catch (e) { host.state = 'error'; host.error = String(e); if (host.onError) host.onError(host.error); return; }
      host.peer = p;
      p.on('open', function () {
        if (closed) return;
        host.available = true;
        host.error = '';
        if (host.state !== 'connected') host.state = Object.keys(host.clients).length ? 'connected' : 'waiting';
        emitStatus();
      });
      p.on('call', function (call) {
        if (window.GOSTOP_VOICE && typeof window.GOSTOP_VOICE.handleCall === 'function') window.GOSTOP_VOICE.handleCall(call);
      });
      p.on('connection', function (conn) {
        var helloTimer = setTimeout(function () {
          if (!clientByConn(conn)) { try { conn.close(); } catch (e) {} }
        }, 8000);
        conn.on('data', function (d) {
          var c = clientByConn(conn);
          if (!c) {
            if (d && typeof d === 'object' && d.t === '__hello') {
              clearTimeout(helloTimer);
              handleHello({ bc: false, conn: conn, peerId: d.peerId || conn.peer }, d);
            }
            return;
          }
          handleData(c, d);
        });
        conn.on('close', function () { var c = clientByConn(conn); if (c) dropClient(c, 'close'); });
        conn.on('error', function () { var c = clientByConn(conn); if (c) dropClient(c, 'error'); });
      });
      p.on('error', function (err) {
        if (closed) return;
        var t = err && err.type;
        if (t === 'unavailable-id') {
          host.state = 'error'; host.error = 'unavailable-id'; host.available = false;
          if (typeof host.onError === 'function') host.onError('unavailable-id');
          emitStatus();
        } else if (t === 'disconnected' || t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') {
          setState('retrying');
          setTimeout(function () { if (closed) return; try { p.reconnect(); } catch (e) {} }, 1800);
        } else {
          host.error = t || 'error';
          if (typeof host.onError === 'function') host.onError(host.error);
        }
      });
      p.on('disconnected', function () {
        if (closed) return;
        setState('retrying');
        try { p.reconnect(); } catch (e) {}
      });
      /* 연결이 다시 살아나면 상태 복구 */
      p.on('open', function () {});
    }

    if (bc) {
      bc.onmessage = function (ev) {
        var m = ev.data;
        if (!m || !m.__bc || m.to !== 'host') return;
        var c = clientByRid(m.from);
        var msg = m.msg;
        if (!msg || typeof msg !== 'object') return;
        if (!c) {
          if (msg.t === '__hello') handleHello({ bc: true, peerId: msg.peerId || '' }, msg);
          return;
        }
        if (msg.t === '__hello') { handleHello({ bc: true, peerId: msg.peerId || '' }, msg); return; }
        if (msg.t === '__bye') { dropClient(c, 'bye'); return; }
        handleData(c, msg);
      };
    }

    hbTimer = setInterval(function () { broadcast({ t: '__hb' }); }, 2500);
    startPeer();
    return host;
  }

  /* ============================================================
     CLIENT — 참가자(폰 컨트롤러 / 온라인 게스트)
     ============================================================ */
  function join(opts) {
    opts = opts || {};
    var room = normalizeRoom(opts.room);
    var hostPeerId = PEER_PREFIX + room + '-host';
    var rid = opts.rid || genRid();
    var myPeerId = PEER_PREFIX + room + '-g' + genSuffix(6);
    var client = {
      room: room, hostPeerId: hostPeerId, peerId: myPeerId, rid: rid,
      role: opts.role || 'guest', name: opts.name || '',
      isHost: false, state: 'connecting', transport: 'none',
      peer: null, conn: null, clientId: null, welcome: null,
      closed: false, lastSeen: 0, retry: 0, rejectReason: '',
      onOpen: opts.onOpen || null, onMessage: opts.onMessage || null,
      onStatus: opts.onStatus || null, onClose: opts.onClose || null
    };
    var bc = null;
    try { bc = new BroadcastChannel('maeumon29-bc-' + room); } catch (e) { bc = null; }
    var helloTimer = null, watchTimer = null, retryTimer = null;

    function emitStatus() {
      if (typeof client.onStatus === 'function') {
        client.onStatus({ state: client.state, transport: client.transport, room: room, rejectReason: client.rejectReason });
      }
    }
    function setState(s) { if (client.state !== s) { client.state = s; emitStatus(); } }

    function helloMsg() {
      return { t: '__hello', rid: rid, role: client.role, name: client.name, peerId: myPeerId };
    }
    function sendHelloConn() {
      if (client.conn && client.conn.open) { try { client.conn.send(helloMsg()); } catch (e) {} }
    }
    function sendHelloBc() {
      if (bc) { try { bc.postMessage({ __bc: true, to: 'host', from: rid, msg: helloMsg() }); } catch (e) {} }
    }
    function stopHelloLoop() { if (helloTimer) { clearInterval(helloTimer); helloTimer = null; } }
    function startHelloLoop() {
      if (helloTimer) return;
      var n = 0;
      helloTimer = setInterval(function () {
        if (client.closed) { stopHelloLoop(); return; }
        if (client.state === 'connected' || client.state === 'rejected') { stopHelloLoop(); return; }
        n++;
        sendHelloConn();
        if (n >= 2) sendHelloBc();       /* 1.2초 뒤부터는 같은 기기 로컬 채널도 함께 시도 */
        if (n > 40) stopHelloLoop();
      }, 600);
      sendHelloConn();
    }

    function gotWelcome(w, viaBc) {
      var first = client.state !== 'connected';
      client.clientId = w.clientId || client.clientId;
      client.welcome = w;
      client.transport = viaBc ? 'local' : 'webrtc';
      client.lastSeen = Date.now();
      client.retry = 0;
      client.state = 'connected';
      emitStatus();
      if (typeof client.onOpen === 'function') client.onOpen(w, { viaBc: !!viaBc, first: first });
    }

    function handleWire(d, viaBc) {
      if (!d || typeof d !== 'object') return;
      client.lastSeen = Date.now();
      if (d.t === '__welcome') { gotWelcome(d, viaBc); return; }
      if (d.t === '__reject') {
        client.state = 'rejected';
        client.rejectReason = d.reason || 'full';
        stopHelloLoop();
        emitStatus();
        return;
      }
      if (d.t === '__hb') return;
      if (typeof client.onMessage === 'function') client.onMessage(d);
    }

    function tryReconnect() {
      if (client.closed) return;
      if (client.state === 'connected' || client.state === 'rejected') return;
      client.retry++;
      var delay = Math.min(1200 + client.retry * 600, 5000);
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = setTimeout(function () {
        if (client.closed || client.state === 'connected') return;
        if (client.peer) {
          if (client.peer.open) openConn();
          else if (client.peer.disconnected) { try { client.peer.reconnect(); } catch (e) {} }
        } else {
          connectPeer();
        }
        startHelloLoop();
      }, delay);
    }

    function openConn() {
      if (client.closed || !client.peer || !client.peer.open) return;
      if (client.conn && client.conn.open) { sendHelloConn(); return; }
      var conn;
      try { conn = client.peer.connect(hostPeerId, { reliable: true, metadata: { role: client.role, rid: rid } }); }
      catch (e) { setState('retrying'); tryReconnect(); return; }
      client.conn = conn;
      conn.on('open', function () {
        if (client.closed) return;
        sendHelloConn();
        startHelloLoop();
      });
      conn.on('data', function (d) { handleWire(d, false); });
      conn.on('close', function () {
        if (client.closed) return;
        if (client.transport === 'webrtc') { setState('retrying'); tryReconnect(); }
      });
      conn.on('error', function () {
        if (client.closed) return;
        if (client.transport === 'webrtc') { setState('retrying'); tryReconnect(); }
      });
    }

    function connectPeer() {
      if (client.closed) return;
      if (!hasPeer()) { setState('error'); return; }
      if (!client.peer) {
        try { client.peer = new window.Peer(myPeerId, { debug: 0, config: ICE }); }
        catch (e) { setState('error'); return; }
        client.peer.on('open', function () { if (client.closed) return; openConn(); startHelloLoop(); });
        client.peer.on('error', function (err) {
          if (client.closed) return;
          var t = err && err.type;
          if (t === 'peer-unavailable') { setState('retrying'); tryReconnect(); }
          else if (t === 'disconnected' || t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') {
            setState('retrying');
            try { client.peer.reconnect(); } catch (e) {}
            tryReconnect();
          } else {
            setState('error');
          }
        });
        client.peer.on('disconnected', function () {
          if (client.closed) return;
          setState('retrying');
          try { client.peer.reconnect(); } catch (e) {}
        });
        client.peer.on('call', function (call) {
          if (window.GOSTOP_VOICE && typeof window.GOSTOP_VOICE.handleCall === 'function') window.GOSTOP_VOICE.handleCall(call);
        });
      } else if (client.peer.open) {
        openConn();
      } else if (client.peer.disconnected) {
        try { client.peer.reconnect(); } catch (e) {}
      }
    }

    if (bc) {
      bc.onmessage = function (ev) {
        var m = ev.data;
        if (!m || !m.__bc || m.to !== rid) return;
        handleWire(m.msg, true);
      };
    }

    /* 호스트가 사라졌는지 확인하는 하트비트 감시 */
    watchTimer = setInterval(function () {
      if (client.closed) return;
      if (client.state !== 'connected') return;
      if (Date.now() - client.lastSeen > 9000) {
        setState('retrying');
        if (client.transport === 'local') { sendHelloBc(); startHelloLoop(); }
        tryReconnect();
      }
    }, 1000);

    client.send = function (msg) {
      if (client.closed) return;
      if (client.transport === 'local') {
        if (bc) { try { bc.postMessage({ __bc: true, to: 'host', from: rid, msg: msg }); } catch (e) {} }
        return;
      }
      try { if (client.conn && client.conn.open) client.conn.send(msg); } catch (e) {}
    };
    client.close = function () {
      if (client.closed) return;
      try { client.send({ t: '__bye' }); } catch (e) {}
      client.closed = true;
      stopHelloLoop();
      if (watchTimer) clearInterval(watchTimer);
      if (retryTimer) clearTimeout(retryTimer);
      try { if (client.conn) client.conn.close(); } catch (e) {}
      try { if (client.peer) client.peer.destroy(); } catch (e) {}
      try { if (bc) bc.close(); } catch (e) {}
      client.state = 'closed';
      emitStatus();
      if (typeof client.onClose === 'function') client.onClose();
    };

    client.__forceHelloBc = function () { sendHelloBc(); };

    /* 첫 시도: PeerJS(WebRTC) → 1.2초 뒤 같은 기기 로컬 채널도 함께 시도 */
    connectPeer();
    startHelloLoop();
    return client;
  }

  window.GOSTOP_NET = {
    OFFICIAL_BASE: OFFICIAL_BASE,
    PEER_PREFIX: PEER_PREFIX,
    ICE: ICE,
    baseUrl: baseUrl,
    controllerUrl: controllerUrl,
    genRoomCode: genRoomCode,
    normalizeRoom: normalizeRoom,
    genRid: genRid,
    statusText: statusText,
    statusEmoji: statusEmoji,
    createHost: createHost,
    join: join,
    hasPeer: hasPeer
  };
})();
