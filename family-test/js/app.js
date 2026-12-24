/* ==========================================================================
   시니어테이블 가족앱 v0.2.0 — 심플 리뉴얼 · 텍스트 전용 · 긴급 사이렌 · 매일 리포트
   공통 웹 소스: GitHub Pages 테스트 페이지(family-test/) 와 Android APK(Capacitor) 가 함께 씁니다.

   가족 앱 (하단 3탭)
     홈·리포트  안심 상태 배지 · 활동 부족 안부 유도 배너([전화 걸기]) · 오늘의 테이블 이용 리포트 · 지난 리포트 · 최근 안부
     대화       텍스트 전용 말풍선(읽음·전송 실패 [다시 보내기]) · 필터(전체/안부) · 입력 + [보내기]
     관리       내 정보·보호자 등록 · 테이블 사용자 정보(긴급 전화번호) · 매일 리포트/미활동 기준 · 알림·긴급 사이렌 테스트 · 가족방 코드 · 어르신 화면 체험

   어르신 화면 (초심플 3단 흐름 + 전역 팝업 + 빨간 병원 [긴급연락])
     메인 UI    빨간 병원 [긴급연락](한 번 누르면 발송) · 최신 받은 안부(큰 글씨 + 읽어 주기) · [가족에게 말로 전하기] · 받은 안부 확인 · 할머니비서 · 리모컨
     말하기     큰 텍스트 박스 + [말하기]/[다시 말하기] + 직접 수정 + [보낼 사람 고르기]   (녹음 없음 · STT 단독)
     보낼 사람  보호자 다중 선택 + [모두에게] + [전송하기] → 초기화면 즉시 복귀 + "전송했어요"
     전역 팝업  어느 화면에서든 가족 답장 도착 → "OOO님으로부터 안부연락이 왔습니다" [확인하기] → 메인 UI 큰 글씨

   보호자 긴급 사이렌
     어르신 [긴급연락] → 모든 보호자 화면에 전체 화면 빨간 알람 + 반복 사이렌 소리/진동 → [확인] → 정지 + ackBy/ackAt 기록 + tel: 전화 연결

   저장: localStorage(로컬 모드·시드) + Cloud Firestore 실시간 가족방
     families/{roomId}/messages/{id} · members/{id} · settings/profile · activity/{yyyy-mm-dd} · reports/{yyyy-mm-dd} · emergencies/{id}
   ========================================================================== */
