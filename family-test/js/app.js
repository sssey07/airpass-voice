/* ==========================================================================
   시니어테이블 가족 — 가족 앱 · 어르신 화면 테스트 v0.1.5
   공통 웹 소스: GitHub Pages 테스트 페이지(family-test/) 와 Android APK(Capacitor) 가 함께 씁니다.

   가족 앱 (v0.1.5 — 하단 4탭)
     홈        부모님 안심 상태(3단계) · 마지막 연락 경과 · 오늘의 하루 5칸 타임라인 · 빠른 소통 4버튼 · 최근 안부 2건
     안부톡    실시간 안부·목소리·읽음·답장(v0.1.4 유지) + 사진 보내기(Canvas JPEG <=180KB) · 빠른 안부 문구 · 필터
     알림·일정  복약·식사·병원·일정 리마인더 (families/{roomId}/reminders 실시간) · 오늘 완료 · 추천 알림 3가지
     가족·설정  내 정보·가족 등록 · 부모님 호칭/연락처 · 방해 금지 시간 · 알림 · 가족방 코드 · 어르신 화면 체험

   어르신 화면 (기존 5단계 흐름 100% 보존 + 연동)
     1단계  첫 선택 화면 — [할머니비서와 대화하기] / [등록된 가족에게 말로 전하기]
     2단계  전용 음성 입력 — SpeechRecognition 실시간 글자 변환 + MediaRecorder 녹음 (미지원·거절 시 텍스트 폴백)
     3단계  수신 가족 선택 — 다중 선택 + [모두에게] 토글 + [확인하고 보내기]
     완료   전송 완료 화면 + 읽음("딸이 확인했어요") + 큰 글씨 답장 카드 · [읽어 주기]
     연동   가족 사진·빠른 안부 표시 · 오늘의 알림 [완료] → 가족 앱 홈 타임라인·알림·일정에 실시간 반영

   저장: localStorage (+ 탭 간 BroadcastChannel / storage 동기화) · Cloud Firestore 실시간 가족방
   ========================================================================== */
