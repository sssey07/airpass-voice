/* ============================================================
   mirror.js — 마음On v4.0 📱 QR 스마트폰 보조 모니터 (brain/mirror.html)
   ------------------------------------------------------------
   · QR 로 찍어 연 휴대폰에서 해당 콘텐츠의 실시간 자세/가이드 화면만 크게 표시
   · PeerJS(WebRTC) 데이터 연결: 테이블의 camera-pose.js 가 보내는 상태(점수·안내·관절)
     를 실시간으로 받아 큰 글씨 + 골격으로 그린다.
   · PeerJS 미디어 통화: 테이블 카메라 영상을 그대로 받아 배경으로 크게 표시.
   · ?game=m08 처럼 host 없이 열면 해당 게임의 가이드 화면을 단독으로 크게 보여 준다.
   ============================================================ */
(function () {
  'use strict';

  var params = new URLSearchParams(location.search);
  var GAME = params.get('game') || '';
  var HOST = params.get('host') || '';
  var DUAL = params.get('dual') === '1';

  var CP = window.CameraPose || {};
  var META = (CP.META && CP.META[GAME]) || null;
  var CONTENTS = window.BRAIN_CONTENTS || [];
  var content = null;
  for (var i = 0; i < CONTENTS.length; i++) { if (CONTENTS[i].id === GAME) { content = CONTENTS[i]; break; } }

  var $ = function (id) { return document.getElementById(id); };
  var elConn = $('mConn'), elName = $('mName'), elState = $('mState'), elCount = $('mCount'), elUnit = $('mUnit');
  var elMsg = $('mMsg'), elGuide = $('mGuide'), elIdle = $('mIdle'), elEmoji = $('mIdleEmoji'), elIdleTitle = $('mIdleTitle'), elIdleDesc = $('mIdleDesc');
  var canvas = $('mCanvas'), c2d = canvas.getContext('2d'), video = $('mVideo');

  var ST = { connected: false, last: null, lm: null, lastCount: null, guide: {} };

  var POSE_CONN = [[0, 1], [1, 2], [2, 3], [3, 7], [0, 4], [4, 5], [5, 6], [6, 8], [9, 10],
    [11, 12], [11, 13], [13, 15], [15, 17], [15, 19], [17, 19],
    [12, 14], [14, 16], [16, 18], [16, 20], [18, 20],
    [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [27, 29], [29, 31], [27, 31],
    [24, 26], [26, 28], [28, 30], [30, 32], [28, 32]];
  var UPPER_BONES = {
    '9-10': 1, '11-12': 1, '11-13': 1, '13-15': 1, '15-17': 1, '15-19': 1, '17-19': 1, '15-21': 1,
    '12-14': 1, '14-16': 1, '16-18': 1, '16-20': 1, '18-20': 1, '16-22': 1,
    '0-1': 1, '1-2': 1, '2-3': 1, '3-7': 1, '0-4': 1, '4-5': 1, '5-6': 1, '6-8': 1
  };
  var UPPER_JOINTS = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1, 11: 1, 12: 1, 13: 1, 14: 1, 15: 1, 16: 1, 17: 1, 18: 1, 19: 1, 20: 1, 21: 1, 22: 1 };

  function stripTags(s) { return String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }

  function setConn(text, cls) {
    elConn.textContent = text;
    elConn.className = 'm-conn' + (cls ? ' ' + cls : '');
  }

  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = Math.max(2, w); canvas.height = Math.max(2, h); }
  }

  function drawSkeleton(lm) {
    resize();
    var w = canvas.width, h = canvas.height;
    c2d.clearRect(0, 0, w, h);
    if (!lm || !lm.length) return;
    c2d.lineCap = 'round'; c2d.lineJoin = 'round';
    function pt(p) { return { x: (1 - p.x) * w, y: p.y * h }; }
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < POSE_CONN.length; i++) {
        var ia = POSE_CONN[i][0], ib = POSE_CONN[i][1];
        var a = lm[ia], b = lm[ib];
        if (!a || !b) continue;
        if ((a.v != null && a.v < 0.3) || (b.v != null && b.v < 0.3)) continue;
        var upper = UPPER_BONES[ia + '-' + ib] || (ia === 21 || ia === 22 || ib === 21 || ib === 22);
        var p1 = pt(a), p2 = pt(b);
        c2d.beginPath(); c2d.moveTo(p1.x, p1.y); c2d.lineTo(p2.x, p2.y);
        if (upper) {
          c2d.strokeStyle = pass === 0 ? 'rgba(34,211,238,0.35)' : (pass === 1 ? 'rgba(34,211,238,0.9)' : '#e0ffff');
          c2d.lineWidth = (pass === 0 ? Math.max(8, w * 0.018) : (pass === 1 ? Math.max(4.5, w * 0.010) : Math.max(1.5, w * 0.0035)));
        } else {
          c2d.strokeStyle = pass === 0 ? 'rgba(255,255,255,0.25)' : 'rgba(34,211,238,0.45)';
          c2d.lineWidth = (pass === 0 ? Math.max(5, w * 0.011) : Math.max(2.5, w * 0.006));
        }
        c2d.stroke();
      }
    }
    for (var k = 0; k < lm.length; k++) {
      var q = lm[k]; if (!q || (q.v != null && q.v < 0.3)) continue;
      var pp = pt(q);
      var up = !!UPPER_JOINTS[k];
      var r = up ? Math.max(4, w * 0.010) : Math.max(2.5, w * 0.006);
      c2d.beginPath(); c2d.arc(pp.x, pp.y, r, 0, Math.PI * 2);
      c2d.fillStyle = up ? '#22d3ee' : 'rgba(250,204,21,0.8)'; c2d.fill();
      c2d.lineWidth = up ? 2 : 1.5; c2d.strokeStyle = up ? '#ffffff' : 'rgba(15,23,42,0.8)'; c2d.stroke();
    }
  }

  function guideLine(d) {
    var g = d.guide || {};
    var mode = d.mode || (META && META.mode) || '';
    if (mode === 'stretch') return (g.name ? ('🙆 ' + g.name + (g.desc ? ' — ' + g.desc : '')) : '');
    if (mode === 'rhythm') return (g.label ? ((g.hit ? '✅ ' : '👉 ') + g.label + (g.hit ? ' 성공!' : ' 따라 하세요')) : '');
    if (mode === 'sitstand') return (g.state === 'up' ? '↓ 앉으세요!' : '↑ 일어서세요!');
    if (mode === 'march') return (g.lastSide ? (g.lastSide === 'L' ? '⬅ 왼발!' : '➡ 오른발!') : '무릎을 높이!');
    if (mode === 'side') return '⬅ 왼쪽 ↔ 오른쪽 ➡';
    if (mode === 'jump') return (g.liveCm != null ? ('🦘 높이 ' + g.liveCm + 'cm · ' + (g.count || 0) + '/' + (g.attempts || 3)) : '🦘 힘차게 점프!');
    return '';
  }

  function applyState(d) {
    if (!d || typeof d !== 'object') return;
    ST.last = d;
    ST.connected = true;
    elIdle.classList.add('m-hidden');
    if (d.name) elName.textContent = d.name;
    if (d.count != null) {
      elCount.textContent = String(d.count);
      if (ST.lastCount !== null && d.count !== ST.lastCount) {
        elCount.classList.remove('pop'); void elCount.offsetWidth; elCount.classList.add('pop');
      }
      ST.lastCount = d.count;
    }
    if (d.unit) elUnit.textContent = d.unit;
    elState.textContent = d.state || '';
    elMsg.textContent = stripTags(d.msg || '');
    elGuide.textContent = guideLine(d);
    ST.guide = d.guide || {};
    ST.lm = d.lm || null;
    if (ST.lm) drawSkeleton(ST.lm);
  }

  /* ---------- 단독(스탠드얼론) 가이드 — host 없이 열렸을 때 ---------- */
  function showStandaloneGuide() {
    if (!META) {
      elIdleTitle.textContent = '마음On 프로 — 폰 보조 모니터';
      elIdleDesc.textContent = '테이블 화면의 [📱 폰으로 보기(QR)]로 다시 열어 주세요.';
      return;
    }
    elIdle.classList.remove('m-hidden');
    elEmoji.textContent = META.icon || '🎮';
    elIdleTitle.textContent = (content && content.name) ? content.name : '마음On 프로';
    elIdleDesc.textContent = stripTags(META.instruction || META.hint || '');
    setConn('가이드 화면 (테이블 연결 대기)', '');
  }

  function initStatic() {
    if (content && content.name) elName.textContent = content.name;
    else if (META) elName.textContent = '마음On 프로';
    if (META && META.unit) elUnit.textContent = META.unit;
    if (META && META.accent) document.documentElement.style.setProperty('--ac', META.accent);
    if (DUAL) {
      elConn.textContent = 'TV 듀얼 화면';
    }
    resize();
    window.addEventListener('resize', function () { if (ST.lm) drawSkeleton(ST.lm); else resize(); });
    requestAnimationFrame(function loop() {
      if (ST.connected && ST.lm) { /* 상태 수신 때마다 그림 */ }
      requestAnimationFrame(loop);
    });
  }

  /* v4.1: 호스트의 [📴 미러링 끄기] / 연결 종료 시 수신 중인 미디어 스트림 트랙 정리 */
  function stopReceiver() {
    try {
      var s = video && video.srcObject;
      if (s && s.getTracks) s.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      if (video) { video.srcObject = null; video.classList.add('m-hidden'); }
    } catch (e) {}
  }

  /* ---------- PeerJS 연결 ---------- */
  function connectHost() {
    if (!HOST || !window.Peer) { showStandaloneGuide(); return; }
    setConn('연결 중…', '');
    elIdleDesc.textContent = '테이블의 실시간 자세·점수를 기다리고 있어요.';
    var peer;
    try { peer = new window.Peer(undefined, { debug: 0 }); } catch (e) { setConn('연결 오류', 'err'); return; }
    peer.on('error', function (err) {
      setConn('연결 실패 — 테이블에서 다시 QR', 'err');
      if (!ST.connected) showStandaloneGuide();
    });
    peer.on('open', function () {
      var conn;
      try { conn = peer.connect(HOST, { reliable: true }); } catch (e) { setConn('연결 오류', 'err'); return; }
      conn.on('open', function () {
        setConn('✅ 테이블에 연결됨', 'on');
        try { conn.send({ type: 'hello' }); } catch (e) {}
      });
      conn.on('data', function (d) { if (d && d.type === 'state') applyState(d); });
      conn.on('close', function () {
        setConn('📴 폰 연결을 종료했어요 — 테이블에서 연결이 끊어졌습니다', 'err');
        stopReceiver();
        ST.connected = false;
      });
      conn.on('error', function () { setConn('연결 오류', 'err'); });
    });
    peer.on('call', function (call) {
      try {
        call.answer();
        call.on('stream', function (stream) {
          try {
            video.srcObject = stream;
            video.classList.remove('m-hidden');
            var p = video.play(); if (p && p.catch) p.catch(function () {});
          } catch (e) {}
        });
        call.on('close', function () { stopReceiver(); });
      } catch (e) {}
    });
    setTimeout(function () { if (!ST.connected) showStandaloneGuide(); }, 3500);
  }

  initStatic();
  connectHost();

  window.MirrorMonitor = {
    game: GAME, host: HOST, dual: DUAL,
    _applyState: applyState,
    stopReceiver: stopReceiver,
    _state: function () { return { connected: ST.connected, lastCount: ST.lastCount, hasLm: !!ST.lm, last: ST.last }; }
  };
})();
