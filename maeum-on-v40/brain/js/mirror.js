/* ============================================================
   mirror.js — 마음On v4.3 📱 폰으로 보기 (brain/mirror.html)
   ------------------------------------------------------------
   · 테이블 카메라(camera-pose.js)가 PeerJS(display-guide.js)로 보내는
     상태(점수 · 성공도% · 남은 시간 · MediaPipe 33관절 좌표 · 박자/타깃)를
     실시간으로 받아 폰 화면에 크게 표시한다.
   · 33개 관절 좌표(lm)만 받아 어두운 미러 캔버스 위에 3겹 네온 시안/에메랄드
     실루엣 골격 + 종목별 타깃(무릎 링 · 좌우 화살표 · 박자 링 · 어깨 기준점 실루엣 존)을
     직접 그린다 — 외부 영상 스트림 없이도 초저지연·초선명.
   · 하단 초대형 원격 버튼:
       [▶ 시작하기]  → { type:'cmd', action:'start' }
       [⏹ 중간에 그만하기] → { type:'cmd', action:'stop' }
       [↻ 다시 하기]  → { type:'cmd', action:'restart' }
   · [📷 내 폰 카메라] 옵션: 폰 자체 카메라를 배경 영상으로 켜고 끌 수 있다.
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
  var GAME_NAME = (content && content.name) || (META && META.name) || '마음On 프로';
  var GAME_MODE = (META && META.mode) || '';
  var GAME_BPM = (META && META.bpm) || 108;
  var GAME_DUR = (META && META.duration) || 0;

  var $ = function (id) { return document.getElementById(id); };
  var elConn = $('mConn'), elName = $('mName'), elState = $('mState'), elCount = $('mCount'), elUnit = $('mUnit');
  var elMsg = $('mMsg'), elGuide = $('mGuide'), elIdle = $('mIdle'), elEmoji = $('mIdleEmoji'), elIdleTitle = $('mIdleTitle'), elIdleDesc = $('mIdleDesc');
  var elTime = $('mTime'), elScore = $('mScore'), elSucc = $('mSucc'), elSuccFill = $('mSuccFill'), elSuccBox = $('mSuccBox');
  var elStart = $('mStartBtn'), elStop = $('mStopBtn'), elRestart = $('mRestartBtn');
  var elPhoneCam = $('mPhoneCamBtn'), elToast = $('mToast');
  var canvas = $('mCanvas'), c2d = canvas.getContext('2d'), video = $('mVideo');

  var ST = {
    connected: false, conn: null, last: null, lm: null, lastCount: null, phase: 'idle',
    sent: [], phoneCamStream: null, toastTimer: null, simulated: false
  };

  var POSE_CONN = [[0, 1], [1, 2], [2, 3], [3, 7], [0, 4], [4, 5], [5, 6], [6, 8], [9, 10],
    [11, 12], [11, 13], [13, 15], [15, 17], [15, 19], [17, 19],
    [12, 14], [14, 16], [16, 18], [16, 20], [18, 20],
    [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [27, 29], [29, 31], [27, 31],
    [24, 26], [26, 28], [28, 30], [30, 32], [28, 32]];

  function stripTags(s) { return String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }
  function fmtClock(sec) {
    if (sec == null || isNaN(sec)) return '--:--';
    var s = Math.max(0, Math.ceil(sec));
    var m = Math.floor(s / 60), r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }
  function toast(msg) {
    if (!elToast) return;
    elToast.textContent = msg;
    elToast.classList.add('show');
    clearTimeout(ST.toastTimer);
    ST.toastTimer = setTimeout(function () { elToast.classList.remove('show'); }, 2200);
  }
  function setConn(text, cls) {
    elConn.textContent = text;
    elConn.className = 'm-conn' + (cls ? ' ' + cls : '');
  }

  /* ---------- 원격 명령 전송 (폰 → 테이블) ---------- */
  function sendCmd(action) {
    var payload = { type: 'cmd', action: action };
    ST.sent.push({ action: action, at: Date.now(), payload: payload });
    if (ST.conn && ST.conn.open) {
      try { ST.conn.send(payload); return true; } catch (e) {}
    }
    return false;
  }
  function onCmdClick(action) {
    if (!ST.connected || !ST.conn) { toast('테이블 연결을 기다리고 있어요'); return; }
    var ok = sendCmd(action);
    if (!ok) { toast('신호를 보내지 못했어요. 다시 시도해 주세요'); return; }
    if (action === 'start') { toast('▶ 시작 신호를 보냈어요'); elStart.disabled = true; }
    else if (action === 'stop') { toast('⏹ 중단 신호를 보냈어요'); elStop.disabled = true; }
    else if (action === 'restart') { toast('↻ 다시 하기 신호를 보냈어요'); elRestart.disabled = true; }
  }
  elStart.addEventListener('click', function () { onCmdClick('start'); });
  elStop.addEventListener('click', function () { onCmdClick('stop'); });
  elRestart.addEventListener('click', function () { onCmdClick('restart'); });

  function updateControls(ph, connected) {
    ST.phase = ph || 'idle';
    var showStart = (ST.phase === 'idle' || ST.phase === 'prep' || ST.phase === 'countdown');
    var showStop = (ST.phase === 'running' || ST.phase === 'prep' || ST.phase === 'countdown');
    var showRestart = (ST.phase === 'finished');
    elStart.classList.toggle('m-hidden', !showStart);
    elStop.classList.toggle('m-hidden', !showStop);
    elRestart.classList.toggle('m-hidden', !showRestart);
    if (!showStart) elStart.disabled = false;
    if (!showStop) elStop.disabled = false;
    if (!showRestart) elRestart.disabled = false;
    elStart.disabled = !connected;
    elStop.disabled = !connected;
    elRestart.disabled = !connected;
    document.body.setAttribute('data-phase', ST.phase);
  }

  /* ---------- 상태 패킷 적용 ---------- */
  function guideLine(d) {
    var g = d.guide || {};
    var mode = d.mode || GAME_MODE || '';
    if (mode === 'knee') {
      var ts = g.targetSide;
      if (g.pendingSide) return '👍 ' + (g.pendingSide === 'L' ? '왼무릎' : '오른무릎') + ' 완료! 이제 ' + (ts === 'R' ? '오른무릎 ➡' : '⬅ 왼무릎') + '!';
      return ts === 'R' ? '➡ 오른무릎을 들어 보세요!' : '⬅ 왼무릎을 들어 보세요!';
    }
    if (mode === 'neck') return g.targetSide === 'R' ? '➡ 고개를 오른쪽으로!' : '⬅ 고개를 왼쪽으로!';
    if (mode === 'shoulder') return g.targetSide === 'R' ? '➡ 오른쪽 기준점 실루엣으로!' : '⬅ 왼쪽 기준점 실루엣으로!';
    if (mode === 'dance') {
      if (g.lastResult && g.lastResult.txt) return (g.combo >= 2 ? '🔥 ' + g.combo + '콤보 · ' : '') + g.lastResult.txt;
      return '🥁 뽕짝 드럼 박자에 맞춰 덩실덩실!';
    }
    if (mode === 'sitstand') return d.state === '🙋 서 있음' ? '이제 앉아 주세요!' : '일어서세요! ↑';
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
    elMsg.textContent = stripTags(d.guideMsg || d.msg || '');
    elGuide.textContent = guideLine(d);
    if (d.score != null) elScore.textContent = (Number(d.score) || 0).toLocaleString('ko-KR') + '점';
    if (d.successPct != null) {
      var sp = Math.max(0, Math.min(100, Math.round(d.successPct)));
      elSucc.textContent = sp + '%';
      elSuccFill.style.width = sp + '%';
      elSuccBox.classList.toggle('is-high', sp >= (d.targetPct || 80) && (d.attempts || 0) > 0);
    }
    if (d.timeLeft != null) elTime.textContent = fmtClock(d.timeLeft);
    else if (GAME_DUR && (d.phase === 'running' || d.phase === 'prep' || d.phase === 'countdown')) elTime.textContent = fmtClock(GAME_DUR);
    ST.lm = d.lm || null;
    updateControls(d.phase || (d.running ? 'running' : 'idle'), true);
  }

  /* ============================================================
     캔버스 — MediaPipe 33관절 3겹 네온 실루엣 + 종목별 타깃
     ============================================================ */
  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = Math.max(2, w); canvas.height = Math.max(2, h); }
  }
  /* 3:4 인물 프레임을 화면에 contain 배치 — 가로/세로 어느 쪽이든 사람 비율 유지 */
  function frameMap(w, h) {
    var dh = Math.min(h, w / 0.75), dw = dh * 0.75;
    return { ox: (w - dw) / 2, oy: (h - dh) / 2, dw: dw, dh: dh };
  }
  function pt(p, w, h) { var m = frameMap(w, h); return { x: m.ox + (1 - p.x) * m.dw, y: m.oy + p.y * m.dh }; }
  function visOk(p) { return p && (p.v == null ? (p.visibility == null || p.visibility > 0.3) : p.v > 0.3); }

  function drawSkeleton(lm, w, h) {
    var base = Math.min(w, h);
    c2d.lineCap = 'round'; c2d.lineJoin = 'round';
    /* 하체(에메랄드 2겹) */
    var lowerLayers = [
      { lw: base * 0.03, c: 'rgba(52,211,153,0.24)' },
      { lw: base * 0.011, c: '#34d399' }
    ];
    for (var li = 0; li < lowerLayers.length; li++) {
      c2d.strokeStyle = lowerLayers[li].c; c2d.lineWidth = lowerLayers[li].lw;
      c2d.beginPath();
      for (var i = 0; i < POSE_CONN.length; i++) {
        var ia = POSE_CONN[i][0], ib = POSE_CONN[i][1];
        if (ia <= 22 && ib <= 22) continue;
        var a = lm[ia], b = lm[ib];
        if (!visOk(a) || !visOk(b)) continue;
        var p1 = pt(a, w, h), p2 = pt(b, w, h);
        c2d.moveTo(p1.x, p1.y); c2d.lineTo(p2.x, p2.y);
      }
      c2d.stroke();
    }
    /* 상반신(얼굴·목·어깨·팔) — 시안 3겹 네온 */
    var upperLayers = [
      { lw: base * 0.036, c: 'rgba(34,211,238,0.26)' },
      { lw: base * 0.016, c: '#22d3ee' },
      { lw: base * 0.006, c: '#e0ffff' }
    ];
    var extra = [[15, 21], [21, 17], [16, 22], [22, 18], [15, 19], [16, 20]];
    for (var li2 = 0; li2 < upperLayers.length; li2++) {
      c2d.strokeStyle = upperLayers[li2].c; c2d.lineWidth = upperLayers[li2].lw;
      c2d.beginPath();
      for (var j = 0; j < POSE_CONN.length; j++) {
        var ua = POSE_CONN[j][0], ub = POSE_CONN[j][1];
        if (!(ua <= 22 && ub <= 22)) continue;
        var qa = lm[ua], qb = lm[ub];
        if (!visOk(qa) || !visOk(qb)) continue;
        var s1 = pt(qa, w, h), s2 = pt(qb, w, h);
        c2d.moveTo(s1.x, s1.y); c2d.lineTo(s2.x, s2.y);
      }
      for (var e = 0; e < extra.length; e++) {
        var ea = lm[extra[e][0]], eb = lm[extra[e][1]];
        if (!visOk(ea) || !visOk(eb)) continue;
        var e1 = pt(ea, w, h), e2 = pt(eb, w, h);
        c2d.moveTo(e1.x, e1.y); c2d.lineTo(e2.x, e2.y);
      }
      c2d.stroke();
    }
    /* 관절 점 — 상반신 네온 시안 + 흰 테두리 / 하체 호박색 */
    for (var k = 0; k < lm.length; k++) {
      var q = lm[k]; if (!visOk(q)) continue;
      var pp = pt(q, w, h);
      var up = k <= 22;
      var r = up ? base * (k === 11 || k === 12 ? 0.018 : 0.013) : base * 0.011;
      if (up) {
        c2d.beginPath(); c2d.arc(pp.x, pp.y, r * 1.9, 0, Math.PI * 2);
        c2d.fillStyle = 'rgba(34,211,238,0.22)'; c2d.fill();
      }
      c2d.beginPath(); c2d.arc(pp.x, pp.y, r, 0, Math.PI * 2);
      c2d.fillStyle = up ? '#67e8f9' : '#fbbf24'; c2d.fill();
      c2d.lineWidth = Math.max(1.5, base * 0.004); c2d.strokeStyle = up ? '#ffffff' : 'rgba(15,23,42,0.75)'; c2d.stroke();
    }
  }

  function roundRect(x, y, rw, rh, r) {
    c2d.beginPath();
    c2d.moveTo(x + r, y); c2d.lineTo(x + rw - r, y); c2d.quadraticCurveTo(x + rw, y, x + rw, y + r);
    c2d.lineTo(x + rw, y + rh - r); c2d.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh);
    c2d.lineTo(x + r, y + rh); c2d.quadraticCurveTo(x, y + rh, x, y + rh - r);
    c2d.lineTo(x, y + r); c2d.quadraticCurveTo(x, y, x + r, y); c2d.closePath();
  }
  function drawArrow(x, y, dir, size, color, alpha) {
    c2d.save(); c2d.globalAlpha = alpha == null ? 1 : alpha;
    c2d.strokeStyle = color; c2d.fillStyle = color; c2d.lineWidth = Math.max(3, size * 0.16); c2d.lineCap = 'round'; c2d.lineJoin = 'round';
    c2d.beginPath();
    c2d.moveTo(x - dir * size * 0.55, y); c2d.lineTo(x + dir * size * 0.55, y);
    c2d.moveTo(x + dir * size * 0.55, y); c2d.lineTo(x + dir * size * 0.15, y - size * 0.42);
    c2d.moveTo(x + dir * size * 0.55, y); c2d.lineTo(x + dir * size * 0.15, y + size * 0.42);
    c2d.stroke(); c2d.restore();
  }
  function drawLabel(text, x, y, size, color, align) {
    c2d.font = '900 ' + Math.round(size) + 'px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
    c2d.textAlign = align || 'center'; c2d.textBaseline = 'middle';
    c2d.lineWidth = Math.max(3, size * 0.22); c2d.strokeStyle = 'rgba(7,18,36,0.92)'; c2d.strokeText(text, x, y);
    c2d.fillStyle = color || '#ffffff'; c2d.fillText(text, x, y);
  }

  function drawGuideOverlay(d, lm, w, h, now) {
    var base = Math.min(w, h);
    var mode = d.mode || GAME_MODE;
    var g = d.guide || {};
    var target = g.targetSide || d.targetSide || 'L';
    var pulse = 0.5 + 0.5 * Math.sin(now / 180);
    if (mode === 'knee' && lm) {
      var knees = [[25, 'L', '왼무릎'], [26, 'R', '오른무릎']];
      for (var i = 0; i < knees.length; i++) {
        var kp = lm[knees[i][0]];
        if (!visOk(kp)) continue;
        var p = pt(kp, w, h);
        var on = knees[i][1] === target;
        c2d.beginPath(); c2d.arc(p.x, p.y, base * (on ? 0.055 + pulse * 0.02 : 0.04), 0, Math.PI * 2);
        c2d.lineWidth = Math.max(3, base * 0.012); c2d.strokeStyle = on ? '#fde047' : 'rgba(255,255,255,0.35)';
        c2d.setLineDash(on ? [] : [8, 8]); c2d.stroke(); c2d.setLineDash([]);
        if (on) drawLabel('⬆ ' + knees[i][2], p.x, p.y - base * 0.095, base * 0.045, '#fde047');
      }
    } else if (mode === 'neck') {
      var ax = base * 0.095, ay = h * 0.34, sz = base * 0.11;
      drawArrow(w * 0.14, ay, -1, sz, target === 'L' ? '#fde047' : 'rgba(255,255,255,0.35)', target === 'L' ? 0.75 + pulse * 0.25 : 0.6);
      drawArrow(w * 0.86, ay, 1, sz, target === 'R' ? '#fde047' : 'rgba(255,255,255,0.35)', target === 'R' ? 0.75 + pulse * 0.25 : 0.6);
      drawLabel(target === 'L' ? '⬅ 고개 왼쪽' : '고개 오른쪽 ➡', w / 2, h * 0.12, base * 0.05, '#fde047');
    } else if (mode === 'shoulder') {
      var zy = h * 0.26, zh = h * 0.44, zw = w * 0.20;
      var zones = [[w * 0.015, 'L', '왼쪽'], [w * 0.985 - zw, 'R', '오른쪽']];
      for (var z = 0; z < zones.length; z++) {
        var zx = zones[z][0], zs = zones[z][1], zn = zones[z][2];
        var onz = zs === target;
        c2d.save();
        roundRect(zx, zy, zw, zh, base * 0.05);
        c2d.lineWidth = Math.max(3, base * 0.012);
        c2d.strokeStyle = onz ? 'rgba(253,224,71,' + (0.7 + pulse * 0.3) + ')' : 'rgba(255,255,255,0.35)';
        c2d.fillStyle = onz ? 'rgba(253,224,71,0.16)' : 'rgba(148,163,184,0.10)';
        c2d.setLineDash(onz ? [] : [10, 8]);
        c2d.fill(); c2d.stroke(); c2d.setLineDash([]);
        c2d.restore();
        drawArrow(zx + zw / 2, zy + zh * 0.36, zs === 'L' ? -1 : 1, base * 0.09, onz ? '#fde047' : 'rgba(255,255,255,0.5)');
        drawLabel(zn + ' 기준점', zx + zw / 2, zy + zh * 0.72, base * 0.038, onz ? '#fde047' : '#cbd5e1');
      }
      if (lm && visOk(lm[11]) && visOk(lm[12])) {
        var smp = pt({ x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2 }, w, h);
        var smx = smp.x, smy = smp.y;
        c2d.beginPath(); c2d.arc(smx, smy, base * 0.032, 0, Math.PI * 2);
        c2d.fillStyle = 'rgba(103,232,249,0.9)'; c2d.fill();
        c2d.lineWidth = Math.max(2, base * 0.007); c2d.strokeStyle = '#fff'; c2d.stroke();
      }
    } else if (mode === 'dance') {
      var ph = d.beatPhase != null ? d.beatPhase : 0;
      var since = d.at ? Math.max(0, now - d.at) : 0;
      ph = (ph + since / (60000 / GAME_BPM)) % 1;
      var fm = frameMap(w, h);
      var cx = fm.ox + fm.dw / 2, cy = fm.oy + fm.dh * 0.42;
      var rad = Math.min(base * (0.22 + 0.07 * (1 - ph)), fm.dw * 0.46);
      c2d.beginPath(); c2d.arc(cx, cy, rad, 0, Math.PI * 2);
      c2d.lineWidth = Math.max(4, base * 0.018);
      c2d.strokeStyle = ph < 0.35 ? 'rgba(253,224,71,0.95)' : 'rgba(236,72,153,0.75)';
      c2d.stroke();
      c2d.beginPath(); c2d.arc(cx, cy, rad * 0.72, 0, Math.PI * 2);
      c2d.lineWidth = Math.max(2, base * 0.008); c2d.strokeStyle = 'rgba(103,232,249,0.55)'; c2d.stroke();
      for (var b = 0; b < 4; b++) {
        var bi = g.beatIndex != null ? (((g.beatIndex % 4) + 4) % 4) : 0;
        var bx = cx + (b - 1.5) * base * 0.075;
        c2d.beginPath(); c2d.arc(bx, h * 0.09, base * 0.017, 0, Math.PI * 2);
        c2d.fillStyle = (b === bi && ph < 0.45) ? ((b === 0 || b === 2) ? '#fde047' : '#f472b6') : 'rgba(255,255,255,0.28)';
        c2d.fill();
      }
      drawLabel((ph < 0.35 ? ((g.beatIndex % 2 === 0) ? '🥁 쿵!' : '👏 짝!') : '🥁 뽕짝 드럼'), cx, h * 0.19, base * 0.055, ph < 0.35 ? '#fde047' : '#fbcfe8');
      if (g.lastResult && g.lastResult.at && now - g.lastResult.at < 900) {
        drawLabel(g.lastResult.txt, cx, cy, base * 0.06, g.lastResult.ok ? '#86efac' : '#fca5a5');
      }
      if (g.combo >= 2) drawLabel('🔥 ' + g.combo + ' 콤보', cx, h * 0.28, base * 0.045, '#fdba74');
    } else if (mode === 'sitstand') {
      var st = d.state || '';
      var up = st.indexOf('서 있') >= 0;
      drawArrow(w * 0.90, h * 0.42, 1, 10, '#000', 0); /* noop for layout */
      drawLabel(up ? '↓ 앉으세요' : '↑ 일어서세요', w * 0.5, h * 0.16, base * 0.05, up ? '#fdba74' : '#86efac');
    }
  }

  var lastDraw = 0;
  function drawLoop(ts) {
    requestAnimationFrame(drawLoop);
    resize();
    var w = canvas.width, h = canvas.height;
    if (!w || !h) return;
    c2d.clearRect(0, 0, w, h);
    var d = ST.last || {};
    if (ST.lm && ST.lm.length) drawSkeleton(ST.lm, w, h);
    drawGuideOverlay(d, ST.lm, w, h, Date.now());
  }
  requestAnimationFrame(drawLoop);

  /* ---------- 단독(스탠드얼론) 가이드 — host 없이 열렸을 때 ---------- */
  function showStandaloneGuide() {
    if (!META) {
      elIdleTitle.textContent = '마음On 프로 — 폰으로 보기';
      elIdleDesc.textContent = '테이블 화면의 [📱 폰으로 보기(QR)]로 다시 열어 주세요.';
      updateControls('idle', false);
      return;
    }
    elIdle.classList.remove('m-hidden');
    elEmoji.textContent = META.icon || '🎮';
    elIdleTitle.textContent = GAME_NAME;
    elIdleDesc.textContent = stripTags(META.hint || META.instruction || '');
    setConn('가이드 화면 (테이블 연결 대기)', '');
    updateControls('idle', false);
  }

  function initStatic() {
    if (content && content.name) elName.textContent = content.name;
    else if (META) elName.textContent = GAME_NAME;
    if (META && META.unit) elUnit.textContent = META.unit;
    if (META && META.accent) document.documentElement.style.setProperty('--ac', META.accent);
    if (DUAL) elConn.textContent = 'TV 듀얼 화면';
    if (META && META.icon) elEmoji.textContent = META.icon;
    if (META && META.duration) elTime.textContent = fmtClock(META.duration);
    resize();
    window.addEventListener('resize', function () { resize(); });
    updateControls('idle', false);
  }

  /* ---------- [📷 내 폰 카메라] 옵션 — 폰 자체 카메라를 배경으로 ---------- */
  function stopPhoneCam() {
    try {
      if (ST.phoneCamStream) ST.phoneCamStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
    } catch (e) {}
    ST.phoneCamStream = null;
    try { video.srcObject = null; } catch (e) {}
    video.classList.add('m-hidden');
    if (elPhoneCam) { elPhoneCam.classList.remove('on'); elPhoneCam.textContent = '📷 내 폰 카메라'; }
  }
  if (elPhoneCam) elPhoneCam.addEventListener('click', function () {
    if (ST.phoneCamStream) { stopPhoneCam(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('이 브라우저에서는 폰 카메라를 열 수 없어요'); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }).then(function (st) {
      ST.phoneCamStream = st;
      video.srcObject = st;
      video.classList.remove('m-hidden');
      var p = video.play(); if (p && p.catch) p.catch(function () {});
      elPhoneCam.classList.add('on'); elPhoneCam.textContent = '📷 폰 카메라 끄기';
      toast('폰 카메라를 켰어요');
    }).catch(function () { toast('폰 카메라를 열 수 없어요'); });
  });

  /* v4.1: 호스트의 [📴 미러링 끄기] / 연결 종료 시 수신 중인 미디어 스트림 트랙 정리 */
  function stopReceiver() {
    try {
      var s = video && video.srcObject;
      if (s && s.getTracks) s.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      if (video) { video.srcObject = null; video.classList.add('m-hidden'); }
    } catch (e) {}
    ST.phoneCamStream = null;
  }

  /* ---------- PeerJS 연결 ---------- */
  function connectHost() {
    if (!HOST || !window.Peer) { showStandaloneGuide(); return; }
    setConn('연결 중…', '');
    elIdleDesc.textContent = '테이블의 실시간 자세·점수를 기다리고 있어요.';
    var peer;
    try { peer = new window.Peer(undefined, { debug: 0 }); } catch (e) { setConn('연결 오류', 'err'); return; }
    peer.on('error', function () {
      if (ST.simulated) return;
      setConn('연결 실패 — 테이블에서 다시 QR', 'err');
      if (!ST.connected) showStandaloneGuide();
    });
    peer.on('open', function () {
      if (ST.simulated) return;
      var conn;
      try { conn = peer.connect(HOST, { reliable: true }); } catch (e) { setConn('연결 오류', 'err'); return; }
      ST.conn = conn;
      conn.on('open', function () {
        if (ST.simulated) return;
        ST.connected = true;
        setConn('✅ 테이블에 연결됨', 'on');
        try { conn.send({ type: 'hello' }); } catch (e) {}
        updateControls(ST.phase, true);
      });
      conn.on('data', function (d) { if (d && d.type === 'state') applyState(d); });
      conn.on('close', function () {
        if (ST.simulated) return;
        setConn('📴 폰 연결을 종료했어요 — 테이블에서 연결이 끊어졌습니다', 'err');
        stopReceiver();
        ST.connected = false; ST.conn = null;
        updateControls(ST.phase, false);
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
    _state: function () { return { connected: ST.connected, connOpen: !!(ST.conn && ST.conn.open), lastCount: ST.lastCount, hasLm: !!ST.lm, last: ST.last, phase: ST.phase, sent: ST.sent.slice() }; },
    _sentCmds: function () { return ST.sent.slice(); },
    _sendCmd: sendCmd,
    _simulateConnect: function (mockConn) {
      ST.simulated = true;
      ST.conn = mockConn || { open: true, send: function () {} };
      ST.connected = true;
      elIdle.classList.add('m-hidden');
      setConn('✅ 테이블에 연결됨', 'on');
      updateControls(ST.phase, true);
    },
    _simulateDisconnect: function () { ST.connected = false; ST.conn = null; updateControls(ST.phase, false); },
    stopReceiver: stopReceiver
  };
})();