(function () {
  'use strict';

  var LS_KEY = 'senior-family-test-v1';
  var CH_NAME = 'senior-family-test';
  var TAB_ID = Math.random().toString(36).slice(2, 10);
  var CHAT_URL = 'https://sssey07.github.io/airpass-voice/';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var data = null;
  var bc = null;
  var state = { view: 'both', tab: 'home', unread: 0, native: false, elderStep: 'home', selected: [], msgFilter: 'all' };
  var remDraft = null;
  var PHOTO_MAX_CHARS = 180 * 1024; /* 사진 Data URL 최대 길이 — JPEG 리사이즈·압축 후 180KB Base64 이하 */
  var STATUS_SLOTS = [
    { key: 'morning', label: '아침인사', icon: 'i-sun' },
    { key: 'exercise', label: '체조', icon: 'i-walk' },
    { key: 'meds', label: '복약', icon: 'i-pill' },
    { key: 'brain', label: '두뇌운동', icon: 'i-brain' },
    { key: 'family', label: '가족안부', icon: 'i-heart' }
  ];
  var REM_CATS = [
    { key: '복약', icon: 'i-pill' },
    { key: '식사', icon: 'i-water' },
    { key: '병원', icon: 'i-cal' },
    { key: '일정', icon: 'i-bell' }
  ];
  var REM_PRESETS = [
    { title: '아침 약 드시기', time: '08:30', category: '복약', memo: '식사 후 한 알' },
    { title: '점심 식사', time: '12:30', category: '식사', memo: '가볍게 든든히' },
    { title: '물 한 잔 드시기', time: '15:00', category: '복약', memo: '시원하게 한 잔' }
  ];
  var pending = { text: '', audio: null, durMs: 0 };
  var voice = {
    phase: 'idle', gen: 0, rec: null, mr: null, stream: null, chunks: [],
    timer: null, maxTimer: null, t0: 0, durMs: 0, blob: null, audioUrl: null,
    mode: 'stt', sttUnsupported: false,
    recTried: false, recActive: false, recError: '', recFailed: false, recPending: false,
    recStartTimer: null, discardRec: false, sttStarted: false, sttRetry: 0, retryNoRec: false, heardAny: false,
    audioPending: false, audioReady: null, resolveAudioReady: null, audioWaitTimer: null, recT0: 0,
    nativeStt: null, nativeHandles: [], nativeActive: false, nativeRecActive: false, nativeRecTried: false
  };
  var lastSentId = null;
  var sentDelivery = { state: 'idle', reason: '' };
  var editDraft = null;
  var pushTimer = null;
  var sToastTimer = null;
  var readTimer = null;
  var chatLoadTimer = null;
  /* 1단계 · 말하기: TTS 안내가 끝나면 자동으로 실시간 음성인식(STT) 시작 */
  var AUTO_LISTEN_DELAY_MS = 300;
  var AUTO_LISTEN_SAFE_MS = 3500;
  var autoListen = { timer: null, token: 0, waiting: false };

  /* ------------------------------------------------------------------ 유틸 */
  function uid(prefix) { return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  function fmtTime(ts) {
    var d = new Date(ts), h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0');
    var ap = h < 12 ? '오전' : '오후', hh = h % 12; if (hh === 0) hh = 12;
    return ap + ' ' + hh + ':' + m;
  }
  function fmtClockShort(ts) {
    var d = new Date(ts), h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0');
    var hh = h % 12; if (hh === 0) hh = 12;
    return hh + ':' + m;
  }
  function fmtDateLong(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()] + '요일'; }
  function hmToKorean(hm) {
    var p = String(hm || '09:00').split(':');
    var H = parseInt(p[0], 10) || 0, M = String(parseInt(p[1], 10) || 0).padStart(2, '0');
    var ap = H < 12 ? '오전' : '오후', h = H % 12; if (h === 0) h = 12;
    return ap + ' ' + h + ':' + M;
  }
  function fmtHospDate(dateStr) {
    var p = String(dateStr || '2026-12-26').split('-');
    var y = parseInt(p[0], 10), m = parseInt(p[1], 10), d = parseInt(p[2], 10);
    var dt = new Date(y, m - 1, d);
    return m + '월 ' + d + '일 (' + WD[dt.getDay()] + ')';
  }
  function fmtDur(ms) {
    var s = Math.max(0, Math.round((ms || 0) / 1000));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function sortKey(item) { return item.date ? (item.date + ' ' + (item.time || '00:00')) : ('0000-00-00 ' + (item.time || '00:00')); }
  function byWhen(a, b) { return sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : 0; }
  function josa(rel, withBatchim, withoutBatchim) {
    var s = String(rel || '가족'), ch = s.charCodeAt(s.length - 1);
    if (ch < 0xAC00 || ch > 0xD7A3) return withoutBatchim;
    return ((ch - 0xAC00) % 28) > 0 ? withBatchim : withoutBatchim;
  }
  function isMobile() { return window.innerWidth < 900; }

  /* ------------------------------------------------- 해상도 자동 맞춤·스크롤 */
  var mqCompact = (window.matchMedia) ? window.matchMedia('(max-width: 899px), (max-height: 760px)') : null;
  function updateUiMode() {
    var compact = false;
    try { compact = state.native || !!(mqCompact && mqCompact.matches); } catch (e) {}
    document.body.classList.toggle('ui-compact', compact);
  }
  function scrollTimelineToBottom() {
    var tl = $('#timeline');
    if (!tl || !familyVisible() || state.tab !== 'chat') return;
    var go = function () { try { tl.scrollTop = tl.scrollHeight; } catch (e) {} };
    go();
    if (window.requestAnimationFrame) window.requestAnimationFrame(go);
    setTimeout(go, 90);
  }

  /* ------------------------------------------------------------- 데이터 시드 */
  function seedFamilies() {
    return [
      { id: 'fam-daughter', rel: '딸', name: '김지민' },
      { id: 'fam-son', rel: '아들', name: '김철수' },
      { id: 'fam-dil', rel: '며느리', name: '박영희' }
    ];
  }
  function isSeedFamilyId(id) { return id === 'fam-daughter' || id === 'fam-son' || id === 'fam-dil'; }
  function seedData() {
    var now = Date.now();
    return {
      families: seedFamilies(),
      messages: [
        { id: 'msg-seed-1', from: 'elder', text: '아침 약 잘 먹었어', at: now - 52 * 60000, targets: ['fam-daughter', 'fam-son', 'fam-dil'], audio: null, durMs: 0, readBy: ['fam-daughter', 'fam-son'] },
        { id: 'msg-seed-2', from: 'family', authorId: 'fam-daughter', text: '네 어머니, 오늘 날씨가 춥대요. 따뜻하게 입으세요.', at: now - 44 * 60000 },
        { id: 'msg-seed-3', from: 'elder', text: '어제 보내준 국은 아주 맛있었어', at: now - 26 * 60000, targets: ['fam-daughter'], audio: null, durMs: 0, readBy: ['fam-daughter'] },
        { id: 'msg-seed-4', from: 'elder', text: '저녁에 들를 수 있니?', at: now - 8 * 60000, targets: ['fam-daughter'], audio: null, durMs: 0, readBy: [] }
      ],
      meds: [],
      hospitals: [],
      reminders: [],
      status: null,
      settings: {
        autoRead: false, viewerId: 'fam-daughter', parentRole: '어머니', parentPhone: '',
        dnd: { enabled: false, start: '22:00', end: '07:00' }
      }
    };
  }

  function loadFromStorage() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return false;
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.families) || !parsed.families.length) return false;
      if (!Array.isArray(parsed.messages)) return false;
      if (!Array.isArray(parsed.meds)) parsed.meds = [];
      if (!Array.isArray(parsed.hospitals)) parsed.hospitals = [];
      if (!Array.isArray(parsed.reminders)) parsed.reminders = [];
      if (!parsed.status || typeof parsed.status !== 'object') parsed.status = null;
      parsed.settings = parsed.settings || {};
      if (typeof parsed.settings.autoRead !== 'boolean') parsed.settings.autoRead = false;
      if (!parsed.settings.parentRole) parsed.settings.parentRole = '어머니';
      if (typeof parsed.settings.parentPhone !== 'string') parsed.settings.parentPhone = '';
      if (!parsed.settings.dnd || typeof parsed.settings.dnd !== 'object') parsed.settings.dnd = { enabled: false, start: '22:00', end: '07:00' };
      if (typeof parsed.settings.dnd.enabled !== 'boolean') parsed.settings.dnd.enabled = false;
      if (!parsed.settings.dnd.start) parsed.settings.dnd.start = '22:00';
      if (!parsed.settings.dnd.end) parsed.settings.dnd.end = '07:00';
      parsed.families.forEach(function (f) { if (!f.id) f.id = uid('fam'); });
      if (!parsed.settings.viewerId || !parsed.families.some(function (f) { return f.id === parsed.settings.viewerId; })) {
        parsed.settings.viewerId = parsed.families[0].id;
      }
      parsed.messages.forEach(function (m) {
        if (!Array.isArray(m.targets)) m.targets = [];
        if (!Array.isArray(m.readBy)) m.readBy = [];
        if (!m.photo) m.photo = null;
        if (m.from === 'elder' && m.audio) {
          m.readBy = m.readBy.filter(function (id) { return parsed.families.some(function (f) { return f.id === id; }); });
        }
      });
      data = parsed;
      return true;
    } catch (e) { return false; }
  }
  function persist() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(data)); return true; }
    catch (e) {
      // 저장 공간이 부족하면 가장 오래된 녹음부터 비우고 다시 시도합니다.
      for (var i = 0; i < data.messages.length; i++) {
        if (data.messages[i].audio) {
          data.messages[i].audio = null;
          try { localStorage.setItem(LS_KEY, JSON.stringify(data)); return true; } catch (e2) { /* 계속 */ }
        }
      }
      return false;
    }
  }
  function loadOrSeed() {
    if (!loadFromStorage()) { data = seedData(); persist(); }
  }
  function broadcast(payload) {
    if (!bc) return;
    try { payload.src = TAB_ID; bc.postMessage(payload); } catch (e) {}
  }

  /* ==========================================================================
     Firebase Firestore 실시간 가족방 (무료 Spark · Cloud Firestore asia-northeast3 서울)
       · 경로: families/{roomId}/messages/{msgId}
       · 같은 가족방 코드를 넣은 다른 폰/PC(Wi-Fi·5G/LTE)와 실시간으로 안부·읽음·답장을 주고받음
       · SDK 로드 실패·오프라인·권한 오류 → 자동으로 기존 로컬 모드 폴백 (?cloud=0 으로 강제 로컬)
     ========================================================================== */
  var CLOUD_DEFAULT_ROOM = 'gd-demo-01';
  var CLOUD_AUDIO_MAX_CHARS = 600 * 1024; // Data URL 문자열 길이 기준(약 600KB) — Firestore 문서 1MB 제한 안전선
  var cloud = {
    forcedOff: false, app: null, db: null, roomId: CLOUD_DEFAULT_ROOM,
    status: 'local', ready: false, unsub: null, known: {}, pending: {}, seq: 0, error: '',
    membersUnsub: null, members: null, membersReady: false,
    statusUnsub: null, statusReady: false, remUnsub: null, remReady: false, profileUnsub: null, profileReady: false
  };
  var PROFILE_ROLES = ['딸', '아들', '며느리', '사위', '배우자', '보호자', '관리자'];
  function cloudConfig() {
    try {
      var c = window.FAMILY_CLOUD_CONFIG;
      if (c && c.firebaseConfig && c.firebaseConfig.projectId && window.firebase &&
          typeof window.firebase.initializeApp === 'function' && typeof window.firebase.firestore === 'function') return c;
    } catch (e) {}
    return null;
  }
  function sanitizeRoom(v) {
    var s = String(v == null ? '' : v).trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    if (!s || /^__/.test(s)) return '';
    return s;
  }
  function currentRoomId() {
    var def = (window.FAMILY_CLOUD_CONFIG && window.FAMILY_CLOUD_CONFIG.defaultRoomId) || CLOUD_DEFAULT_ROOM;
    return sanitizeRoom((data && data.settings && data.settings.roomId) || def) || def;
  }
  function cloudAvailable() {
    if (cloud.forcedOff) return false;
    return !!cloudConfig();
  }
  function applyConnUi() {
    var online = cloud.status === 'online';
    var connecting = cloud.status === 'connecting';
    var label = online ? ('실시간 연결됨 · 방 ' + cloud.roomId) : (connecting ? ('연결 중… · 방 ' + cloud.roomId) : '로컬 모드');
    $$('.hero-conn-label').forEach(function (el) { el.textContent = label; });
    $$('.hero-conn-tag').forEach(function (el) {
      el.classList.toggle('off', cloud.status === 'local');
      el.classList.toggle('connecting', connecting);
    });
    var inp = $('#roomInput');
    if (inp && document.activeElement !== inp) inp.value = cloud.roomId;
    var inp2 = $('#setRoomInput');
    if (inp2 && document.activeElement !== inp2) inp2.value = cloud.roomId;
    var shortLabel = online ? ('연결됨 · 방 ' + cloud.roomId) : (connecting ? ('연결 중… · 방 ' + cloud.roomId) : '로컬 모드');
    var hcl = $('#homeConnLabel');
    if (hcl) hcl.textContent = shortLabel;
    var psub = $('.p-header .p-sub');
    if (psub) psub.classList.toggle('off', cloud.status === 'local');
    var app = $('#app');
    if (app) app.dataset.cloud = cloud.status;
  }
  function setCloudStatus(st) {
    cloud.status = st;
    applyConnUi();
  }
  function relOfFamilyId(id) {
    var f = getFamily(id);
    return (f && (f.rel || f.name)) || String(id || '');
  }
  function familyIdOfRel(rel) {
    for (var i = 0; i < data.families.length; i++) if ((data.families[i].rel || data.families[i].name) === rel) return data.families[i].id;
    return null;
  }
  function familyMatchesToken(f, t) {
    if (!f || !t) return false;
    return f.id === t || (f.rel && f.rel === t) || (f.name && f.name === t);
  }
  function familyIdFromSender(role, name) {
    var i, f;
    if (name) for (i = 0; i < data.families.length; i++) { f = data.families[i]; if (f.name === name && (!role || f.rel === role)) return f.id; }
    if (role) for (i = 0; i < data.families.length; i++) { f = data.families[i]; if (f.rel === role) return f.id; }
    if (name) for (i = 0; i < data.families.length; i++) { f = data.families[i]; if (f.name === name) return f.id; }
    return null;
  }
  /* v0.1.4: 수신 대상은 회원 고유 ID 로 저장 — 호칭(딸→보호자)이 바뀌거나
     같은 호칭이 여러 명이어도 필터에서 빠지지 않음. 예전 문서의 호칭 글자('딸','아들')도 계속 인식. */
  function cloudTargetsFromLocal(ids) {
    // 가족이 여러 명이고 모두 골랐을 때만 'all' — 한 명뿐이면 그 회원 id 로 저장해야
    // 나중에 등록된 다른 가족에게도 이전 안부가 새는 일이 없음
    var all = data.families.length > 1 && data.families.every(function (f) { return ids.indexOf(f.id) >= 0; });
    if (all) return ['all'];
    return ids.slice();
  }
  function localTargetsFromCloud(targets) {
    var arr = Array.isArray(targets) ? targets : [];
    if (arr.indexOf('all') >= 0) return data.families.map(function (f) { return f.id; });
    var out = [];
    arr.forEach(function (t) {
      data.families.forEach(function (f) {
        if (out.indexOf(f.id) < 0 && familyMatchesToken(f, t)) out.push(f.id);
      });
    });
    return out;
  }
  function localReadIdsFromCloud(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (t) {
      data.families.forEach(function (f) {
        if (out.indexOf(f.id) < 0 && familyMatchesToken(f, t)) out.push(f.id);
      });
    });
    return out;
  }
  function cloudDocFromElder(msg) {
    var audioOk = !!(msg.audio && msg.audio.length <= CLOUD_AUDIO_MAX_CHARS);
    return {
      id: msg.id, from: 'elder', senderName: '어머니', senderRole: 'elder',
      targets: cloudTargetsFromLocal(msg.targets || []),
      text: msg.text, audioDataUrl: audioOk ? msg.audio : '', durMs: audioOk ? (msg.durMs || 0) : 0,
      createdAt: msg.at, readBy: (msg.readBy || []).slice(), replyToId: null,
      hasAudio: !!audioOk, textLen: (msg.text || '').length
    };
  }
  function cloudDocFromReply(m) {
    var f = m.authorId ? getFamily(m.authorId) : null;
    var lastElder = null;
    for (var i = data.messages.length - 1; i >= 0; i--) if (data.messages[i].from === 'elder') { lastElder = data.messages[i]; break; }
    return {
      id: m.id, from: 'family', senderId: m.authorId || '', senderName: (f && f.name) || '', senderRole: (f && f.rel) || '가족',
      targets: [], text: m.text || '', audioDataUrl: '', durMs: 0,
      photoDataUrl: (m.photo && m.photo.length <= PHOTO_MAX_CHARS) ? m.photo : '', photoW: m.photoW || 0, photoH: m.photoH || 0,
      createdAt: m.at, readBy: [], replyToId: lastElder ? lastElder.id : null
    };
  }
  function cloudDocToLocal(d, docId) {
    d = d || {};
    var l = { id: docId || String(d.id || '') || uid('msg'), from: d.from === 'family' ? 'family' : 'elder', text: String(d.text == null ? '' : d.text), at: Number(d.createdAt) || Date.now(), readBy: [] };
    if (l.from === 'elder') {
      l.targets = localTargetsFromCloud(d.targets);
      l.senderName = d.senderName || '어머니';
      l.audio = d.audioDataUrl ? String(d.audioDataUrl) : null;
      l.durMs = Number(d.durMs) || 0;
      l.readBy = localReadIdsFromCloud(d.readBy);
      l.rawTargets = Array.isArray(d.targets) ? d.targets.slice() : [];
      l.rawReadBy = Array.isArray(d.readBy) ? d.readBy.slice() : [];
    } else {
      l.authorId = familyIdFromSender(d.senderRole, d.senderName) || (d.senderId && getFamily(d.senderId) ? d.senderId : null);
      l.senderRole = d.senderRole || '';
      l.senderName = d.senderName || '';
      l.replyToId = d.replyToId || null;
      l.photo = d.photoDataUrl ? String(d.photoDataUrl) : null;
      l.photoW = Number(d.photoW) || 0;
      l.photoH = Number(d.photoH) || 0;
    }
    return l;
  }
  function cloudDisconnect() {
    cloud.seq += 1;
    if (cloud.unsub) { try { cloud.unsub(); } catch (e) {} cloud.unsub = null; }
    if (cloud.membersUnsub) { try { cloud.membersUnsub(); } catch (e) {} cloud.membersUnsub = null; }
    if (cloud.statusUnsub) { try { cloud.statusUnsub(); } catch (e) {} cloud.statusUnsub = null; }
    if (cloud.remUnsub) { try { cloud.remUnsub(); } catch (e) {} cloud.remUnsub = null; }
    if (cloud.profileUnsub) { try { cloud.profileUnsub(); } catch (e) {} cloud.profileUnsub = null; }
  }
  function cloudConnect() {
    cloudDisconnect();
    cloud.roomId = currentRoomId();
    cloud.ready = false; cloud.known = {}; cloud.pending = {}; cloud.error = '';
    cloud.members = null; cloud.membersReady = false;
    cloud.statusReady = false; cloud.remReady = false; cloud.profileReady = false;
    if (!cloudAvailable()) { setCloudStatus('local'); return; }
    try {
      if (!cloud.app) {
        cloud.app = (window.firebase.apps && window.firebase.apps.length) ? window.firebase.app() : window.firebase.initializeApp(cloudConfig().firebaseConfig);
      }
      if (!cloud.db) cloud.db = window.firebase.firestore(cloud.app);
    } catch (e) { cloud.error = String((e && e.message) || e); setCloudStatus('local'); return; }
    setCloudStatus('connecting');
    var seq = ++cloud.seq;
    var room = cloud.roomId;
    try {
      var q = cloud.db.collection('families').doc(room).collection('messages').orderBy('createdAt', 'asc').limit(300);
      cloud.unsub = q.onSnapshot(function (snap) {
        if (seq !== cloud.seq) return;
        cloudHandleSnapshot(snap, room);
      }, function (err) {
        if (seq !== cloud.seq) return;
        cloud.error = String((err && (err.code || err.message)) || err);
        cloud.ready = false;
        setCloudStatus('local');
      });
      /* v0.1.4: 가족 구성원 실시간 구독 — 가족 앱 '내 정보 · 가족 등록'과 어르신 테이블 '누구에게' 목록을 연결 */
      cloud.membersUnsub = cloud.db.collection('families').doc(room).collection('members').onSnapshot(function (snap) {
        if (seq !== cloud.seq) return;
        cloudHandleMembers(snap, room);
      }, function (err) {
        if (seq !== cloud.seq) return;
        cloud.membersReady = false;
      });
      /* v0.1.5: 홈 ‘오늘의 하루’ 타임라인 · 알림·일정 · 부모님/방해금지 설정 실시간 구독 */
      cloud.statusUnsub = cloud.db.collection('families').doc(room).collection('status').doc('today').onSnapshot(function (snap) {
        if (seq !== cloud.seq) return;
        cloudHandleStatus(snap, room);
      }, function () { if (seq === cloud.seq) cloud.statusReady = false; });
      cloud.remUnsub = cloud.db.collection('families').doc(room).collection('reminders').onSnapshot(function (snap) {
        if (seq !== cloud.seq) return;
        cloudHandleReminders(snap, room);
      }, function () { if (seq === cloud.seq) cloud.remReady = false; });
      cloud.profileUnsub = cloud.db.collection('families').doc(room).collection('settings').doc('profile').onSnapshot(function (snap) {
        if (seq !== cloud.seq) return;
        cloudHandleProfile(snap, room);
      }, function () { if (seq === cloud.seq) cloud.profileReady = false; });
    } catch (e) { cloud.error = String((e && e.message) || e); setCloudStatus('local'); }
  }
  function cloudHandleSnapshot(snap, room) {
    if (room !== cloud.roomId) return;
    var first = !cloud.ready;
    var docs = snap.docs.map(function (ds) { return cloudDocToLocal(ds.data(), ds.id); });
    var present = {};
    docs.forEach(function (d) { present[d.id] = true; });
    Object.keys(cloud.pending).forEach(function (id) {
      if (present[id]) delete cloud.pending[id];
      else docs.push(cloud.pending[id]);
    });
    docs.sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
    if (first) {
      // 앱 최초 로드: 방에 있던 기존 메시지는 조용히 채워 넣고 알림을 울리지 않음
      cloud.ready = true;
      docs.forEach(function (d) { cloud.known[d.id] = true; });
      data.messages = docs;
      persist();
      setCloudStatus('online');
      renderAll();
      if (state.elderStep === 'sent') renderSent();
      return;
    }
    var newElder = [], newReplies = 0;
    docs.forEach(function (d) {
      if (cloud.known[d.id]) return;
      cloud.known[d.id] = true;
      if (d.from === 'elder') newElder.push(d);
      else newReplies += 1;
    });
    data.messages = docs;
    persist();
    setCloudStatus('online');
    renderAll();
    if (state.elderStep === 'sent') renderSent();
    newElder.forEach(function (m) { onNewElderArrived(m); });
    if (newReplies > 0) onNewReplyArrived();
  }

  /* ==========================================================================
     가족 구성원 (families/{roomId}/members) — v0.1.4
       · 가족 앱 '내 정보 · 가족 등록' / '가족 편집' 이 여기에 실시간으로 저장됨
       · 어르신 테이블 '2단계 · 누구에게' 목록이 이 구독으로 즉시 갱신됨
       · 클라우드 members 가 비어 있을 때만 기본 시드(딸/아들/며느리)를 보여 줌
     ========================================================================== */
  function cloudMemberToLocal(d, docId) {
    d = d || {};
    return {
      id: docId || String(d.id || '') || uid('mem'),
      rel: String(d.rel || d.role || ''), name: String(d.name || ''), phone: String(d.phone || ''),
      registered: true, order: Number(d.order) || 0, at: Number(d.createdAt) || 0
    };
  }
  function cloudMemberDoc(f, order) {
    return {
      id: f.id, rel: f.rel || '', name: f.name || '', phone: f.phone || '', active: true,
      order: order, createdAt: f.at || Date.now(), updatedAt: Date.now()
    };
  }
  function cloudHandleMembers(snap, room) {
    if (room !== cloud.roomId) return;
    var list = snap.docs.map(function (ds) { return cloudMemberToLocal(ds.data(), ds.id); });
    list.sort(function (a, b) { return (a.order - b.order) || ((a.at || 0) - (b.at || 0)) || String(a.id).localeCompare(String(b.id)); });
    cloud.members = list;
    cloud.membersReady = true;
    applyCloudMembers(list);
  }
  function applyCloudMembers(list) {
    if (!data) return;
    data.settings = data.settings || {};
    if (list.length) {
      data.families = list.map(function (m) { return { id: m.id, rel: m.rel, name: m.name, phone: m.phone, registered: true, order: m.order, at: m.at }; });
    } else {
      var cur = data.families || [];
      var onlySeeds = !cur.length || cur.every(function (f) { return isSeedFamilyId(f.id) && !f.registered; });
      if (onlySeeds) data.families = seedFamilies();
    }
    if (data.settings.myMemberId && !getFamily(data.settings.myMemberId)) data.settings.myMemberId = '';
    if (!data.settings.viewerId || !getFamily(data.settings.viewerId)) {
      data.settings.viewerId = data.settings.myMemberId || (data.families[0] && data.families[0].id) || '';
    }
    recomputeFamilyRefs();
    persist();
    renderAll();
    if (state.elderStep === 'select') renderSelect();
    updateProfileBanner();
    var pm = $('#profileModal');
    if (pm && !pm.hidden) renderProfileMembers();
    if (cloud.status === 'online' && data.settings.pendingProfile && data.settings.myMemberId) syncMyProfileToCloud();
  }
  /* 가족 목록이 바뀌면(실시간 members 반영) 이미 받은 메시지의 수신 대상·읽음·답장 작성자도
     같은 기준으로 다시 맞춤 — 메시지가 가족 목록보다 먼저 도착해도 필터에서 빠지지 않게 */
  function recomputeFamilyRefs() {
    (data.messages || []).forEach(function (m) {
      if (m.from === 'elder') {
        if (Array.isArray(m.rawTargets)) m.targets = localTargetsFromCloud(m.rawTargets);
        if (Array.isArray(m.rawReadBy)) {
          var rr = localReadIdsFromCloud(m.rawReadBy);
          (m.readBy || []).forEach(function (id) { if (getFamily(id) && rr.indexOf(id) < 0) rr.push(id); });
          m.readBy = rr;
        }
      } else if (m.senderRole || m.senderName || m.senderId) {
        var aid = familyIdFromSender(m.senderRole, m.senderName) || (m.senderId && getFamily(m.senderId) ? m.senderId : null);
        if (aid) m.authorId = aid;
      }
    });
  }
  function pushMemberToCloud(f, order) {
    if (cloud.status !== 'online' || !cloud.db || !cloud.roomId) return Promise.resolve({ ok: false, offline: true, reason: '가족방에 연결되어 있지 않아요' });
    try {
      var ref = cloud.db.collection('families').doc(cloud.roomId).collection('members').doc(f.id);
      var ord = (order == null) ? Math.max(0, data.families.indexOf(f)) : order;
      return ref.set(cloudMemberDoc(f, ord)).then(function () { return { ok: true }; },
        function (e) { cloud.error = String((e && e.message) || e); return { ok: false, reason: friendlyCloudError(e) }; });
    } catch (e) { cloud.error = String((e && e.message) || e); return Promise.resolve({ ok: false, reason: friendlyCloudError(e) }); }
  }
  function deleteMemberFromCloud(id) {
    if (cloud.status !== 'online' || !cloud.db || !cloud.roomId) return Promise.resolve({ ok: false, offline: true });
    try {
      return cloud.db.collection('families').doc(cloud.roomId).collection('members').doc(id).delete()
        .then(function () { return { ok: true }; }, function (e) { return { ok: false, reason: friendlyCloudError(e) }; });
    } catch (e) { return Promise.resolve({ ok: false, reason: friendlyCloudError(e) }); }
  }
  function friendlyCloudError(e) {
    var c = String((e && (e.code || e.message)) || e || '');
    if (/permission-denied|PERMISSION_DENIED|insufficient/i.test(c)) return '가족방 권한이 없어요';
    if (/unavailable|offline|network|Failed to get document|timeout/i.test(c)) return '인터넷 연결을 확인해 주세요';
    if (/invalid-argument|INVALID_ARGUMENT/i.test(c)) return '보낼 내용 형식에 문제가 있어요';
    if (/resource-exhausted|RESOURCE_EXHAUSTED/i.test(c)) return '오늘 보낼 수 있는 양을 넘었어요';
    if (/deadline-exceeded/i.test(c)) return '응답이 늦어 실패했어요';
    return c ? c.slice(0, 80) : '알 수 없는 오류';
  }

  /* ==========================================================================
     v0.1.5 — 홈(안심 상태·오늘의 하루) · 알림·일정 · 부모님 설정 · 사진
       · status/today      families/{roomId}/status/today  { date, morning, exercise, meds, brain, family, lastActivity, updatedAt }
       · reminders/{id}    families/{roomId}/reminders/{id} { id, time, title, category, repeat, date, memo, active, doneDate, createdAt }
       · settings/profile  families/{roomId}/settings/profile { parentRole, parentPhone, dndEnabled, dndStart, dndEnd, updatedAt }
     ========================================================================== */
  function pad2(n) { return String(n).padStart(2, '0'); }
  function todayStr(ts) {
    var d = new Date(ts == null ? Date.now() : ts);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function fmtRel(ts) {
    var diff = Date.now() - (ts || 0);
    if (diff < 60000) return '방금 전';
    var m = Math.floor(diff / 60000); if (m < 60) return m + '분 전';
    var h = Math.floor(m / 60); if (h < 24) return h + '시간 전';
    var d = Math.floor(h / 24); return d + '일 전';
  }
  function parentRole() { return (data && data.settings && data.settings.parentRole) || '어머니'; }
  function emptyStatusItems() { return { morning: 0, exercise: 0, meds: 0, brain: 0, family: 0 }; }
  function ensureTodayStatus() {
    var t = todayStr();
    if (!data.status || data.status.date !== t) data.status = { date: t, items: emptyStatusItems(), lastActivity: 0 };
    if (!data.status.items) data.status.items = emptyStatusItems();
    STATUS_SLOTS.forEach(function (sl) { if (!data.status.items[sl.key]) data.status.items[sl.key] = 0; });
    return data.status;
  }
  function slotLabel(key) { for (var i = 0; i < STATUS_SLOTS.length; i++) if (STATUS_SLOTS[i].key === key) return STATUS_SLOTS[i].label; return key; }
  function cloudHandleStatus(snap, room) {
    if (room !== cloud.roomId) return;
    cloud.statusReady = true;
    var d = (snap && snap.exists) ? snap.data() : null;
    if (!d || d.date !== todayStr()) return; /* 오늘 것이 아니면 로컬 기본값 유지 — 다음 토글 때 오늘 날짜로 새로 씀 */
    data.status = {
      date: d.date,
      items: {
        morning: Number(d.morning) || 0, exercise: Number(d.exercise) || 0, meds: Number(d.meds) || 0,
        brain: Number(d.brain) || 0, family: Number(d.family) || 0
      },
      lastActivity: Number(d.lastActivity) || 0
    };
    persist();
    renderAll();
  }
  function cloudWriteStatus() {
    var s = ensureTodayStatus();
    var doc = {
      date: s.date, morning: s.items.morning || 0, exercise: s.items.exercise || 0, meds: s.items.meds || 0,
      brain: s.items.brain || 0, family: s.items.family || 0, lastActivity: s.lastActivity || 0,
      updatedAt: Date.now(), updatedBy: (getViewer() && getViewer().id) || ''
    };
    if (cloud.status !== 'online' || !cloud.db) return Promise.resolve({ ok: false, offline: true });
    try {
      return cloud.db.collection('families').doc(cloud.roomId).collection('status').doc('today').set(doc)
        .then(function () { return { ok: true }; }, function (e) { return { ok: false, reason: friendlyCloudError(e) }; });
    } catch (e) { return Promise.resolve({ ok: false, reason: friendlyCloudError(e) }); }
  }
  function toggleSlot(key, silent) {
    var s = ensureTodayStatus();
    var now = Date.now();
    if (s.items[key]) s.items[key] = 0;
    else { s.items[key] = now; s.lastActivity = now; }
    persist();
    renderAll();
    broadcast({ table: true });
    cloudWriteStatus();
    if (!silent) toast(s.items[key] ? (slotLabel(key) + ' 완료로 표시했어요') : (slotLabel(key) + ' 완료를 풀었어요'));
  }

  function cloudRemDoc(r) {
    return {
      id: r.id, title: r.title || '', time: r.time || '08:00', category: r.category || '복약',
      repeat: r.repeat === 'once' ? 'once' : 'daily', date: r.repeat === 'once' ? (r.date || '') : '',
      memo: r.memo || '', active: r.active !== false, doneDate: r.doneDate || '',
      createdAt: r.createdAt || Date.now(), updatedAt: Date.now()
    };
  }
  function cloudHandleReminders(snap, room) {
    if (room !== cloud.roomId) return;
    cloud.remReady = true;
    var list = snap.docs.map(function (ds) {
      var d = ds.data() || {};
      return {
        id: ds.id, title: String(d.title || ''), time: String(d.time || '08:00'), category: String(d.category || '복약'),
        repeat: d.repeat === 'once' ? 'once' : 'daily', date: String(d.date || ''), memo: String(d.memo || ''),
        active: d.active !== false, doneDate: String(d.doneDate || ''), createdAt: Number(d.createdAt) || 0
      };
    }).filter(function (r) { return !!r.title; });
    data.reminders = list;
    persist();
    renderAll();
  }
  function cloudWriteReminder(r) {
    if (cloud.status !== 'online' || !cloud.db) return Promise.resolve({ ok: false, offline: true });
    try {
      return cloud.db.collection('families').doc(cloud.roomId).collection('reminders').doc(r.id).set(cloudRemDoc(r))
        .then(function () { return { ok: true }; }, function (e) { return { ok: false, reason: friendlyCloudError(e) }; });
    } catch (e) { return Promise.resolve({ ok: false, reason: friendlyCloudError(e) }); }
  }
  function cloudDeleteReminder(id) {
    if (cloud.status !== 'online' || !cloud.db) return Promise.resolve({ ok: false, offline: true });
    try {
      return cloud.db.collection('families').doc(cloud.roomId).collection('reminders').doc(id).delete()
        .then(function () { return { ok: true }; }, function (e) { return { ok: false, reason: friendlyCloudError(e) }; });
    } catch (e) { return Promise.resolve({ ok: false, reason: friendlyCloudError(e) }); }
  }
  function todayReminders() {
    var t = todayStr();
    return (data.reminders || []).filter(function (r) {
      if (r.active === false) return false;
      if (r.repeat === 'once') return !r.date || r.date === t;
      return true;
    }).slice().sort(function (a, b) { return String(a.time || '').localeCompare(String(b.time || '')); });
  }
  function remIcon(cat) { for (var i = 0; i < REM_CATS.length; i++) if (REM_CATS[i].key === cat) return REM_CATS[i].icon; return 'i-bell'; }
  function findReminder(id) { var list = data.reminders || []; for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function addPresetReminder(preset) {
    if (!preset) return;
    var r = {
      id: uid('rem'), title: preset.title, time: preset.time, category: preset.category || '복약', repeat: 'daily', date: '',
      memo: preset.memo || '', active: true, doneDate: '', createdAt: Date.now()
    };
    (data.reminders = data.reminders || []).push(r);
    persist(); renderAll(); broadcast({ table: true });
    Promise.resolve(cloudWriteReminder(r)).then(function (res) {
      if (res && res.ok === false && !res.offline) toast('알림을 추가했어요 · 가족방에는 ' + (res.reason || '못했어요'));
      else toast('"' + r.title + '" 알림을 등록했어요');
    });
  }
  function toggleReminderDone(id, fromElder) {
    var r = findReminder(id);
    if (!r) return;
    var t = todayStr();
    var nowDone = r.doneDate !== t;
    r.doneDate = nowDone ? t : '';
    if (nowDone) {
      if (r.category === '복약') {
        var s = ensureTodayStatus();
        if (!s.items.meds) s.items.meds = Date.now();
        s.lastActivity = Date.now();
        cloudWriteStatus();
      }
    }
    persist();
    cloudWriteReminder(r);
    renderAll();
    broadcast({ table: true });
    if (fromElder) { try { speakText(nowDone ? (r.title + ', 완료했어요') : '완료를 풀었어요', {}); } catch (e) {} }
    else toast(nowDone ? ('"' + r.title + '" 완료로 표시했어요') : ('"' + r.title + '" 완료를 풀었어요'));
  }
  function toggleReminderActive(id, on) {
    var r = findReminder(id);
    if (!r) return;
    r.active = !!on;
    persist(); renderAll(); broadcast({ table: true });
    cloudWriteReminder(r);
    toast(r.active ? '알림을 켰어요' : '알림을 잠시 껐어요');
  }
  function deleteReminderById(id) {
    var r = findReminder(id);
    if (!r) return;
    data.reminders = (data.reminders || []).filter(function (x) { return x.id !== id; });
    persist(); renderAll(); broadcast({ table: true });
    Promise.resolve(cloudDeleteReminder(id)).then(function (res) {
      if (res && res.ok === false && !res.offline) toast('지웠어요 · 가족방에는 ' + (res.reason || '못했어요'));
      else toast('알림을 지웠어요');
    });
  }
  function syncRemSegs() {
    if (!remDraft) return;
    $$('#reminderModal .rem-cat-btns button').forEach(function (b) { b.classList.toggle('on', b.dataset.cat === remDraft.category); });
    $$('#reminderModal .rem-rep-btns button').forEach(function (b) { b.classList.toggle('on', b.dataset.rep === remDraft.repeat); });
    var df = $('#remDateField'); if (df) df.hidden = remDraft.repeat !== 'once';
  }
  function openReminderModal(rem) {
    var modal = $('#reminderModal');
    if (!modal) return;
    remDraft = rem ? { id: rem.id, category: rem.category || '복약', repeat: rem.repeat === 'once' ? 'once' : 'daily' } : { id: '', category: '복약', repeat: 'daily' };
    $('#remModalTitle').textContent = rem ? '알림 수정' : '새 알림 추가';
    $('#remId').value = rem ? rem.id : '';
    $('#remTitleInput').value = rem ? rem.title : '';
    $('#remTime').value = rem ? (rem.time || '08:30') : '08:30';
    $('#remDate').value = rem ? (rem.date || todayStr()) : todayStr();
    $('#remMemo').value = rem ? (rem.memo || '') : '';
    $('#remMsg').hidden = true;
    syncRemSegs();
    modal.hidden = false;
    try { if (!rem) $('#remTitleInput').focus(); } catch (e) {}
  }
  function closeReminderModal() { var m = $('#reminderModal'); if (m) m.hidden = true; remDraft = null; }
  function saveReminderFromForm() {
    if (!remDraft) return;
    var title = ($('#remTitleInput').value || '').trim();
    var msgEl = $('#remMsg');
    if (!title) { msgEl.textContent = '제목을 적어 주세요'; msgEl.hidden = false; try { $('#remTitleInput').focus(); } catch (e) {} return; }
    var id = remDraft.id || uid('rem');
    var existing = remDraft.id ? findReminder(remDraft.id) : null;
    var r = {
      id: id, title: title.slice(0, 24), time: $('#remTime').value || '08:30',
      category: remDraft.category, repeat: remDraft.repeat,
      date: remDraft.repeat === 'once' ? ($('#remDate').value || todayStr()) : '',
      memo: ($('#remMemo').value || '').trim().slice(0, 30),
      active: existing ? existing.active !== false : true,
      doneDate: existing ? (existing.doneDate || '') : '', createdAt: existing ? existing.createdAt : Date.now()
    };
    data.reminders = data.reminders || [];
    if (existing) { for (var i = 0; i < data.reminders.length; i++) if (data.reminders[i].id === id) data.reminders[i] = r; }
    else data.reminders.push(r);
    persist();
    closeReminderModal();
    renderAll();
    broadcast({ table: true });
    Promise.resolve(cloudWriteReminder(r)).then(function (res) {
      if (res && res.ok === false && !res.offline) toast('저장했어요 · 가족방에는 ' + (res.reason || '못했어요'));
      else toast(existing ? '알림을 수정했어요' : '알림을 추가했어요');
    });
  }

  function cloudHandleProfile(snap, room) {
    if (room !== cloud.roomId) return;
    cloud.profileReady = true;
    var d = (snap && snap.exists) ? snap.data() : null;
    if (!d) return;
    data.settings = data.settings || {};
    data.settings.parentRole = String(d.parentRole || '어머니').slice(0, 8) || '어머니';
    data.settings.parentPhone = String(d.parentPhone || '').slice(0, 20);
    data.settings.dnd = { enabled: !!d.dndEnabled, start: String(d.dndStart || '22:00'), end: String(d.dndEnd || '07:00') };
    persist();
    renderAll();
  }
  function cloudWriteProfile() {
    var st = data.settings || {};
    var dnd = st.dnd || {};
    var doc = {
      parentRole: st.parentRole || '어머니', parentPhone: st.parentPhone || '',
      dndEnabled: !!dnd.enabled, dndStart: dnd.start || '22:00', dndEnd: dnd.end || '07:00',
      updatedAt: Date.now(), updatedBy: (getViewer() && getViewer().id) || ''
    };
    if (cloud.status !== 'online' || !cloud.db) return Promise.resolve({ ok: false, offline: true });
    try {
      return cloud.db.collection('families').doc(cloud.roomId).collection('settings').doc('profile').set(doc)
        .then(function () { return { ok: true }; }, function (e) { return { ok: false, reason: friendlyCloudError(e) }; });
    } catch (e) { return Promise.resolve({ ok: false, reason: friendlyCloudError(e) }); }
  }
  function saveParentSettings(silent) {
    var roleEl = $('#setParentRole'), phoneEl = $('#setParentPhone');
    var role = ((roleEl && roleEl.value) || '').trim().slice(0, 8) || '어머니';
    var phone = ((phoneEl && phoneEl.value) || '').trim().slice(0, 20);
    var dndOn = $('#setDndOn') ? !!$('#setDndOn').checked : false;
    var dndStart = ($('#setDndStart') && $('#setDndStart').value) || '22:00';
    var dndEnd = ($('#setDndEnd') && $('#setDndEnd').value) || '07:00';
    data.settings = data.settings || {};
    data.settings.parentRole = role;
    data.settings.parentPhone = phone;
    data.settings.dnd = { enabled: dndOn, start: dndStart, end: dndEnd };
    persist();
    renderAll();
    broadcast({ settings: true });
    return Promise.resolve(cloudWriteProfile()).then(function (res) {
      if (silent) return res;
      if (res && res.ok) toast('부모님 정보를 저장했어요');
      else if (res && res.offline) toast('이 기기에 저장했어요 · 가족방에 연결되면 함께 저장돼요');
      else toast('저장했어요 · 가족방에는 ' + ((res && res.reason) || '못했어요'));
      return res;
    });
  }
  function inDndNow() {
    var d = data && data.settings && data.settings.dnd;
    if (!d || !d.enabled) return false;
    var now = new Date();
    var cur = now.getHours() * 60 + now.getMinutes();
    var p1 = String(d.start || '22:00').split(':'), p2 = String(d.end || '07:00').split(':');
    var s = (parseInt(p1[0], 10) || 0) * 60 + (parseInt(p1[1], 10) || 0);
    var e = (parseInt(p2[0], 10) || 0) * 60 + (parseInt(p2[1], 10) || 0);
    if (s === e) return false;
    return s < e ? (cur >= s && cur < e) : (cur >= s || cur < e);
  }

  /* ---------------------------------------------------------- 사진 보내기(압축) */
  function fileToPhoto(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('no_file'));
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('read_failed')); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('decode_failed')); };
        img.onload = function () {
          try {
            var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
            if (!w || !h) return reject(new Error('empty_image'));
            var maxSide = 960;
            var scale = Math.min(1, maxSide / Math.max(w, h));
            var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
            var canvas = document.createElement('canvas');
            var ctx = canvas.getContext('2d');
            var quality = 0.74, dataUrl = '';
            for (var attempt = 0; attempt < 10; attempt++) {
              canvas.width = cw; canvas.height = ch;
              ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch);
              ctx.drawImage(img, 0, 0, cw, ch);
              dataUrl = canvas.toDataURL('image/jpeg', quality);
              if (dataUrl.length <= PHOTO_MAX_CHARS) break;
              if (quality > 0.5) quality = Math.max(0.5, quality - 0.08);
              if (attempt >= 2) { cw = Math.max(64, Math.round(cw * 0.8)); ch = Math.max(64, Math.round(ch * 0.8)); }
            }
            if (dataUrl.length > PHOTO_MAX_CHARS) return reject(new Error('too_big'));
            resolve({ dataUrl: dataUrl, w: cw, h: ch });
          } catch (e) { reject(e); }
        };
        img.src = String(fr.result || '');
      };
      fr.readAsDataURL(file);
    });
  }
  function sendPhotoFromFile(file) {
    if (!file) return;
    var viewer = getViewer();
    if (!viewer) return;
    toast('사진을 줄여서 보내는 중…');
    fileToPhoto(file).then(function (ph) {
      var m = {
        id: uid('msg'), from: 'family', authorId: viewer.id, text: '',
        photo: ph.dataUrl, photoW: ph.w, photoH: ph.h, at: Date.now()
      };
      data.messages.push(m);
      cloudWriteReply(m);
      persist();
      renderAll();
      broadcast({ reply: m.id });
      onNewReplyArrived();
      toast('사진을 보냈어요 · ' + Math.round(ph.dataUrl.length / 1024) + 'KB');
    }, function (err) {
      var code = (err && err.message) || '';
      toast('사진을 보내지 못했어요 · ' + (code === 'too_big' ? '사진이 너무 커요' : '사진을 읽지 못했어요'));
    });
  }

  /* ------------------------------------------------- 홈: 안심 상태 · 최근 안부 */
  function visibleMessagesFor(viewer) {
    if (!viewer) return [];
    return data.messages.filter(function (m) {
      if (m.from === 'elder') return (m.targets || []).indexOf(viewer.id) >= 0;
      return m.authorId === viewer.id;
    });
  }
  function filterMessagesByChip(list, viewer) {
    var f = state.msgFilter;
    if (f === 'voice') return list.filter(function (m) { return !!m.audio; });
    if (f === 'photo') return list.filter(function (m) { return !!m.photo; });
    if (f === 'unread') {
      /* 미확인 = 아직 내가 답장(확인)하지 않은 어르신 안부 — 마지막 내 답장 이후에 도착한 어르신 메시지 */
      var lastReplyAt = 0;
      (data.messages || []).forEach(function (x) { if (x.from === 'family' && x.authorId === viewer.id && x.at > lastReplyAt) lastReplyAt = x.at; });
      return list.filter(function (m) { return m.from === 'elder' && m.at > lastReplyAt; });
    }
    return list;
  }
  function computeSafety() {
    var now = Date.now();
    var s = ensureTodayStatus();
    var activity = [];
    STATUS_SLOTS.forEach(function (sl) { if (s.items[sl.key]) activity.push(s.items[sl.key]); });
    if (s.lastActivity) activity.push(s.lastActivity);
    var lastElder = null;
    for (var i = data.messages.length - 1; i >= 0; i--) { if (data.messages[i].from === 'elder') { lastElder = data.messages[i]; break; } }
    if (lastElder) activity.push(lastElder.at);
    var last = activity.length ? Math.max.apply(null, activity) : 0;
    var hours = last ? (now - last) / 3600000 : 999;
    var doneCount = STATUS_SLOTS.filter(function (sl) { return !!s.items[sl.key]; }).length;
    var hour = new Date(now).getHours();
    var level = 'calm';
    if (!last || hours >= 24) level = 'alert';
    else if (hours >= 8 || (doneCount === 0 && hour >= 14)) level = 'warn';
    return { level: level, last: last, doneCount: doneCount, lastElder: lastElder };
  }
  function stayInTouchText(lastElder) {
    if (!lastElder) return '오늘 첫 안부 전';
    if (todayStr(lastElder.at) === todayStr()) return '마지막 안부 ' + fmtRel(lastElder.at);
    var days = Math.floor((Date.now() - lastElder.at) / 86400000);
    return '마지막 안부 ' + (days <= 1 ? '어제' : (days + '일 전'));
  }
  function renderDayTimeline() {
    var box = $('#dayTimeline');
    if (!box) return;
    var s = ensureTodayStatus();
    var doneCount = 0;
    box.innerHTML = STATUS_SLOTS.map(function (sl) {
      var ts = s.items[sl.key];
      if (ts) doneCount++;
      return '<button type="button" class="dt-slot' + (ts ? ' done' : '') + '" data-slot="' + sl.key + '" aria-pressed="' + (ts ? 'true' : 'false') + '" aria-label="' + sl.label + ' ' + (ts ? '완료' : '미완료') + '">' +
        '<span class="dt-ic"><svg class="ic"><use href="#' + sl.icon + '"/></svg></span>' +
        '<span class="dt-label">' + sl.label + '</span>' +
        '<span class="dt-state">' + (ts ? fmtClockShort(ts) : '남음') + '</span></button>';
    }).join('');
    var pg = $('#dayProgress'); if (pg) pg.textContent = doneCount + ' / ' + STATUS_SLOTS.length + ' 완료';
  }
  var lastHomeRecentSig = '';
  function renderHomeRecent(viewer) {
    var box = $('#homeRecent');
    if (!box) return;
    var list = visibleMessagesFor(viewer).slice(-2).reverse();
    var sig = viewer.id + '~' + list.map(function (m) {
      return [m.id, m.at, m.text || '', m.photo ? m.photo.length : 0, m.audio ? m.audio.length : 0, m.authorId || '', (m.readBy || []).join(',')].join('|');
    }).join('~');
    if (sig === lastHomeRecentSig) return;
    lastHomeRecentSig = sig;
    if (!list.length) { box.innerHTML = '<div class="rc-empty">아직 도착한 안부가 없어요.</div>'; return; }
    box.innerHTML = list.map(function (m) {
      var isElder = m.from === 'elder';
      var tag, cls;
      if (isElder) { tag = parentRole(); cls = 'elder'; }
      else { var f = m.authorId ? getFamily(m.authorId) : null; tag = f ? (f.rel || f.name) : (m.senderRole || '가족'); cls = 'fam'; }
      var kind = isElder ? (m.audio ? '음성' : '') : (m.photo ? '사진' : '');
      var parts = '';
      if (m.audio && isElder) {
        var total = fmtDur(m.durMs);
        parts += '<div class="sa-box">' +
          '<button type="button" class="sa-play" aria-label="녹음 재생"><svg class="ic"><use href="#i-play"/></svg></button>' +
          '<div class="sa-main"><div class="sa-top"><span class="sel-audio-label"><svg class="ic"><use href="#i-mic"/></svg>어머니 목소리 · ' + esc(total) + '</span>' +
          '<span class="sa-time"><span class="sa-cur">00:00</span> / <span class="sa-dur">' + esc(total) + '</span></span></div>' +
          '<div class="sa-bar" role="slider" aria-label="재생 위치" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i class="sa-fill"></i></div></div>' +
          '<audio preload="metadata" src="' + esc(m.audio) + '"></audio></div>';
      }
      if (m.photo) parts += '<img class="rc-photo" src="' + esc(m.photo) + '" alt="보낸 사진">';
      if (m.text) parts += '<div class="rc-text">' + esc(m.text) + '</div>';
      else if (m.photo) parts += '<div class="rc-text">사진을 보냈어요</div>';
      if (!parts) parts = '<div class="rc-text">새 안부</div>';
      return '<div class="rc-item" data-msg-id="' + esc(m.id) + '">' +
        '<div class="rc-head"><span class="rc-tag ' + cls + '">' + esc(tag) + '</span><span>' + fmtTime(m.at) + '</span>' +
        '<span class="rc-time">' + esc(kind) + '</span></div><div class="rc-body">' + parts + '</div></div>';
    }).join('');
  }
  function renderHome() {
    if (!data) return;
    var viewer = getViewer();
    var role = parentRole();
    var greet = $('#homeGreet');
    if (greet) greet.textContent = viewer ? ('안녕하세요, ' + famLabel(viewer) + '님') : '안녕하세요';
    var nd = $('#homeDate'); if (nd) nd.textContent = fmtDateLong(new Date());
    var hr = $('#hParentRole'); if (hr) hr.textContent = role;

    var sf = computeSafety();
    var card = $('#safetyCard');
    if (card) card.dataset.level = sf.level;
    var av = $('#safetyAvatar'); if (av) av.textContent = role;
    var badgeTxt = sf.level === 'calm' ? '편안히 계세요' : (sf.level === 'warn' ? '주의' : '안부 확인 필요');
    var st = $('#safetyBadgeText'); if (st) st.textContent = badgeTxt;
    var title = $('#safetyTitle');
    if (title) {
      title.textContent = sf.level === 'calm'
        ? (role + josa(role, '은', '는') + ' 편안히 계세요')
        : (sf.level === 'warn' ? (role + ' 안부를 한번 챙겨 보세요') : (role + ' 안부 확인이 필요해요'));
    }
    var sub = $('#safetySub');
    if (sub) sub.textContent = '마지막 활동 · ' + (sf.last ? (fmtRel(sf.last) + ' (' + fmtTime(sf.last) + ')') : '기록 없음');
    var sti = $('#stayInTouch'); if (sti) sti.textContent = stayInTouchText(sf.lastElder);

    renderDayTimeline();
    renderHomeRecent(viewer);
  }
  function renderReminders() {
    var box = $('#reminderList');
    if (!box) return;
    var t = todayStr();
    var list = (data.reminders || []).slice().sort(function (a, b) {
      if ((a.repeat === 'once') !== (b.repeat === 'once')) return a.repeat === 'once' ? -1 : 1;
      return String(a.time || '').localeCompare(String(b.time || ''));
    });
    var presets = $('#remPresets');
    if (presets) presets.hidden = !!list.length;
    var todays = todayReminders();
    var doneToday = todays.filter(function (r) { return r.doneDate === t; }).length;
    var sum = $('#remSummary');
    if (sum) sum.textContent = todays.length ? ('오늘 ' + doneToday + ' / ' + todays.length + ' 완료') : '어르신 화면에 함께 보여요';
    if (!list.length) {
      box.innerHTML = '<div class="p-card rem-empty-card"><div class="rem-empty">등록된 알림이 없어요.<br>아래 추천 알림을 눌러 바로 등록해 보세요.</div></div>';
      return;
    }
    box.innerHTML = list.map(function (r) {
      var isDone = r.doneDate === t;
      var isOff = r.active === false;
      var cat = r.category || '복약';
      var sub = [cat, (r.repeat === 'once' && r.date) ? fmtHospDate(r.date) : '', (r.memo || '')].filter(Boolean).join(' · ');
      return '<div class="rem-item' + (isOff ? ' off' : '') + (isDone ? ' done' : '') + '" data-rem-id="' + esc(r.id) + '">' +
        '<div class="rem-row">' +
          '<span class="rem-ic cat-' + esc(cat) + '"><svg class="ic"><use href="#' + remIcon(cat) + '"/></svg></span>' +
          '<div class="rem-main">' +
            '<div class="rem-top"><strong class="rem-time">' + esc(r.time) + '</strong><strong class="rem-title">' + esc(r.title) + '</strong><em class="rem-rep">' + (r.repeat === 'once' ? '1회' : '매일') + '</em></div>' +
            '<span class="rem-sub">' + esc(sub) + '</span>' +
          '</div>' +
          '<button type="button" class="rem-done' + (isDone ? ' on' : '') + '" data-rem-done="' + esc(r.id) + '" aria-pressed="' + (isDone ? 'true' : 'false') + '">' + (isDone ? '✓ 완료' : '완료') + '</button>' +
        '</div>' +
        '<div class="rem-actions">' +
          '<label class="sw" aria-label="알림 켜기/끄기"><input type="checkbox" data-rem-active="' + esc(r.id) + '"' + (isOff ? '' : ' checked') + '><i></i></label>' +
          '<span class="rem-onlabel">' + (isOff ? '꺼짐' : '켜짐') + '</span>' +
          '<button type="button" class="rem-mini-btn del" data-rem-del="' + esc(r.id) + '">삭제</button>' +
          '<button type="button" class="rem-mini-btn" data-rem-edit="' + esc(r.id) + '">수정</button>' +
        '</div></div>';
    }).join('');
  }
  function renderSettings() {
    if (!data) return;
    var viewer = getViewer();
    var me = getMyMember();
    var myAv = $('#setMyAv');
    if (myAv) { var avTxt = (me ? me.rel : (viewer && viewer.rel)) || '보호자'; myAv.textContent = avTxt; myAv.classList.toggle('long', avTxt.length >= 3); }
    var mn = $('#setMyName'); if (mn) mn.textContent = me ? famLabel(me) : '내 정보 미등록';
    var ms = $('#setMySub'); if (ms) ms.textContent = me ? ((me.phone ? me.phone + ' · ' : '') + '이 기기에서 사용 중') : '이름·호칭을 등록해 주세요';
    var pr = $('#setParentRole'); if (pr && document.activeElement !== pr) pr.value = parentRole();
    var pp = $('#setParentPhone'); if (pp && document.activeElement !== pp) pp.value = (data.settings && data.settings.parentPhone) || '';
    var dnd = (data.settings && data.settings.dnd) || { enabled: false, start: '22:00', end: '07:00' };
    var dOn = $('#setDndOn'); if (dOn) dOn.checked = !!dnd.enabled;
    var dS = $('#setDndStart'); if (dS) dS.value = dnd.start || '22:00';
    var dE = $('#setDndEnd'); if (dE) dE.value = dnd.end || '07:00';
    var sr = $('#setRoomInput'); if (sr && document.activeElement !== sr) sr.value = currentRoomId();
    var fl = $('#setFamList');
    if (fl) {
      var myId = data.settings && data.settings.myMemberId;
      fl.innerHTML = data.families.length ? data.families.map(function (f) {
        return '<div class="set-fam-item">' +
          '<span class="pf-av' + avClass(f.rel) + '">' + esc(f.rel || '가족') + '</span>' +
          '<span class="set-fam-main"><strong>' + esc(famLabel(f)) + '</strong><small>' + (f.registered ? '가족방에 등록됨' : '기본 목록') + '</small></span>' +
          (f.id === myId ? '<em class="set-fam-me">나</em>' : '') + '</div>';
      }).join('') : '<div class="rem-empty">등록된 가족이 없어요</div>';
    }
    var hr = $('#hParentRole'); if (hr) hr.textContent = parentRole();
  }
  function renderElderExtras() {
    var t = todayStr();
    var list = todayReminders();
    var done = list.filter(function (r) { return r.doneDate === t; }).length;
    var dc = $('#eRemDoneCount'); if (dc) dc.textContent = done + ' / ' + list.length + ' 완료';
    var box = $('#eReminderList');
    if (box) {
      box.innerHTML = list.length ? list.map(function (r) {
        var isDone = r.doneDate === t;
        return '<div class="e-rem-item' + (isDone ? ' done' : '') + '" data-rem-id="' + esc(r.id) + '">' +
          '<span class="e-rem-time">' + hmToKorean(r.time) + '</span>' +
          '<span class="e-rem-title">' + esc(r.title) + '</span>' +
          '<button type="button" class="e-rem-done' + (isDone ? ' on' : '') + '" data-e-rem-done="' + esc(r.id) + '" aria-pressed="' + (isDone ? 'true' : 'false') + '">' + (isDone ? '완료됨' : '완료') + '</button>' +
          '</div>';
      }).join('') : '<div class="e-rem-empty">오늘 예정된 알림이 없어요</div>';
    }
    var card = $('#eFamilyPhotoCard');
    if (card) {
      var photoMsg = null;
      for (var i = data.messages.length - 1; i >= 0; i--) { var m = data.messages[i]; if (m.from === 'family' && m.photo) { photoMsg = m; break; } }
      if (photoMsg) {
        card.hidden = false;
        var img = $('#eFamilyPhoto'); if (img) img.src = photoMsg.photo;
        var when = $('#eFamilyPhotoWhen'); if (when) when.textContent = fmtTime(photoMsg.at);
        var cap = $('#eFamilyPhotoCaption'); if (cap) cap.textContent = photoMsg.text || '';
      } else card.hidden = true;
    }
  }

  /* 전송 결과를 Promise 로 돌려줌 — 성공/실패를 화면에 그대로 보여 주기 위해 */
  function cloudWriteElder(msg) {
    var tooBig = !!(msg.audio && msg.audio.length > CLOUD_AUDIO_MAX_CHARS);
    if (tooBig) toast('녹음이 커서 글자만 가족에게 보내요');
    cloud.pending[msg.id] = msg;
    cloud.known[msg.id] = true;
    if (cloud.status !== 'online' || !cloud.db) {
      if (!cloudAvailable()) return Promise.resolve({ ok: false, offline: true, reason: '로컬 모드(오프라인)예요' });
      return Promise.resolve({ ok: false, offline: true, reason: '가족방에 연결 중이에요' });
    }
    try {
      return cloud.db.collection('families').doc(cloud.roomId).collection('messages').doc(msg.id).set(cloudDocFromElder(msg))
        .then(function () { delete cloud.pending[msg.id]; return { ok: true }; },
          function (e) {
            cloud.error = String((e && e.message) || e);
            var reason = friendlyCloudError(e);
            return { ok: false, reason: reason };
          });
    } catch (e) {
      cloud.error = String((e && e.message) || e);
      return Promise.resolve({ ok: false, reason: friendlyCloudError(e) });
    }
  }
  function cloudWriteReply(m) {
    if (cloud.status !== 'online' || !cloud.db) return false;
    cloud.pending[m.id] = m;
    cloud.known[m.id] = true;
    try {
      cloud.db.collection('families').doc(cloud.roomId).collection('messages').doc(m.id).set(cloudDocFromReply(m))
        .catch(function (e) { cloud.error = String((e && e.message) || e); toast('답장을 가족방으로 보내지 못했어요 · ' + friendlyCloudError(e)); });
      return true;
    } catch (e) { cloud.error = String((e && e.message) || e); return false; }
  }
  function cloudPushReadBy(msg, viewerId) {
    if (cloud.status !== 'online' || !cloud.db) return;
    var f = getFamily(viewerId);
    if (!f) return;
    try {
      cloud.db.collection('families').doc(cloud.roomId).collection('messages').doc(msg.id)
        .update({ readBy: window.firebase.firestore.FieldValue.arrayUnion(f.id) })
        .catch(function () {});
    } catch (e) {}
  }
  function applyRoomFromInput(src) {
    var inp = (src && src.value != null) ? src : $('#roomInput');
    var v = sanitizeRoom(inp ? inp.value : '');
    if (!v) { toast('가족방 코드는 영문·숫자·-·_ 로 1~40자 입력해 주세요'); return; }
    var keep = currentRoomId();
    data.settings = data.settings || {};
    data.settings.roomId = v;
    persist();
    broadcast({ room: v });
    if (v !== keep && cloudAvailable() && cloud.status !== 'local') {
      data.messages = [];
      lastSentId = null;
      persist();
      renderAll();
    }
    toast('가족방 코드를 ' + v + '(으)로 바꿨어요');
    cloudConnect();
  }
  function fallbackCopyText(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function copyRoomCode() {
    var code = currentRoomId();
    var done = function () { toast('가족방 코드 ' + code + ' 복사했어요'); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(done, function () {
          if (fallbackCopyText(code)) done(); else toast('가족방 코드: ' + code);
        });
        return;
      }
    } catch (e) {}
    if (fallbackCopyText(code)) done(); else toast('가족방 코드: ' + code);
  }
  function cloudInit() {
    cloud.forcedOff = /[?&]cloud=0(&|$)/.test(location.search);
    try {
      var m = /[?&]room=([^&]+)/.exec(location.search);
      var rv = m ? sanitizeRoom(decodeURIComponent(m[1])) : '';
      if (rv) { data.settings = data.settings || {}; data.settings.roomId = rv; persist(); }
    } catch (e) {}
    cloud.roomId = currentRoomId();
    applyConnUi();
    cloudConnect();
  }

  /* ------------------------------------------------------------- 가족 조회 */
  function getFamily(id) {
    for (var i = 0; i < data.families.length; i++) if (data.families[i].id === id) return data.families[i];
    return null;
  }
  function famLabel(f) {
    if (!f) return '가족';
    var rel = f.rel || '가족', name = f.name || '';
    return name ? (rel + ' (' + name + ')') : rel;
  }
  function getViewer() {
    var id = data.settings && data.settings.viewerId;
    return getFamily(id) || data.families[0] || null;
  }
  function latestFamilyMessage() {
    for (var i = data.messages.length - 1; i >= 0; i--) if (data.messages[i].from === 'family') return data.messages[i];
    return null;
  }
  function findMsg(id) {
    for (var i = 0; i < data.messages.length; i++) if (data.messages[i].id === id) return data.messages[i];
    return null;
  }

  /* ==========================================================================
     어르신 화면 렌더
     ========================================================================== */
  function fillReplyCard(which) {
    var ids = which === 'sent'
      ? { av: 'eReplyAvSent', label: 'eReplyLabelSent', text: 'eReplyTextSent', btn: 'eReadBtnSent', card: 'eReplyCardSent' }
      : { av: 'eReplyAv', label: 'eReplyLabel', text: 'eReplyText', btn: 'eReadBtn', card: 'eReplyCard' };
    var av = $('#' + ids.av), label = $('#' + ids.label), text = $('#' + ids.text), btn = $('#' + ids.btn), card = $('#' + ids.card);
    if (!av || !label || !text || !btn) return;
    var msg = latestFamilyMessage();
    text.classList.remove('len-md', 'len-lg', 'len-xl', 'empty');
    if (msg) {
      var f = msg.authorId ? getFamily(msg.authorId) : null;
      var ff = f || { rel: msg.senderRole || '가족', name: msg.senderName || '' };
      av.textContent = ff.rel || '가족';
      av.classList.toggle('long', String(ff.rel || '').length >= 3);
      label.innerHTML = esc(famLabel(ff)) + '의 답장 <em>' + esc(fmtTime(msg.at)) + '</em>';
      var len = msg.text.length;
      if (len > 64) text.classList.add('len-xl');
      else if (len > 40) text.classList.add('len-lg');
      else if (len > 22) text.classList.add('len-md');
      text.textContent = msg.text || (msg.photo ? '가족이 사진을 보냈어요.' : '');
      btn.disabled = false;
      var sp = btn.querySelector('span');
      if (sp) sp.textContent = '읽어 주기';
    } else {
      av.textContent = '가족';
      label.innerHTML = '가족의 답장';
      text.classList.add('empty');
      text.textContent = which === 'sent' ? '답장이 오면 여기에 크게 보여 드려요.' : '아직 답장이 없어요. 답장이 오면 여기에 크게 보여 드려요.';
      btn.disabled = true;
    }
    card.classList.remove('reading');
    text.scrollTop = 0;
    var pw = $('#' + (which === 'sent' ? 'eReplyPhotoSentWrap' : 'eReplyPhotoWrap'));
    var pi = $('#' + (which === 'sent' ? 'eReplyPhotoSent' : 'eReplyPhoto'));
    if (pw && pi) {
      if (msg && msg.photo) { pw.hidden = false; pi.src = msg.photo; }
      else { pw.hidden = true; pi.removeAttribute('src'); }
    }
  }

  function avClass(rel) { return String(rel || '').length >= 3 ? ' long' : ''; }
  /* 2단계 미리보기·전송 완료의 커스텀 단일 오디오 플레이어 (.sa-box) */
  function resetBoxAudio(box) {
    if (!box) return;
    var cur = box.querySelector('.sa-cur'), fill = box.querySelector('.sa-fill'), bar = box.querySelector('.sa-bar'), icon = box.querySelector('.sa-play use');
    if (cur) cur.textContent = '00:00';
    if (fill) fill.style.width = '0%';
    if (bar) bar.setAttribute('aria-valuenow', '0');
    if (icon) icon.setAttribute('href', '#i-play');
  }
  function paintBoxAudio(box) {
    if (!box) return;
    var audio = box.querySelector('audio');
    if (!audio) return;
    var cur = box.querySelector('.sa-cur'), dur = box.querySelector('.sa-dur'), fill = box.querySelector('.sa-fill'), bar = box.querySelector('.sa-bar'), icon = box.querySelector('.sa-play use'), btn = box.querySelector('.sa-play');
    var d = audio.duration;
    if (icon) icon.setAttribute('href', audio.paused ? '#i-play' : '#i-pause');
    if (btn) btn.setAttribute('aria-label', audio.paused ? '녹음 재생' : '녹음 일시정지');
    if (isFinite(d) && d > 0) {
      if (dur) dur.textContent = fmtDur(d * 1000);
      if (cur) cur.textContent = fmtDur(Math.min(audio.currentTime || 0, d) * 1000);
      var pct = Math.max(0, Math.min(100, ((audio.currentTime || 0) / d) * 100));
      if (fill) fill.style.width = pct.toFixed(1) + '%';
      if (bar) bar.setAttribute('aria-valuenow', String(Math.round(pct)));
    } else if (cur) {
      cur.textContent = fmtDur((audio.currentTime || 0) * 1000);
    }
    if (audio.ended && cur) cur.textContent = '00:00';
  }
  function renderReplyCards() {
    fillReplyCard('home');
    fillReplyCard('sent');
  }

  function renderMini() {
    var list = todayReminders();
    var t = todayStr();
    var med = null, hosp = null;
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (!med && r.category === '복약' && r.doneDate !== t) med = r;
      if (!hosp && (r.category === '병원' || r.category === '일정')) hosp = r;
    }
    $('#eMiniMed').textContent = med ? med.title : '오늘 챙길 약이 없어요';
    $('#eMiniMedTime').textContent = med ? (hmToKorean(med.time) + (med.memo ? ' · ' + med.memo : '')) : '알림·일정에서 추가해 주세요';
    $('#eMiniHosp').textContent = hosp ? hosp.title : '예정된 일정이 없어요';
    $('#eMiniHospWhen').textContent = hosp ? (hmToKorean(hosp.time) + (hosp.memo ? ' · ' + hosp.memo : '')) : '알림·일정에서 추가해 주세요';
  }

  function renderElder() {
    renderReplyCards();
    renderMini();
    renderElderExtras();
    var ar = $('#autoReadToggle');
    if (ar) ar.checked = !!(data.settings && data.settings.autoRead);
    if (state.elderStep === 'select') renderSelect();
    if (state.elderStep === 'sent') renderSent();
  }

  /* ---------------------------------------------------------- 3단계 가족 선택 */
  function renderSelect() {
    $('#selPreviewText').textContent = pending.text || (pending.withAudio && pending.audio ? '녹음한 목소리' : '');
    var hasAudio = !!(pending.withAudio && pending.audio);
    $('#selAudioWrap').hidden = !hasAudio;
    if (hasAudio) {
      $('#selAudioLabel').textContent = '녹음 ' + fmtDur(pending.durMs);
      var a = $('#selPreviewAudio');
      if (a.getAttribute('src') !== pending.audio) {
        a.src = pending.audio;
        resetBoxAudio($('#selAudioWrap'));
      }
      var sd = $('#selAudioDur'); if (sd) sd.textContent = fmtDur(pending.durMs);
    }
    var ids = data.families.map(function (f) { return f.id; });
    state.selected = state.selected.filter(function (id) { return ids.indexOf(id) >= 0; });
    $('#familyList').innerHTML = data.families.map(function (f) {
      var on = state.selected.indexOf(f.id) >= 0;
      return '<button type="button" class="fam-item' + (on ? ' on' : '') + '" data-fam-id="' + esc(f.id) + '" role="checkbox" aria-checked="' + (on ? 'true' : 'false') + '" aria-label="' + esc(famLabel(f)) + '">' +
        '<span class="fam-check"><svg class="ic"><use href="#i-check"/></svg></span>' +
        '<span class="fam-av' + avClass(f.rel || '가족') + '">' + esc(f.rel || '가족') + '</span>' +
        '<span class="fam-name"><strong>' + esc(famLabel(f)) + '</strong><small>' + (on ? '선택됨' : '눌러서 선택') + '</small></span>' +
        '</button>';
    }).join('');
    var allOn = ids.length > 0 && ids.every(function (id) { return state.selected.indexOf(id) >= 0; });
    var allBtn = $('#selAllBtn');
    allBtn.classList.toggle('on', allOn);
    allBtn.setAttribute('aria-pressed', allOn ? 'true' : 'false');
    $('#selAllLabel').textContent = '모두에게';
    $('#selConfirmBtn').disabled = state.selected.length === 0;
  }

  /* ------------------------------------------------------------ 전송 완료 화면 */
  function readLabel(f) {
    if (!f) return '가족';
    if (f.registered) return (f.rel && f.name) ? (f.rel + '(' + f.name + ')') : (f.rel || f.name || '가족');
    return f.rel || f.name || '가족';
  }
  function renderSentRead(msg) {
    var targets = msg.targets || [];
    var readFams = [];
    targets.forEach(function (id) {
      if ((msg.readBy || []).indexOf(id) >= 0) {
        var f = getFamily(id);
        if (f) readFams.push(f);
      }
    });
    var box = $('#sentRead'), main = $('#sentReadMain');
    if (readFams.length) {
      box.classList.add('any');
      var lastF = readFams[readFams.length - 1];
      var rels = readFams.map(readLabel);
      var tail = rels[rels.length - 1];
      // v0.1.4 등록 가족(이름+호칭)은 "보호자(이성원)님이 확인했어요", 예전 문서는 "딸이 확인했어요"
      var suffix = lastF.registered ? '님이 확인했어요' : (josa(tail, '이', '가') + ' 확인했어요');
      main.textContent = rels.join(', ') + suffix;
    } else {
      box.classList.remove('any');
      main.textContent = '아직 확인 전이에요';
    }
    $('#sentReadChips').innerHTML = targets.map(function (id) {
      var f = getFamily(id);
      if (!f) return '';
      var ok = (msg.readBy || []).indexOf(id) >= 0;
      return '<span class="sr-chip' + (ok ? ' ok' : '') + '">' + esc(famLabel(f)) + (ok ? ' 확인했어요' : ' · 확인 전') + '</span>';
    }).join('');
  }

  function renderSent() {
    var msg = lastSentId ? findMsg(lastSentId) : null;
    if (!msg) return;
    var fams = (msg.targets || []).map(getFamily).filter(Boolean);
    var who = fams.map(famLabel).join(', ');
    $('#sentWho').textContent = (who ? who + '에게' : '가족에게') + ' 전해 드렸어요';
    $('#sentText').textContent = msg.text;
    var wrap = $('#sentAudioWrap');
    if (msg.audio) {
      wrap.hidden = false;
      $('#sentAudioLabel').textContent = '녹음 ' + fmtDur(msg.durMs);
      var a = $('#sentAudio');
      if (a.getAttribute('src') !== msg.audio) {
        a.src = msg.audio;
        resetBoxAudio(wrap);
      }
      var sd = $('#sentAudioDur'); if (sd) sd.textContent = fmtDur(msg.durMs);
    } else {
      wrap.hidden = true;
    }
    renderSentRead(msg);
  }

  /* ------------------------------------------------------------- 단계 전환 */
  function goStep(step) {
    if (step !== 'voice') cancelAutoListen();
    state.elderStep = step;
    $('#app').dataset.step = step;
    $$('.e-step').forEach(function (s) { s.classList.toggle('on', s.dataset.step === step); });
    if (step === 'home') hideReplyAlert();
    var active = $('.e-step.on');
    if (active) active.scrollTop = 0;
    if (step === 'voice') refreshVoicePanel();
    if (step === 'mode') renderMode();
  }

  /* ==========================================================================
     가족 앱 렌더
     ========================================================================== */
  function bubbleHtml(m) {
    if (m.from === 'elder') {
      var targets = m.targets || [];
      var viewer = getViewer();
      var isAll = viewer && data.families.length > 1 && data.families.every(function (f) { return targets.indexOf(f.id) >= 0; });
      var toHtml = '';
      if (isAll) toHtml = '<span class="msg-to all">모두에게</span>';
      else if (viewer) toHtml = '<span class="msg-to">' + esc(viewer.rel || '가족') + '에게</span>';
      var audioHtml = '';
      if (m.audio) {
        var total = fmtDur(m.durMs);
        audioHtml = '<div class="mb-audio">' +
          '<button type="button" class="mb-play" data-audio-play="' + esc(m.id) + '" aria-label="녹음 재생"><svg class="ic"><use href="#i-play"/></svg></button>' +
          '<div class="mb-audio-main">' +
            '<div class="mb-audio-top"><span class="mb-audio-label">어머니 목소리 · ' + esc(total) + '</span>' +
              '<span class="mb-audio-time"><span class="mb-cur">00:00</span> / <span class="mb-dur">' + esc(total) + '</span></span></div>' +
            '<div class="mb-audio-bar" data-audio-bar="' + esc(m.id) + '" role="slider" aria-label="재생 위치" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i class="mb-audio-fill"></i></div>' +
          '</div>' +
          '<audio preload="metadata" data-audio="' + esc(m.id) + '" src="' + esc(m.audio) + '"></audio></div>';
      }
      return '<div class="msg elder" data-id="' + esc(m.id) + '">' +
        '<div class="msg-meta"><span class="msg-av">어머니</span><span>' + fmtTime(m.at) + '</span>' + toHtml + '</div>' +
        '<div class="msg-bubble">' + (m.text ? '<div class="mb-text">' + esc(m.text) + '</div>' : '') + audioHtml + '</div></div>';
    }
    var fa = m.authorId ? getFamily(m.authorId) : null;
    var ff = fa || { rel: m.senderRole || '가족', name: m.senderName || '' };
    if (m.photo) {
      return '<div class="msg family" data-id="' + esc(m.id) + '">' +
        '<div class="msg-meta"><span>' + fmtTime(m.at) + '</span><span>' + esc(famLabel(ff)) + '</span><span class="msg-to">사진</span></div>' +
        '<div class="msg-bubble has-photo"><img class="msg-photo" src="' + esc(m.photo) + '" alt="보낸 사진">' + (m.text ? '<div class="mb-text">' + esc(m.text) + '</div>' : '') + '</div></div>';
    }
    return '<div class="msg family" data-id="' + esc(m.id) + '">' +
      '<div class="msg-meta"><span>' + fmtTime(m.at) + '</span><span>' + esc(famLabel(ff)) + '</span></div>' +
      '<div class="msg-bubble">' + esc(m.text) + '</div></div>';
  }

  var lastTimelineSig = '';
  function renderTimeline() {
    var viewer = getViewer();
    if (!viewer) return;
    var all = visibleMessagesFor(viewer);
    var list = filterMessagesByChip(all, viewer);
    var sig = state.msgFilter + '~' + viewer.id + '~' + list.map(function (m) {
      return [m.id, m.at, m.text || '', m.audio ? m.audio.length : 0, m.durMs || 0, m.photo ? m.photo.length : 0, (m.targets || []).join(','), (m.readBy || []).join(','), m.authorId || ''].join('|');
    }).join('~');
    var tl = $('#timeline');
    // 내용이 그대로면 DOM 을 다시 그리지 않음 — 읽음 처리·다른 탭 동기화 때 재생 중인 목소리가 끊어지지 않게
    if (sig !== lastTimelineSig) {
      lastTimelineSig = sig;
      if (!list.length) {
        var emptyMsg = state.msgFilter === 'voice' ? '음성 안부가 아직 없어요.'
          : state.msgFilter === 'photo' ? '보낸 사진이 아직 없어요.'
          : state.msgFilter === 'unread' ? '새로 확인할 안부가 없어요.'
          : '아직 도착한 안부가 없어요.<br>어르신이 말씀하시면 글이나 녹음이 여기로 바로 와요.';
        tl.innerHTML = '<div class="tl-empty">' + emptyMsg + '</div>';
      } else {
        tl.innerHTML = list.map(bubbleHtml).join('');
      }
    }
    scrollTimelineToBottom();
  }
  function syncFilterUi() {
    $$('#msgFilter button').forEach(function (b) {
      var on = b.dataset.filter === state.msgFilter;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  function renderViewerHeader() {
    var v = getViewer();
    if (!v) return;
    var av = $('#viewerAv');
    var relTxt = v.rel || v.name || '가족';
    av.textContent = relTxt;
    av.classList.toggle('long', relTxt.length >= 3);
    $('#viewerName').textContent = v.name || v.rel || '';
    var btn = $('#viewerBtn');
    if (btn) btn.setAttribute('aria-label', '내 정보 · 가족 등록 (' + readLabel(v) + ')');
    updateProfileBanner();
  }

  function updateProfileBanner() {
    var b = $('#profileBanner');
    if (!b || !data) return;
    var my = getMyMember();
    var show = !my;
    b.hidden = !show;
    if (show) {
      var t = $('#profileBannerTitle'), s = $('#profileBannerSub');
      if (t) t.textContent = '내 정보를 등록해 주세요';
      if (s) s.textContent = '이름·호칭을 넣으면 어머니 테이블 누구에게 목록에 내가 떠요';
    }
  }

  function renderBadges() {
    var n = state.unread;
    var bell = $('#bellBadge'), chat = $('#chatTabBadge');
    [bell, chat].forEach(function (el) {
      if (!el) return;
      if (n > 0) { el.hidden = false; el.textContent = n > 9 ? '9+' : String(n); }
      else { el.hidden = true; el.textContent = '0'; }
    });
  }

  function renderAll() {
    if (!data) return;
    renderElder();
    renderViewerHeader();
    renderTimeline();
    renderHome();
    renderReminders();
    renderSettings();
    renderBadges();
    updateProfileBanner();
    syncFilterUi();
  }

  /* --------------------------------------------------------- 시계·날짜 표시 */
  function updateClock() {
    var now = Date.now(), d = new Date(now);
    $('#eClockTime').textContent = fmtTime(now);
    $('#eClockDate').textContent = fmtDateLong(d);
    $('#pStatusTime').textContent = fmtClockShort(now);
    $('#heroDate').textContent = fmtDateLong(d);
    if (data) renderHome();
  }

  /* --------------------------------------------------------------- 토스트 */
  function toast(msg) {
    var el = $('#sToast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(sToastTimer);
    sToastTimer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }
  function pulse(el) {
    if (!el) return;
    el.classList.remove('pulse');
    void el.offsetWidth;
    el.classList.add('pulse');
  }

  /* ------------------------------------------------------------- TTS 읽어 주기 */
  var ttsTimer = null;
  function getNativeTts() {
    try {
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.FamilyTts) return window.Capacitor.Plugins.FamilyTts;
    } catch (e) {}
    return null;
  }
  function getNativeShell() {
    try {
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.FamilyShell) return window.Capacitor.Plugins.FamilyShell;
    } catch (e) {}
    return null;
  }
  function stopSpeakingAll() {
    clearTimeout(ttsTimer);
    ttsTimer = null;
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    var nt = getNativeTts();
    if (nt) { try { nt.stop(); } catch (e) {} }
    $$('.e-reply.reading').forEach(function (c) {
      c.classList.remove('reading');
      var sp = c.querySelector('.e-read-btn span');
      if (sp) sp.textContent = '읽어 주기';
    });
  }
  function speakText(text, opts) {
    opts = opts || {};
    if (!text) return;
    var finish = opts.onEnd || function () {};
    clearTimeout(ttsTimer);
    var done = false;
    function end() { if (done) return; done = true; clearTimeout(ttsTimer); finish(); }
    var safeMs = opts.safeMs || Math.min(15000, Math.max(2400, text.length * 170));
    ttsTimer = setTimeout(end, safeMs);
    var nt = getNativeTts();
    try {
      if (nt) {
        // 네이티브 FamilyTts 는 UtteranceProgressListener.onDone/onError 에서 resolve됨
        var np = nt.speak({ text: text, lang: 'ko-KR', rate: 0.92 });
        if (np && typeof np.then === 'function') np.then(end, end);
        else end();
      } else if (window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function') {
        window.speechSynthesis.cancel();
        var u = new window.SpeechSynthesisUtterance(text);
        u.lang = 'ko-KR';
        u.rate = 0.92;
        u.pitch = 1.0;
        var started = false;
        u.onstart = function () { started = true; };
        u.onend = end;
        u.onerror = function () { if (started) end(); };
        window.speechSynthesis.speak(u);
      }
    } catch (e) { /* 음성 미지원 환경은 타이머로만 표시 */ }
  }
  function announce(text) { speakText(text, {}); }

  function speakReply(msg) {
    if (!msg) return;
    var cards = [$('#eReplyCard'), $('#eReplyCardSent')];
    cards.forEach(function (c) {
      if (!c) return;
      c.classList.add('reading');
      var sp = c.querySelector('.e-read-btn span');
      if (sp) sp.textContent = '읽는 중…';
    });
    speakText(msg.text, {
      onEnd: function () {
        cards.forEach(function (c) {
          if (!c) return;
          c.classList.remove('reading');
          var sp = c.querySelector('.e-read-btn span');
          if (sp) sp.textContent = '읽어 주기';
        });
      }
    });
  }

  /* ------------------------------------------------------------- 인앱 푸시 */
  function showPushToast(msg) {
    var el = $('#pushToast');
    $('#pushToastText').textContent = '어머니: ' + (msg.text || (msg.audio ? '목소리 녹음' : '안부')) + (msg.audio ? ' · 녹음' : '');
    $('#pushToastTime').textContent = '지금';
    el.classList.add('show');
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { el.classList.remove('show'); }, 9000);
  }
  function hidePushToast() {
    clearTimeout(pushTimer);
    $('#pushToast').classList.remove('show');
  }
  /* Android APK 는 WebView 에 window.Notification 이 없어서 Capacitor 네이티브 플러그인 FamilyNotify 를 씁니다.
     (상단 알림바·헤드업 배너·소리/진동, Android 13+ POST_NOTIFICATIONS 런타임 권한)
     일반 웹 브라우저는 예전처럼 window.Notification 을 사용합니다. */
  function getNativeNotify() {
    try {
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.FamilyNotify) return window.Capacitor.Plugins.FamilyNotify;
    } catch (e) {}
    return null;
  }
  var notifyState = { native: null, state: 'prompt' }; // granted | denied | prompt | unsupported
  function nativeNotifyCall(fn, arg) {
    try {
      var p = fn ? (arg == null ? fn.call(notifyState.native) : fn.call(notifyState.native, arg)) : null;
      return (p && typeof p.then === 'function') ? p : Promise.resolve(p);
    } catch (e) { return Promise.reject(e); }
  }
  function applyNotifyState(st) {
    notifyState.state = st;
    var btn = $('#notifyBtn');
    if (!btn) return;
    var labelEl = btn.querySelector('span') || btn;
    var statusEl = $('#heroBarStatus');
    var sbtn = $('#setNotifyBtn'), slbl = $('#setNotifyLabel'), sstate = $('#setNotifyState');
    if (st === 'unsupported') {
      btn.disabled = true;
      btn.classList.remove('granted');
      labelEl.textContent = '이 환경은 휴대폰 알림 미지원';
      if (statusEl) statusEl.textContent = '알림 미지원';
      if (sstate) sstate.textContent = '미지원';
      if (slbl) slbl.textContent = '이 환경은 알림 미지원';
      return;
    }
    btn.disabled = false;
    btn.classList.toggle('granted', st === 'granted');
    if (sbtn) { sbtn.classList.toggle('granted', st === 'granted'); }
    if (st === 'granted') { labelEl.textContent = '휴대폰 알림 켜짐'; if (statusEl) statusEl.textContent = '알림 켜짐'; if (sstate) sstate.textContent = '켜짐'; if (slbl) slbl.textContent = '휴대폰 알림 켜짐'; }
    else if (st === 'denied') { labelEl.textContent = '설정에서 알림 허용 필요'; if (statusEl) statusEl.textContent = '알림 꺼짐'; if (sstate) sstate.textContent = '꺼짐'; if (slbl) slbl.textContent = '설정에서 알림 허용 필요'; }
    else { labelEl.textContent = '휴대폰 알림 받기'; if (statusEl) statusEl.textContent = '알림 받기'; if (sstate) sstate.textContent = '꺼짐'; if (slbl) slbl.textContent = '휴대폰 알림 받기'; }
  }
  function refreshNotifyState() {
    var native = getNativeNotify();
    if (native) {
      notifyState.native = native;
      return nativeNotifyCall(native.getPermissionState).then(function (res) {
        var st = (res && res.state) || (res && res.granted ? 'granted' : 'prompt');
        if (st !== 'granted' && st !== 'denied') st = 'prompt';
        applyNotifyState(st);
        return st;
      }).catch(function () { applyNotifyState('prompt'); return 'prompt'; });
    }
    if (!('Notification' in window)) { applyNotifyState('unsupported'); return Promise.resolve('unsupported'); }
    var p = Notification.permission;
    var st = p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'prompt';
    applyNotifyState(st);
    return Promise.resolve(st);
  }
  function updateNotifyBtn() { return refreshNotifyState(); }
  function nativeShowNotification(title, body, id) {
    var native = getNativeNotify();
    if (!native) return Promise.resolve({ shown: false });
    notifyState.native = native;
    return nativeNotifyCall(native.show, { title: title, body: body, id: String(id || '') })
      .catch(function () { return { shown: false }; });
  }
  function tryNativeNotification(msg) {
    if (inDndNow()) return; /* 방해 금지 시간에는 소리·알림을 조용히 (긴급/SOS는 별도 예외) */
    var body = msg.text ? (msg.text + (msg.audio ? ' (녹음 포함)' : '')) : (msg.photo ? '사진을 보냈어요' : (msg.audio ? '목소리 녹음을 보냈어요' : '새 안부가 도착했어요'));
    if (getNativeNotify()) {
      // APK: 실제 Android 상단 알림바·헤드업 배너 (소리/진동)
      nativeShowNotification('어머니의 새 안부', body, 'elder-' + msg.id);
      return;
    }
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('어머니의 새 안부', { body: body, icon: 'icons/icon-192.png', tag: 'elder-' + msg.id });
      }
    } catch (e) { /* 일부 브라우저·웹뷰는 페이지 밖 알림을 막음 */ }
  }
  function showTestNotification() {
    if (!getNativeNotify()) {
      /* 웹 브라우저: 권한이 있으면 알림 표시, 없으면 권한 요청(허용되면 바로 표시) */
      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification('어머니의 새 안부', { body: '테스트 알림이에요. 어머니가 안부를 보내면 이렇게 알려 드려요.', icon: 'icons/icon-192.png', tag: 'test-' + Date.now() });
          toast('테스트 알림을 보냈어요');
          return;
        } catch (e) {}
      }
      requestNotifyPermission();
      return;
    }
    nativeShowNotification('어머니의 새 안부', '테스트 알림이에요. 어머니가 안부를 보내면 이렇게 알려 드려요.', 'test-' + Date.now())
      .then(function (r) {
        if (r && r.shown) { toast('테스트 알림을 보냈어요'); return; }
        var st = (r && r.state) || 'prompt';
        applyNotifyState(st === 'granted' ? 'granted' : st === 'denied' ? 'denied' : 'prompt');
        if (st === 'denied') toast('설정에서 알림을 허용해 주세요');
      });
  }
  function requestNotifyPermission() {
    var native = getNativeNotify();
    if (native) {
      notifyState.native = native;
      if (notifyState.state === 'granted') { showTestNotification(); return; }
      if (notifyState.state === 'denied') {
        // 이미 거부됨 — 앱 알림 설정 화면을 열어 드림 (허용하고 돌아오면 자동 갱신)
        if (typeof native.openSettings === 'function') nativeNotifyCall(native.openSettings);
        else if (typeof native.requestPermission === 'function') {
          nativeNotifyCall(native.requestPermission).then(function (res) {
            var st = (res && res.state) || 'prompt';
            applyNotifyState(st === 'granted' ? 'granted' : st === 'denied' ? 'denied' : 'prompt');
            if (st === 'granted') showTestNotification();
          });
        }
        return;
      }
      // 권한 미요청 → Android 13+ POST_NOTIFICATIONS 시스템 권한 팝업
      nativeNotifyCall(native.requestPermission).then(function (res) {
        var st = (res && res.state) || 'prompt';
        if (st !== 'granted' && st !== 'denied') st = 'prompt';
        applyNotifyState(st);
        if (st === 'granted') showTestNotification();
        else if (st === 'denied') toast('설정에서 알림을 허용해 주세요');
      }).catch(function () { refreshNotifyState(); });
      return;
    }
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'default') { updateNotifyBtn(); return; }
    try {
      var res = Notification.requestPermission(function () {
        updateNotifyBtn();
        if (Notification.permission === 'granted') showTestNotification();
      });
      if (res && typeof res.then === 'function') res.then(function () { updateNotifyBtn(); if (Notification.permission === 'granted') showTestNotification(); }, updateNotifyBtn);
    } catch (e) { updateNotifyBtn(); }
  }

  /* ------------------------------------------------------------- 읽음 처리 */
  function familyVisible() {
    var v = state.view;
    if (state.native) return v !== 'elder';
    return v === 'family' || (v === 'both' && !isMobile());
  }
  function scheduleMarkRead(delay) {
    clearTimeout(readTimer);
    readTimer = setTimeout(markReadForViewer, delay == null ? 1200 : delay);
  }
  function markReadForViewer() {
    if (!familyVisible() || state.tab !== 'chat') return;
    var viewer = getViewer();
    if (!viewer) return;
    var changed = false;
    data.messages.forEach(function (m) {
      if (m.from !== 'elder') return;
      if ((m.targets || []).indexOf(viewer.id) < 0) return;
      m.readBy = m.readBy || [];
      if (m.readBy.indexOf(viewer.id) < 0) {
        m.readBy.push(viewer.id);
        changed = true;
        cloudPushReadBy(m, viewer.id);
      }
    });
    if (changed) {
      persist();
      renderAll();
      broadcast({ read: viewer.id });
    }
  }

  /* ------------------------------------------------------ 새 안부·답장 도착 */
  function onNewElderArrived(msg) {
    showPushToast(msg);
    tryNativeNotification(msg);
    var viewer = getViewer();
    var isForViewer = !!(viewer && (msg.targets || []).indexOf(viewer.id) >= 0);
    var visibleNow = familyVisible() && state.tab === 'chat' && isForViewer;
    if (visibleNow) {
      scrollTimelineToBottom();
      scheduleMarkRead(1600);
    } else {
      state.unread += 1;
      renderBadges();
    }
  }

  var replyAlertMsgId = null;
  function familySenderLabel(msg) {
    var f = msg.authorId ? getFamily(msg.authorId) : null;
    if (f) return famLabel(f);
    var rel = msg.senderRole || '', name = msg.senderName || '';
    if (!rel && !name) return '가족';
    return name ? (rel + ' (' + name + ')') : rel;
  }
  function showReplyAlert(msg) {
    replyAlertMsgId = msg.id;
    $('#eReplyAlertTitle').textContent = familySenderLabel(msg) + (msg.photo && !msg.text ? ' 사진이 왔어요' : '의 답장이 왔어요');
    $('#eReplyAlertText').textContent = msg.text || (msg.photo ? '사진을 보냈어요' : '');
    $('#eReplyAlert').hidden = false;
  }
  function hideReplyAlert() {
    replyAlertMsgId = null;
    var el = $('#eReplyAlert');
    if (el) el.hidden = true;
  }
  function onNewReplyArrived() {
    var msg = latestFamilyMessage();
    if (!msg) return;
    pulse($('#eReplyCard'));
    pulse($('#eReplyCardSent'));
    toast(familySenderLabel(msg) + (msg.photo && !msg.text ? ' 사진이 도착했어요' : '의 답장이 도착했어요'));
    if (data.settings && data.settings.autoRead && msg.text) speakReply(msg);
    // 전송 완료 화면은 큰 답장 카드를 함께 보여 주므로 배너를 띄우지 않습니다.
    if (state.elderStep !== 'home' && state.elderStep !== 'sent') showReplyAlert(msg);
  }

  /* ---------------------------------------------------------- 메시지 주고받기 */
  function doSend() {
    if (!state.selected.length) return;
    var withAudio = !!(pending.withAudio && pending.audio && pending.audio.length <= CLOUD_AUDIO_MAX_CHARS);
    if (!pending.text && !withAudio) return;
    if (pending.withAudio && !withAudio) {
      var big = !!(pending.audio && pending.audio.length > CLOUD_AUDIO_MAX_CHARS);
      pending.audioNotice = big ? '녹음이 너무 커서 글자만 보내 드려요' : (pending.audioNotice || '녹음된 목소리가 없어 글자만 보내 드려요');
    }
    var msg = {
      id: uid('msg'), from: 'elder', text: pending.text || '', at: Date.now(),
      targets: state.selected.slice(), audio: withAudio ? pending.audio : null,
      durMs: withAudio ? (pending.durMs || 0) : 0, readBy: []
    };
    data.messages.push(msg);
    lastSentId = msg.id;
    persist();
    state.unread = 0;
    renderAll();
    goStep('sent');
    renderSent();
    broadcast({ elder: msg.id });
    if (pending.audioNotice) toast(pending.audioNotice);
    // v0.1.4: Firestore 저장 성공/실패를 화면에 그대로 표시 (조용히 실패 금지)
    setSentDelivery('sending');
    var sendId = msg.id;
    Promise.resolve(cloudWriteElder(msg)).then(function (res) {
      if (lastSentId !== sendId) return;
      if (res && res.ok) {
        setSentDelivery('ok');
        announce('전송했습니다');
      } else {
        setSentDelivery('fail', (res && res.reason) || '잠시 후 다시 시도해 주세요');
        announce('전송하지 못했어요');
        toast('전송하지 못했어요 · ' + ((res && res.reason) || '잠시 후 다시 시도해 주세요'));
      }
      onNewElderArrived(msg);
    }, function (e) {
      if (lastSentId !== sendId) return;
      var rs = friendlyCloudError(e);
      setSentDelivery('fail', rs);
      toast('전송하지 못했어요 · ' + rs);
    });
  }

  function setSentDelivery(status, reason) {
    sentDelivery.state = status;
    sentDelivery.reason = reason || '';
    var box = $('#sentStatus');
    if (!box) return;
    var txt = $('#sentStatusText'), btn = $('#sentRetryBtn'), title = $('#sentTitle'), step = $('#stepSent');
    box.hidden = false;
    box.classList.remove('ok', 'fail', 'sending');
    if (step) { step.classList.toggle('fail', status === 'fail'); step.classList.toggle('sending', status === 'sending'); }
    if (status === 'sending') {
      box.classList.add('sending');
      if (title) title.textContent = '보내는 중…';
      if (txt) txt.textContent = '가족방으로 보내는 중…';
      if (btn) btn.hidden = true;
    } else if (status === 'ok') {
      box.classList.add('ok');
      if (title) title.textContent = '전송했습니다';
      if (txt) txt.textContent = '전송 완료 · 가족에게 바로 전달됐어요';
      if (btn) btn.hidden = true;
    } else if (status === 'fail') {
      box.classList.add('fail');
      if (title) title.textContent = '전송하지 못했어요';
      if (txt) txt.textContent = '전송하지 못했어요 · ' + (reason || '잠시 후 다시 시도해 주세요');
      if (btn) btn.hidden = false;
    } else {
      box.hidden = true;
      if (title) title.textContent = '전송했습니다';
      if (btn) btn.hidden = true;
    }
  }

  function retrySend() {
    var msg = lastSentId ? findMsg(lastSentId) : null;
    if (!msg) return;
    setSentDelivery('sending');
    Promise.resolve(cloudWriteElder(msg)).then(function (res) {
      if (lastSentId !== msg.id) return;
      if (res && res.ok) {
        setSentDelivery('ok');
        announce('전송했습니다');
        onNewElderArrived(msg);
      } else {
        setSentDelivery('fail', (res && res.reason) || '잠시 후 다시 시도해 주세요');
        toast('다시 보내지 못했어요 · ' + ((res && res.reason) || '잠시 후 다시 시도해 주세요'));
      }
    }, function (e) {
      setSentDelivery('fail', friendlyCloudError(e));
    });
  }

  function sendReply(text) {
    var t = String(text || '').trim();
    if (!t) return false;
    var viewer = getViewer();
    if (!viewer) return false;
    var m = { id: uid('msg'), from: 'family', authorId: viewer.id, text: t, at: Date.now() };
    data.messages.push(m);
    cloudWriteReply(m);
    persist();
    renderAll();
    broadcast({ reply: m.id });
    onNewReplyArrived();
    return true;
  }

  /* ==========================================================================
     음성 입력 — 말하기 하나로 실시간 글자 변환(STT) + 목소리 녹음 (v0.1.4: STT 우선 순서)
       · 1단계 · 말하기 진입 → 안내 TTS 완료 300ms 뒤 자동 시작 (3.5초 안전 타임아웃)
       · 웹 브라우저 : SpeechRecognition 을 먼저 시작하고 onstart/audiostart 뒤(또는 짧은 지연 뒤)
         getUserMedia/MediaRecorder 를 보조로 시작 — 마이크를 녹음이 먼저 잡아 STT 가 글자를 못 받는 문제 방지.
         녹음 중 STT 가 audio-capture/no-speech/빈 결과로 끝나면 즉시 녹음을 버리고 STT 단독으로 1회 재시도.
       · Android APK : FamilyStt(SpeechRecognizer) 먼저 시작 → 음성 감지(speech) 후 FamilyStt.startRecording(MediaRecorder)
         병행 시도(OS 가 동시 마이크 사용을 막아도 STT 는 계속 — 녹음이 성공했을 때만 목소리를 함께 보냄)
       · 전송하기 → [내 목소리 같이 보내기] / [글로만 보내기] 선택
     ========================================================================== */
  var STT_UNSUPPORTED_MSG = '현재 브라우저는 실시간 변환을 지원하지 않아요. 크롬으로 열거나 녹음·직접 입력을 이용해 주세요.';
  var VOICE_REC_START_DELAY_MS = 600;         // (APK fallback) STT 시작 뒤 병행 녹음 시도까지
  var VOICE_WEB_REC_DELAY_MS = 260;           // 웹: STT onstart/audiostart 뒤 녹음 시작까지
  var VOICE_WEB_REC_FALLBACK_MS = 1300;       // 웹: onstart 이벤트가 안 와도 이 뒤에는 녹음 시도
  var VOICE_NATIVE_SPEECH_FALLBACK_MS = 2200; // APK: begin 뒤 음성 감지(speech) 이벤트가 안 와도 이 뒤에 녹음 시도

  function getNativeStt() {
    try {
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.FamilyStt) return window.Capacitor.Plugins.FamilyStt;
    } catch (e) {}
    return null;
  }
  function webSttCtor() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }
  function sttSupported() {
    return !!(getNativeStt() || webSttCtor());
  }
  function webRecordSupported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  }

  function setVFallback(msg, focus) {
    var box = $('#vFallback');
    if (!box) return;
    var m = $('#vFallbackMsg');
    if (m) m.textContent = msg || STT_UNSUPPORTED_MSG;
    box.hidden = false;
    if (focus) { try { $('#vText').focus(); } catch (e) {} }
  }
  function clearVFallback() {
    var box = $('#vFallback');
    if (box) box.hidden = true;
  }
  function showSttUnavailable() {
    setVFallback(STT_UNSUPPORTED_MSG, false);
  }

  function hasVoiceText() { return !!(($('#vText').value || '').trim()); }
  function updateSendBtn() {
    var audioOk = !!(voice.audioUrl && voice.audioUrl.length <= CLOUD_AUDIO_MAX_CHARS);
    $('#vSendBtn').disabled = !(hasVoiceText() || audioOk);
  }

  function updateVoiceUI() {
    var p = voice.phase;
    var live = (p === 'listening');
    var recOn = live && !!(voice.recActive || voice.nativeRecActive || (voice.mr && voice.mr.state && voice.mr.state === 'recording'));
    var waiting = !!(autoListen.waiting && !live && (p === 'idle' || p === 'ready') && state.elderStep === 'voice');
    var btn = $('#vMicBtn');
    btn.classList.toggle('on', live);
    btn.setAttribute('aria-pressed', live ? 'true' : 'false');
    $('#vMicLabel').textContent = live ? '듣는 중… (누르면 멈춤)' : '눌러서 말하기';
    $('#vMicSub').textContent = live
      ? '말씀을 마치시면 다시 눌러 멈춰 주세요'
      : (p === 'starting' ? '마이크를 준비하고 있어요…'
        : (waiting ? '안내가 끝나면 자동으로 듣기 시작해요'
          : (voice.sttUnsupported ? '녹음하거나 직접 입력할 수 있어요' : '실시간으로 글자로 바꿔 드려요')));

    var liveBox = $('#vLive');
    if (liveBox) liveBox.classList.toggle('listening', live);
    var dot = $('#vLiveDot'), time = $('#vRecTime');
    if (dot) dot.hidden = !recOn;
    if (time) {
      time.hidden = !recOn;
      if (recOn) time.textContent = fmtDur(Date.now() - voice.t0);
    }

    var txt = ($('#vText').value || '').trim();
    var liveText = $('#vLiveText');
    var liveMsg = '';
    if (live) {
      if (recOn) liveMsg = '녹음이 되고 있습니다.';
      else if (voice.retryNoRec) liveMsg = '글자 변환 중 · 녹음 없이 글자만 받아요';
      else if (voice.recFailed) liveMsg = '글자 변환 중 (이 기기는 녹음 미지원)';
      else liveMsg = '글자로 바꾸는 중이에요 · 편하게 말씀하세요';
      liveText.textContent = liveMsg;
      liveBox.classList.toggle('long', liveMsg.length > 16);
    } else if (p === 'ready') {
      liveBox.classList.remove('long');
      liveText.textContent = txt ? '잘 들었어요. 다르면 아래 글자를 고쳐 주세요.' : '말씀을 글로 적거나 빠른 예시를 눌러 주세요.';
    } else if (p === 'starting') {
      liveBox.classList.remove('long');
      liveText.textContent = '마이크를 준비하고 있어요…';
    } else if (voice.sttUnsupported) {
      liveBox.classList.remove('long');
      liveText.textContent = '실시간 변환을 쓸 수 없어요. 녹음하거나 직접 입력해 주세요.';
    } else if (waiting) {
      liveBox.classList.remove('long');
      liveText.textContent = '잠시만요, 안내가 끝나면 바로 들을게요';
    } else {
      liveBox.classList.remove('long');
      liveText.textContent = txt ? ('“' + txt + '”') : '눌러서 말하기를 누르고 말씀하세요';
    }

    var row = $('#vRecRow'), rdot = $('#vRecDot');
    if (p === 'ready' && voice.audioUrl) {
      row.hidden = false;
      rdot.hidden = true;
      row.classList.remove('recording');
      $('#vRecLabel').textContent = '녹음 완료 · ' + fmtDur(voice.durMs) + ' · 내 목소리도 함께 보낼 수 있어요';
    } else if (p === 'ready' && voice.audioPending) {
      row.hidden = false;
      rdot.hidden = true;
      row.classList.remove('recording');
      $('#vRecLabel').textContent = '녹음한 목소리를 준비하고 있어요…';
    } else if (p === 'ready' && voice.recTried && !voice.audioUrl) {
      row.hidden = false;
      rdot.hidden = true;
      row.classList.remove('recording');
      $('#vRecLabel').textContent = '이번에는 목소리 녹음이 되지 않았어요 · 글자로 보낼 수 있어요';
    } else {
      row.hidden = true;
      row.classList.remove('recording');
    }
    updateSendBtn();
  }

  function releaseStream() {
    if (voice.stream) {
      try { voice.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      voice.stream = null;
    }
  }

  function stopRecognition() {
    if (voice.rec) {
      var rec = voice.rec;
      voice.rec = null;
      try { rec.onresult = null; rec.onerror = null; rec.onend = null; } catch (e) {}
      try { rec.stop(); } catch (e) { try { rec.abort(); } catch (e2) {} }
    }
  }

  function stopNativeStt(alsoCancel) {
    var ns = voice.nativeStt;
    voice.nativeStt = null;
    voice.nativeActive = false;
    var hs = voice.nativeHandles || [];
    voice.nativeHandles = [];
    hs.forEach(function (h) { try { if (h && h.remove) h.remove(); } catch (e) {} });
    if (ns) {
      try {
        if (alsoCancel && ns.cancel) { var pc = ns.cancel(); if (pc && pc.catch) pc.catch(function () {}); }
        else if (ns.stop) { var ps = ns.stop(); if (ps && ps.catch) ps.catch(function () {}); }
      } catch (e) {}
    }
  }

  /* ---------------------------------------------------- 녹음 결과(Data URL) 대기 */
  function resetAudioResult() {
    clearTimeout(voice.audioWaitTimer); voice.audioWaitTimer = null;
    voice.blob = null; voice.audioUrl = null; voice.durMs = 0; voice.chunks = [];
    voice.recActive = false; voice.recTried = false; voice.recError = ''; voice.audioPending = false;
    voice.audioReady = null; voice.resolveAudioReady = null;
    pending.audio = null; pending.durMs = 0; pending.audioNotice = '';
  }
  function beginAudioWait() {
    var res;
    voice.audioPending = true;
    voice.audioReady = new Promise(function (r) { res = r; });
    voice.resolveAudioReady = res;
    clearTimeout(voice.audioWaitTimer);
    voice.audioWaitTimer = setTimeout(function () {
      var r = voice.resolveAudioReady;
      voice.resolveAudioReady = null; voice.audioWaitTimer = null; voice.audioPending = false;
      if (r) { try { r(); } catch (e) {} }
    }, 1500);
  }
  function finishAudioWait() {
    clearTimeout(voice.audioWaitTimer); voice.audioWaitTimer = null;
    voice.audioPending = false;
    var r = voice.resolveAudioReady; voice.resolveAudioReady = null;
    if (r) { try { r(); } catch (e) {} }
  }
  function whenAudioReady(cb) {
    if (voice.audioReady && voice.audioPending) {
      var p = voice.audioReady;
      p.then(function () { try { cb(); } catch (e) {} });
      return;
    }
    try { cb(); } catch (e) {}
  }

  function startTimer() {
    clearInterval(voice.timer);
    voice.timer = setInterval(function () {
      if (voice.phase === 'listening') {
        var t = $('#vRecTime');
        if (t) t.textContent = fmtDur(Date.now() - voice.t0);
      }
    }, 250);
  }

  function applyHeardText(heard) {
    var v = (heard || '').trim();
    if (!v) return;
    voice.heardAny = true;
    $('#vText').value = v;
    updateSendBtn();
  }

  function handleSttFailure(code) {
    var msg;
    if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'permission_denied' || code === 'insufficient_permissions') {
      msg = '마이크 권한이 없어요. 주소창의 자물쇠에서 마이크를 허용하거나, 직접 입력을 이용해 주세요.';
    } else if (code === 'audio' || code === 'audio-capture' || code === 'busy') {
      msg = '마이크를 잡지 못했어요. 다른 앱의 마이크를 끄거나, 직접 입력을 이용해 주세요.';
    } else if (code === 'network' || code === 'network_timeout' || code === 'server') {
      msg = '실시간 변환 서버에 연결하지 못했어요. 크롬으로 열거나 직접 입력을 이용해 주세요.';
    } else if (code === 'language-not-supported' || code === 'language_unavailable') {
      msg = '이 기기에는 한국어 실시간 변환이 없어요. 직접 입력을 이용해 주세요.';
    } else {
      msg = '실시간 글자 변환이 잘 안 돼요. 다시 눌러 말씀하시거나, 직접 입력을 이용해 주세요.';
    }
    setVFallback(msg, false);
  }

  /* ------------------------------------------------------------- 녹음 (웹) */
  function micErrCode(err) {
    var name = err && err.name;
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') return 'permission_denied';
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'not_found';
    return 'mic_unavailable';
  }

  function startRecorder(stream) {
    voice.recTried = true;
    try {
      var mime = '';
      var cands = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
      if (window.MediaRecorder && MediaRecorder.isTypeSupported) {
        for (var i = 0; i < cands.length; i++) if (MediaRecorder.isTypeSupported(cands[i])) { mime = cands[i]; break; }
      }
      var mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      var gen = voice.gen;
      voice.mr = mr;
      voice.chunks = [];
      voice.recActive = true;
      voice.recTried = true;
      voice.recFailed = false;
      voice.discardRec = false;
      voice.recT0 = Date.now();
      mr.ondataavailable = function (e) { if (e.data && e.data.size > 0 && gen === voice.gen) voice.chunks.push(e.data); };
      mr.onerror = function () { if (gen === voice.gen) { voice.recError = 'recorder_error'; voice.recFailed = true; } };
      mr.onstop = function () {
        if (gen !== voice.gen) { releaseStream(); return; }
        voice.mr = null;
        voice.recActive = false;
        releaseStream();
        if (voice.discardRec) {
          // v0.1.4: STT 보호를 위해 버린 녹음 — 음성·시간 모두 폐기하고 계속 듣기
          voice.discardRec = false;
          voice.chunks = []; voice.blob = null; voice.audioUrl = null; voice.durMs = 0;
          pending.audio = null; pending.durMs = 0;
          finishAudioWait();
          if (state.elderStep === 'voice') updateVoiceUI();
          return;
        }
        var type = mr.mimeType || mime || 'audio/webm';
        var blob = new Blob(voice.chunks, { type: type });
        voice.blob = blob;
        voice.durMs = Math.max(200, Date.now() - (voice.recT0 || voice.t0));
        if (blob.size > 0) {
          if (!voice.audioPending) beginAudioWait();
          var fr = new FileReader();
          fr.onload = function () {
            if (gen !== voice.gen) { finishAudioWait(); return; }
            voice.audioUrl = String(fr.result);
            pending.audio = voice.audioUrl;
            pending.durMs = voice.durMs;
            finishAudioWait();
            if (state.elderStep === 'voice') updateVoiceUI();
            else if (state.elderStep === 'mode') renderMode();
            else if (state.elderStep === 'select') renderSelect();
          };
          fr.onerror = function () { if (gen === voice.gen) voice.recError = 'read_failed'; finishAudioWait(); };
          fr.readAsDataURL(blob);
        } else {
          voice.recError = 'empty';
          finishAudioWait();
        }
        if (voice.phase === 'listening' || voice.phase === 'starting') voice.phase = 'ready';
        if (state.elderStep === 'voice') updateVoiceUI();
      };
      mr.start();
      return true;
    } catch (e) { voice.mr = null; voice.recActive = false; voice.recError = 'start_failed'; voice.recFailed = true; return false; }
  }

  function stopWebRecorder() {
    if (voice.mr && voice.mr.state !== 'inactive') {
      if (!voice.audioPending) beginAudioWait();
      try { voice.mr.stop(); } catch (e) { voice.mr = null; releaseStream(); finishAudioWait(); }
    } else {
      releaseStream();
    }
  }

  /* v0.1.4: STT 보호를 위해 지금까지의 녹음을 즉시 버림 */
  function discardWebRecorder(gen) {
    voice.recActive = false;
    voice.chunks = [];
    voice.blob = null; voice.audioUrl = null; voice.durMs = 0;
    pending.audio = null; pending.durMs = 0;
    if (voice.mr && voice.mr.state !== 'inactive') {
      voice.discardRec = true;
      try { voice.mr.stop(); } catch (e) { voice.mr = null; voice.discardRec = false; releaseStream(); }
    } else {
      voice.mr = null;
      releaseStream();
    }
    finishAudioWait();
    if (state.elderStep === 'voice') updateVoiceUI();
  }

  /* ------------------------------------------------------------ STT (웹) — 먼저 시작 */
  function scheduleWebRecorder(gen, delay, kind) {
    if (gen !== voice.gen) return;
    if (voice.recTried || voice.retryNoRec) return;
    if (voice.recStartTimer) {
      if (kind === 'fallback') return;      // onstart/audiostart 로 이미 예약됨
      clearTimeout(voice.recStartTimer);
    }
    voice.recStartTimer = setTimeout(function () {
      voice.recStartTimer = null;
      if (gen !== voice.gen || state.elderStep !== 'voice' || voice.phase !== 'listening') return;
      if (voice.recTried || voice.retryNoRec) return;
      startWebRecorderCapture(gen);
    }, delay);
  }

  /* 보조 녹음: STT 가 먼저 마이크를 잡은 뒤에 getUserMedia → MediaRecorder */
  function startWebRecorderCapture(gen) {
    if (voice.recTried || voice.retryNoRec) return;
    if (gen !== voice.gen || state.elderStep !== 'voice' || voice.phase !== 'listening') return;
    voice.recTried = true;
    if (!webRecordSupported()) {
      voice.recFailed = true; voice.recError = 'unsupported';
      if (state.elderStep === 'voice') updateVoiceUI();
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      if (gen !== voice.gen || state.elderStep !== 'voice' || voice.phase !== 'listening') {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        return;
      }
      if (voice.mr && voice.mr.state && voice.mr.state !== 'inactive') {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        return;
      }
      voice.stream = stream;
      voice.discardRec = false;
      if (!startRecorder(stream)) { releaseStream(); voice.recError = 'start_failed'; voice.recFailed = true; }
      if (state.elderStep === 'voice') updateVoiceUI();
    }).catch(function (err) {
      if (gen !== voice.gen) return;
      voice.recFailed = true;
      voice.recError = micErrCode(err);
      if (state.elderStep === 'voice') updateVoiceUI();
    });
  }

  function webShouldRetrySttAlone(code) {
    if (voice.sttRetry >= 1 || voice.retryNoRec) return false;
    if (hasVoiceText()) return false;
    var recStarted = !!(voice.recActive || voice.recTried || voice.mr);
    if (!recStarted) return false;
    return code === 'end' || code === 'no-speech' || code === 'audio-capture' || code === 'aborted';
  }

  /* 녹음이 STT 마이크를 방해한 경우: 녹음을 버리고 STT 단독으로 1회 재시도 */
  function retryWebSttAlone(gen, code) {
    voice.sttRetry += 1;
    voice.retryNoRec = true;
    voice.recFailed = true;
    voice.recError = 'stt_collision';
    discardWebRecorder(gen);
    if (state.elderStep === 'voice') updateVoiceUI();
    setTimeout(function () {
      if (gen !== voice.gen || state.elderStep !== 'voice' || voice.phase !== 'listening') return;
      if (voice.rec) return;
      startSTT();
    }, 280);
  }

  function startSTT() {
    var nativeStt = getNativeStt();
    if (nativeStt) { startNativeSTT(nativeStt); return; }
    var SR = webSttCtor();
    if (!SR) { voice.sttUnsupported = true; voice.phase = 'ready'; showSttUnavailable(); updateVoiceUI(); return; }
    var gen = voice.gen;
    try {
      var rec = new SR();
      rec.lang = 'ko-KR';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      voice.rec = rec;
      var onSttStarted = function () {
        if (voice.rec !== rec) return;
        voice.sttStarted = true;
        scheduleWebRecorder(gen, VOICE_WEB_REC_DELAY_MS, 'stt');
      };
      rec.onstart = onSttStarted;
      rec.onaudiostart = onSttStarted;
      rec.onresult = function (ev) {
        if (state.elderStep !== 'voice' || voice.rec !== rec) return;
        var finalText = '', interim = '';
        for (var i = 0; i < ev.results.length; i++) {
          var r = ev.results[i];
          if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript;
        }
        var heard = (finalText || interim).trim();
        if (heard) applyHeardText(heard);
        if (finalText.trim()) {
          voice.rec = null;
          try { rec.onresult = null; rec.onerror = null; rec.onend = null; rec.onstart = null; rec.onaudiostart = null; rec.stop(); } catch (e) {}
          finishListening();
        }
      };
      rec.onerror = function (ev) {
        if (voice.rec !== rec) return;
        voice.rec = null;
        var code = (ev && ev.error) || 'unknown';
        // 브라우저는 error 뒤에 end 도 보내므로, 이 인식기의 나머지 이벤트를 먼저 끊어 중복 종료를 막음
        try { rec.onresult = null; rec.onend = null; rec.onerror = null; rec.onstart = null; rec.onaudiostart = null; } catch (e) {}
        if (webShouldRetrySttAlone(code)) { retryWebSttAlone(gen, code); return; }
        if (code === 'no-speech') finishListening('잘 듣지 못했어요. 다시 눌러 말씀해 주세요.');
        else if (code === 'aborted') finishListening();
        else finishListening(null, code);
      };
      rec.onend = function () {
        if (voice.rec === rec) voice.rec = null;
        if (voice.phase !== 'listening') return;
        if (webShouldRetrySttAlone('end')) { retryWebSttAlone(gen, 'end'); return; }
        finishListening();
      };
      rec.start();
      // onstart/audiostart 가 늦거나 오지 않는 브라우저에서도 짧은 지연 뒤 보조 녹음 시도
      scheduleWebRecorder(gen, VOICE_WEB_REC_FALLBACK_MS, 'fallback');
    } catch (e) {
      finishListening(null, 'start_failed');
    }
  }

  function finishListening(notice, failCode) {
    clearTimeout(voice.maxTimer); voice.maxTimer = null;
    clearInterval(voice.timer); voice.timer = null;
    clearTimeout(voice.recStartTimer); voice.recStartTimer = null;
    stopWebRecorder();
    if (voice.nativeRecActive) stopNativeRecorder(false);
    if (voice.phase === 'listening' || voice.phase === 'starting') voice.phase = 'ready';
    if (failCode && failCode !== 'no-speech' && failCode !== 'aborted' && failCode !== 'no_match' && failCode !== 'speech_timeout') {
      handleSttFailure(failCode);
    }
    if (state.elderStep === 'voice') {
      updateVoiceUI();
      if (notice) $('#vLiveText').textContent = notice;
    }
  }

  /* ---------------------------------------------------------- STT (Android) */
  function scheduleNativeRecFallback(gen, nativeStt) {
    if (gen !== voice.gen) return;
    if (voice.nativeRecTried || voice.retryNoRec) return;
    if (voice.recStartTimer) return;
    voice.recStartTimer = setTimeout(function () {
      voice.recStartTimer = null;
      if (gen !== voice.gen || state.elderStep !== 'voice' || voice.phase !== 'listening') return;
      if (voice.nativeRecTried || voice.retryNoRec) return;
      tryStartNativeRec(nativeStt);
    }, VOICE_NATIVE_SPEECH_FALLBACK_MS);
  }

  function retryNativeSttAlone(gen) {
    voice.sttRetry += 1;
    voice.retryNoRec = true;
    voice.recFailed = true;
    voice.recError = 'stt_collision';
    stopNativeRecorder(true);
    voice.phase = 'listening';
    if (state.elderStep === 'voice') updateVoiceUI();
    setTimeout(function () {
      if (gen !== voice.gen || state.elderStep !== 'voice' || voice.phase !== 'listening') return;
      var ns = getNativeStt();
      if (ns) startNativeSTT(ns);
    }, 250);
  }

  function startNativeSTT(nativeStt) {
    stopNativeStt(true);
    var gen = voice.gen;
    voice.nativeActive = true;
    voice.nativeStt = nativeStt;
    voice.nativeHandles = [];
    function add(ev, cb) {
      try {
        var p = nativeStt.addListener(ev, function (payload) {
          if (gen !== voice.gen || state.elderStep !== 'voice') return;
          try { cb(payload || {}); } catch (e) {}
        });
        if (p && typeof p.then === 'function') {
          p.then(function (h) {
            if (gen === voice.gen) voice.nativeHandles.push(h);
            else { try { if (h && h.remove) h.remove(); } catch (e) {} }
          }, function () {});
        } else if (p) voice.nativeHandles.push(p);
      } catch (e) {}
    }
    // v0.1.4: 인식 준비(begin)만으로는 녹음을 켜지 않음 — 실제 음성 감지(speech) 뒤에 병행 녹음
    add('begin', function () { scheduleNativeRecFallback(gen, nativeStt); });
    add('speech', function () {
      clearTimeout(voice.recStartTimer); voice.recStartTimer = null;
      if (voice.phase !== 'listening') return;
      tryStartNativeRec(nativeStt);
    });
    add('partial', function (d) {
      if (voice.phase !== 'listening') return;
      if (d && d.text) applyHeardText(d.text);
    });
    add('result', function (d) {
      if (d && d.text) applyHeardText(d.text);
      stopNativeStt(false);
      finishListening();
    });
    add('error', function (d) {
      var code = (d && (d.code || d.error)) || 'unknown';
      var wasRec = !!(voice.nativeRecActive || voice.nativeRecTried);
      stopNativeStt(false);
      if (voice.phase !== 'listening') return;
      // 마이크 경합 보호: 녹음을 켠 상태에서 아직 아무 말도 못 들은 채 인식기가 오류 → 녹음을 버리고 STT 단독 1회 재시도
      if (wasRec && !voice.heardAny && !hasVoiceText() && voice.sttRetry < 1 && !voice.retryNoRec &&
          (code === 'no_match' || code === 'no_speech' || code === 'speech_timeout' || code === 'audio' || code === 'busy' || code === 'client' || code === 'unknown')) {
        retryNativeSttAlone(gen);
        return;
      }
      if (code === 'no_match' || code === 'no_speech' || code === 'speech_timeout') finishListening('잘 듣지 못했어요. 다시 눌러 말씀해 주세요.');
      else if (code === 'cancelled' || code === 'aborted') finishListening();
      else finishListening(null, code);
    });
    add('end', function () {
      if (voice.phase !== 'listening') return;
      var wasRec = !!(voice.nativeRecActive || voice.nativeRecTried);
      stopNativeStt(false);
      if (wasRec && !voice.heardAny && !hasVoiceText() && voice.sttRetry < 1 && !voice.retryNoRec) {
        retryNativeSttAlone(gen);
        return;
      }
      finishListening();
    });
    try {
      var pr = nativeStt.start();
      if (pr && typeof pr.catch === 'function') {
        pr.catch(function (err) {
          if (gen !== voice.gen) return;
          var m = String((err && (err.code || err.message)) || '');
          if (voice.phase !== 'listening') return;
          stopNativeStt(false);
          if (m.indexOf('permission') >= 0) finishListening(null, 'permission_denied');
          else finishListening(null, 'start_failed');
        });
      }
    } catch (e) {
      stopNativeStt(false);
      finishListening(null, 'start_failed');
    }
    // begin 이벤트가 오지 않으면 일정 시간 뒤 병행 녹음 시도 (안전장치)
    scheduleNativeRecFallback(gen, nativeStt);
  }

  /* APK 병행 녹음 — FamilyStt.startRecording(MediaRecorder) 시도,
     실패/미지원이면 WebView getUserMedia+MediaRecorder 로 한 번 더 시도. 실패해도 STT 는 계속. */
  function tryStartNativeRec(nativeStt) {
    if (voice.nativeRecTried || voice.retryNoRec) return;
    if (voice.phase !== 'listening') return;
    clearTimeout(voice.recStartTimer); voice.recStartTimer = null;
    voice.nativeRecTried = true;
    voice.recTried = true;
    var gen = voice.gen;
    if (nativeStt && typeof nativeStt.startRecording === 'function') {
      voice.recT0 = Date.now();
      try {
        var pr = nativeStt.startRecording();
        if (pr && typeof pr.then === 'function') {
          pr.then(function (r) {
            if (gen !== voice.gen) return;
            if (r && r.started) {
              voice.nativeRecActive = true;
              voice.recFailed = false;
              if (state.elderStep === 'voice') updateVoiceUI();
            } else {
              voice.nativeRecActive = false;
              voice.recFailed = true;
              voice.recError = (r && r.reason) || 'not_started';
              if (state.elderStep === 'voice') updateVoiceUI();
            }
          }, function () { if (gen === voice.gen) { voice.nativeRecActive = false; voice.recFailed = true; } });
        } else {
          voice.nativeRecActive = true;
          if (state.elderStep === 'voice') updateVoiceUI();
        }
      } catch (e) { voice.nativeRecActive = false; voice.recFailed = true; voice.recError = 'start_failed'; }
      return;
    }
    if (webRecordSupported()) {
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        if (gen !== voice.gen || voice.phase !== 'listening' || state.elderStep !== 'voice') {
          try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
          return;
        }
        voice.stream = stream;
        voice.discardRec = false;
        if (!startRecorder(stream)) { releaseStream(); voice.recFailed = true; }
        if (state.elderStep === 'voice') updateVoiceUI();
      }).catch(function () { voice.recError = 'mic_unavailable'; voice.recFailed = true; });
    }
  }

  function stopNativeRecorder(discard) {
    clearTimeout(voice.recStartTimer); voice.recStartTimer = null;
    var wasActive = voice.nativeRecActive;
    voice.nativeRecActive = false;
    var ns = getNativeStt();
    if (!wasActive || !ns || typeof ns.stopRecording !== 'function') { if (discard) finishAudioWait(); return; }
    var gen = voice.gen;
    if (!discard) beginAudioWait();
    try {
      var pr = ns.stopRecording();
      if (pr && typeof pr.then === 'function') {
        pr.then(function (r) {
          if (gen !== voice.gen) { finishAudioWait(); return; }
          if (!discard && r && r.recorded && r.dataUrl) {
            voice.audioUrl = r.dataUrl;
            voice.durMs = Math.max(200, Number(r.durMs) || (Date.now() - (voice.recT0 || voice.t0)));
            pending.audio = voice.audioUrl; pending.durMs = voice.durMs;
          } else if (!discard) {
            voice.recError = (r && r.reason) || 'no_audio';
          }
          finishAudioWait();
          if (state.elderStep === 'voice') updateVoiceUI();
          else if (state.elderStep === 'mode') renderMode();
          else if (state.elderStep === 'select') renderSelect();
        }, function () { finishAudioWait(); });
      } else if (!discard) { finishAudioWait(); }
    } catch (e) { if (!discard) { voice.recError = 'stop_failed'; finishAudioWait(); } }
  }

  /* --------------------------------------------------- 웹: STT 먼저 → 보조 녹음 */
  function startWebCapture(doStt) {
    var gen = voice.gen;
    if (gen !== voice.gen || state.elderStep !== 'voice' || voice.phase !== 'starting') return;
    voice.phase = 'listening';
    voice.t0 = Date.now();
    startTimer();
    if (doStt) {
      // ① 실시간 글자 변환(STT)을 먼저 시작 — 녹음이 마이크를 선점해 글자가 안 잡히는 문제 방지
      startSTT();
    } else {
      // STT 미지원 기기: 녹음만 시도, 안 되면 직접 입력 안내
      voice.recTried = false;
      startWebRecorderCapture(gen);
      setTimeout(function () {
        if (gen !== voice.gen || state.elderStep !== 'voice' || voice.phase !== 'listening') return;
        if (voice.recFailed && !voice.mr && !voice.recActive && !voice.audioPending) {
          voice.phase = 'ready';
          setVFallback('이 기기에서는 녹음도 실시간 변환도 쓸 수 없어요. 글로 적어 주세요.', true);
        }
        updateVoiceUI();
      }, 900);
    }
    updateVoiceUI();
  }

  function startVoice() {
    if (voice.phase === 'starting' || voice.phase === 'listening') return;
    cancelAutoListen();
    stopSpeakingAll();
    clearTimeout(voice.recStartTimer); voice.recStartTimer = null;
    resetAudioResult();
    voice.sttRetry = 0;
    voice.retryNoRec = false;
    voice.heardAny = false;
    voice.nativeRecTried = false;
    voice.discardRec = false;
    voice.recFailed = false;
    voice.recPending = false;
    voice.sttStarted = false;
    voice.phase = 'starting';
    clearVFallback();
    var canStt = sttSupported();
    voice.sttUnsupported = !canStt;
    voice.t0 = Date.now();
    clearTimeout(voice.maxTimer);
    voice.maxTimer = setTimeout(function () { stopVoice(); }, 30000);
    updateVoiceUI();
    var nativeStt = getNativeStt();
    if (nativeStt && canStt) {
      voice.phase = 'listening';
      voice.t0 = Date.now();
      startTimer();
      startNativeSTT(nativeStt);
      updateVoiceUI();
      return;
    }
    startWebCapture(canStt);
  }

  function stopVoice() {
    stopRecognition();
    stopNativeStt(false);
    clearTimeout(voice.maxTimer); voice.maxTimer = null;
    clearInterval(voice.timer); voice.timer = null;
    stopWebRecorder();
    if (voice.nativeRecActive) stopNativeRecorder(false);
    clearTimeout(voice.recStartTimer); voice.recStartTimer = null;
    if (voice.phase === 'listening' || voice.phase === 'starting') voice.phase = 'ready';
    if (state.elderStep === 'voice') updateVoiceUI();
  }

  function resetVoiceState() {
    cancelAutoListen();
    voice.gen += 1;
    stopRecognition();
    stopNativeStt(true);
    stopNativeRecorder(true);
    stopWebRecorder();
    clearInterval(voice.timer); clearTimeout(voice.maxTimer); clearTimeout(voice.recStartTimer);
    voice.timer = null; voice.maxTimer = null; voice.recStartTimer = null;
    releaseStream();
    voice.phase = 'idle'; voice.mr = null; voice.rec = null; voice.nativeRecActive = false;
    voice.sttUnsupported = false; voice.heardAny = false; voice.sttRetry = 0; voice.retryNoRec = false;
    voice.discardRec = false; voice.recFailed = false; voice.recPending = false; voice.sttStarted = false;
    voice.audioReady = null; voice.resolveAudioReady = null; voice.audioPending = false;
    clearTimeout(voice.audioWaitTimer); voice.audioWaitTimer = null;
    resetAudioResult();
    pending = { text: '', audio: null, durMs: 0, withAudio: false, audioNotice: '' };
    clearVFallback();
    var t = $('#vText'); if (t) t.value = '';
    var row = $('#vRecRow'); if (row) { row.hidden = true; row.classList.remove('recording'); }
    updateVoiceUI();
  }

  /* 1단계 · 말하기 자동 듣기: TTS 안내 완료(onend / FamilyTts resolve) → 300ms 뒤 시작
     · TTS onend 가 오지 않거나 음소거·오류 환경이면 3.5초 안전 타임아웃으로 시작
     · 화면을 나가거나 사용자가 직접 누르면 cancelAutoListen() 으로 예약 취소 */
  function cancelAutoListen() {
    autoListen.token += 1;
    if (autoListen.timer) { clearTimeout(autoListen.timer); autoListen.timer = null; }
    if (autoListen.waiting) {
      autoListen.waiting = false;
      if (state.elderStep === 'voice') updateVoiceUI();
    }
  }

  function beginGreetingAndAutoListen() {
    var greeting = '보내실 말씀을 편하게 해 주세요';
    cancelAutoListen();
    // STT 미지원 환경(일부 인앱 브라우저)은 자동 시작을 건너뛰고 기존 안내 유지
    if (!sttSupported()) {
      speakText(greeting, {});
      return;
    }
    var token = autoListen.token;
    autoListen.waiting = true;
    updateVoiceUI();
    var fired = false;
    function fire() {
      if (fired) return;
      fired = true;
      if (token !== autoListen.token) return;
      if (state.elderStep !== 'voice') return;
      if (voice.phase !== 'idle' && voice.phase !== 'ready') return;
      clearTimeout(autoListen.timer);
      autoListen.timer = setTimeout(function () {
        autoListen.timer = null;
        if (token !== autoListen.token) return;
        if (state.elderStep !== 'voice') return;
        if (!sttSupported()) { autoListen.waiting = false; updateVoiceUI(); return; }
        if (voice.phase === 'starting' || voice.phase === 'listening') return;
        autoListen.waiting = false;
        startVoice();
      }, AUTO_LISTEN_DELAY_MS);
    }
    autoListen.timer = setTimeout(fire, AUTO_LISTEN_SAFE_MS);
    speakText(greeting, { onEnd: fire, safeMs: AUTO_LISTEN_SAFE_MS });
  }

  function startNewTalk() {
    cancelAutoListen();
    resetVoiceState();
    state.selected = [];
    sentDelivery = { state: 'idle', reason: '' };
    setSentDelivery('idle');
    $('#selPreviewAudio') && $('#selPreviewAudio').removeAttribute('src');
    $('#sentAudio') && $('#sentAudio').removeAttribute('src');
    goStep('voice');
    refreshVoicePanel();
    beginGreetingAndAutoListen();
  }

  function refreshVoicePanel() {
    var su = !sttSupported();
    voice.sttUnsupported = su;
    if (su) showSttUnavailable(); else clearVFallback();
    updateVoiceUI();
  }

  /* ------------------------------------------------------- 보내는 방법 선택 */
  function modeAudioState() {
    if (voice.audioUrl) return voice.audioUrl.length <= CLOUD_AUDIO_MAX_CHARS ? 'ready' : 'too_big';
    if (voice.audioPending || voice.blob || voice.nativeRecActive ||
        (voice.mr && voice.mr.state && voice.mr.state !== 'inactive')) return 'pending';
    return 'none';
  }

  function renderMode() {
    if (state.elderStep !== 'mode') return;
    var text = (pending.text || '').trim();
    var st = modeAudioState();
    var pv = $('#modePreviewText');
    if (pv) pv.textContent = text || '녹음한 목소리만 보내요';
    var aut = $('#modePreviewAudioText');
    if (aut) {
      if (st === 'ready') aut.textContent = '녹음 ' + fmtDur(voice.durMs || pending.durMs) + ' · 내 목소리도 함께 보낼 수 있어요';
      else if (st === 'pending') aut.textContent = '녹음한 목소리를 준비하고 있어요…';
      else if (st === 'too_big') aut.textContent = '녹음이 너무 커서 글자만 보낼 수 있어요';
      else aut.textContent = '녹음된 목소리가 없어요 · 글자만 보낼 수 있어요';
    }
    var au = $('#modePreviewAudio');
    if (au) au.classList.toggle('ok', st === 'ready');
    var sub = $('#modeWithAudioSub');
    if (sub) sub.textContent = st === 'ready'
      ? '글자와 녹음한 목소리를 함께 보내요'
      : (st === 'pending' ? '녹음한 목소리를 준비하고 있어요…' : (st === 'too_big' ? '녹음이 너무 커서 글자만 보내요' : '녹음이 없어 글자만 보내요'));
    var wb = $('#modeWithAudioBtn');
    if (wb) { wb.disabled = !(text || st === 'ready' || st === 'pending'); wb.classList.toggle('no-audio', !(st === 'ready' || st === 'pending')); }
    var tb = $('#modeTextOnlyBtn');
    if (tb) tb.disabled = !text;
    // v0.1.4: 글로만 보내기가 비활성인 이유를 작은 글씨로 명확히 표시
    var tsub = $('#modeTextOnlySub');
    if (tsub) {
      tsub.textContent = text ? '녹음 없이 글자만 보내요' : '변환된 글자가 없어요 · 다시 말하기로 돌아가 글자를 채워 주세요';
      tsub.classList.toggle('warn', !text);
    }
    if (tb) tb.setAttribute('title', text ? '' : '변환된 글자가 없어요');
  }

  function openModeStep() {
    var t = ($('#vText').value || '').trim();
    if (!t && !voice.audioUrl && !voice.blob && voice.phase !== 'listening') return;
    pending.text = t;
    pending.withAudio = false;
    pending.audioNotice = '';
    state.selected = [];
    cancelAutoListen();
    stopSpeakingAll();
    stopVoice();
    goStep('mode');
    renderMode();
    whenAudioReady(function () {
      if (state.elderStep === 'mode') renderMode();
    });
  }

  function chooseSendMode(withAudio) {
    if (withAudio && modeAudioState() === 'pending') {
      $$('.mode-choice').forEach(function (b) { b.disabled = true; });
      whenAudioReady(function () {
        if (state.elderStep !== 'mode') return;
        renderMode();
        chooseSendMode(true);
      });
      return;
    }
    var t = ($('#vText').value || '').trim() || pending.text || '';
    pending.text = t;
    pending.withAudio = !!withAudio;
    pending.audioNotice = '';
    if (withAudio) {
      if (pending.audio && pending.audio.length > CLOUD_AUDIO_MAX_CHARS) {
        pending.audio = null; pending.durMs = 0; pending.withAudio = false;
        pending.audioNotice = '녹음이 너무 커서 글자만 보내 드려요';
      } else if (!pending.audio) {
        pending.withAudio = false;
        var st = modeAudioState();
        pending.audioNotice = st === 'too_big' ? '녹음이 너무 커서 글자만 보내 드려요' : '녹음된 목소리가 없어 글자만 보내 드려요';
        if (st === 'too_big') { pending.audio = null; pending.durMs = 0; }
      }
      if (!t && !pending.audio) { toast('보낼 내용이 없어요'); return; }
      if (pending.audioNotice) toast(pending.audioNotice);
    } else {
      if (!t) { toast('보낼 글이 없어요'); return; }
    }
    goStep('select');
    renderSelect();
    announce('누구에게 보내시겠어요?');
  }

  /* ------------------------------------------------------------------ 탭·뷰 */
  function switchTab(tab) {
    state.tab = tab;
    $$('[data-tab-btn]').forEach(function (b) { b.classList.toggle('on', b.dataset.tabBtn === tab); });
    $$('[data-panel]').forEach(function (p) {
      var on = p.dataset.panel === tab;
      p.hidden = !on;
      p.classList.toggle('on', on);
    });
    if (tab === 'chat') {
      state.unread = 0;
      renderBadges();
      renderTimeline();
      scrollTimelineToBottom();
      scheduleMarkRead(600);
    } else if (tab === 'home') {
      renderHome();
    } else if (tab === 'reminders') {
      renderReminders();
    } else if (tab === 'settings') {
      renderSettings();
    }
  }

  function defaultView() {
    if (state.native) return 'family';
    return isMobile() ? 'elder' : 'both';
  }

  function setView(v) {
    if (!state.native && isMobile() && v === 'both') v = 'elder';
    if (state.native) v = (v === 'elder') ? 'elder' : 'family';
    state.view = v;
    $('#app').dataset.view = v;
    $$('[data-view-btn]').forEach(function (b) {
      var on = b.dataset.viewBtn === v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('[data-native-btn]').forEach(function (b) {
      var on = b.dataset.nativeBtn === v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if ((state.native || isMobile()) && v !== 'elder' && state.elderStep === 'voice') {
      cancelAutoListen();
      stopVoice();
      stopSpeakingAll();
    }
    layoutStage();
    if (familyVisible() && state.tab === 'chat') { scrollTimelineToBottom(); scheduleMarkRead(700); }
  }

  function layoutStage() {
    var mobile = isMobile();
    var native = state.native;
    var stage = $('#stage');
    var view = state.view;
    var compact = mobile || native;
    document.body.classList.toggle('elder-compact', compact);
    var EW = compact ? 440 : 464, EH = compact ? 760 : 784;
    var PW = 410, PH = 864;
    var stageW = stage.clientWidth, stageH = stage.clientHeight;
    var holder = $('#elderHolder'), scaler = $('#elderScaler');
    var ph = $('#phoneHolder'), psc = $('#phoneScaler');
    var es = 1, ps = 1;

    if (native) {
      if (view === 'elder') {
        es = Math.min((stageW - 8) / EW, (stageH - 8) / EH, 1.35);
        es = Math.max(0.3, es);
      }
    } else if (mobile) {
      var availW = stageW - 12, availH = stageH - 26 - 12;
      es = Math.max(0.3, Math.min(availW / EW, availH / EH));
      ps = 1;
    } else {
      var capH = 34;
      var sw = stageW - 48, sh = stageH - 16 - capH;
      ps = Math.min(1, Math.max(0.5, sh / PH));
      if (view === 'both') {
        var phoneW = PW * ps;
        es = Math.min((sw - phoneW - 48) / EW, sh / EH);
        es = Math.max(0.5, Math.min(1.08, es));
      } else if (view === 'elder') {
        es = Math.max(0.5, Math.min(1.35, sw / EW, sh / EH));
      } else {
        ps = Math.min(1.3, Math.max(0.5, Math.min(sh / PH, (sw - 48) / PW)));
      }
    }

    if (holder && scaler) {
      holder.style.width = Math.round(EW * es) + 'px';
      holder.style.height = Math.round(EH * es) + 'px';
      scaler.style.setProperty('--es', es.toFixed(4));
    }
    if (ph && psc) {
      if (!mobile && !native) {
        ph.style.width = Math.round(PW * ps) + 'px';
        ph.style.height = Math.round(PH * ps) + 'px';
        psc.style.setProperty('--ps', ps.toFixed(4));
      } else {
        ph.style.width = '';
        ph.style.height = '';
      }
    }
  }

  /* -------------------------------------------------------------- 모달들 */
  function openChatModal() {
    var modal = $('#chatModal');
    var frame = $('#chatFrame');
    var loading = $('#chatLoading');
    var offline = $('#chatOffline');
    modal.hidden = false;
    loading.classList.remove('hide');
    offline.hidden = true;
    frame.src = CHAT_URL;
    var done = false;
    frame.onload = function () { if (done) return; done = true; clearTimeout(chatLoadTimer); loading.classList.add('hide'); };
    clearTimeout(chatLoadTimer);
    chatLoadTimer = setTimeout(function () {
      if (!done) { loading.classList.add('hide'); offline.hidden = false; }
    }, 9000);
  }
  function closeChatModal() {
    clearTimeout(chatLoadTimer);
    $('#chatModal').hidden = true;
    try { $('#chatFrame').src = 'about:blank'; } catch (e) {}
  }

  function renderFamEdit() {
    var list = $('#famEditList');
    if (!editDraft.length) {
      list.innerHTML = '<div class="fe-empty">가족이 없어요. [가족 추가]를 눌러 주세요.</div>';
      return;
    }
    list.innerHTML = editDraft.map(function (f, i) {
      return '<div class="fe-row" data-idx="' + i + '">' +
        '<input class="fe-rel" type="text" maxlength="6" placeholder="호칭" value="' + esc(f.rel) + '" aria-label="호칭">' +
        '<input class="fe-name" type="text" maxlength="10" placeholder="이름" value="' + esc(f.name) + '" aria-label="이름">' +
        '<button type="button" class="fe-del" aria-label="삭제"><svg class="ic"><use href="#i-trash"/></svg></button>' +
        '</div>';
    }).join('');
  }
  function openFamilyEdit() {
    editDraft = data.families.map(function (f) { return { id: f.id, rel: f.rel, name: f.name, phone: f.phone || '', registered: !!f.registered, at: f.at }; });
    renderFamEdit();
    $('#familyEditModal').hidden = false;
  }
  function closeFamilyEdit() {
    $('#familyEditModal').hidden = true;
    editDraft = null;
  }
  function saveFamilyEdit() {
    if (!editDraft) return;
    var prev = data.families || [];
    var prevIds = prev.map(function (f) { return f.id; });
    var clean = [];
    editDraft.forEach(function (f) {
      var rel = String(f.rel || '').trim();
      var name = String(f.name || '').trim();
      if (!rel && !name) return;
      var old = null;
      for (var i = 0; i < prev.length; i++) if (prev[i].id === f.id) { old = prev[i]; break; }
      clean.push({
        id: f.id || uid('mem'), rel: rel || '가족', name: name, phone: (old && old.phone) || f.phone || '',
        registered: !!(old && old.registered), at: (old && old.at) || Date.now()
      });
    });
    if (!clean.length) { toast('가족을 한 명 이상 남겨 주세요'); return; }
    var ids = clean.map(function (f) { return f.id; });
    var removed = prevIds.filter(function (id) { return ids.indexOf(id) < 0; });
    data.families = clean;
    if (!data.settings) data.settings = {};
    if (ids.indexOf(data.settings.viewerId) < 0) {
      data.settings.viewerId = (data.settings.myMemberId && ids.indexOf(data.settings.myMemberId) >= 0) ? data.settings.myMemberId : ids[0];
    }
    if (data.settings.myMemberId && ids.indexOf(data.settings.myMemberId) < 0) data.settings.myMemberId = '';
    data.messages.forEach(function (m) {
      if (Array.isArray(m.targets)) m.targets = m.targets.filter(function (id) { return ids.indexOf(id) >= 0; });
      if (Array.isArray(m.readBy)) m.readBy = m.readBy.filter(function (id) { return ids.indexOf(id) >= 0; });
    });
    persist();
    renderAll();
    broadcast({ family: true });
    closeFamilyEdit();
    // v0.1.4: 가족 편집 내용을 families/{roomId}/members 로도 실시간 동기화 — 어르신 테이블 목록에 즉시 반영
    var jobs = [];
    var cloudOn = cloud.status === 'online' && !!cloud.db;
    clean.forEach(function (f, i) {
      if (!cloudOn) return;
      var p = pushMemberToCloud(f, i).then(function (res) { if (res && res.ok) f.registered = true; return res; });
      jobs.push(p);
    });
    removed.forEach(function (id) { if (cloudOn) jobs.push(deleteMemberFromCloud(id)); });
    if (!jobs.length) {
      toast('가족 목록을 저장했어요');
    } else {
      Promise.all(jobs).then(function (rs) {
        var bad = rs.filter(function (r) { return r && r.ok === false && !r.offline; });
        persist();
        renderAll();
        if (bad.length) toast('이 기기에는 저장했어요 · 가족방에는 ' + (bad[0].reason || '일부') + ' 못했어요');
        else toast('가족 목록을 저장했어요 · 어머니 테이블에 바로 반영돼요');
      });
    }
    if (familyVisible() && state.tab === 'chat') scheduleMarkRead(500);
  }

  /* ==========================================================================
     내 정보 · 가족 등록 (v0.1.4)
       · 이름/호칭/연락처 메모 → 로컬 저장 + families/{roomId}/members/{memberId} 실시간 저장
       · 저장 후 '내 기기에서 이 정보로 활성화' → 헤더 배지·답장 senderName/senderRole·읽음 readBy 에 그대로 반영
       · 어르신 테이블 '2단계 · 누구에게' 목록은 같은 members 구독으로 즉시 자동 갱신
     ========================================================================== */
  function getMyMember() {
    var id = data && data.settings && data.settings.myMemberId;
    if (!id) return null;
    var f = getFamily(id);
    return (f && f.registered) ? f : null;
  }
  function syncMyProfileToCloud() {
    var me = getMyMember();
    if (!me) return Promise.resolve({ ok: false });
    return pushMemberToCloud(me).then(function (res) {
      if (res && res.ok && data.settings && data.settings.pendingProfile) {
        data.settings.pendingProfile = false;
        persist();
        var msg = $('#pfMsg');
        if (msg && !$('#profileModal').hidden) setPfMsg('가족방에 연결됐어요 · 내 정보를 저장했어요', 'ok');
      }
      return res;
    });
  }
  function setPfMsg(text, kind) {
    var el = $('#pfMsg');
    if (!el) return;
    el.textContent = text || '';
    el.classList.remove('ok', 'err');
    if (kind) el.classList.add(kind);
    el.hidden = !text;
  }
  function syncPfRoleChips() {
    var v = ($('#pfRole').value || '').trim();
    $$('#pfRoles .pf-chip').forEach(function (b) { b.classList.toggle('on', (b.dataset.role || '') === v); });
  }
  function renderProfileMembers() {
    var box = $('#pfMemberList');
    if (!box || !data) return;
    var myId = data.settings && data.settings.myMemberId;
    var rid = data.settings && data.settings.viewerId;
    if (!data.families.length) { box.innerHTML = '<div class="fe-empty">아직 등록된 가족이 없어요.</div>'; return; }
    box.innerHTML = data.families.map(function (f) {
      var isMe = f.id === myId;
      var on = f.id === rid;
      return '<div class="pf-m' + (on ? ' on' : '') + '" data-member-id="' + esc(f.id) + '">' +
        '<span class="pf-av' + avClass(f.rel) + '">' + esc(f.rel || '가족') + '</span>' +
        '<span class="pf-m-main"><strong>' + esc(famLabel(f)) + '</strong><small>' +
          (isMe ? '내 정보 · 이 기기' : (f.phone ? esc(f.phone) : (f.registered ? '가족방에 등록됨' : '기본 목록'))) +
        '</small></span>' +
        (isMe ? '<em class="pf-me">나</em>' : '') +
        '<button type="button" class="pf-view' + (on ? ' on' : '') + '" data-view-member="' + esc(f.id) + '">' + (on ? '보는 중' : '이 폰으로 보기') + '</button>' +
        '</div>';
    }).join('');
  }
  function openProfileModal() {
    var modal = $('#profileModal');
    if (!modal) return;
    var me = getMyMember();
    var cur = me || getViewer();
    $('#pfName').value = me ? me.name : '';
    $('#pfRole').value = me ? (me.rel || '') : ((cur && !cur.registered) ? '' : ((cur && cur.rel) || ''));
    $('#pfPhone').value = me ? (me.phone || '') : '';
    setPfMsg('', '');
    syncPfRoleChips();
    renderProfileMembers();
    modal.hidden = false;
  }
  function closeProfileModal() {
    var m = $('#profileModal');
    if (m) m.hidden = true;
  }
  function saveProfile() {
    var name = ($('#pfName').value || '').trim();
    var role = ($('#pfRole').value || '').trim() || '가족';
    var phone = ($('#pfPhone').value || '').trim();
    if (!name) { setPfMsg('이름을 적어 주세요', 'err'); try { $('#pfName').focus(); } catch (e) {} return; }
    if (name.length > 12) name = name.slice(0, 12);
    if (role.length > 8) role = role.slice(0, 8);
    data.settings = data.settings || {};
    var id = data.settings.myMemberId || '';
    var existing = id ? getFamily(id) : null;
    if (!id || !existing) id = uid('mem');
    var order = (existing && typeof existing.order === 'number') ? existing.order : (function () { var n = 0; data.families.forEach(function (f) { if (f.registered) n += 1; }); return n; })();
    var member = { id: id, rel: role, name: name, phone: phone, registered: true, order: order, at: (existing && existing.at) || Date.now() };
    var idx = -1;
    for (var i = 0; i < data.families.length; i++) if (data.families[i].id === id) { idx = i; break; }
    if (idx >= 0) data.families[idx] = member; else data.families.push(member);
    data.settings.myMemberId = id;
    data.settings.viewerId = id;
    data.settings.pendingProfile = false;
    persist();
    renderAll();
    renderProfileMembers();
    updateProfileBanner();
    if (state.elderStep === 'select') renderSelect();
    var btn = $('#pfSave');
    if (btn) btn.disabled = true;
    setPfMsg('가족방에 저장하는 중…', '');
    Promise.resolve(pushMemberToCloud(member, order)).then(function (res) {
      if (btn) btn.disabled = false;
      if (res && res.ok) {
        setPfMsg('저장 완료 · 어머니 테이블 누구에게 목록에 "' + role + ' (' + name + ')"이 바로 떠요', 'ok');
        toast('내 정보를 저장했어요 · 어머니 테이블에 ' + role + ' (' + name + ')으로 보여요');
        if (familyVisible() && state.tab === 'chat') scheduleMarkRead(500);
      } else if (res && res.offline) {
        data.settings.pendingProfile = true;
        persist();
        setPfMsg('이 기기에는 저장했어요 · 가족방에 연결되면 함께 등록돼요', '');
        toast('이 기기에 저장했어요 · 연결되면 가족방에 등록돼요');
      } else {
        data.settings.pendingProfile = true;
        persist();
        setPfMsg('저장하지 못했어요 · ' + ((res && res.reason) || '잠시 후 다시 시도해 주세요'), 'err');
        toast('가족방에 저장하지 못했어요 · ' + ((res && res.reason) || '다시 시도해 주세요'));
      }
    }, function (e) {
      if (btn) btn.disabled = false;
      var rs = friendlyCloudError(e);
      setPfMsg('저장하지 못했어요 · ' + rs, 'err');
      toast('가족방에 저장하지 못했어요 · ' + rs);
    });
  }
  function setViewerMember(id) {
    if (!getFamily(id)) return;
    data.settings = data.settings || {};
    data.settings.viewerId = id;
    persist();
    renderAll();
    renderProfileMembers();
    broadcast({ settings: true });
    var v = getViewer();
    toast(famLabel(v) + '의 폰으로 보고 있어요');
    if (familyVisible() && state.tab === 'chat') scheduleMarkRead(600);
  }

  function openViewerModal() { openProfileModal(); }
  function closeViewerModal() { closeProfileModal(); }

  function closeModals() {
    closeChatModal();
    closeFamilyEdit();
    closeProfileModal();
    closeReminderModal();
  }

  /* ---------------------------------------------------------------- 초기화 */
  function doReset() {
    var keepRoom = (data && data.settings && data.settings.roomId) || currentRoomId();
    data = seedData();
    data.settings.roomId = keepRoom;
    state.unread = 0;
    state.selected = [];
    lastSentId = null;
    hidePushToast();
    hideReplyAlert();
    stopSpeakingAll();
    closeModals();
    resetVoiceState();
    voice.phase = 'idle';
    updateVoiceUI();
    persist();
    state.msgFilter = 'all';
    lastHomeRecentSig = '';
    lastTimelineSig = '';
    goStep('home');
    setView(defaultView());
    switchTab('home');
    renderAll();
    toast('처음 상태로 돌렸어요');
    broadcast({ reset: true });
    if (cloudAvailable()) cloudConnect();
  }

  /* ---------------------------------------------------------------- 바인딩 */
  function bindEvents() {
    // 상단 뷰 전환 (테스트 페이지 / 앱 상단 메뉴)
    $$('[data-view-btn]').forEach(function (b) {
      b.addEventListener('click', function () { setView(b.dataset.viewBtn); });
    });
    $$('[data-native-btn]').forEach(function (b) {
      b.addEventListener('click', function () { setView(b.dataset.nativeBtn); });
    });
    $('#resetBtn').addEventListener('click', doReset);
    $('#resetBtnNative').addEventListener('click', doReset);

    // 1단계 홈
    $('#btnChat').addEventListener('click', openChatModal);
    $('#btnTalk').addEventListener('click', startNewTalk);

    // 답장 읽어 주기 (홈 · 전송 완료 · 알림 배너)
    $('#eReadBtn').addEventListener('click', function () { var m = latestFamilyMessage(); if (m) speakReply(m); });
    $('#eReadBtnSent').addEventListener('click', function () { var m = latestFamilyMessage(); if (m) speakReply(m); });
    $('#eReplyAlertRead').addEventListener('click', function () {
      var m = replyAlertMsgId ? findMsg(replyAlertMsgId) : latestFamilyMessage();
      if (m) speakReply(m);
    });
    $('#eReplyAlertOpen').addEventListener('click', function () { hideReplyAlert(); goStep('home'); fillReplyCard('home'); });

    // 자동 읽기
    $('#autoReadToggle').addEventListener('change', function (e) {
      data.settings = data.settings || {};
      data.settings.autoRead = !!e.target.checked;
      persist();
      broadcast({ settings: true });
      toast(e.target.checked ? '답장이 오면 바로 읽어 드릴게요' : '자동 읽기를 껐어요');
    });

    // 2단계 음성 입력
    $('#voiceBack').addEventListener('click', function () {
      cancelAutoListen();
      stopSpeakingAll();
      stopVoice();
      goStep('home');
      updateVoiceUI();
    });
    $('#vMicBtn').addEventListener('click', function () {
      if (voice.phase === 'listening' || voice.phase === 'starting') stopVoice();
      else startVoice();
    });
    $('#vFallbackRecBtn').addEventListener('click', function () {
      // STT 미지원 환경: 녹음만으로 목소리를 담아 전송 (녹음 버튼은 이 안내를 눌렀을 때만 동작)
      startVoice();
    });
    $('#vFallbackTypeBtn').addEventListener('click', function () {
      clearVFallback();
      try { $('#vText').focus(); } catch (e) {}
    });
    $('#heroBarBtn').addEventListener('click', function () {
      var hero = $('#pHero');
      if (!hero) return;
      var open = !hero.classList.contains('open');
      hero.classList.toggle('open', open);
      $('#heroBarBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
      var lbl = $('#heroBarToggleLabel');
      if (lbl) lbl.textContent = open ? '접기' : '펼치기';
      if (!open) scrollTimelineToBottom();
    });
    $('#vText').addEventListener('input', function () {
      updateSendBtn();
      var v = $('#vText').value.trim();
      if (voice.phase !== 'listening') {
        $('#vLiveText').textContent = v ? ('“' + v + '”') : (autoListen.waiting ? '잠시만요, 안내가 끝나면 바로 들을게요' : (voice.phase === 'ready' ? '말씀을 글로 적거나 빠른 예시를 눌러 주세요.' : '눌러서 말하기를 누르고 말씀하세요'));
      }
    });
    $('#vExamples').addEventListener('click', function (e) {
      var b = e.target.closest('.v-ex');
      if (!b) return;
      var t = b.dataset.phrase || '';
      $('#vText').value = t;
      $('#vLiveText').textContent = '“' + t + '”';
      updateSendBtn();
    });
    $('#vSendBtn').addEventListener('click', openModeStep);

    // 보내는 방법 선택: 내 목소리 같이 보내기 / 글로만 보내기
    $('#modeWithAudioBtn').addEventListener('click', function () { chooseSendMode(true); });
    $('#modeTextOnlyBtn').addEventListener('click', function () { chooseSendMode(false); });
    $('#modeBack').addEventListener('click', function () {
      pending.text = ($('#vText').value || pending.text || '').trim();
      goStep('voice');
      $('#vText').value = pending.text;
      updateVoiceUI();
    });
    $('#modeCancelBtn').addEventListener('click', function () {
      cancelAutoListen();
      stopSpeakingAll();
      stopVoice();
      goStep('home');
    });

    // 3단계 가족 선택
    $('#selectBack').addEventListener('click', function () {
      pending.text = ($('#vText').value || pending.text || '').trim();
      goStep('mode');
      renderMode();
    });
    $('#selEditMsg').addEventListener('click', function () {
      goStep('voice');
      $('#vText').value = pending.text;
      updateVoiceUI();
      try { $('#vText').focus(); } catch (e) {}
    });
    $('#familyList').addEventListener('click', function (e) {
      var b = e.target.closest('.fam-item');
      if (!b) return;
      var id = b.dataset.famId;
      var i = state.selected.indexOf(id);
      if (i >= 0) state.selected.splice(i, 1); else state.selected.push(id);
      renderSelect();
    });
    $('#selAllBtn').addEventListener('click', function () {
      var ids = data.families.map(function (f) { return f.id; });
      var allOn = ids.length > 0 && ids.every(function (id) { return state.selected.indexOf(id) >= 0; });
      state.selected = allOn ? [] : ids.slice();
      renderSelect();
    });
    $('#selConfirmBtn').addEventListener('click', doSend);
    $('#famEditBtn').addEventListener('click', openFamilyEdit);

    // 전송 완료
    $('#sentAgainBtn').addEventListener('click', startNewTalk);
    $('#sentHomeBtn').addEventListener('click', function () { hideReplyAlert(); goStep('home'); fillReplyCard('home'); });

    // 가족 앱 하단 4탭 (홈 · 안부톡 · 알림·일정 · 가족·설정)
    $$('[data-tab-btn]').forEach(function (b) {
      b.addEventListener('click', function () {
        hidePushToast();
        switchTab(b.dataset.tabBtn);
        if (b.dataset.tabBtn === 'home') pulse($('#safetyCard'));
        else if (b.dataset.tabBtn === 'reminders') pulse($('#reminderList'));
        else if (b.dataset.tabBtn === 'settings') pulse($('.set-me-card'));
        else pulse($('#heroBarBtn'));
      });
    });
    $('#notifyBtn').addEventListener('click', requestNotifyPermission);
    $('#roomApplyBtn').addEventListener('click', applyRoomFromInput);
    $('#roomCopyBtn').addEventListener('click', copyRoomCode);
    $('#roomInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); applyRoomFromInput(); }
    });
    // 설정에서 알림을 허용하고 앱으로 돌아오면 버튼 상태를 다시 읽음
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshNotifyState(); });
    window.addEventListener('focus', function () { refreshNotifyState(); });
    $('#bellBtn').addEventListener('click', function () {
      if (state.tab !== 'chat') switchTab('chat');
      hidePushToast();
      scheduleMarkRead(300);
    });
    $('#pushToast').addEventListener('click', function () {
      switchTab('chat');
      hidePushToast();
    });
    $('#viewerBtn').addEventListener('click', openProfileModal);
    $('#replyForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = $('#replyInput');
      if (sendReply(inp.value)) inp.value = '';
    });
    $('#quickReplies').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-reply]');
      if (b) sendReply(b.dataset.reply);
    });

    // 타임라인 — 커스텀 오디오 플레이어(재생/일시정지 버튼 · 진행 바 · 시간) / 오디오 동기화
    var timeline = $('#timeline');
    function audioParts(audio) {
      var msgEl = audio.closest('.msg');
      if (!msgEl) return {};
      return {
        icon: msgEl.querySelector('.mb-play use'),
        btn: msgEl.querySelector('.mb-play'),
        cur: msgEl.querySelector('.mb-cur'),
        dur: msgEl.querySelector('.mb-dur'),
        fill: msgEl.querySelector('.mb-audio-fill'),
        bar: msgEl.querySelector('.mb-audio-bar')
      };
    }
    function paintAudioProgress(audio) {
      var p = audioParts(audio);
      var d = audio.duration;
      if (isFinite(d) && d > 0) {
        if (p.dur) p.dur.textContent = fmtDur(d * 1000);
        if (p.cur) p.cur.textContent = fmtDur(Math.min(audio.currentTime, d) * 1000);
        var pct = Math.max(0, Math.min(100, (audio.currentTime / d) * 100));
        if (p.fill) p.fill.style.width = pct.toFixed(1) + '%';
        if (p.bar) p.bar.setAttribute('aria-valuenow', String(Math.round(pct)));
      } else if (p.cur) {
        p.cur.textContent = fmtDur((audio.currentTime || 0) * 1000);
      }
    }
    function resetAudioProgress(audio) {
      var p = audioParts(audio);
      if (p.cur) p.cur.textContent = '00:00';
      if (p.fill) p.fill.style.width = '0%';
      if (p.bar) p.bar.setAttribute('aria-valuenow', '0');
      if (p.icon) p.icon.setAttribute('href', '#i-play');
    }
    timeline.addEventListener('click', function (e) {
      var bar = e.target.closest('.mb-audio-bar');
      if (bar) {
        var mEl = bar.closest('.msg');
        var a = mEl ? mEl.querySelector('audio') : null;
        if (!a) return;
        var r = bar.getBoundingClientRect();
        var ratio = r.width > 0 ? Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) : 0;
        var total = isFinite(a.duration) && a.duration > 0 ? a.duration : 0;
        if (total > 0) { try { a.currentTime = ratio * total; paintAudioProgress(a); } catch (err) {} }
        return;
      }
      var b = e.target.closest('.mb-play');
      if (!b) return;
      var msgEl = b.closest('.msg');
      var audio = msgEl ? msgEl.querySelector('audio') : null;
      if (!audio) return;
      if (audio.paused) {
        $$('#timeline audio').forEach(function (a) { if (a !== audio) { try { a.pause(); } catch (err) {} } });
        try { var pr = audio.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (err) {}
      } else {
        try { audio.pause(); } catch (err) {}
      }
    });
    timeline.addEventListener('play', function (e) {
      var audio = e.target;
      if (!audio || audio.tagName !== 'AUDIO') return;
      $$('#timeline audio').forEach(function (a) { if (a !== audio) { try { a.pause(); } catch (err) {} } });
      var p = audioParts(audio);
      if (p.icon) p.icon.setAttribute('href', '#i-pause');
      if (p.btn) p.btn.setAttribute('aria-label', '녹음 일시정지');
    }, true);
    timeline.addEventListener('pause', function (e) {
      var audio = e.target;
      if (!audio || audio.tagName !== 'AUDIO') return;
      var p = audioParts(audio);
      if (p.icon) p.icon.setAttribute('href', '#i-play');
      if (p.btn) p.btn.setAttribute('aria-label', '녹음 재생');
    }, true);
    timeline.addEventListener('ended', function (e) {
      var audio = e.target;
      if (!audio || audio.tagName !== 'AUDIO') return;
      resetAudioProgress(audio);
    }, true);
    timeline.addEventListener('timeupdate', function (e) {
      var audio = e.target;
      if (!audio || audio.tagName !== 'AUDIO') return;
      paintAudioProgress(audio);
    }, true);
    timeline.addEventListener('loadedmetadata', function (e) {
      var audio = e.target;
      if (!audio || audio.tagName !== 'AUDIO') return;
      paintAudioProgress(audio);
    }, true);
    timeline.addEventListener('durationchange', function (e) {
      var audio = e.target;
      if (!audio || audio.tagName !== 'AUDIO') return;
      var p = audioParts(audio);
      if (p.dur && isFinite(audio.duration) && audio.duration > 0) p.dur.textContent = fmtDur(audio.duration * 1000);
    }, true);

    // ===== v0.1.5 — 홈 타임라인 · 빠른 소통 · 안부톡 필터/사진 =====
    var dayTl = $('#dayTimeline');
    if (dayTl) dayTl.addEventListener('click', function (e) {
      var b = e.target.closest('.dt-slot');
      if (b && b.dataset.slot) toggleSlot(b.dataset.slot);
    });
    var moreBtn = $('#homeMoreBtn');
    if (moreBtn) moreBtn.addEventListener('click', function () { switchTab('chat'); });
    var qaVoice = $('#qaVoice');
    if (qaVoice) qaVoice.addEventListener('click', function () {
      switchTab('chat');
      toast('안부톡에서 문구를 누르거나 답장을 적어 보내요');
      try { $('#replyInput').focus(); } catch (e) {}
    });
    var qaRemind = $('#qaRemind');
    if (qaRemind) qaRemind.addEventListener('click', function () { switchTab('reminders'); });
    var qaPhoto = $('#qaPhoto');
    if (qaPhoto) qaPhoto.addEventListener('click', function () {
      switchTab('chat');
      try { $('#photoInput').click(); } catch (e) {}
    });
    var qaCall = $('#qaCall');
    if (qaCall) qaCall.addEventListener('click', function () {
      var phone = String((data.settings && data.settings.parentPhone) || '').replace(/[^0-9+]/g, '');
      if (!phone) {
        switchTab('settings');
        toast(parentRole() + ' 연락처를 먼저 등록해 주세요');
        try { $('#setParentPhone').focus(); } catch (e) {}
        return;
      }
      try { location.href = 'tel:' + phone; } catch (e) {}
      toast(parentRole() + '에게 안부 전화를 겁니다 · ' + phone);
    });
    var msgFilter = $('#msgFilter');
    if (msgFilter) msgFilter.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-filter]');
      if (!b) return;
      state.msgFilter = b.dataset.filter;
      syncFilterUi();
      lastTimelineSig = '';
      renderTimeline();
      if (state.msgFilter !== 'unread') scheduleMarkRead(300);
    });
    var photoBtn = $('#photoBtn'), photoInput = $('#photoInput');
    if (photoBtn && photoInput) {
      photoBtn.addEventListener('click', function () { try { photoInput.click(); } catch (e) {} });
      photoInput.addEventListener('change', function () {
        var f = photoInput.files && photoInput.files[0];
        if (f) sendPhotoFromFile(f);
        try { photoInput.value = ''; } catch (e) {}
      });
    }

    // ===== v0.1.5 — 알림·일정 =====
    var remList = $('#reminderList');
    if (remList) {
      remList.addEventListener('click', function (e) {
        var done = e.target.closest('[data-rem-done]');
        if (done) { toggleReminderDone(done.dataset.remDone, false); return; }
        var edit = e.target.closest('[data-rem-edit]');
        if (edit) { var r1 = findReminder(edit.dataset.remEdit); if (r1) openReminderModal(r1); return; }
        var del = e.target.closest('[data-rem-del]');
        if (del) { deleteReminderById(del.dataset.remDel); return; }
      });
      remList.addEventListener('change', function (e) {
        var inp = e.target.closest('input[data-rem-active]');
        if (inp) toggleReminderActive(inp.dataset.remActive, inp.checked);
      });
    }
    var remAdd = $('#remAddBtn');
    if (remAdd) remAdd.addEventListener('click', function () { openReminderModal(null); });
    var remPresets = $('#remPresets');
    if (remPresets) remPresets.addEventListener('click', function (e) {
      var b = e.target.closest('.rem-preset');
      if (!b) return;
      var parts = String(b.dataset.preset || '').split('|');
      addPresetReminder({ title: parts[0] || '', time: parts[1] || '08:30', category: parts[2] || '복약', memo: parts[3] || '' });
    });
    var remClose = $('#remClose'), remCancel = $('#remCancel'), remSave = $('#remSave'), remModal = $('#reminderModal');
    if (remClose) remClose.addEventListener('click', closeReminderModal);
    if (remCancel) remCancel.addEventListener('click', closeReminderModal);
    if (remModal) remModal.addEventListener('click', function (e) { if (e.target === remModal) closeReminderModal(); });
    if (remSave) remSave.addEventListener('click', saveReminderFromForm);
    $$('#reminderModal .rem-cat-btns button').forEach(function (b) {
      b.addEventListener('click', function () { if (remDraft) { remDraft.category = b.dataset.cat; syncRemSegs(); } });
    });
    $$('#reminderModal .rem-rep-btns button').forEach(function (b) {
      b.addEventListener('click', function () { if (remDraft) { remDraft.repeat = b.dataset.rep; syncRemSegs(); } });
    });
    var remTitleInput = $('#remTitleInput');
    if (remTitleInput) remTitleInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); saveReminderFromForm(); } });

    // 어르신 화면 — 오늘의 알림 [완료]
    var eRemList = $('#eReminderList');
    if (eRemList) eRemList.addEventListener('click', function (e) {
      var b = e.target.closest('[data-e-rem-done]');
      if (b) toggleReminderDone(b.dataset.eRemDone, true);
    });

    // ===== v0.1.5 — 가족·설정 =====
    var setProfileBtn = $('#setProfileBtn');
    if (setProfileBtn) setProfileBtn.addEventListener('click', openProfileModal);
    var setFamEditBtn = $('#setFamEditBtn');
    if (setFamEditBtn) setFamEditBtn.addEventListener('click', openFamilyEdit);
    var setParentSave = $('#setParentSave');
    if (setParentSave) setParentSave.addEventListener('click', function () { saveParentSettings(false); });
    ['#setDndOn', '#setDndStart', '#setDndEnd'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('change', function () { saveParentSettings(true).then(function () { toast('방해 금지 시간을 저장했어요'); }); });
    });
    var setNotifyBtn = $('#setNotifyBtn');
    if (setNotifyBtn) setNotifyBtn.addEventListener('click', requestNotifyPermission);
    var setTestNotifyBtn = $('#setTestNotifyBtn');
    if (setTestNotifyBtn) setTestNotifyBtn.addEventListener('click', function () {
      if (!getNativeNotify() && !('Notification' in window)) { toast('이 환경은 휴대폰 알림을 지원하지 않아요'); return; }
      showTestNotification();
    });
    var setRoomApply = $('#setRoomApplyBtn'), setRoomCopy = $('#setRoomCopyBtn');
    if (setRoomApply) setRoomApply.addEventListener('click', function () { applyRoomFromInput($('#setRoomInput')); });
    if (setRoomCopy) setRoomCopy.addEventListener('click', copyRoomCode);
    var setRoomInput = $('#setRoomInput');
    if (setRoomInput) setRoomInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applyRoomFromInput(setRoomInput); } });
    var setElderBtn = $('#setElderBtn');
    if (setElderBtn) setElderBtn.addEventListener('click', function () {
      if (!state.native && !isMobile()) { setView('both'); toast('PC 나란히 보기 — 왼쪽 어르신 화면 · 오른쪽 가족 앱'); }
      else { setView('elder'); toast('어르신 테이블 화면을 체험해요 — 위 [가족 앱 화면]으로 돌아와요'); }
    });

    // 모달 — 할머니비서
    $('#chatModalClose').addEventListener('click', closeChatModal);
    $('#chatModal').addEventListener('click', function (e) { if (e.target === $('#chatModal')) closeChatModal(); });
    $('#chatNewWindow').addEventListener('click', function (e) {
      var shell = getNativeShell();
      if (shell) { e.preventDefault(); try { shell.openExternal({ url: CHAT_URL }); } catch (err) {} }
    });

    // 모달 — 가족 편집
    $('#famEditClose').addEventListener('click', closeFamilyEdit);
    $('#famEditCancel').addEventListener('click', closeFamilyEdit);
    $('#familyEditModal').addEventListener('click', function (e) { if (e.target === $('#familyEditModal')) closeFamilyEdit(); });
    $('#famEditList').addEventListener('input', function (e) {
      var row = e.target.closest('.fe-row');
      if (!row || !editDraft) return;
      var idx = parseInt(row.dataset.idx, 10);
      if (!editDraft[idx]) return;
      if (e.target.classList.contains('fe-rel')) editDraft[idx].rel = e.target.value;
      else if (e.target.classList.contains('fe-name')) editDraft[idx].name = e.target.value;
    });
    $('#famEditList').addEventListener('click', function (e) {
      var btn = e.target.closest('.fe-del');
      if (!btn || !editDraft) return;
      var row = btn.closest('.fe-row');
      var idx = parseInt(row.dataset.idx, 10);
      editDraft.splice(idx, 1);
      renderFamEdit();
    });
    $('#famAddBtn').addEventListener('click', function () {
      if (!editDraft) editDraft = [];
      editDraft.push({ id: uid('fam'), rel: '', name: '' });
      renderFamEdit();
      var inputs = $$('#famEditList .fe-name');
      if (inputs.length) { try { inputs[inputs.length - 1].focus(); } catch (e) {} }
    });
    $('#famEditSave').addEventListener('click', saveFamilyEdit);

    // 모달 — 내 정보 · 가족 등록 (v0.1.4)
    $('#profileClose').addEventListener('click', closeProfileModal);
    $('#profileModal').addEventListener('click', function (e) { if (e.target === $('#profileModal')) closeProfileModal(); });
    $('#pfSave').addEventListener('click', saveProfile);
    $('#pfName').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); saveProfile(); } });
    ['#pfName', '#pfRole', '#pfPhone'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', function () {
        var msg = $('#pfMsg');
        if (msg && msg.classList.contains('err')) setPfMsg('', '');
        if (sel === '#pfName') { try { $('#pfName').removeAttribute('aria-invalid'); } catch (e) {} }
      });
    });
    $('#pfRole').addEventListener('input', syncPfRoleChips);
    $('#pfRoles').addEventListener('click', function (e) {
      var b = e.target.closest('.pf-chip');
      if (!b) return;
      $('#pfRole').value = b.dataset.role || '';
      syncPfRoleChips();
    });
    $('#pfMemberList').addEventListener('click', function (e) {
      var b = e.target.closest('[data-view-member]');
      if (!b) return;
      setViewerMember(b.dataset.viewMember);
    });
    $('#pfFamEditBtn').addEventListener('click', openFamilyEdit);
    $('#profileBanner').addEventListener('click', openProfileModal);
    $('#sentRetryBtn').addEventListener('click', retrySend);

    // 보내기 미리보기·전송 완료의 커스텀 단일 오디오 플레이어 (2단계 · 누르기 전에 들어보기)
    document.addEventListener('click', function (e) {
      var box = e.target.closest ? e.target.closest('.sa-box') : null;
      if (!box) return;
      var audio = box.querySelector('audio');
      if (!audio) return;
      var bar = e.target.closest('.sa-bar');
      if (bar) {
        var r = bar.getBoundingClientRect();
        var ratio = r.width > 0 ? Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) : 0;
        var tot = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
        if (tot > 0) { try { audio.currentTime = ratio * tot; } catch (err) {} paintBoxAudio(box); }
        return;
      }
      if (!e.target.closest('.sa-play')) return;
      if (audio.paused) {
        $$('.sa-box audio').forEach(function (a) { if (a !== audio) { try { a.pause(); } catch (err) {} } });
        try { var pr = audio.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (err) {}
      } else {
        try { audio.pause(); } catch (err) {}
      }
    });
    document.addEventListener('play', function (e) {
      var a = e.target;
      if (!a || a.tagName !== 'AUDIO' || !a.closest || !a.closest('.sa-box')) return;
      paintBoxAudio(a.closest('.sa-box'));
    }, true);
    document.addEventListener('pause', function (e) {
      var a = e.target;
      if (!a || a.tagName !== 'AUDIO' || !a.closest || !a.closest('.sa-box')) return;
      paintBoxAudio(a.closest('.sa-box'));
    }, true);
    document.addEventListener('timeupdate', function (e) {
      var a = e.target;
      if (!a || a.tagName !== 'AUDIO' || !a.closest || !a.closest('.sa-box')) return;
      paintBoxAudio(a.closest('.sa-box'));
    }, true);
    document.addEventListener('ended', function (e) {
      var a = e.target;
      if (!a || a.tagName !== 'AUDIO' || !a.closest || !a.closest('.sa-box')) return;
      paintBoxAudio(a.closest('.sa-box'));
    }, true);
    document.addEventListener('loadedmetadata', function (e) {
      var a = e.target;
      if (!a || a.tagName !== 'AUDIO' || !a.closest || !a.closest('.sa-box')) return;
      paintBoxAudio(a.closest('.sa-box'));
    }, true);

    // 창 크기 변경
    window.addEventListener('resize', function () {
      updateUiMode();
      if (!state.native && isMobile() && state.view === 'both') setView('elder');
      else { layoutStage(); scrollTimelineToBottom(); }
    });
    window.addEventListener('orientationchange', function () {
      setTimeout(function () { updateUiMode(); layoutStage(); scrollTimelineToBottom(); }, 250);
    });
    if (mqCompact) {
      var onMq = function () { updateUiMode(); layoutStage(); scrollTimelineToBottom(); };
      if (mqCompact.addEventListener) mqCompact.addEventListener('change', onMq);
      else if (mqCompact.addListener) mqCompact.addListener(onMq);
    }

    // 다른 탭과 동기화
    window.addEventListener('storage', function (e) {
      if (e.key !== LS_KEY) return;
      if (loadFromStorage()) renderAll();
    });
    if ('BroadcastChannel' in window) {
      try {
        bc = new BroadcastChannel(CH_NAME);
        bc.onmessage = function (ev) {
          var msg = ev.data || {};
          if (msg.src === TAB_ID) return;
          if (!loadFromStorage()) return;
          if (msg.room) { cloud.roomId = currentRoomId(); cloudConnect(); return; }
          renderAll();
          if (msg.elder) { var m = findMsg(msg.elder); if (m) onNewElderArrived(m); }
          else if (msg.reply) onNewReplyArrived();
          else if (msg.reset) { stopSpeakingAll(); hidePushToast(); hideReplyAlert(); toast('다른 화면에서 처음 상태로 돌렸어요'); }
        };
      } catch (e) { bc = null; }
    }
  }

  /* ------------------------------------------------------------ 서비스워커 */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol === 'file:') return;
    if (state.native) return;
    var go = function () { try { navigator.serviceWorker.register('./sw.js').catch(function () {}); } catch (e) {} };
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go);
  }

  /* ------------------------------------------------------------------ 시작 */
  function detectNative() {
    if (/[?&]mode=native(&|$)/.test(location.search)) return true;
    try {
      if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function') return window.Capacitor.isNativePlatform();
    } catch (e) {}
    return false;
  }

  function init() {
    state.native = detectNative();
    if (state.native) {
      document.body.classList.add('native');
      $('#app').dataset.mode = 'native';
    }
    updateUiMode();
    loadOrSeed();
    bindEvents();
    updateClock();
    goStep('home');
    setView(defaultView());
    switchTab('home');
    renderAll();
    updateVoiceUI();
    updateNotifyBtn();
    cloudInit();
    setInterval(updateClock, 15000);
    registerSW();
    if (familyVisible() && state.tab === 'chat') scheduleMarkRead(900);
    var afterFonts = function () { updateUiMode(); layoutStage(); scrollTimelineToBottom(); updateVoiceUI(); };
    try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(afterFonts); } catch (e) {}
    setTimeout(scrollTimelineToBottom, 300);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