(function () {
  'use strict';

  var LS_KEY = 'senior-table-family-v020';
  var CHAT_URL = 'https://sssey07.github.io/airpass-voice/';
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var qs = (function () {
    try { return new URLSearchParams(window.location.search || ''); } catch (e) { return { get: function () { return null; } }; }
  })();

  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var DEFAULT_ROOM = 'gd-demo-01';
  var ESTEPS = ['main', 'talk', 'select', 'inbox', 'assistant', 'remote'];

  var state = {
    native: false, view: 'family', trial: false, tab: 'home', filter: 'all', estep: 'main',
    listening: false, sel: [], selAll: false, pendingText: '',
    focusMsgId: null, popupMsgId: null, elderEmgId: null,
    lastTel: '', notifyState: 'web', lastListenId: '', demo: false
  };

  var data = null;
  var cloud = {
    forcedOff: false, app: null, db: null, roomId: '', status: 'local', ready: false, seq: 0,
    unsubs: [], pending: {}, known: {}, knownEmerg: {}, emgReady: false,
    writingReport: false, error: '', readMarkTimers: {}
  };
  var alarm = { active: false, test: false, emgId: null, ctx: null, osc: null, gain: null, toneTimer: null, vibTimer: null, hi: false };

  /* ------------------------------------------------------------------ 유틸 */
  function uid(p) { return (p || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function todayKey(ts) {
    var d = new Date(ts == null ? Date.now() : ts);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function fmtTime(ts) {
    var d = new Date(ts), h = d.getHours(), m = pad2(d.getMinutes());
    var ap = h < 12 ? '오전' : '오후', hh = h % 12; if (hh === 0) hh = 12;
    return ap + ' ' + hh + ':' + m;
  }
  function fmtClock(ts) {
    var d = new Date(ts), h = d.getHours(), m = pad2(d.getMinutes());
    var hh = h % 12; if (hh === 0) hh = 12;
    return (h < 12 ? '오전 ' : '오후 ') + hh + ':' + m;
  }
  function fmtDateLong(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()] + '요일'; }
  function fmtDateShort(dateStr) {
    var p = String(dateStr || '').split('-'); if (p.length < 3) return dateStr || '';
    var dt = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
    return parseInt(p[1], 10) + '월 ' + parseInt(p[2], 10) + '일 (' + WD[dt.getDay()] + ')';
  }
  function fmtAgo(ts) {
    if (!ts) return '';
    var diff = Date.now() - ts; if (diff < 0) diff = 0;
    var min = Math.floor(diff / 60000);
    if (min < 1) return '방금 전';
    if (min < 60) return min + '분 전';
    var hr = Math.floor(min / 60);
    if (hr < 24) return hr + '시간 전' + (min % 60 ? ' ' + (min % 60) + '분' : '');
    return Math.floor(hr / 24) + '일 전';
  }
  function byAt(a, b) { return (a.at || 0) - (b.at || 0); }
  function timeToMin(hm) { var p = String(hm || '').split(':'); if (p.length < 2) return -1; var h = parseInt(p[0], 10), m = parseInt(p[1], 10); if (isNaN(h) || isNaN(m)) return -1; return h * 60 + m; }
  function validReportTimes(list) {
    var out = []; (Array.isArray(list) ? list : []).forEach(function (t) { if (timeToMin(t) >= 0 && out.indexOf(t) < 0) out.push(t); });
    out.sort(); return out;
  }
  function currentHHMM() { var d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }

  /* ------------------------------------------------------------------ 상태·저장 */
  function defRoom() { return (window.FAMILY_CLOUD_CONFIG && window.FAMILY_CLOUD_CONFIG.defaultRoomId) || DEFAULT_ROOM; }
  function sanitizeRoom(v) {
    var s = String(v == null ? '' : v).trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    if (!s || /^__/.test(s)) return '';
    return s;
  }
  function defaultData() {
    return {
      v: 20, seeded: false,
      settings: { roomId: defRoom(), myMemberId: '', viewerId: '', pendingProfile: false, parentRole: '어머니', parentPhone: '', reportTimes: ['10:00', '20:00'], inactiveHours: 4, minUses: 1 },
      families: [], messages: [], outbox: [], activity: {}, reports: {}, emergencies: []
    };
  }
  function loadData() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) { d = null; }
    if (!d || typeof d !== 'object') d = defaultData();
    var base = defaultData();
    Object.keys(base).forEach(function (k) { if (d[k] == null) d[k] = base[k]; });
    d.settings = Object.assign({}, base.settings, d.settings || {});
    if (!Array.isArray(d.families)) d.families = [];
    if (!Array.isArray(d.messages)) d.messages = [];
    if (!Array.isArray(d.outbox)) d.outbox = [];
    if (!Array.isArray(d.settings.reportTimes) || !d.settings.reportTimes.length) d.settings.reportTimes = ['10:00', '20:00'];
    d.activity = d.activity || {}; d.reports = d.reports || {}; d.emergencies = d.emergencies || [];
    return d;
  }
  function persist() { try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch (e) { } }

  function parentRole() { return (data && data.settings && data.settings.parentRole) || '어머니'; }
  function parentPhone() { return String((data && data.settings && data.settings.parentPhone) || '').trim(); }
  function myMember() {
    if (!data) return null;
    var id = data.settings.myMemberId;
    if (id) { for (var i = 0; i < data.families.length; i++) if (data.families[i].id === id) return data.families[i]; }
    return null;
  }
  function memberLabel(f) { if (!f) return '보호자'; return (f.rel || '보호자') + (f.name ? ' ' + f.name : ''); }
  function getFamily(id) { for (var i = 0; i < (data.families || []).length; i++) if (data.families[i].id === id) return data.families[i]; return null; }
  function findEmergency(id) { for (var i = 0; i < (data.emergencies || []).length; i++) if (data.emergencies[i].id === id) return data.emergencies[i]; return null; }

  /* ------------------------------------------------------------ 로컬 데모 시드 */
  function seedFamilies() {
    var now = Date.now();
    return [
      { id: 'fam-daughter', rel: '딸', name: '김지민', phone: '010-2222-3333', registered: false, order: 0, at: now },
      { id: 'fam-son', rel: '아들', name: '김철수', phone: '010-3333-4444', registered: false, order: 1, at: now },
      { id: 'fam-dil', rel: '며느리', name: '박영희', phone: '010-4444-5555', registered: false, order: 2, at: now }
    ];
  }
  function applySeed() {
    var now = Date.now();
    var today = todayKey(now);
    var yest = todayKey(now - 86400000);
    var d0 = new Date(now);
    var dayStart = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate()).getTime() + 5 * 60000;
    var last = Math.max(dayStart, now - 5.25 * 3600000);
    var first = Math.max(dayStart, Math.min(last - 50 * 60000, now - 6.5 * 3600000));
    data.families = seedFamilies();
    data.settings.myMemberId = 'fam-daughter';
    data.settings.viewerId = 'fam-daughter';
    data.settings.parentRole = '어머니';
    data.settings.parentPhone = '010-1234-5678';
    data.activity = {};
    data.activity[today] = {
      date: today, count: 2, firstAt: first, lastAt: last,
      items: [{ type: 'message', label: '가족에게 말로 전하기', at: first }, { type: 'listen', label: '받은 안부 듣기', at: last }]
    };
    var yFirst = now - 86400000 - 8 * 3600000, yLast = now - 86400000 - 2 * 3600000;
    data.activity[yest] = {
      date: yest, count: 4, firstAt: yFirst, lastAt: yLast,
      items: [{ type: 'message', label: '가족에게 말로 전하기', at: yFirst }, { type: 'message', label: '가족에게 말로 전하기', at: yFirst + 3 * 3600000 },
        { type: 'listen', label: '받은 안부 듣기', at: yLast - 3600000 }, { type: 'inbox', label: '받은 안부 확인', at: yLast }]
    };
    data.reports = {};
    data.reports[yest] = buildReport(yest, data.activity[yest], '20:00', yLast + 30 * 60000);
    data.messages = [
      { id: 'seed-m1', from: 'elder', text: '오늘 아침 약 잘 먹었어. 날씨가 춥다고 하니 따뜻하게 입고 다녀.', at: now - 3.2 * 3600000, targets: ['all'], readBy: ['fam-daughter'], senderName: '어머니', delivery: 'sent' },
      { id: 'seed-m2', from: 'family', text: '네 어머니, 오늘 많이 추우니까 따뜻하게 입고 다니세요. 저녁에 전화드릴게요.', at: now - 2.9 * 3600000, senderId: 'fam-daughter', authorId: 'fam-daughter', senderName: '김지민', senderRole: '딸', replyToId: 'seed-m1', delivery: 'sent' },
      { id: 'seed-m3', from: 'elder', text: '점심은 된장찌개 먹었어. 잘 먹었어.', at: now - 1.8 * 3600000, targets: ['fam-daughter'], readBy: [], senderName: '어머니', delivery: 'sent' }
    ];
    data.outbox = [];
    data.emergencies = [];
    data.seeded = true;
  }

  /* ------------------------------------------------------------------ 표시 유틸 */
  function showPToast(msg) {
    var el = $('#pToast'); if (!el) return;
    el.textContent = msg; el.hidden = false;
    clearTimeout(showPToast._t);
    showPToast._t = setTimeout(function () { el.hidden = true; }, 2600);
  }
  function showElderToast(msg) {
    var el = $('#elderToast'); if (!el) return;
    el.textContent = msg; el.hidden = false;
    clearTimeout(showElderToast._t);
    showElderToast._t = setTimeout(function () { el.hidden = true; }, 2200);
  }

  /* ==========================================================================
     클라우드 (Cloud Firestore 실시간 가족방)
     ========================================================================== */
  function cloudConfig() {
    try {
      var c = window.FAMILY_CLOUD_CONFIG;
      if (c && c.firebaseConfig && c.firebaseConfig.projectId && window.firebase &&
        typeof window.firebase.initializeApp === 'function' && typeof window.firebase.firestore === 'function') return c;
    } catch (e) { }
    return null;
  }
  function currentRoomId() { return sanitizeRoom((data.settings && data.settings.roomId) || defRoom()) || defRoom(); }
  function cloudAvailable() { return !cloud.forcedOff && !!cloudConfig(); }
  function cloudRoomPath() { return cloud.db.collection('families').doc(cloud.roomId); }
  function friendlyCloudError(e) {
    var c = String((e && (e.code || e.message)) || e || '');
    if (/permission-denied|PERMISSION_DENIED|insufficient/i.test(c)) return '가족방 권한이 없어요';
    if (/unavailable|offline|network|Failed to get document|timeout/i.test(c)) return '인터넷 연결을 확인해 주세요';
    if (/invalid-argument|INVALID_ARGUMENT/i.test(c)) return '보낼 내용 형식에 문제가 있어요';
    if (/resource-exhausted|RESOURCE_EXHAUSTED/i.test(c)) return '오늘 보낼 수 있는 양을 넘었어요';
    if (/deadline-exceeded/i.test(c)) return '응답이 늦어 실패했어요';
    return c ? c.slice(0, 80) : '알 수 없는 오류';
  }
  function setCloudStatus(st) {
    cloud.status = st;
    var app = $('#app'); if (app) app.dataset.cloud = st;
    var conn = $('#pConn');
    if (conn) conn.textContent = st === 'online' ? '연결됨' : (st === 'connecting' ? '연결 중…' : '로컬 모드');
  }
  function cloudDisconnect() {
    cloud.seq += 1;
    (cloud.unsubs || []).forEach(function (u) { try { u(); } catch (e) { } });
    cloud.unsubs = [];
    cloud.ready = false; cloud.known = {}; cloud.pending = {}; cloud.emgReady = false; cloud.knownEmerg = {};
  }

  function cloudConnect() {
    cloudDisconnect();
    cloud.roomId = currentRoomId();
    cloud.error = '';
    if (!cloudAvailable()) {
      setCloudStatus('local');
      if (!data.seeded && !data.messages.length && !data.families.length) { applySeed(); persist(); }
      renderAll();
      return;
    }
    try {
      if (!cloud.app) {
        cloud.app = (window.firebase.apps && window.firebase.apps.length) ? window.firebase.app() : window.firebase.initializeApp(cloudConfig().firebaseConfig);
      }
      if (!cloud.db) cloud.db = window.firebase.firestore(cloud.app);
    } catch (e) { cloud.error = String((e && e.message) || e); setCloudStatus('local'); renderAll(); return; }
    setCloudStatus('connecting');
    var seq = cloud.seq;
    var roomRef = cloudRoomPath();
    function guard(fn) {
      return function (snap) { if (seq !== cloud.seq) return; fn(snap); };
    }
    function onErr() { if (seq !== cloud.seq) return; cloud.error = 'snapshot_error'; if (cloud.status !== 'online') { setCloudStatus('local'); } }
    try {
      cloud.unsubs.push(roomRef.collection('messages').orderBy('createdAt', 'asc').limit(300).onSnapshot(guard(onMessagesSnap), onErr));
      cloud.unsubs.push(roomRef.collection('members').onSnapshot(guard(onMembersSnap), onErr));
      cloud.unsubs.push(roomRef.collection('settings').doc('profile').onSnapshot(guard(onProfileSnap), onErr));
      cloud.unsubs.push(roomRef.collection('activity').orderBy('date', 'desc').limit(14).onSnapshot(guard(onActivitySnap), onErr));
      cloud.unsubs.push(roomRef.collection('reports').orderBy('date', 'desc').limit(14).onSnapshot(guard(onReportsSnap), onErr));
      cloud.unsubs.push(roomRef.collection('emergencies').orderBy('createdAt', 'desc').limit(10).onSnapshot(guard(onEmergenciesSnap), onErr));
    } catch (e) { cloud.error = String((e && e.message) || e); setCloudStatus('local'); renderAll(); }
  }

  function cloudMsgToLocal(d, docId) {
    d = d || {};
    if (d.from === 'family') {
      return {
        id: docId || String(d.id || '') || uid('msg'), from: 'family', text: String(d.text == null ? '' : d.text), at: Number(d.createdAt) || Date.now(),
        senderId: String(d.senderId || ''), senderName: String(d.senderName || ''), senderRole: String(d.senderRole || '가족'),
        authorId: String(d.senderId || ''), replyToId: d.replyToId || null, delivery: 'sent', targets: [], readBy: []
      };
    }
    return {
      id: docId || String(d.id || '') || uid('msg'), from: 'elder', text: String(d.text == null ? '' : d.text), at: Number(d.createdAt) || Date.now(),
      senderName: String(d.senderName || parentRole()), targets: (Array.isArray(d.targets) && d.targets.length) ? d.targets.map(String) : ['all'],
      readBy: Array.isArray(d.readBy) ? d.readBy.map(String) : [], delivery: 'sent'
    };
  }
  function cloudElderDoc(m) {
    return {
      id: m.id, from: 'elder', senderId: '', senderName: m.senderName || parentRole(), senderRole: 'elder',
      targets: (Array.isArray(m.targets) && m.targets.length) ? m.targets : ['all'], text: m.text || '', createdAt: m.at,
      readBy: (m.readBy || []).slice(), replyToId: null, textLen: (m.text || '').length
    };
  }
  function cloudReplyDoc(m) {
    return {
      id: m.id, from: 'family', senderId: m.senderId || '', senderName: m.senderName || '', senderRole: m.senderRole || '가족',
      targets: [], text: m.text || '', createdAt: m.at, readBy: [], replyToId: m.replyToId || null
    };
  }

  function onMessagesSnap(snap) {
    var first = !cloud.ready;
    var docs = snap.docs.map(function (ds) { return cloudMsgToLocal(ds.data(), ds.id); });
    var present = {};
    docs.forEach(function (d) { present[d.id] = true; });
    var confirmedIds = {};
    Object.keys(cloud.pending).forEach(function (id) {
      if (present[id]) { confirmedIds[id] = true; delete cloud.pending[id]; return; }
      docs.push(cloud.pending[id]);
    });
    // 실패한 보호자 답장(다시 보내기 대기) 유지
    data.outbox = (data.outbox || []).filter(function (m) { return !present[m.id]; });
    data.outbox.forEach(function (m) { if (!present[m.id] && !cloud.pending[m.id]) docs.push(m); });
    docs.sort(byAt);
    if (first) {
      cloud.ready = true;
      docs.forEach(function (d) { cloud.known[d.id] = true; });
      data.messages = docs;
      setCloudStatus('online');
      persist();
      renderAll();
      return;
    }
    var newElder = [], newFam = [];
    docs.forEach(function (d) {
      if (cloud.known[d.id]) return;
      cloud.known[d.id] = true;
      if (d.delivery === 'failed' || d.delivery === 'sending') return;
      if (d.from === 'elder') {
        if (!confirmedIds[d.id]) newElder.push(d); // 내가 방금 보낸 어르신 메시지는 알림 제외
      } else {
        newFam.push(d);
      }
    });
    data.messages = docs;
    setCloudStatus('online');
    persist();
    renderAll();
    newElder.forEach(function (m) { onNewElderForGuardian(m); });
    newFam.forEach(function (m) { onNewFamilyForElder(m); });
  }

  function onMembersSnap(snap) {
    var list = snap.docs.map(function (ds) {
      var d = ds.data() || {};
      return { id: ds.id, rel: String(d.rel || ''), name: String(d.name || ''), phone: String(d.phone || ''), registered: true, order: Number(d.order) || 0, at: Number(d.createdAt) || 0 };
    }).sort(function (a, b) { return (a.order - b.order) || ((a.at || 0) - (b.at || 0)) || String(a.id).localeCompare(String(b.id)); });
    if (list.length) data.families = list;
    else {
      var cur = data.families || [];
      var onlySeeds = !cur.length || cur.every(function (f) { return !f.registered; });
      if (onlySeeds) data.families = seedFamilies();
    }
    if (data.settings.myMemberId && !getFamily(data.settings.myMemberId)) {
      // 등록은 했는데 아직 가족방에 올라가지 않았거나 삭제된 경우 — 이름이 같으면 연결
      var me = (data.families || []).filter(function (f) { return f.registered && f.name && f.name === data._pendingName; })[0];
      data.settings.myMemberId = me ? me.id : '';
    }
    if (!data.settings.myMemberId) {
      var curList = data.families || [];
      var onlySeeds2 = curList.length > 0 && curList.every(function (f) { return !f.registered; });
      if (onlySeeds2) data.settings.myMemberId = curList[0].id; // 기본 예시 보호자로 보기
    }
    data.settings.viewerId = data.settings.myMemberId;
    persist();
    renderAll();
    if (data.settings.pendingProfile) flushPendingProfile();
  }

  function flushPendingProfile() {
    if (cloud.status !== 'online' || !cloud.db) return;
    var me = myMember();
    if (!me) return;
    cloudWriteMember(me).then(function (ok) { if (ok) { data.settings.pendingProfile = false; persist(); } });
  }
  function cloudWriteMember(m) {
    if (cloud.status !== 'online' || !cloud.db) return Promise.resolve(false);
    if (window.__SF_FAIL_NEXT_WRITE__) { window.__SF_FAIL_NEXT_WRITE__ = false; return Promise.resolve(false); }
    try {
      return cloudRoomPath().collection('members').doc(m.id).set({
        id: m.id, rel: m.rel || '', name: m.name || '', phone: m.phone || '', active: true,
        order: m.order || 0, createdAt: m.at || Date.now(), updatedAt: Date.now()
      }).then(function () { return true; }, function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }

  function onProfileSnap(snap) {
    var d = snap.exists ? (snap.data() || {}) : null;
    if (d) {
      if (typeof d.parentRole === 'string' && d.parentRole.trim()) data.settings.parentRole = d.parentRole.trim();
      if (typeof d.parentPhone === 'string') data.settings.parentPhone = d.parentPhone.trim();
      var rt = validReportTimes(d.reportTimes); if (rt.length) data.settings.reportTimes = rt;
      if (typeof d.inactiveHours === 'number' && d.inactiveHours >= 1) data.settings.inactiveHours = Math.round(d.inactiveHours);
      if (typeof d.minUses === 'number' && d.minUses >= 0) data.settings.minUses = Math.round(d.minUses);
    }
    persist();
    renderAll();
    checkDailyReport();
  }
  function profileDoc() {
    return {
      parentRole: data.settings.parentRole || '', parentPhone: data.settings.parentPhone || '',
      reportTimes: validReportTimes(data.settings.reportTimes), inactiveHours: Number(data.settings.inactiveHours) || 4,
      minUses: (data.settings.minUses == null ? 1 : Number(data.settings.minUses)), updatedAt: Date.now()
    };
  }
  function cloudWriteProfile() {
    if (cloud.status !== 'online' || !cloud.db) return Promise.resolve(false);
    if (window.__SF_FAIL_NEXT_WRITE__) { window.__SF_FAIL_NEXT_WRITE__ = false; return Promise.resolve(false); }
    try { return cloudRoomPath().collection('settings').doc('profile').set(profileDoc(), { merge: true }).then(function () { return true; }, function () { return false; }); }
    catch (e) { return Promise.resolve(false); }
  }

  function onActivitySnap(snap) {
    var next = {};
    snap.docs.forEach(function (ds) {
      var d = ds.data() || {};
      var date = String(d.date || ds.id);
      next[date] = {
        date: date, count: Number(d.count) || 0, firstAt: Number(d.firstAt) || 0, lastAt: Number(d.lastAt) || 0,
        items: Array.isArray(d.items) ? d.items.map(function (it) { return { type: String(it.type || ''), label: String(it.label || ''), at: Number(it.at) || 0 }; }) : []
      };
    });
    data.activity = next;
    persist();
    renderHome();
    checkDailyReport();
  }
  function onReportsSnap(snap) {
    var next = {};
    snap.docs.forEach(function (ds) {
      var d = ds.data() || {};
      var date = String(d.date || ds.id);
      next[date] = {
        date: date, slot: String(d.slot || '10:00'), count: Number(d.count) || 0, firstAt: Number(d.firstAt) || 0, lastAt: Number(d.lastAt) || 0,
        summary: String(d.summary || ''), comment: String(d.comment || ''), generatedAt: Number(d.generatedAt) || 0
      };
    });
    data.reports = next;
    persist();
    renderHome();
  }

  function onEmergenciesSnap(snap) {
    var first = !cloud.emgReady;
    cloud.emgReady = true;
    var list = snap.docs.map(function (ds) {
      var d = ds.data() || {};
      return { id: ds.id, createdAt: Number(d.createdAt) || 0, status: String(d.status || 'active'), ackBy: String(d.ackBy || ''), ackAt: Number(d.ackAt) || 0, senderName: String(d.senderName || '') };
    }).sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    data.emergencies = list;
    persist();
    list.forEach(function (e) {
      var isNew = !cloud.knownEmerg[e.id];
      cloud.knownEmerg[e.id] = true;
      if (e.status !== 'active') return;
      if (first) { if (Date.now() - e.createdAt < 10 * 60000 && !alarm.active && familyVisible()) startAlarm(e, false); }
      else if (isNew) { onEmergencyArrived(e); }
    });
    if (alarm.active && alarm.emgId && !alarm.test) {
      var cur = findEmergency(alarm.emgId);
      if (cur && cur.status !== 'active') stopAlarm();
    }
    renderHome();
    renderElderEmg();
  }
  function onEmergencyArrived(emg) {
    if (!emg || emg.status !== 'active') return;
    if (!familyVisible()) return;
    if (alarm.active && alarm.emgId === emg.id) return;
    startAlarm(emg, false);
  }
  function cloudUpdateEmergency(id, patch) {
    if (cloud.status !== 'online' || !cloud.db) return Promise.resolve(false);
    try { return cloudRoomPath().collection('emergencies').doc(id).update(patch).then(function () { return true; }, function () { return false; }); }
    catch (e) { return Promise.resolve(false); }
  }

  /* ------------------------------------------------ 보내기 (어르신 · 보호자) */
  function writeCloudElder(msg) {
    if (cloud.status !== 'online' || !cloud.db) return Promise.resolve({ ok: false, reason: '가족방에 연결되어 있지 않아요' });
    if (window.__SF_FAIL_NEXT_WRITE__) { window.__SF_FAIL_NEXT_WRITE__ = false; return Promise.resolve({ ok: false, reason: '전송에 실패했어요' }); }
    try {
      return cloudRoomPath().collection('messages').doc(msg.id).set(cloudElderDoc(msg)).then(function () { return { ok: true }; },
        function (e) { return { ok: false, reason: friendlyCloudError(e) }; });
    } catch (e) { return Promise.resolve({ ok: false, reason: friendlyCloudError(e) }); }
  }
  function writeCloudReply(msg) {
    if (cloud.status !== 'online' || !cloud.db) return Promise.resolve({ ok: false, reason: '가족방에 연결되어 있지 않아요' });
    if (window.__SF_FAIL_NEXT_WRITE__) { window.__SF_FAIL_NEXT_WRITE__ = false; return Promise.resolve({ ok: false, reason: '전송에 실패했어요' }); }
    try {
      return cloudRoomPath().collection('messages').doc(msg.id).set(cloudReplyDoc(msg)).then(function () { return { ok: true }; },
        function (e) { return { ok: false, reason: friendlyCloudError(e) }; });
    } catch (e) { return Promise.resolve({ ok: false, reason: friendlyCloudError(e) }); }
  }
  function cloudAddRead(msgId, token) {
    if (cloud.status !== 'online' || !cloud.db) return;
    try {
      var fv = window.firebase.firestore.FieldValue;
      cloudRoomPath().collection('messages').doc(msgId).update({ readBy: fv.arrayUnion(token) }).catch(function () { });
    } catch (e) { }
  }

  /* ==========================================================================
     사용 기록 · 매일 리포트
     ========================================================================== */
  function summarizeItems(items) {
    if (!items || !items.length) return '';
    var map = {}, order = [];
    items.forEach(function (it) {
      var l = it.label || it.type || '이용';
      if (!map[l]) { map[l] = 0; order.push(l); }
      map[l] += 1;
    });
    return order.map(function (k) { return k + ' ' + map[k] + '회'; }).join(' · ');
  }
  function reportComment(count) {
    if (!count) return '오늘은 아직 테이블 사용 기록이 없어요. 안부 전화를 드려 보세요.';
    if (count < 3) return '오늘 테이블을 ' + count + '번 사용하셨어요. 한 번 더 안부를 전해 보세요.';
    return '오늘 테이블을 ' + count + '번 사용하셨어요. 활발하게 지내고 계세요.';
  }
  function buildReport(date, act, slot, genAt) {
    var count = (act && act.count) || 0;
    return {
      date: date, slot: slot || '10:00', count: count, firstAt: (act && act.firstAt) || 0, lastAt: (act && act.lastAt) || 0,
      summary: summarizeItems(act && act.items), comment: reportComment(count), generatedAt: genAt || Date.now()
    };
  }
  function recordActivity(type, label) {
    var date = todayKey(), now = Date.now();
    var a = data.activity[date];
    if (!a) a = data.activity[date] = { date: date, count: 0, firstAt: 0, lastAt: 0, items: [] };
    a.count = (a.count || 0) + 1;
    if (!a.firstAt) a.firstAt = now;
    a.lastAt = now;
    a.items = (a.items || []).concat([{ type: type, label: label, at: now }]).slice(-12);
    persist();
    renderHome();
    if (cloud.status === 'online' && cloud.db) {
      try { cloudRoomPath().collection('activity').doc(date).set({ date: date, count: a.count, firstAt: a.firstAt, lastAt: a.lastAt, items: a.items, updatedAt: now }).catch(function () { }); } catch (e) { }
    }
    checkDailyReport();
  }
  function checkDailyReport() {
    if (cloud.writingReport) return;
    var times = validReportTimes(data.settings.reportTimes);
    if (!times.length) return;
    var nowHM = currentHHMM();
    var passed = times.filter(function (t) { return t <= nowHM; });
    if (!passed.length) return;
    var slot = passed[passed.length - 1];
    var today = todayKey();
    var cur = data.reports[today];
    var act = data.activity[today];
    // 오늘 테이블 사용 기록이 전혀 없으면 리포트를 만들지 않는다 (빈 방·읽기 전용 구독에서 불필요한 쓰기 방지)
    if (!act || !(act.count > 0)) return;
    act = { count: act.count || 0, firstAt: act.firstAt || 0, lastAt: act.lastAt || 0, items: act.items || [] };
    var rep = buildReport(today, act, slot);
    // 같은 슬롯이라도 오늘 사용 기록이 바뀌었으면 리포트를 최신으로 다시 정리 (실시간 반영)
    if (cur && cur.slot === slot && cur.count === rep.count && cur.summary === rep.summary && cur.lastAt === rep.lastAt) return;
    data.reports[today] = rep;
    persist();
    renderHome();
    if (cloud.status === 'online' && cloud.db) {
      cloud.writingReport = true;
      try {
        cloudRoomPath().collection('reports').doc(today).set({ date: rep.date, slot: rep.slot, count: rep.count, firstAt: rep.firstAt, lastAt: rep.lastAt, summary: rep.summary, comment: rep.comment, generatedAt: rep.generatedAt })
          .then(function () { cloud.writingReport = false; }, function () { cloud.writingReport = false; });
      } catch (e) { cloud.writingReport = false; }
    }
  }
  function inactivity() {
    var s = data.settings;
    var hours = Number(s.inactiveHours) || 4;
    var minUses = (s.minUses == null ? 1 : Number(s.minUses));
    var today = data.activity[todayKey()] || { count: 0, lastAt: 0 };
    var lastAt = 0;
    Object.keys(data.activity || {}).forEach(function (k) { var v = data.activity[k]; if (v && v.lastAt > lastAt) lastAt = v.lastAt; });
    var now = Date.now();
    var low = false;
    if ((today.count || 0) < minUses) low = true;
    if (lastAt > 0 && (now - lastAt) > hours * 3600000) low = true;
    if (lastAt === 0) low = true;
    return { low: low, todayCount: today.count || 0, lastAt: lastAt, hours: hours, minUses: minUses };
  }
  function activeEmergency() {
    var now = Date.now(), best = null;
    (data.emergencies || []).forEach(function (e) {
      if (e.status === 'active') { if (!best || e.createdAt > best.createdAt) best = e; }
      else if (e.status === 'ack' && e.ackAt && (now - e.ackAt) < 30 * 60000) { if (!best || e.createdAt > best.createdAt) best = e; }
    });
    return best;
  }
  function computeSafety() {
    var role = parentRole();
    var emg = activeEmergency();
    if (emg) return { level: 'emergency', title: role + ' 긴급연락이 왔어요', badge: '긴급 연락 발생', sub: '긴급연락 · ' + fmtTime(emg.createdAt) + (emg.status === 'ack' && emg.ackBy ? ' · ' + emg.ackBy + '님 확인' : '') };
    var inact = inactivity();
    var sub = inact.lastAt ? ('마지막 활동 · ' + fmtTime(inact.lastAt) + ' (' + fmtAgo(inact.lastAt) + ')') : '마지막 활동 · 기록 없음';
    if (inact.low) return { level: 'warn', title: role + '의 테이블 활동이 적어요', badge: '활동 부족 · 안부 연락 권장', sub: sub };
    return { level: 'calm', title: role + '는 편안히 계세요', badge: '편안히 계세요', sub: sub };
  }

  /* ==========================================================================
     메시지 가시성 · 읽음
     ========================================================================== */
  function msgTargetsMe(m, me) {
    if (m.from !== 'elder') return true;
    if (!me) return true;
    var t = m.targets || ['all'];
    if (!t.length || t.indexOf('all') >= 0) return true;
    return t.indexOf(me.id) >= 0 || (me.rel && t.indexOf(me.rel) >= 0) || (me.name && t.indexOf(me.name) >= 0);
  }
  function isReadByMe(m, me) {
    if (!me) return false;
    var rb = m.readBy || [];
    return rb.indexOf(me.id) >= 0 || (me.rel && rb.indexOf(me.rel) >= 0) || (me.name && rb.indexOf(me.name) >= 0);
  }
  function readerLabels(m) {
    var out = [];
    (m.readBy || []).forEach(function (tok) {
      var f = getFamily(tok);
      if (!f) { (data.families || []).forEach(function (x) { if (x.rel === tok || x.name === tok) f = x; }); }
      var label = f ? memberLabel(f) : String(tok);
      if (out.indexOf(label) < 0) out.push(label);
    });
    return out;
  }
  function visibleMessagesFor(me) {
    return (data.messages || []).filter(function (m) {
      if (m.from === 'family') return true;
      return msgTargetsMe(m, me);
    }).sort(byAt);
  }
  function scheduleMarkRead() {
    clearTimeout(scheduleMarkRead._t);
    scheduleMarkRead._t = setTimeout(markReadForViewer, 160);
  }
  function markReadForViewer() {
    var me = myMember(); if (!me) return;
    var changed = false;
    (data.messages || []).forEach(function (m) {
      if (m.from !== 'elder') return;
      if (!msgTargetsMe(m, me)) return;
      if (isReadByMe(m, me)) return;
      m.readBy = (m.readBy || []).concat([me.id]);
      changed = true;
      cloudAddRead(m.id, me.id);
    });
    if (changed) { persist(); renderChat(); renderHome(); }
  }

  /* ==========================================================================
     TTS · 네이티브 브리지
     ========================================================================== */
  function nativePlugins() { try { return (window.Capacitor && window.Capacitor.Plugins) || null; } catch (e) { return null; } }
  function getNativeTts() { var p = nativePlugins(); return (p && p.FamilyTts) || null; }
  function getNativeNotify() { var p = nativePlugins(); return (p && p.FamilyNotify) || null; }
  function getNativeShell() { var p = nativePlugins(); return (p && p.FamilyShell) || null; }
  function getNativeStt() { var p = nativePlugins(); return (p && p.FamilyStt) || null; }

  function stopSpeaking() {
    try { if (window.speechSynthesis && window.speechSynthesis.cancel) window.speechSynthesis.cancel(); } catch (e) { }
    var n = getNativeTts();
    if (n && state.native) { try { n.stop(); } catch (e) { } }
  }
  function speakText(text) {
    text = String(text || '').trim(); if (!text) return;
    stopSpeaking();
    var n = getNativeTts();
    if (n && state.native) {
      try { n.speak({ text: text, lang: 'ko-KR' }); return; } catch (e) { }
    }
    try {
      if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
        var u = new window.SpeechSynthesisUtterance(text);
        u.lang = 'ko-KR'; u.rate = 0.92;
        window.speechSynthesis.speak(u);
        return;
      }
    } catch (e) { }
    showElderToast('이 환경에서는 읽어 주기를 쓸 수 없어요');
  }

  /* ==========================================================================
     어르신 화면
     ========================================================================== */
  function elderVisible() { return state.view !== 'family'; }
  function familyVisible() { return state.view !== 'elder'; }

  function setElderStep(step) {
    if (ESTEPS.indexOf(step) < 0) step = 'main';
    if (step !== 'talk' && state.listening) stopListening(true);
    state.estep = step;
    var app = $('#app'); if (app) app.dataset.estep = step;
    var map = { main: 'eStepMain', talk: 'eStepTalk', select: 'eStepSelect', inbox: 'eStepInbox', assistant: 'eStepAssistant', remote: 'eStepRemote' };
    ESTEPS.forEach(function (s) { var el = $('#' + map[s]); if (el) el.classList.toggle('on', s === step); });
    if (step === 'talk') { hideSttNote(); updateTalkButtons(); setTimeout(function () { var ta = $('#eTalkText'); if (ta && state.pendingText) ta.value = state.pendingText; }, 0); }
    if (step === 'select') renderSelect();
    if (step === 'inbox') renderInbox();
    var scr = $('#elderScreen'); if (scr) scr.dataset.step = step;
  }
  function latestFamilyMessage() {
    var fam = (data.messages || []).filter(function (m) { return m.from === 'family'; }).sort(byAt);
    if (!fam.length) return null;
    if (state.focusMsgId) { for (var i = fam.length - 1; i >= 0; i--) if (fam[i].id === state.focusMsgId) return fam[i]; }
    return fam[fam.length - 1];
  }
  function msgSenderLabel(m) {
    var s = (m.senderRole || '') + (m.senderName ? (m.senderRole ? ' ' : '') + m.senderName : '');
    return s || '가족';
  }
  function renderElderMain() {
    var m = latestFamilyMessage();
    var latest = $('#eLatest'), empty = $('#eLatestEmpty');
    if (m) {
      latest.hidden = false; empty.hidden = true;
      $('#eLatestAv').textContent = (m.senderRole || '가족').slice(0, 1);
      $('#eLatestFrom').textContent = msgSenderLabel(m) + '님의 안부';
      $('#eLatestTime').textContent = fmtClock(m.at);
      $('#eLatestText').textContent = m.text;
    } else {
      latest.hidden = true; empty.hidden = false;
    }
  }
  function renderInbox() {
    var list = (data.messages || []).filter(function (m) { return m.from === 'family'; }).sort(function (a, b) { return (b.at || 0) - (a.at || 0); }).slice(0, 15);
    var box = $('#eInboxList');
    if (!list.length) { box.innerHTML = '<p class="e-empty">아직 받은 안부가 없어요.</p>'; return; }
    box.innerHTML = list.map(function (m) {
      return '<div class="e-inbox-item"><div class="e-inbox-head"><span class="e-av">' + esc((m.senderRole || '가족').slice(0, 1)) + '</span><b>' + esc(msgSenderLabel(m)) + '</b><em>' + esc(fmtClock(m.at)) + '</em></div>'
        + '<p class="e-inbox-text">' + esc(m.text) + '</p>'
        + '<button type="button" class="e-read-btn" data-listen="' + esc(m.id) + '"><svg class="ic"><use href="#i-speaker"/></svg>읽어 주기</button></div>';
    }).join('');
  }
  function renderSelect() {
    $('#selPreview').textContent = state.pendingText || '';
    var list = data.families || [];
    var box = $('#eFamilyList');
    var allOn = state.selAll || (list.length > 0 && list.every(function (f) { return state.sel.indexOf(f.id) >= 0; }));
    box.innerHTML = list.length ? list.map(function (f) {
      var on = state.selAll || state.sel.indexOf(f.id) >= 0;
      return '<button type="button" class="e-fam' + (on ? ' on' : '') + '" data-fam="' + esc(f.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">'
        + '<span class="e-fam-av">' + esc((f.rel || '가족').slice(0, 1)) + '</span>'
        + '<span class="e-fam-t"><strong>' + esc(memberLabel(f)) + '</strong><small>' + esc(f.phone || '등록된 보호자') + '</small></span>'
        + '<span class="e-fam-chk"><svg class="ic"><use href="#i-check"/></svg></span></button>';
    }).join('') : '<p class="e-empty">등록된 보호자가 없어요.<br>[모두에게]로 보낼 수 있어요.</p>';
    $('#eSelAll').setAttribute('aria-pressed', allOn ? 'true' : 'false');
    $('#eSendBtn').disabled = !(state.selAll || state.sel.length > 0);
  }
  function renderElderEmg() {
    var box = $('#elderEmgState');
    var id = state.elderEmgId;
    if (!id) { box.hidden = true; return; }
    var emg = findEmergency(id);
    if (emg && emg.status === 'cancelled') { state.elderEmgId = null; box.hidden = true; return; }
    box.hidden = false;
    var ack = $('#elderEmgAck');
    if (emg && emg.status === 'ack' && emg.ackBy) { ack.textContent = emg.ackBy + '님이 확인했어요'; ack.hidden = false; }
    else { ack.hidden = true; }
  }

  /* ------------------------------------------------------------ 어르신 긴급연락 */
  function triggerElderEmergency() {
    if (state.elderEmgId) { renderElderEmg(); return; }
    var emg = { id: uid('emg'), createdAt: Date.now(), status: 'active', ackBy: '', ackAt: 0, senderName: parentRole() };
    state.elderEmgId = emg.id;
    data.emergencies = [emg].concat(data.emergencies || []);
    persist();
    renderElderEmg();
    renderHome();
    recordActivity('emergency', '긴급연락');
    if (cloud.status === 'online' && cloud.db) {
      try {
        cloudRoomPath().collection('emergencies').doc(emg.id).set(emg).then(function () { }, function () {
          // 실패해도 같은 기기의 보호자 화면에는 즉시 알린다
          if (familyVisible()) onEmergencyArrived(emg);
        });
      } catch (e) { if (familyVisible()) onEmergencyArrived(emg); }
    } else if (familyVisible()) {
      onEmergencyArrived(emg);
    }
  }
  function cancelElderEmergency() {
    var id = state.elderEmgId;
    state.elderEmgId = null;
    var box = $('#elderEmgState'); if (box) box.hidden = true;
    if (!id) return;
    var emg = findEmergency(id);
    if (emg) { emg.status = 'cancelled'; persist(); }
    cloudUpdateEmergency(id, { status: 'cancelled' });
    if (alarm.active && alarm.emgId === id) stopAlarm();
    renderHome();
  }

  /* ------------------------------------------------------------ 어르신 답장 전역 팝업 */
  function onNewFamilyForElder(m) {
    if (!m) return;
    if (!elderVisible()) return; // 어르신 화면이 안 보이면 메인 카드에만 남는다
    showReplyPopup(m);
  }
  function showReplyPopup(m) {
    state.popupMsgId = m.id;
    var name = m.senderName || m.senderRole || '가족';
    $('#elderPopupTitle').textContent = name + '님으로부터 안부연락이 왔습니다';
    $('#elderPopupText').textContent = m.text;
    $('#elderReplyPopup').hidden = false;
    if (state.listening) stopListening(true);
  }
  function confirmReplyPopup() {
    var id = state.popupMsgId;
    state.popupMsgId = null;
    $('#elderReplyPopup').hidden = true;
    if (id) state.focusMsgId = id;
    setElderStep('main');
    renderElderMain();
  }

  /* ------------------------------------------------------------ 말하기 · STT (텍스트 전용) */
  var stt = { gen: 0, rec: null, listening: false, finalText: '', nativeHandles: [] };

  function webSR() { return window.SpeechRecognition || window.webkitSpeechRecognition || null; }
  function showSttNote(msg) { var el = $('#eSttNote'); if (!el) return; el.textContent = msg; el.hidden = false; }
  function hideSttNote() { var el = $('#eSttNote'); if (el) el.hidden = true; }
  function setListeningUI(on) {
    state.listening = !!on; stt.listening = !!on;
    var btn = $('#eTalkListenBtn'); if (btn) btn.classList.toggle('on', !!on);
    var lbl = $('#eTalkListenLabel'); if (lbl) lbl.textContent = on ? '듣고 있어요' : '말하기';
    var st = $('#eListenState'); if (st) st.classList.toggle('on', !!on);
    var tx = $('#eListenText'); if (tx) tx.textContent = on ? '듣고 있어요. 천천히 말씀하세요…' : '[말하기]를 누르고 말씀하시면 글로 바뀌어요';
  }
  function setTalkText(t) {
    var ta = $('#eTalkText'); if (!ta) return;
    ta.value = t;
    updateTalkButtons();
  }
  function updateTalkButtons() {
    var ta = $('#eTalkText'); var has = !!(ta && ta.value.trim());
    var next = $('#eTalkNextBtn'); if (next) next.disabled = !has;
  }
  function sttErrorText(code) {
    if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'insufficient_permissions') return '마이크 권한이 필요해요. 마이크를 허용해 주세요.';
    if (code === 'no-speech' || code === 'no_match' || code === 'speech_timeout') return '잘 듣지 못했어요. [다시 말하기]를 눌러 다시 말씀해 주세요.';
    if (code === 'network' || code === 'network_timeout') return '음성 인식 서버에 연결하지 못했어요. 아래 칸에 직접 입력해 주세요.';
    if (code === 'busy') return '음성 인식기가 바빠요. 잠시 뒤 [다시 말하기]를 눌러 주세요.';
    return '음성 인식에 문제가 생겼어요. [다시 말하기]를 눌러 주세요.';
  }
  function startListening() {
    if (state.listening) return;
    hideSttNote();
    var nativeStt = getNativeStt();
    if (nativeStt && state.native) { startNativeStt(nativeStt); return; }
    var SR = webSR();
    if (!SR) {
      setListeningUI(false);
      showSttNote('이 환경에서는 음성 인식을 쓸 수 없어요. 아래 칸에 직접 입력해 주세요.');
      var ta = $('#eTalkText'); if (ta) ta.focus();
      return;
    }
    var gen = ++stt.gen;
    try {
      var r = new SR();
      stt.rec = r; stt.finalText = '';
      r.lang = 'ko-KR'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
      r.onstart = function () { if (gen !== stt.gen) return; setListeningUI(true); };
      r.onresult = function (ev) {
        if (gen !== stt.gen || !ev) return;
        var finals = stt.finalText || '', interim = '';
        var res = ev.results || [];
        var idx = (typeof ev.resultIndex === 'number') ? ev.resultIndex : 0;
        for (var i = idx; i < res.length; i++) {
          var rr = res[i]; if (!rr) continue;
          var t = (rr[0] && rr[0].transcript) || '';
          if (rr.isFinal) finals += t; else interim += t;
        }
        stt.finalText = finals;
        var combined = (finals + interim).trim();
        if (combined) setTalkText(combined);
      };
      r.onerror = function (ev) {
        if (gen !== stt.gen) return;
        var code = (ev && ev.error) || '';
        if (code === 'aborted') return;
        showSttNote(sttErrorText(code));
      };
      r.onend = function () {
        if (gen !== stt.gen) return;
        stt.rec = null; stt.listening = false; setListeningUI(false);
      };
      r.start();
      setListeningUI(true);
    } catch (e) {
      setListeningUI(false);
      showSttNote('음성 인식을 시작하지 못했어요. 아래 칸에 직접 입력해 주세요.');
    }
  }
  function stopListening(silent) {
    stt.gen += 1;
    var r = stt.rec; stt.rec = null;
    if (r) {
      try { if (silent) r.abort(); else r.stop(); } catch (e) { }
    }
    var n = getNativeStt();
    if (n && state.native) {
      unbindNativeStt();
      try { if (silent) n.cancel(); else n.stop(); } catch (e) { }
    }
    setListeningUI(false);
  }
  function unbindNativeStt() {
    (stt.nativeHandles || []).forEach(function (h) { try { if (h && h.remove) h.remove(); } catch (e) { } });
    stt.nativeHandles = [];
  }
  function restartListening() {
    stopListening(true);
    $('#eTalkText').value = '';
    state.pendingText = '';
    updateTalkButtons();
    hideSttNote();
    setTimeout(function () { startListening(); }, 140);
  }
  function startNativeStt(n) {
    var gen = ++stt.gen;
    unbindNativeStt();
    var add = function (name, cb) {
      try {
        var p = n.addListener(name, function (d) { if (gen !== stt.gen) return; cb(d || {}); });
        if (p && p.then) p.then(function (h) { if (h) { if (gen !== stt.gen) { try { h.remove && h.remove(); } catch (e) { } } else stt.nativeHandles.push(h); } }, function () { });
        else if (p) stt.nativeHandles.push(p);
      } catch (e) { }
    };
    add('begin', function () { setListeningUI(true); });
    add('partial', function (d) { if (d.text) { setTalkText(String(d.text).trim()); stt.finalText = String(d.text); } });
    add('result', function (d) { if (d.text) setTalkText(String(d.text).trim()); });
    add('error', function (d) { showSttNote(sttErrorText(d.code || '')); });
    add('end', function () { stt.listening = false; setListeningUI(false); });
    try {
      n.start().then(function () { if (gen === stt.gen) setListeningUI(true); }, function () {
        if (gen === stt.gen) { setListeningUI(false); showSttNote('음성 인식을 시작하지 못했어요. 아래 칸에 직접 입력해 주세요.'); }
      });
      setListeningUI(true);
    } catch (e) { setListeningUI(false); showSttNote('음성 인식을 시작하지 못했어요. 아래 칸에 직접 입력해 주세요.'); }
  }

  function openTalk() {
    state.pendingText = '';
    var ta = $('#eTalkText'); if (ta) ta.value = '';
    setElderStep('talk');
    updateTalkButtons();
  }
  function talkNext() {
    var ta = $('#eTalkText');
    var text = (ta && ta.value || '').trim();
    if (!text) return;
    stopListening(true);
    state.pendingText = text;
    state.sel = []; state.selAll = false;
    setElderStep('select');
  }
  function sendElderMessage() {
    var text = (state.pendingText || '').trim();
    if (!text) return;
    var targets = state.selAll ? ['all'] : state.sel.slice();
    if (!(data.families || []).length) targets = ['all'];
    if (!targets.length) return;
    var msg = { id: uid('msg'), from: 'elder', text: text, at: Date.now(), targets: targets, readBy: [], senderName: parentRole(), delivery: 'sent' };
    var finish = function (m) {
      state.pendingText = ''; state.sel = []; state.selAll = false;
      var ta = $('#eTalkText'); if (ta) ta.value = '';
      setElderStep('main');
      showElderToast('전송했어요');
    };
    if (cloud.status === 'online' && cloud.db) {
      cloud.pending[msg.id] = msg;
      data.messages.push(msg);
      persist();
      recordActivity('message', '가족에게 말로 전하기');
      finish(msg);
      renderAll();
      writeCloudElder(msg).then(function (res) {
        if (res.ok) return;
        delete cloud.pending[msg.id];
        data.messages = data.messages.filter(function (x) { return x.id !== msg.id; });
        persist(); renderAll();
        showElderToast('전송하지 못했어요 · ' + (res.reason || '다시 시도해 주세요'));
      });
    } else {
      data.messages.push(msg);
      persist();
      recordActivity('message', '가족에게 말로 전하기');
      finish(msg);
      renderAll();
    }
  }

  /* ==========================================================================
     긴급 사이렌 (보호자)
     ========================================================================== */
  function startSirenAudio() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      alarm.ctx = ctx;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'square'; osc.frequency.value = 860;
      gain.gain.value = 0;
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(0);
      alarm.osc = osc; alarm.gain = gain; alarm.hi = false;
      if (ctx.state === 'suspended' && ctx.resume) { try { ctx.resume(); } catch (e) { } }
      try { gain.gain.setValueAtTime(0.22, ctx.currentTime); } catch (e) { }
      if (alarm.toneTimer) clearInterval(alarm.toneTimer);
      alarm.toneTimer = setInterval(function () {
        try { alarm.hi = !alarm.hi; osc.frequency.setValueAtTime(alarm.hi ? 1180 : 720, ctx.currentTime); } catch (e) { }
      }, 320);
    } catch (e) { }
  }
  function stopSirenAudio() {
    if (alarm.toneTimer) { clearInterval(alarm.toneTimer); alarm.toneTimer = null; }
    try { if (alarm.osc) { alarm.osc.stop(); alarm.osc.disconnect(); } } catch (e) { }
    try { if (alarm.gain) alarm.gain.disconnect(); } catch (e) { }
    try { if (alarm.ctx && alarm.ctx.close) alarm.ctx.close(); } catch (e) { }
    alarm.osc = null; alarm.gain = null; alarm.ctx = null;
  }
  function doVibrate() {
    try { if (navigator.vibrate) navigator.vibrate([600, 250, 600, 250]); } catch (e) { }
    var n = getNativeNotify();
    if (n && n.vibrate) { try { n.vibrate({ pattern: [600, 250, 600, 250] }); } catch (e) { } }
  }
  function startAlarm(emg, isTest) {
    if (alarm.active && !isTest) return;
    if (alarm.active) stopAlarm();
    alarm.active = true; alarm.test = !!isTest; alarm.emgId = emg.id;
    window.__sirenActive = true;
    var role = parentRole();
    $('#emgTag').textContent = isTest ? '긴급 알림 테스트' : '긴급연락';
    $('#emgTitle').textContent = isTest ? '긴급 알림 테스트' : (role + ' 긴급연락!');
    $('#emgSub').innerHTML = isTest ? '사이렌과 진동이 반복해서 울려요.<br>[확인]을 누르면 멈춰요.'
      : (esc(role) + '가 긴급연락을 보냈어요.<br>[확인]을 누르면 바로 전화가 연결돼요.');
    $('#emgWhen').textContent = '보낸 시각 · ' + fmtTime(emg.createdAt || Date.now());
    $('#emgNote').textContent = '';
    $('#emgAckBtn').textContent = '확인';
    $('#emgAlarm').hidden = false;
    startSirenAudio();
    doVibrate();
    if (alarm.vibTimer) clearInterval(alarm.vibTimer);
    alarm.vibTimer = setInterval(doVibrate, 1750);
    if (!isTest) {
      var n = getNativeNotify();
      if (n && n.showEmergency) {
        try { n.showEmergency({ title: role + ' 긴급연락!', body: role + '가 긴급연락을 보냈어요. 앱에서 [확인]을 눌러 주세요.', id: String(emg.id) }); } catch (e) { }
      }
    }
  }
  function stopAlarm() {
    if (!alarm.active && $('#emgAlarm').hidden) return;
    alarm.active = false;
    window.__sirenActive = false;
    if (alarm.vibTimer) { clearInterval(alarm.vibTimer); alarm.vibTimer = null; }
    try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) { }
    var n = getNativeNotify();
    if (n && n.stopVibrate) { try { n.stopVibrate(); } catch (e) { } }
    if (n && n.cancelEmergency) { try { n.cancelEmergency({ id: alarm.emgId ? String(alarm.emgId) : '' }); } catch (e) { } }
    stopSirenAudio();
    $('#emgAlarm').hidden = true;
    alarm.emgId = null; alarm.test = false;
  }
  function dialTel(phone) {
    var digits = String(phone || '').replace(/[^0-9+]/g, '');
    if (!digits) return false;
    var url = 'tel:' + digits;
    state.lastTel = url; window.__lastTel = url;
    var sh = getNativeShell();
    if (sh && sh.openExternal) { try { sh.openExternal({ url: url }); return true; } catch (e) { } }
    try {
      var a = document.createElement('a');
      a.href = url; a.style.display = 'none'; a.setAttribute('data-tel', url);
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { a.remove(); } catch (e) { } }, 400);
    } catch (e) { }
    return true;
  }
  function onEmgAck() {
    if (!alarm.active) return;
    var wasTest = alarm.test, id = alarm.emgId;
    var by = memberLabel(myMember());
    stopAlarm();
    if (wasTest) { showPToast('테스트 알림을 멈췄어요'); return; }
    var emg = findEmergency(id);
    if (emg && emg.status === 'active') {
      emg.status = 'ack'; emg.ackBy = by; emg.ackAt = Date.now();
      persist();
      cloudUpdateEmergency(id, { status: 'ack', ackBy: by, ackAt: emg.ackAt });
      renderHome();
      renderElderEmg();
    }
    var phone = parentPhone();
    if (!phone) {
      showPToast('전화번호가 없어요. 관리 탭에서 긴급 전화번호를 등록해 주세요.');
      switchTab('manage');
      renderAll();
      return;
    }
    showPToast('확인했어요 · ' + phone + '로 전화를 연결해요');
    dialTel(phone);
  }

  /* ==========================================================================
     보호자 대화 · 읽음 · 답장
     ========================================================================== */
  function onNewElderForGuardian(m) {
    if (!m) return;
    var onChat = familyVisible() && state.tab === 'chat' && document.visibilityState !== 'hidden';
    if (!onChat) showPToast(parentRole() + ': ' + String(m.text || '').slice(0, 40));
    tryNativeNotify(m);
    if (onChat) scheduleMarkRead();
  }
  function tryNativeNotify(m) {
    var n = getNativeNotify();
    if (!n || !state.native) return;
    var body = parentRole() + ': ' + String(m.text || '').slice(0, 80);
    try {
      n.show({ title: parentRole() + '의 새 안부', body: body, id: String(m.id) }).then(function (res) {
        if (res && res.shown === false) { /* 권한 없음 — 화면 안내로 대체 */ }
      }, function () { });
    } catch (e) { }
  }
  function sendReply() {
    var inp = $('#chatInput');
    var text = (inp ? inp.value : '').trim();
    if (!text) return;
    var me = myMember();
    var elderMsgs = (data.messages || []).filter(function (m) { return m.from === 'elder'; }).sort(byAt);
    var lastElder = elderMsgs.length ? elderMsgs[elderMsgs.length - 1] : null;
    var msg = {
      id: uid('msg'), from: 'family', text: text, at: Date.now(),
      senderId: me ? me.id : '', authorId: me ? me.id : '', senderName: me ? (me.name || '') : '', senderRole: me ? (me.rel || '가족') : '가족',
      replyToId: lastElder ? lastElder.id : null, delivery: 'sent', targets: [], readBy: []
    };
    if (inp) inp.value = '';
    if (cloud.status === 'online' && cloud.db) {
      msg.delivery = 'sending';
      cloud.pending[msg.id] = msg;
      data.messages.push(msg);
      persist();
      renderAll();
      scrollTimelineToBottom();
      writeCloudReply(msg).then(function (res) {
        if (res.ok) { renderChat(); return; }
        delete cloud.pending[msg.id];
        msg.delivery = 'failed'; msg.failReason = res.reason || '';
        if (!data.outbox.some(function (x) { return x.id === msg.id; })) data.outbox.push(msg);
        persist(); renderChat();
      });
    } else {
      data.messages.push(msg);
      persist();
      renderAll();
      scrollTimelineToBottom();
      onNewFamilyForElder(msg);
    }
  }
  function retryReply(id) {
    var m = null;
    (data.messages || []).forEach(function (x) { if (x.id === id) m = x; });
    if (!m || m.from !== 'family') return;
    if (cloud.status !== 'online' || !cloud.db) {
      m.delivery = 'sent'; delete m.failReason;
      data.outbox = (data.outbox || []).filter(function (x) { return x.id !== id; });
      persist(); renderChat();
      onNewFamilyForElder(m);
      return;
    }
    m.delivery = 'sending'; delete m.failReason;
    cloud.pending[m.id] = m;
    renderChat();
    writeCloudReply(m).then(function (res) {
      if (res.ok) return;
      delete cloud.pending[m.id];
      m.delivery = 'failed'; m.failReason = res.reason || '';
      renderChat();
    });
  }

  /* ==========================================================================
     렌더링
     ========================================================================== */
  function applyView() {
    var app = $('#app'); if (app) app.dataset.view = state.view;
    $$('#demoBar [data-view-btn]').forEach(function (b) { b.classList.toggle('on', b.dataset.viewBtn === state.view); });
    var ex = $('#elderExitBtn'); if (ex) ex.hidden = !(state.view === 'elder' && state.trial);
  }
  function switchView(view, trial) {
    if (view !== 'both' && view !== 'elder' && view !== 'family') view = 'family';
    state.view = view; state.trial = view === 'elder' ? (trial !== false) : false;
    applyView();
    if (view !== 'elder' && state.listening) stopListening(true);
    renderAll();
  }
  function switchTab(tab) {
    if (tab !== 'home' && tab !== 'chat' && tab !== 'manage') tab = 'home';
    state.tab = tab;
    var app = $('#app'); if (app) app.dataset.tab = tab;
    var scr = $('#phoneScreen'); if (scr) scr.dataset.tab = tab;
    $$('#pTabs [data-tab]').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    $$('.p-panel').forEach(function (p) { p.classList.toggle('on', p.dataset.panel === tab); });
    var pc = $('#pContent'); if (pc) pc.scrollTop = 0;
    if (tab === 'chat') { renderChat(); scrollTimelineToBottom(); scheduleMarkRead(); }
    if (tab === 'home') renderHome();
    if (tab === 'manage') renderManage();
  }
  function scrollTimelineToBottom() {
    var tl = $('#timeline'); if (!tl) return;
    try { tl.scrollTop = tl.scrollHeight; } catch (e) { }
  }

  function renderConn() {
    var st = cloud.status;
    var app = $('#app'); if (app) app.dataset.cloud = st;
    var conn = $('#pConn');
    if (conn) conn.textContent = st === 'online' ? '연결됨' : (st === 'connecting' ? '연결 중…' : '로컬 모드');
  }
  function renderHeader() {
    renderConn();
    var pr = $('#pParentRole'); if (pr) pr.textContent = parentRole();
    var av = $('#pMeAvatar'); if (av) { var me = myMember(); av.textContent = me ? ((me.rel || me.name || '나').slice(0, 1) || '나') : '나'; }
  }
  function renderSafety() {
    var s = computeSafety();
    var card = $('#safetyCard');
    if (card) card.dataset.level = s.level;
    var t = $('#safetyTitle'); if (t) t.textContent = s.title;
    var sub = $('#safetySub'); if (sub) sub.textContent = s.sub;
    var b = $('#safetyBadge'); if (b) b.textContent = s.badge;
    var banner = $('#inactiveBanner'); if (banner) banner.hidden = s.level !== 'warn';
    var call = $('#btnCallElder');
    if (call) call.innerHTML = '<svg class="ic"><use href="#i-phone"/></svg>' + (parentPhone() ? '전화 걸기' : '전화번호 등록');
  }
  function renderReport() {
    var times = validReportTimes(data.settings.reportTimes);
    var badge = $('#reportBadge'); if (badge) badge.textContent = times.length ? ('매일 ' + times.join(' · ') + ' 전달') : '리포트 시각 없음';
    var today = todayKey();
    var act = data.activity[today] || { count: 0, firstAt: 0, lastAt: 0, items: [] };
    var rep = data.reports[today];
    var hhmm = currentHHMM();
    var passed = times.filter(function (t) { return t <= hhmm; });
    var slot = passed.length ? passed[passed.length - 1] : '';
    var elStatus = $('#reportStatus'), elCount = $('#repCount'), elFirst = $('#repFirst'), elLast = $('#repLast'), elSum = $('#repSummary'), elCom = $('#repComment');
    if (rep && slot) {
      elStatus.textContent = slot + ' 리포트가 도착했어요 · ' + fmtTime(rep.generatedAt || Date.now()) + ' 정리';
      elCount.textContent = (rep.count || 0) + '회';
      elFirst.textContent = rep.firstAt ? fmtClock(rep.firstAt) : '-';
      elLast.textContent = rep.lastAt ? fmtClock(rep.lastAt) : '-';
      elSum.textContent = rep.count > 0 ? ('주요 이용 내역 · ' + (rep.summary || '기록 없음')) : '오늘은 이용 내역이 없어요.';
      elCom.textContent = rep.comment || '';
    } else {
      elStatus.textContent = times.length ? ('오늘 리포트는 ' + times[0] + '에 전달돼요 · 지금까지 ' + (act.count || 0) + '회 이용') : '리포트 시각을 관리 탭에서 정해 주세요';
      elCount.textContent = (act.count || 0) + '회';
      elFirst.textContent = act.firstAt ? fmtClock(act.firstAt) : '-';
      elLast.textContent = act.lastAt ? fmtClock(act.lastAt) : '-';
      elSum.textContent = (act.count || 0) > 0 ? ('주요 이용 내역 · ' + (summarizeItems(act.items) || '기록 없음')) : '아직 오늘 테이블 사용 기록이 없어요.';
      elCom.textContent = '';
    }
    var keys = Object.keys(data.reports || {}).filter(function (k) { return k !== today; }).sort().reverse().slice(0, 7);
    var hist = $('#reportHistory'), cnt = $('#repHistCount');
    if (cnt) cnt.textContent = keys.length ? (keys.length + '일') : '';
    if (hist) hist.innerHTML = keys.length ? keys.map(function (k) {
      var r = data.reports[k];
      return '<div class="rh-row" data-report="' + esc(k) + '"><span class="rh-date">' + esc(fmtDateShort(k)) + '</span><span class="rh-count">' + (r.count || 0) + '회</span><span class="rh-sum">' + esc(r.summary || r.comment || '이용 기록 없음') + '</span></div>';
    }).join('') : '<div class="rh-empty">아직 지난 리포트가 없어요.</div>';
  }
  function renderRecent() {
    var me = myMember();
    var list = visibleMessagesFor(me).slice(-2).reverse();
    var box = $('#homeRecent'); if (!box) return;
    box.innerHTML = list.length ? list.map(function (m) {
      var who = m.from === 'elder' ? (m.senderName || parentRole()) : msgSenderLabel(m);
      return '<div class="rc-row"><div class="rc-meta"><b>' + esc(who) + '</b><span>' + esc(fmtClock(m.at)) + '</span></div><div class="rc-text">' + esc(m.text) + '</div></div>';
    }).join('') : '<div class="rh-empty">아직 주고받은 안부가 없어요.</div>';
  }
  function renderHome() {
    if (!data) return;
    renderHeader();
    renderSafety();
    renderReport();
    renderRecent();
  }

  function bubbleHtml(m) {
    if (m.from === 'elder') {
      var readers = readerLabels(m);
      var stateTxt = readers.length ? (esc(readers.join(', ')) + '님이 확인했어요') : '아직 확인 전';
      return '<div class="bubble-row elder" data-id="' + esc(m.id) + '">'
        + '<div class="bubble-meta"><b>' + esc(m.senderName || parentRole()) + '</b><span>' + esc(fmtClock(m.at)) + '</span></div>'
        + '<div class="bubble">' + esc(m.text) + '</div>'
        + '<div class="bubble-state">' + stateTxt + '</div></div>';
    }
    var who = msgSenderLabel(m);
    var st = '';
    if (m.delivery === 'sending') st = '<div class="bubble-state">보내는 중…</div>';
    else if (m.delivery === 'failed') {
      st = '<div class="bubble-state failed">전송하지 못했어요' + (m.failReason ? ' · ' + esc(m.failReason) : '') + '</div>'
        + '<button type="button" class="bubble-retry" data-retry="' + esc(m.id) + '">다시 보내기</button>';
    }
    return '<div class="bubble-row family" data-id="' + esc(m.id) + '">'
      + '<div class="bubble-meta"><b>' + esc(who) + '</b><span>' + esc(fmtClock(m.at)) + '</span></div>'
      + '<div class="bubble">' + esc(m.text) + '</div>' + st + '</div>';
  }
  function renderChat() {
    var tl = $('#timeline'); if (!tl) return;
    var list = visibleMessagesFor(myMember());
    if (state.filter === 'anbu') list = list.filter(function (m) { return m.from === 'elder'; });
    tl.innerHTML = list.length ? list.map(bubbleHtml).join('')
      : '<div class="tl-empty">아직 주고받은 안부가 없어요.<br>' + esc(parentRole()) + '가 말을 걸면 여기에 보여요.</div>';
    $$('#chatFilter button').forEach(function (b) { b.classList.toggle('on', b.dataset.filter === state.filter); });
    scrollTimelineToBottom();
    if (state.tab === 'chat' && familyVisible()) scheduleMarkRead();
  }

  function setVal(id, v) {
    var el = $(id); if (!el) return;
    if (document.activeElement === el) return;
    el.value = v == null ? '' : String(v);
  }
  function renderManage() {
    if (!data) return;
    var me = myMember();
    setVal('#mgName', me ? me.name : '');
    setVal('#mgRole', me ? me.rel : '');
    setVal('#mgPhone', me ? me.phone : '');
    setVal('#mgParentRole', data.settings.parentRole || '');
    setVal('#mgParentPhone', data.settings.parentPhone || '');
    var rt = validReportTimes(data.settings.reportTimes);
    setVal('#mgReport1', rt[0] || '10:00');
    setVal('#mgReport2', rt[1] || '20:00');
    setVal('#mgInactiveHours', data.settings.inactiveHours == null ? 4 : data.settings.inactiveHours);
    setVal('#mgMinUses', data.settings.minUses == null ? 1 : data.settings.minUses);
    setVal('#mgRoomInput', cloud.roomId || currentRoomId());
    syncRoleChips();
    // 등록된 보호자 목록
    var box = $('#mgMembers');
    var list = data.families || [];
    box.innerHTML = list.length ? list.map(function (f) {
      var isMe = me && f.id === me.id;
      return '<div class="mm-row" data-member="' + esc(f.id) + '"><span class="mm-av">' + esc((f.rel || '보').slice(0, 1)) + '</span>'
        + '<span class="mm-txt"><strong>' + esc(memberLabel(f)) + '</strong><small>' + esc(f.phone || '연락처 없음') + (f.registered ? '' : ' · 기본 예시') + '</small></span>'
        + (isMe ? '<span class="mm-me">나</span>' : '') + '</div>';
    }).join('') : '<div class="mm-empty">아직 등록된 보호자가 없어요.</div>';
  }
  function syncRoleChips() {
    var roleEl = $('#mgRole'); var cur = roleEl ? roleEl.value.trim() : '';
    $$('#mgRoleChips button').forEach(function (b) { b.classList.toggle('on', b.dataset.role === cur); });
  }
  function renderNotifyBtn() {
    var btn = $('#mgNotifyBtn'); if (!btn) return;
    var span = btn.querySelector('span'); if (!span) return;
    var st = state.notifyState;
    if (st === 'granted') { btn.classList.add('on'); span.textContent = '휴대폰 알림 켜짐 · 누르면 테스트 알림'; }
    else if (st === 'denied') { btn.classList.add('on'); span.textContent = '설정에서 알림 허용 필요'; }
    else if (st === 'web') { btn.classList.remove('on'); span.textContent = '휴대폰 알림 (APK 앱에서 지원)'; }
    else { btn.classList.remove('on'); span.textContent = '휴대폰 알림 받기'; }
  }
  function refreshNotifyState() {
    var n = getNativeNotify();
    if (!n || !state.native) { state.notifyState = 'web'; renderNotifyBtn(); return; }
    try {
      n.getPermissionState().then(function (res) { state.notifyState = (res && res.state) || 'prompt'; renderNotifyBtn(); }, function () { state.notifyState = 'prompt'; renderNotifyBtn(); });
    } catch (e) { state.notifyState = 'prompt'; renderNotifyBtn(); }
  }
  function renderElder() {
    renderElderMain();
    renderElderEmg();
    var exitBtn = $('#elderExitBtn');
    if (exitBtn) exitBtn.hidden = !(state.view === 'elder' && state.trial);
    var clockBox = $('#eClockBox');
    if (clockBox) clockBox.style.display = (exitBtn && !exitBtn.hidden) ? 'none' : '';
  }
  function renderTabs() {
    var scr = $('#phoneScreen'); if (scr) scr.dataset.tab = state.tab;
    var app = $('#app'); if (app) { app.dataset.tab = state.tab; app.dataset.estep = state.estep; }
    $$('#pTabs [data-tab]').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === state.tab); });
    $$('.p-panel').forEach(function (p) { p.classList.toggle('on', p.dataset.panel === state.tab); });
  }
  function renderAll() {
    if (!data) return;
    applyView();
    renderTabs();
    renderHeader();
    renderHome();
    renderChat();
    renderManage();
    renderElder();
  }

  function tick() {
    var now = new Date();
    var t = $('#eClockTime'), d = $('#eClockDate');
    if (t) t.textContent = fmtTime(now.getTime());
    if (d) d.textContent = fmtDateLong(now);
    renderHome();
    renderElderMain();
    checkDailyReport();
  }

  /* ==========================================================================
     이벤트
     ========================================================================== */
  function saveSettings(patch, msgEl, okMsg) {
    Object.keys(patch).forEach(function (k) { data.settings[k] = patch[k]; });
    persist();
    checkDailyReport();
    renderAll();
    if (cloud.status === 'online' && cloud.db) {
      cloudWriteProfile().then(function (ok) {
        if (msgEl) { $(msgEl).textContent = ok ? okMsg : (okMsg + ' · 가족방에는 연결되면 함께 저장돼요'); $(msgEl).classList.remove('err'); }
      });
    } else if (msgEl) { $(msgEl).textContent = okMsg; $(msgEl).classList.remove('err'); }
  }
  function saveMyProfile() {
    var name = ($('#mgName').value || '').trim();
    var role = ($('#mgRole').value || '').trim() || '보호자';
    var phone = ($('#mgPhone').value || '').trim();
    var msg = $('#mgSaveMsg');
    if (!name) { msg.textContent = '이름을 먼저 적어 주세요.'; msg.classList.add('err'); return; }
    var me = myMember();
    var existing = me ? me : null;
    var m = {
      id: existing ? existing.id : uid('mem'), rel: role, name: name, phone: phone, registered: true,
      order: existing ? (existing.order || 0) : (data.families || []).length, at: existing && existing.at ? existing.at : Date.now(), updatedAt: Date.now()
    };
    var idx = -1;
    (data.families || []).forEach(function (f, i) { if (f.id === m.id) idx = i; });
    if (idx >= 0) data.families[idx] = m; else data.families.push(m);
    data.settings.myMemberId = m.id;
    data.settings.viewerId = m.id;
    data._pendingName = m.name;
    data.settings.pendingProfile = cloud.status !== 'online';
    persist();
    renderAll();
    if (cloud.status === 'online' && cloud.db) {
      cloudWriteMember(m).then(function (ok) {
        if (ok) { data.settings.pendingProfile = false; persist(); msg.textContent = '저장했어요 · 가족방에 보호자로 등록됐어요.'; msg.classList.remove('err'); }
        else { msg.textContent = '이 기기에는 저장했어요 · 가족방에 연결되면 함께 등록돼요.'; msg.classList.add('err'); }
      });
    } else {
      msg.textContent = '이 기기에는 저장했어요 · 가족방에 연결되면 함께 등록돼요.';
      msg.classList.remove('err');
    }
  }
  function saveParentInfo() {
    var role = ($('#mgParentRole').value || '').trim() || '어머니';
    var phone = ($('#mgParentPhone').value || '').trim();
    var msg = $('#mgParentMsg');
    if (!phone) { msg.textContent = '긴급 시 연결할 전화번호를 적어 주세요.'; msg.classList.add('err'); return; }
    saveSettings({ parentRole: role, parentPhone: phone }, '#mgParentMsg', '저장했어요 · 긴급 시 이 번호로 전화가 연결돼요.');
  }
  function saveReportSettings() {
    var t1 = ($('#mgReport1').value || '').trim();
    var t2 = ($('#mgReport2').value || '').trim();
    var rt = validReportTimes([t1, t2]);
    var hours = parseInt($('#mgInactiveHours').value, 10);
    var minUses = parseInt($('#mgMinUses').value, 10);
    var msg = $('#mgSettingsMsg');
    if (!rt.length) { msg.textContent = '리포트 시각을 하나 이상 정해 주세요.'; msg.classList.add('err'); return; }
    if (isNaN(hours) || hours < 1 || hours > 24) { msg.textContent = '미활동 기준 시간은 1~24 사이로 적어 주세요.'; msg.classList.add('err'); return; }
    if (isNaN(minUses) || minUses < 0 || minUses > 20) { msg.textContent = '오늘 최소 이용 횟수는 0~20 사이로 적어 주세요.'; msg.classList.add('err'); return; }
    saveSettings({ reportTimes: rt, inactiveHours: hours, minUses: minUses }, '#mgSettingsMsg', '저장했어요 · 리포트 시각 ' + rt.join(', ') + ' · 미활동 ' + hours + '시간');
  }
  function applyRoomFromInput() {
    var raw = ($('#mgRoomInput').value || '');
    var r = sanitizeRoom(raw);
    var msg = $('#mgRoomMsg');
    if (!r) { msg.textContent = '영문 소문자·숫자·- _ 만 쓸 수 있어요.'; msg.classList.add('err'); return; }
    data.settings.roomId = r;
    persist();
    cloudConnect();
    renderAll();
    msg.textContent = '가족방을 변경했어요 · 방 ' + r;
    msg.classList.remove('err');
    showPToast('가족방 변경 · ' + r);
  }
  function copyRoomCode() {
    var r = cloud.roomId || currentRoomId();
    var done = function () { var m = $('#mgRoomMsg'); if (m) { m.textContent = '가족방 코드를 복사했어요 · ' + r; m.classList.remove('err'); } };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(r).then(done, done); }
      else done();
    } catch (e) { done(); }
  }
  function onNotifyClick() {
    var n = getNativeNotify();
    if (!n || !state.native) { showPToast('APK 앱에서 휴대폰 알림을 받을 수 있어요'); return; }
    if (state.notifyState === 'denied') { try { n.openSettings(); } catch (e) { } return; }
    if (state.notifyState === 'granted') { notifyTest(); return; }
    try {
      n.requestPermission().then(function (res) {
        state.notifyState = (res && res.state) || 'prompt'; renderNotifyBtn();
        if (res && res.granted) notifyTest();
      }, function () { });
    } catch (e) { }
  }
  function notifyTest() {
    var n = getNativeNotify(); if (!n) return;
    try {
      n.show({ title: '알림 테스트', body: '어르신의 새 안부가 오면 이렇게 알려 드려요.', id: 'test-' + Date.now() }).then(function (res) {
        showPToast(res && res.shown ? '테스트 알림을 보냈어요' : '알림 권한을 확인해 주세요');
      }, function () { showPToast('알림을 보내지 못했어요'); });
    } catch (e) { }
  }
  function onRoleChipClick(role) {
    var el = $('#mgRole'); if (el) el.value = role;
    syncRoleChips();
  }
  function onCallElder() {
    var phone = parentPhone();
    if (!phone) { showPToast('관리 탭에서 긴급 전화번호를 먼저 등록해 주세요'); switchTab('manage'); renderAll(); return; }
    showPToast(phone + '로 전화를 연결해요');
    dialTel(phone);
  }
  function resetLocal() {
    try { localStorage.removeItem(LS_KEY); } catch (e) { }
    window.location.reload();
  }
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (state.native) return;
    if (!/^https?:$/.test(location.protocol)) return;
    // file:// 로 열면 등록하지 않음 (localhost·https 에서만)
    if (location.protocol === 'http:' && !/^(localhost|127\.0\.0\.1)/.test(location.hostname)) return;
    try { navigator.serviceWorker.register('./sw.js').catch(function () { }); } catch (e) { }
  }

  function bindEvents() {
    var on = function (sel, ev, fn) { var el = $(sel); if (el) el.addEventListener(ev, fn); };

    on('#resetBtn', 'click', resetLocal);
    $$('#demoBar [data-view-btn]').forEach(function (b) {
      b.addEventListener('click', function () { switchView(b.dataset.viewBtn, b.dataset.viewBtn === 'elder'); });
    });

    // 가족 앱
    on('#pProfileBtn', 'click', function () { switchTab('manage'); renderAll(); var n = $('#mgName'); if (n && !n.value) n.focus(); });
    $$('#pTabs [data-tab]').forEach(function (b) { b.addEventListener('click', function () { switchTab(b.dataset.tab); }); });
    on('#homeGoChat', 'click', function () { switchTab('chat'); });
    $$('#chatFilter button').forEach(function (b) { b.addEventListener('click', function () { state.filter = b.dataset.filter || 'all'; renderChat(); }); });
    on('#chatForm', 'submit', function (ev) { ev.preventDefault(); sendReply(); });
    on('#timeline', 'click', function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest('[data-retry]') : null;
      if (t) retryReply(t.getAttribute('data-retry'));
    });
    on('#btnCallElder', 'click', onCallElder);

    // 관리
    $$('#mgRoleChips button').forEach(function (b) { b.addEventListener('click', function () { onRoleChipClick(b.dataset.role); }); });
    on('#mgRole', 'input', syncRoleChips);
    on('#mgSaveProfile', 'click', saveMyProfile);
    on('#mgSaveParent', 'click', saveParentInfo);
    on('#mgSaveSettings', 'click', saveReportSettings);
    on('#mgNotifyBtn', 'click', onNotifyClick);
    on('#mgSirenTest', 'click', function () { startAlarm({ id: 'test', createdAt: Date.now() }, true); });
    on('#mgRoomApply', 'click', applyRoomFromInput);
    on('#mgRoomCopy', 'click', copyRoomCode);
    on('#mgElderTrial', 'click', function () { switchView('elder', true); setElderStep('main'); renderElder(); });

    // 어르신 화면
    on('#elderExitBtn', 'click', function () { switchView('family', false); });
    on('#elderEmgBtn', 'click', triggerElderEmergency);
    on('#elderEmgCancel', 'click', cancelElderEmergency);
    on('#btnElderTalk', 'click', openTalk);
    on('#btnElderInbox', 'click', function () { setElderStep('inbox'); });
    on('#btnElderAssistant', 'click', function () { setElderStep('assistant'); });
    on('#btnElderRemote', 'click', function () { setElderStep('remote'); });
    on('#talkBack', 'click', function () { setElderStep('main'); });
    on('#selectBack', 'click', function () { setElderStep('talk'); });
    on('#inboxBack', 'click', function () { setElderStep('main'); });
    on('#assistantBack', 'click', function () { setElderStep('main'); });
    on('#remoteBack', 'click', function () { setElderStep('main'); });
    on('#eTalkText', 'input', updateTalkButtons);
    on('#eTalkListenBtn', 'click', function () { if (state.listening) stopListening(false); else startListening(); });
    on('#eTalkAgainBtn', 'click', restartListening);
    on('#eTalkNextBtn', 'click', talkNext);
    on('#eSelAll', 'click', function () {
      if (state.selAll) { state.selAll = false; state.sel = []; }
      else { state.selAll = true; state.sel = (data.families || []).map(function (f) { return f.id; }); }
      renderSelect();
    });
    on('#eFamilyList', 'click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-fam]') : null;
      if (!btn) return;
      var id = btn.getAttribute('data-fam');
      var i = state.sel.indexOf(id);
      if (i >= 0) state.sel.splice(i, 1); else state.sel.push(id);
      if (state.selAll) state.selAll = false;
      renderSelect();
    });
    on('#eSendBtn', 'click', sendElderMessage);
    on('#eReadBtn', 'click', function () {
      var m = latestFamilyMessage(); if (!m) return;
      speakText(m.text);
      if (state.lastListenId !== m.id) { state.lastListenId = m.id; recordActivity('listen', '받은 안부 듣기'); }
    });
    on('#eInboxList', 'click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-listen]') : null;
      if (!btn) return;
      var id = btn.getAttribute('data-listen'); var m = null;
      (data.messages || []).forEach(function (x) { if (x.id === id) m = x; });
      if (!m) return;
      speakText(m.text);
      state.lastListenId = id;
      recordActivity('listen', '받은 안부 듣기');
    });
    on('#elderPopupOk', 'click', confirmReplyPopup);
    on('#emgAckBtn', 'click', onEmgAck);

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && state.tab === 'chat' && familyVisible()) scheduleMarkRead();
    });
  }

  /* ==========================================================================
     초기화
     ========================================================================== */
  function detectNative() {
    if (qs.get('mode') === 'native') return true;
    try {
      if (window.Capacitor) {
        if (typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) return true;
        if (typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() !== 'web') return true;
      }
    } catch (e) { }
    return false;
  }

  function init() {
    data = loadData();
    state.demo = qs.get('cloud') === '0';
    cloud.forcedOff = state.demo;
    var qRoom = sanitizeRoom(qs.get('room'));
    if (qRoom) data.settings.roomId = qRoom;
    if (!sanitizeRoom(data.settings.roomId)) data.settings.roomId = defRoom();
    state.native = detectNative();
    document.body.classList.toggle('native', state.native);
    var app = $('#app'); if (app) { app.dataset.native = state.native ? '1' : '0'; }

    var qView = qs.get('view');
    if (qView === 'elder' || qView === 'family' || qView === 'both') state.view = qView;
    else if (state.native) state.view = 'family';
    else state.view = (window.innerWidth >= 900) ? 'both' : 'family';
    state.trial = state.view === 'elder';

    bindEvents();
    applyView();
    setElderStep('main');
    cloudConnect();
    switchTab('home');
    renderAll();
    refreshNotifyState();
    tick();
    setInterval(tick, 15000);
    registerSW();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
