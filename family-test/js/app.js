/* ==========================================================================
   시니어테이블 가족앱 v5.5.23 — v5.5.23: 활동 기록 라벨 정돈·전원 꺼짐/최근 활동 표시 보완 · OCR 요약 2행 정돈 · 지난 리포트 요약 그룹핑(기기 화면 읽기 · 혈당 N회) · '오늘 +P' 라벨 · 긴급연락 알람 진단 카드(권한/배터리/전체화면 알림/벨소리·볼륨/5초 후 백그라운드 테스트/최근 로그) · v5.5.21: 받은 안부 최신 1건 [답장하기] · 메시지 확인하기(최신 1건) [답장하기] → 음성인식 말로 전하기 · 긴급연락 네이티브 반복 알람(소리 모드 응급음 반복/진동 모드 진동 반복 · [확인] 시 완전 정지) · v5.5.20: 활동 로그 통합(카드·세부 활동)·안면 활력 중복 제거·지난 리포트 활동 포인트 라벨 · v5.5.19: 전체 기준치 비교표(기준치 보기 토글 · 현재 구간 강조) · v5.5.18: 상세 시트 캡처 사진 object-fit: contain(옛 합성 이미지 좌우 잘림 0) · v5.5.17: 건강 체크 통합 펼침 메뉴(안면 활력 + OCR) · 건강정보 도착 중요확인 알림 · 얼굴 사진 단독 크게(스마트 활력테이블 캡처 사진 + 메일과 동일한 정리 항목 표·측정 시각) · 건강 체크 기록(혈압·혈당·체온·체중 OCR 시험판) · v5.5.15 기능 유지
   [v5.5.15] 오늘의 이용 리포트에 메인 4카드 이용 시간 + 활동 포인트(오늘 +X P · 누적 Y P) · 받은 안부 '오늘 온 메시지' 카드 색 구분
   [v5.5.11] 받은 안부 (확인함)/(미확인) · 플로팅 < 뒤로가기 · 말로 전하기 홈 아이콘 · 님 중복 방지
   [v5.5.10] 테이블 전원/종료 실시간 연결 상태(presence) · '딩동댕' 알림음 ·
   사용자 이름 전체 실시간 동기화 · 말로 전하기 2×2([말하기]/[이어서 말하기]/[다시하기]/[뒤로가기]) ·
   v5.5.9 무료 백그라운드 상시 수신(Android 포그라운드 서비스 · Firestore REST 폴링) ·
   v5.5.8 알림·긴급 아코디언 · 대표 보호자(기기관리자) ·
   홈으로 돌아가기 → 마음On 시니어테이블 메인 UI(16:9 4카드) ·
   할머니비서 2/3 : 1/3 선택 화면 · 대표 보호자에게 한마디 전하기 자동 STT
   공통 웹 소스: GitHub Pages 테스트 페이지(family-test/) 와 Android APK(Capacitor) 가 함께 씁니다.

   가족 앱 (하단 3탭)
     홈·리포트  안심 상태 배지(테이블 이용 기록 기준: 이용 확인됨 / 안부 확인 권장 / 안부 확인 필요) · 안부 확인 배너([전화 걸기]) · 오늘의 테이블 이용 리포트 · 지난 리포트 · 최근 안부(위=이전, 아래=신규)
     대화       텍스트 전용 말풍선(읽음·전송 실패 [다시 보내기]) · 필터(전체/안부) · 입력 + [보내기]
     관리       내 정보·보호자 등록 · 테이블 사용자 정보 · 매일 리포트/미활동 기준(이 3개는 기본 접힘 아코디언) · 알림·긴급 사이렌 테스트 · 가족방 코드 · 어르신 화면 미리보기/체험

   어르신 화면 (초심플 흐름 + 전역 팝업 + 빨간 병원 [긴급연락])
     메인 UI    빨간 병원 [긴급연락](한 번 누르면 발송) · 최신 받은 안부(큰 글씨 + 읽어 주기) · [가족에게 말로 전하기] · 받은 안부 확인 · 홈으로 돌아가기
     말하기     누르면 즉시 STT 자동 시작 · 큰 텍스트 박스 + [듣고 있어요/말하기]/[다시 말하기] + 직접 수정 + [보낼 사람 고르기]   (녹음 없음 · STT 단독)
     보낼 사람  보호자 다중 선택 + [모두에게] + [전송하기] → 초기화면 즉시 복귀 + "전송했어요"
     전역 팝업  어느 화면에서든 가족 답장 도착 → "OOO님으로부터 안부연락이 왔습니다" [확인하기] → 메인 UI 큰 글씨

   보호자 긴급 사이렌
     어르신 [긴급연락] → 모든 보호자 화면에 전체 화면 빨간 알람 → 폰의 벨소리 모드 존중
     (normal=사이렌+진동 / vibrate=진동만 / silent=화면 표시만, 웹=사이렌+진동) → [확인] → 정지 + ackBy/ackAt 기록 + tel: 전화 연결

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
  var ESTEPS = ['main', 'home', 'choice', 'talk', 'select', 'inbox'];

  var state = {
    native: false, view: 'family', trial: false, tab: 'home', filter: 'all', estep: 'main', embed: false,
    listening: false, sel: [], selAll: false, pendingText: '',
    focusMsgId: null, popupMsgId: null, elderEmgId: null,
    lastTel: '', notifyState: 'web', lastListenId: '', demo: false,
    talkFrom: 'main',
    repDetail: null, repDetailOpener: '',
    vitalDetail: null, vitalDetailOpener: '',
    ocrScaleOpen: {},            /* v5.5.19: OCR 카드 [기준치 보기 ▾] 펼침 상태 (기록 id 별) */
    healthAlert: null,           /* v5.5.17: 건강정보 도착 중요 알림 배너 { kind, id, text, sub, count, at } */
    presence: { known: false, exists: false, online: false, lastHeartbeatAt: 0, source: '', updatedAt: 0, pendingOffAt: 0, lastAt: 0 },
    acc: { profile: false, parent: false, report: false, notify: false, health: false },
    ka: { loaded: false, supported: false, running: false, enabled: true, ignoring: true, roomId: '', pollIntervalSec: 6, lastPollAt: 0, lastError: '', lastRefresh: 0, lastKey: '' }
  };

  var data = null;
  var cloud = {
    forcedOff: false, app: null, db: null, roomId: '', status: 'local', ready: false, seq: 0,
    unsubs: [], pending: {}, known: {}, knownEmerg: {}, emgReady: false,
    healthBaselineAt: 0, knownVital: {}, knownOcr: {},   /* v5.5.17: 건강정보 신규 도착 판별(baseline 이후 신규 문서만 알림) */
    writingReport: false, error: '', readMarkTimers: {}
  };
  var alarm = { active: false, test: false, emgId: null, ctx: null, osc: null, gain: null, toneTimer: null, vibTimer: null, hi: false, mode: 'web', modeToken: 0 };
  var RECENT_ACTIVITY_MS = 5 * 60 * 1000;   /* v5.5.23: 방금(5분 이내) 활동이 있으면 전원 꺼짐 대신 '최근 활동 있음' */
  var PRESENCE_STALE_MS = 28000;   // v5.5.10: 25~30초 이상 heartbeat 응답이 없으면 전원 꺼짐으로 표시
  var PRESENCE_HEARTBEAT_MS = 10000; // v5.5.10: 테이블·어르신 화면이 10초마다 기록
  var CHIME_VOLUME_KEY = 'seniortable.sound.volume'; // v5.5.10: '딩동댕' 알림음 음량(0~100, 기본 80)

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
    if (hr < 24) return hr + '시간' + (min % 60 ? ' ' + (min % 60) + '분' : '') + ' 전';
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
      settings: { roomId: defRoom(), myMemberId: '', viewerId: '', pendingProfile: false, parentRole: '어머니', parentPhone: '', reportTimes: ['10:00', '20:00'], inactiveHours: 4, minUses: 1, primaryGuardianId: '', primaryGuardianName: '' },
      families: [], messages: [], outbox: [], activity: {}, reports: {}, emergencies: [],
      vitalResults: [], healthOcr: []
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
    if (!Array.isArray(d.vitalResults)) d.vitalResults = [];
    if (!Array.isArray(d.healthOcr)) d.healthOcr = [];
    return d;
  }
  function persist() { try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch (e) { } }

  function parentRole() { return (data && data.settings && data.settings.parentRole) || '어머니'; }
  /** v5.5.10: 테이블 사용자 이름(현재 표시 이름) — 대화 발신자 라벨·placeholder·헤더·리포트가 모두 이 값을 쓴다 */
  function elderName() { return parentRole(); }
  function parentPhone() { return String((data && data.settings && data.settings.parentPhone) || '').trim(); }
  function myMember() {
    if (!data) return null;
    var id = data.settings.myMemberId;
    if (id) { for (var i = 0; i < data.families.length; i++) if (data.families[i].id === id) return data.families[i]; }
    return null;
  }
  function memberLabel(f) { if (!f) return '보호자'; return (f.rel || '보호자') + (f.name ? ' ' + f.name : ''); }
  /* v5.5.11: 표시 이름 끝에 '님'이 이미 붙어 있으면 중복 호칭("김선생님님") 방지 */
  function appendNim(name) {
    var s = String(name == null ? '' : name).trim();
    if (!s) return '';
    return /님$/.test(s) ? s : (s + '님');
  }
  window.__sfAppendNim = appendNim;
  function getFamily(id) { for (var i = 0; i < (data.families || []).length; i++) if (data.families[i].id === id) return data.families[i]; return null; }

  /* ------------------------------------------- v5.5.8: 대표 보호자(기기관리자) */
  function firstRegisteredGuardian() {
    var list = (data && data.families) || [];
    for (var i = 0; i < list.length; i++) if (list[i].registered && list[i].name) return list[i];
    return null;
  }
  function explicitPrimaryName() { return String((data && data.settings && data.settings.primaryGuardianName) || '').trim(); }
  /** 미지정 시 첫 등록자 또는 '가족' 기본값 */
  function primaryGuardianName() {
    var n = explicitPrimaryName();
    if (n) return n;
    var f = firstRegisteredGuardian();
    if (f) return String(f.name || '').trim() || memberLabel(f);
    return '가족';
  }
  function effectivePrimaryId() {
    if (explicitPrimaryName()) return String((data.settings && data.settings.primaryGuardianId) || '');
    var f = firstRegisteredGuardian();
    return f ? f.id : '';
  }
  function setPrimaryGuardian(name, id) {
    name = String(name == null ? '' : name).trim();
    data.settings.primaryGuardianName = name;
    data.settings.primaryGuardianId = name ? String(id || '') : '';
    persist();
    renderAll();
    if (name) showPToast('대표 보호자를 "' + name + '"(으)로 지정했어요');
    else showPToast('대표 보호자 지정을 해제했어요 · 기본값으로 표시해요');
    if (cloud.status === 'online' && cloud.db) cloudWriteProfile();
  }
  function savePrimaryFromInput() {
    var name = ($('#mgPrimaryName').value || '').trim();
    if (!name) { showPToast('대표 보호자 이름을 먼저 적어 주세요'); return; }
    var id = '';
    (data.families || []).forEach(function (f) { if (!id && (f.name || '') === name) id = f.id; });
    setPrimaryGuardian(name, id);
  }
  function onPrimaryButtonClick(memberId) {
    var f = getFamily(memberId);
    if (!f) return;
    var isExplicit = explicitPrimaryName() && data.settings.primaryGuardianId === f.id;
    if (isExplicit) { setPrimaryGuardian('', ''); return; }
    setPrimaryGuardian(String(f.name || '').trim() || memberLabel(f), f.id);
    var inp = $('#mgPrimaryName'); if (inp) inp.value = String(f.name || '').trim() || memberLabel(f);
  }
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

  /* ==========================================================================
     v5.5.10 — '딩동댕' 알림음 (Web Audio API 합성 C5→E5→G5 · 따뜻하고 또렷한 차임)
     · localStorage 'seniortable.sound.volume' (0~100, 기본 80) 존중
     · 첫 사용자 터치/키 입력 시 AudioContext unlock/resume
     ========================================================================== */
  var chime = { ctx: null, unlocked: false, plays: 0 };
  function chimeVolume() {
    try {
      var raw = window.localStorage.getItem(CHIME_VOLUME_KEY);
      if (raw == null || raw === '') return 80;
      var v = Number(raw);
      if (isNaN(v)) return 80;
      return Math.max(0, Math.min(100, v));
    } catch (e) { return 80; }
  }
  function chimeAudioCtor() { try { return window.AudioContext || window.webkitAudioContext || null; } catch (e) { return null; } }
  function ensureChimeCtx() {
    if (chime.ctx) return chime.ctx;
    var AC = chimeAudioCtor();
    if (!AC) return null;
    try { chime.ctx = new AC(); } catch (e) { chime.ctx = null; }
    return chime.ctx;
  }
  function unlockChimeAudio() {
    var ctx = ensureChimeCtx();
    if (!ctx) return;
    try { if (ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume(); } catch (e) { }
    chime.unlocked = true;
  }
  function playChime() {
    var vol = chimeVolume();
    if (vol <= 0) return false;
    var ctx = ensureChimeCtx();
    if (!ctx) return false;
    try { if (ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume(); } catch (e) { }
    var t0 = (ctx.currentTime || 0) + 0.02;
    var notes = [523.25, 659.25, 783.99]; // C5 → E5 → G5
    try {
      notes.forEach(function (freq, i) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0 + i * 0.21);
        var peak = Math.max(0.0001, (vol / 100) * 0.42);
        gain.gain.setValueAtTime(0.0001, t0 + i * 0.21);
        gain.gain.exponentialRampToValueAtTime(peak, t0 + i * 0.21 + 0.025);
        gain.gain.exponentialRampToValueAtTime(peak * 0.55, t0 + i * 0.21 + 0.13);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.21 + 0.62);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t0 + i * 0.21);
        osc.stop(t0 + i * 0.21 + 0.66);
      });
      chime.plays += 1;
      return true;
    } catch (e) { return false; }
  }
  window.SeniorChime = { play: playChime, getVolume: chimeVolume, unlock: unlockChimeAudio };
  window.__playChime = playChime;
  (function () {
    var unlock = function () { unlockChimeAudio(); };
    try {
      document.addEventListener('pointerdown', unlock, { passive: true });
      document.addEventListener('touchstart', unlock, { passive: true });
      document.addEventListener('keydown', unlock);
      document.addEventListener('click', unlock, { passive: true });
    } catch (e) { }
  })();

  /* ==========================================================================
     v5.5.10 — 테이블 전원/연결 상태(presence)
     families/{roomId}/status/presence : { online, lastHeartbeatAt, source, updatedAt }
     · 기록: 시니어테이블 메인('main') · family-test/내장 가족모듈 어르신 화면('elder-web') 이 10초마다
     · 읽기: 가족앱 헤더가 onSnapshot + 10초 타이머로 재검사 → online===false 또는 25~30초 무응답이면 전원 꺼짐
     ========================================================================== */
  function presenceSourceKind() { return state.embed ? 'elder-web' : 'elder-web'; }
  function presenceEligible() {
    // 가족앱 단독 어르신 화면 / 나란히 보기(PC) / 메인앱 내장 가족모듈(embed) 은 테이블(어르신 화면)을 띄운 것
    if (state.embed) return true;
    return state.view === 'elder' || state.view === 'both';
  }
  function presenceRoomId() { return cloud.roomId || currentRoomId(); }
  function presenceDocData(online) {
    var now = Date.now();
    return { online: !!online, lastHeartbeatAt: now, source: presenceSourceKind(), updatedAt: now };
  }
  function writePresenceSDK(online) {
    if (cloud.status !== 'online' || !cloud.db) return;
    try {
      cloudRoomPath().collection('status').doc('presence').set(presenceDocData(online), { merge: true }).catch(function () { });
    } catch (e) { }
  }
  function writePresenceBeacon(online) {
    // 페이지 닫힘/백그라운드 — best-effort (keepalive REST PATCH)
    try {
      var cfg = cloudConfig(); if (!cfg) return;
      var pid = cfg.firebaseConfig.projectId, key = cfg.firebaseConfig.apiKey;
      var room = presenceRoomId();
      var url = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(pid) + '/databases/(default)/documents/families/' + encodeURIComponent(room) + '/status/presence?key=' + encodeURIComponent(key)
        + '&updateMask.fieldPaths=online&updateMask.fieldPaths=lastHeartbeatAt&updateMask.fieldPaths=source&updateMask.fieldPaths=updatedAt';
      var now = Date.now();
      var body = JSON.stringify({ fields: { online: { booleanValue: !!online }, lastHeartbeatAt: { integerValue: String(now) }, source: { stringValue: presenceSourceKind() }, updatedAt: { integerValue: String(now) } } });
      fetch(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true }).catch(function () { });
    } catch (e) { }
  }
  var presenceTimer = null;
  function presenceBeat(force) {
    if (!presenceEligible()) return;
    if (cloud.status !== 'online' || !cloud.db) return;
    if (document.visibilityState === 'hidden') return;
    var p = state.presence; var now = Date.now();
    if (!force && now - (p.lastAt || 0) < PRESENCE_HEARTBEAT_MS - 250) return;
    p.lastAt = now;
    writePresenceSDK(true);
  }
  function startPresenceLoop() {
    if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; }
    if (!presenceEligible()) return;
    presenceTimer = setInterval(function () { presenceBeat(false); }, PRESENCE_HEARTBEAT_MS);
  }
  function onPresenceVisibility(vis) {
    if (!presenceEligible()) return;
    if (vis) { presenceBeat(true); }
    else if (cloud.status === 'online') { writePresenceBeacon(false); }
  }
  window.__sfPresenceOffline = function () { if (presenceEligible() && cloud.status === 'online') { writePresenceBeacon(false); } };
  window.__sfPresenceOnline = function () { if (presenceEligible()) { presenceBeat(true); } };
  function onPresenceSnap(snap) {
    var p = state.presence; var now = Date.now();
    p.known = true; p.lastAt = now;
    if (snap && snap.exists) {
      var d = snap.data() || {};
      p.exists = true;
      p.online = d.online !== false;
      p.lastHeartbeatAt = Number(d.lastHeartbeatAt) || 0;
      p.source = String(d.source || '');
      p.updatedAt = Number(d.updatedAt) || 0;
    } else { p.exists = false; p.online = false; p.lastHeartbeatAt = 0; p.source = ''; p.updatedAt = 0; }
    p.pendingOffAt = 0;
    renderPresence();
  }
  /* v5.5.23: 오늘(전체 날짜 포함) 활동 문서에서 가장 최근 활동 시각 */
  function recentActivityAt() {
    var last = 0;
    try {
      Object.keys(data.activity || {}).forEach(function (k) {
        var v = data.activity[k]; if (!v) return;
        var t = Number(v.lastAt) || 0;
        if (t > last) last = t;
        (Array.isArray(v.items) ? v.items : []).forEach(function (it) { var a = Number(it && it.at) || 0; if (a > last) last = a; });
        (Array.isArray(v.cardItems) ? v.cardItems : []).forEach(function (it) { var a = Number(it && it.at) || 0; if (a > last) last = a; });
      });
    } catch (e) { }
    return last;
  }
  function presenceEffectiveOnline() {
    var p = state.presence; var now = Date.now();
    if (!p.known) return 'unknown';
    if (!p.exists) return 'wait';
    var hb = p.lastHeartbeatAt || p.updatedAt || 0;
    if (hb && (now - hb) > PRESENCE_STALE_MS) return 'offline';
    if (p.online === false) {
      // 페이지 이동 직전의 online:false 는 잠깐(2초) 유예 — 곧 새 화면이 online:true 를 다시 기록한다
      if (!p.pendingOffAt) { p.pendingOffAt = now + 2000; setTimeout(function () { if (cloud.status === 'online' || state.presence.known) renderPresence(); }, 2100); }
      if (now < p.pendingOffAt) return 'online';
      return 'offline';
    }
    return 'online';
  }
  function renderPresence() {
    var app = $('#app'); if (!app) return;
    var sub = $('#pSub'); if (!sub) return;
    var st = cloud.status;
    if (st !== 'online' && !state.presence.known) { app.dataset.presence = ''; sub.classList.remove('offline'); sub.classList.remove('waiting'); return; }
    var eff = presenceEffectiveOnline();
    var name = elderName();
    var conn = $('#pConn');
    if (eff === 'unknown') { app.dataset.presence = ''; if (conn) conn.textContent = '연결됨'; sub.classList.remove('offline'); sub.classList.remove('waiting'); return; }
    if (eff === 'wait') {
      app.dataset.presence = 'wait';
      if (conn) conn.textContent = '시니어테이블 연결 대기 중';
      sub.classList.add('waiting'); sub.classList.remove('offline');
      return;
    }
    if (eff === 'offline') {
      /* v5.5.23: heartbeat 가 잠깐 끊겨도 최근 5분 안에 활동(이용) 기록이 있으면 '전원 꺼짐'으로 단정하지 않는다 */
      var recentAt = recentActivityAt();
      if (recentAt && (Date.now() - recentAt) <= RECENT_ACTIVITY_MS) {
        app.dataset.presence = 'recent';
        if (conn) conn.textContent = '최근 활동 있음 · 전원 연결 확인 중';
        sub.classList.add('waiting'); sub.classList.remove('offline');
        return;
      }
      app.dataset.presence = 'offline';
      if (conn) conn.textContent = '시니어테이블 전원이 꺼져있습니다';
      sub.classList.add('offline'); sub.classList.remove('waiting');
      return;
    }
    app.dataset.presence = 'online';
    if (conn) conn.textContent = '연결됨';
    sub.classList.remove('offline'); sub.classList.remove('waiting');
    var pr = $('#pParentRole'); if (pr) pr.textContent = name;
  }
  window.__sfSetPresence = function (d) {
    // 검증용 훅(로컬 Playwright 에서 실제 스냅샷 대신 주입)
    if (d === 'wait') { state.presence = { known: true, exists: false, online: false, lastHeartbeatAt: 0, source: '', updatedAt: 0, pendingOffAt: 0, lastAt: Date.now() }; }
    else if (d == null) { state.presence = { known: false, exists: false, online: false, lastHeartbeatAt: 0, source: '', updatedAt: 0, pendingOffAt: 0, lastAt: 0 }; }
    else { state.presence.known = true; state.presence.exists = true; state.presence.online = d.online !== false; state.presence.lastHeartbeatAt = Number(d.lastHeartbeatAt) || 0; state.presence.source = String(d.source || 'main'); state.presence.updatedAt = Number(d.updatedAt) || 0; state.presence.pendingOffAt = 0; state.presence.lastAt = Date.now(); }
    renderPresence();
  };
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
    if (st !== 'online') { var sub0 = $('#pSub'); if (sub0) { sub0.classList.remove('offline'); sub0.classList.remove('waiting'); } if (app) app.dataset.presence = ''; }
    if (typeof renderPresence === 'function') renderPresence();
    if (st === 'online') { startPresenceLoop(); presenceBeat(true); }
  }
  function cloudDisconnect() {
    cloud.seq += 1;
    (cloud.unsubs || []).forEach(function (u) { try { u(); } catch (e) { } });
    cloud.unsubs = [];
    cloud.ready = false; cloud.known = {}; cloud.pending = {}; cloud.emgReady = false; cloud.knownEmerg = {};
    state.presence = { known: false, exists: false, online: false, lastHeartbeatAt: 0, source: '', updatedAt: 0, pendingOffAt: 0, lastAt: 0 };
  }

  function cloudConnect() {
    cloudDisconnect();
    cloud.roomId = currentRoomId();
    cloud.error = '';
    syncKeepAlive();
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
      // v5.5.10: 테이블 전원/연결 상태(presence) 실시간 구독
      cloud.unsubs.push(roomRef.collection('status').doc('presence').onSnapshot(guard(onPresenceSnap), onErr));
      // v5.5.16: 스마트 활력테이블 → 가족앱 (안면 활력 체크 결과·캡처 · OCR 시험판 건강 체크)
      cloud.unsubs.push(roomRef.collection('vital_results').orderBy('createdAt', 'desc').limit(20).onSnapshot(guard(onVitalSnap), onErr));
      cloud.unsubs.push(roomRef.collection('health_ocr').orderBy('createdAt', 'desc').limit(20).onSnapshot(guard(onHealthOcrSnap), onErr));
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
      id: m.id, from: 'elder', senderId: '', senderName: m.senderName || elderName(), senderRole: 'elder',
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
    if (newElder.length) markKeepAliveSeen(newElder.map(function (m) { return m.id; }));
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
    if (data.settings.primaryGuardianId) {
      var pg = getFamily(data.settings.primaryGuardianId);
      if (pg && String(pg.name || '').trim()) data.settings.primaryGuardianName = String(pg.name).trim();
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
    syncKeepAlive();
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
      // v5.5.10: 테이블 사용자 이름(elderName / userDisplayName) 최우선 — 수정하면 모든 표시처가 즉시 바뀐다
      if (typeof d.parentRole === 'string' && d.parentRole.trim()) data.settings.parentRole = d.parentRole.trim();
      var newName = String(d.elderName || d.userDisplayName || '').trim();
      if (newName) data.settings.parentRole = newName;
      if (typeof d.parentPhone === 'string') data.settings.parentPhone = d.parentPhone.trim();
      var rt = validReportTimes(d.reportTimes); if (rt.length) data.settings.reportTimes = rt;
      if (typeof d.inactiveHours === 'number' && d.inactiveHours >= 1) data.settings.inactiveHours = Math.round(d.inactiveHours);
      if (typeof d.minUses === 'number' && d.minUses >= 0) data.settings.minUses = Math.round(d.minUses);
      if (typeof d.primaryGuardianName === 'string') data.settings.primaryGuardianName = d.primaryGuardianName.trim();
      if (typeof d.primaryGuardianId === 'string') data.settings.primaryGuardianId = d.primaryGuardianId.trim();
    }
    persist();
    renderAll();
    checkDailyReport();
  }
  function profileDoc() {
    return {
      parentRole: data.settings.parentRole || '', elderName: data.settings.parentRole || '', userDisplayName: data.settings.parentRole || '', parentPhone: data.settings.parentPhone || '',
      reportTimes: validReportTimes(data.settings.reportTimes), inactiveHours: Number(data.settings.inactiveHours) || 4,
      minUses: (data.settings.minUses == null ? 1 : Number(data.settings.minUses)),
      primaryGuardianName: explicitPrimaryName(), primaryGuardianId: String(data.settings.primaryGuardianId || ''),
      updatedAt: Date.now()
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
        items: Array.isArray(d.items) ? d.items.map(function (it) { return { type: String(it.type || ''), label: String(it.label || ''), at: Number(it.at) || 0 }; }) : [],
        /* v5.5.20: 메인 앱(card-usage.js)이 기록한 4대 카드·세부 활동 로그 — 항목별 이용 내역·최근 활동에 합쳐 표시 */
        cardItems: Array.isArray(d.cardItems) ? d.cardItems.map(function (it) { return { type: String(it.type || ''), label: String(it.label || ''), at: Number(it.at) || 0 }; }) : [],
        /* v5.5.15: 테이블 4카드 이용 시간·활동 포인트 (card-usage.js 가 같은 activity 문서에 기록) */
        cards: normCards(d.cards), points: normPoints(d.points)
      };
    });
    data.activity = next;
    persist();
    renderHome();
    if (typeof renderPresence === 'function') renderPresence();
    checkDailyReport();
  }
  function onReportsSnap(snap) {
    var next = {};
    snap.docs.forEach(function (ds) {
      var d = ds.data() || {};
      var date = String(d.date || ds.id);
      next[date] = {
        date: date, slot: String(d.slot || '10:00'), count: Number(d.count) || 0, firstAt: Number(d.firstAt) || 0, lastAt: Number(d.lastAt) || 0,
        summary: String(d.summary || ''), comment: String(d.comment || ''), generatedAt: Number(d.generatedAt) || 0,
        cards: normCards(d.cards), points: normPoints(d.points)
      };
    });
    data.reports = next;
    persist();
    renderHome();
  }

  /* ==========================================================================
     v5.5.16 — 오늘의 안면 활력 체크(families/{room}/vital_results)
                건강 체크 기록(families/{room}/health_ocr · OCR 시험판)
     ========================================================================== */
  function numOr0(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function normVital(d, id) {
    d = d || {};
    return {
      id: id || String(d.id || ''), sessionId: String(d.sessionId || ''), createdAt: numOr0(d.createdAt), measuredAt: numOr0(d.measuredAt) || numOr0(d.createdAt),
      measuredAtText: String(d.measuredAtText || ''), userName: String(d.userName || ''),
      stage: numOr0(d.stage), stageName: String(d.stageName || ''), rangeLabel: String(d.rangeLabel || ''),
      weatherEmoji: String(d.weatherEmoji || ''), weatherName: String(d.weatherName || ''), totalScore: numOr0(d.totalScore),
      avgHeart: numOr0(d.avgHeart), avgBreath: numOr0(d.avgBreath), avgBlink: numOr0(d.avgBlink),
      avgEmotion: numOr0(d.avgEmotion), avgPosture: numOr0(d.avgPosture),
      eyeOpenPct: numOr0(d.eyeOpenPct), smilePct: numOr0(d.smilePct),
      shoulderAngleDeg: numOr0(d.shoulderAngleDeg), neckForwardScore: numOr0(d.neckForwardScore),
      gazeReactionMs: numOr0(d.gazeReactionMs), gazeFocusScore: numOr0(d.gazeFocusScore),
      gazeGuideTitle: String(d.gazeGuideTitle || ''), gazeGuideDesc: String(d.gazeGuideDesc || ''),
      sympatheticPct: numOr0(d.sympatheticPct), parasympatheticPct: numOr0(d.parasympatheticPct),
      ansGrade: String(d.ansGrade || ''), ansBalanceScore: numOr0(d.ansBalanceScore),
      voicePrompt: String(d.voicePrompt || ''), fullCombinedText: String(d.fullCombinedText || ''),
      detailLine1: String(d.detailLine1 || ''), detailLine2: String(d.detailLine2 || ''),
      message: String(d.message || ''), capture: String(d.capture || ''), captureKB: numOr0(d.captureKB)
    };
  }
  function normOcr(d, id) {
    d = d || {};
    return {
      id: id || String(d.id || ''), createdAt: numOr0(d.createdAt), measuredAt: numOr0(d.measuredAt) || numOr0(d.createdAt),
      type: String(d.type || 'bp'), label: String(d.label || '혈압'), unit: String(d.unit || ''), text: String(d.text || ''),
      systolic: numOr0(d.systolic), diastolic: numOr0(d.diastolic), pulse: numOr0(d.pulse), value: numOr0(d.value),
      recognizedText: String(d.recognizedText || ''), confidence: numOr0(d.confidence), userName: String(d.userName || ''),
      source: String(d.source || ''), engine: String(d.engine || ''), engineLabel: String(d.engineLabel || ''), model: String(d.model || '')
    };
  }
  /* v5.5.17: 건강정보 신규 도착 감지 — 초기 로드(과거 기록)는 알리지 않고, baseline 이후 새 문서만 "중요확인" 알림 */
  function healthBaseline() { if (!cloud.healthBaselineAt) cloud.healthBaselineAt = Date.now(); return cloud.healthBaselineAt; }
  function applyHealthResults(kind, list) {
    var isVital = kind === 'vital';
    if (isVital) list = dedupeVitals(list);   /* v5.5.20: 중복 측정 제거 후 목록·건수 표시 */
    var known = isVital ? cloud.knownVital : cloud.knownOcr;
    var base = healthBaseline();
    var fresh = [];
    list.forEach(function (x) {
      if (!x || !x.id || known[x.id]) return;
      known[x.id] = true;
      var ts = Number(x.createdAt || x.measuredAt || 0);
      if (ts && ts >= base - 1500) fresh.push(x);
    });
    if (isVital) data.vitalResults = list; else data.healthOcr = list;
    persist(); renderHome();
    if (fresh.length) onHealthInfoArrived(kind, fresh[0], fresh);
  }
  /* v5.5.20: 안면 활력 결과 중복 제거 — sessionId(있으면) 또는 분 단위 측정 시각 + 단계 + 점수 기준
     (자동 전송 + 수동 재전송으로 같은 측정이 두 문서로 저장된 경우 목록에 2줄씩 보이던 문제) */
  function vitalDedupeKey(v) {
    v = v || {};
    if (v.sessionId) return 'sid:' + v.sessionId;
    return 'm:' + Math.floor((Number(v.measuredAt) || Number(v.createdAt) || 0) / 60000) + '|' + (v.stage || 0) + '|' + (v.totalScore || 0);
  }
  function dedupeVitals(list) {
    var seen = {}, out = [];
    (list || []).forEach(function (v) {
      if (!v) return;
      var k = vitalDedupeKey(v);
      if (seen[k] != null) {
        var i = seen[k];
        /* 같은 측정 중복 → 더 최근에 저장된 문서(createdAt 큰 쪽)로 대체 */
        if ((v.createdAt || 0) > (out[i].createdAt || 0)) out[i] = v;
        return;
      }
      seen[k] = out.length;
      out.push(v);
    });
    return out.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }
  function onVitalSnap(snap) {
    var list = snap.docs.map(function (ds) { return normVital(ds.data(), ds.id); });
    list.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    applyHealthResults('vital', list);
  }
  function onHealthOcrSnap(snap) {
    var list = snap.docs.map(function (ds) { return normOcr(ds.data(), ds.id); });
    list.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    applyHealthResults('ocr', list);
  }
  window.__sfSetVitalResults = function (list) {
    applyHealthResults('vital', (list || []).map(function (x) { return normVital(x, x.id); }).sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }));
  };
  window.__sfSetHealthOcr = function (list) {
    applyHealthResults('ocr', (list || []).map(function (x) { return normOcr(x, x.id); }).sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }));
  };

  /* v5.5.17 — "중요확인 : \"{이름}님이 건강정보를 보내셨습니다\"" 인앱 배너 + 네이티브 로컬 알림 */
  function healthInfoSender(item) {
    var nm = String((item && item.userName) || '').trim();
    if (!nm || nm === '미등록 사용자') nm = elderName();
    return appendNim(nm);
  }
  function healthInfoText(item) { return '중요확인 : "' + healthInfoSender(item) + '이 건강정보를 보내셨습니다"'; }
  function healthInfoSub(kind, item, count) {
    if (kind === 'vital') {
      return String((item.weatherEmoji ? item.weatherEmoji + ' ' : '') + item.stage + '단계 · ' + item.stageName + ' · 종합 ' + item.totalScore + '점 · ' + fmtClock(item.measuredAt || item.createdAt || Date.now()));
    }
    return String((item.label || '건강 체크') + ' ' + (item.text || '') + (item.engineLabel ? ' · ' + item.engineLabel : '') + ' · ' + fmtClock(item.measuredAt || item.createdAt || Date.now()));
  }
  function onHealthInfoArrived(kind, item, freshList) {
    if (!item) return;
    var text = healthInfoText(item);
    var sub = healthInfoSub(kind, item, (freshList || [item]).length);
    state.healthAlert = { kind: kind, id: String(item.id || ''), text: text, sub: sub, count: (freshList || [item]).length, at: Date.now() };
    window.__sfLastHealthAlert = state.healthAlert;
    window.__sfHealthAlertLog = window.__sfHealthAlertLog || [];
    window.__sfHealthAlertLog.push({ kind: kind, id: String(item.id || ''), text: text, sub: sub, at: Date.now() });
    renderHealthAlert();
    try { if (typeof playChime === 'function') playChime(); } catch (e) { }
    try {
      var n = getNativeNotify();
      if (n && state.native && typeof n.show === 'function') {
        var res = n.show({ title: '중요확인', body: text.replace(/^중요확인 : /, ''), id: 'health-' + kind + '-' + String(item.id || Date.now()) });
        if (res && typeof res.then === 'function') res.catch(function () { });
      }
    } catch (e) { }
    if (!(familyVisible() && state.tab === 'home')) showPToast(text);
  }
  function renderHealthAlert() {
    var el = $('#healthAlertBanner'); if (!el) return;
    var a = state.healthAlert;
    if (!a) { el.hidden = true; el.removeAttribute('data-kind'); el.removeAttribute('data-id'); return; }
    var t = $('#healthAlertText'); if (t) t.textContent = a.text;
    var s2 = $('#healthAlertSub'); if (s2) s2.textContent = a.sub || '';
    el.hidden = false; el.dataset.kind = a.kind; el.dataset.id = a.id || '';
  }
  function closeHealthAlert() {
    state.healthAlert = null;
    renderHealthAlert();
  }
  function onHealthAlertOpen() {
    var a = state.healthAlert; if (!a) return;
    var kind = a.kind, id = a.id;
    closeHealthAlert();
    switchTab('home');
    if (kind === 'vital') {
      openVitalDetail(id);
      return;
    }
    setAccordion('health', true);
    setTimeout(function () {
      var wrap = $('#ocrExpandWrap'); if (wrap && wrap.scrollIntoView) { try { wrap.scrollIntoView({ block: 'center' }); } catch (e) { } }
      var li = document.querySelector('#ocrList .ocr-item[data-ocr-id="' + String(id).replace(/"/g, '') + '"]');
      if (!li) li = document.querySelector('#ocrList .ocr-item');
      if (li) { li.classList.add('pulse'); setTimeout(function () { li.classList.remove('pulse'); }, 1800); }
    }, 320);
  }
  window.__sfHealthAlert = { close: closeHealthAlert, open: onHealthAlertOpen, get: function () { return state.healthAlert; } };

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
  /* v5.5.20: 가족 이벤트(items: 말로 전하기·안부 듣기·긴급연락) + 메인 앱 활동 로그(cardItems: 4대 카드·안면체크·두뇌놀이·OCR) 합본 (오래된 순) */
  function activityItemsOf(act) {
    if (!act) return [];
    var a = Array.isArray(act.items) ? act.items : [];
    var b = Array.isArray(act.cardItems) ? act.cardItems : [];
    return a.concat(b).filter(function (it) { return it && (it.label || it.type); })
      .sort(function (x, y) { return (Number(x.at) || 0) - (Number(y.at) || 0); });
  }
  /* v5.5.23: 같은 활동은 수치·점수가 달라도 한 항목으로 묶는다
     예) '기기 화면 읽기 · 혈당 (혈당 81 mg/dL)' → '기기 화면 읽기 · 혈당' · '안면 활력 체크 (1단계 · 91점)' → '안면 활력 체크' */
  function normActivityLabel(label) {
    var l = String(label == null ? '' : label).replace(/\s+/g, ' ').trim();
    if (!l) return '이용';
    for (var i = 0; i < 3; i++) {
      var n = l.replace(/\s*\([^()]*\)\s*$/, '').trim();
      if (n === l || !n) break;
      l = n;
    }
    l = l.replace(/^(혈당|혈압|체온|체중)\s*\(\1/, '$1');
    return l || '이용';
  }
  function groupActivityCounts(items) {
    var map = {}, order = [];
    (items || []).forEach(function (it) {
      var l = normActivityLabel(it && (it.label || it.type));
      if (!map[l]) { map[l] = 0; order.push(l); }
      map[l] += 1;
    });
    order.sort(function (a, b) { return map[b] - map[a]; });
    return order.map(function (k) { return { label: k, count: map[k] }; });
  }
  function summarizeItems(items) {
    if (!items || !items.length) return '';
    return groupActivityCounts(items).map(function (g) { return g.label + ' ' + g.count + '회'; }).join(' · ');
  }
  /** v0.2.1: 건강·상태를 단정하지 않고 '활동 기록'만 객관적으로 전한다 (v5.5.23: 활동 기록 기준) */
  function reportComment(count) {
    if (!count) return '오늘은 아직 활동 기록이 없어요. 시간이 되실 때 안부 연락해 보세요.';
    if (count < 3) return '오늘 활동 기록이 ' + count + '회예요. 시간이 되실 때 안부 연락해 보세요.';
    return '오늘 활동 기록이 ' + count + '회예요.';
  }
  function buildReport(date, act, slot, genAt) {
    var count = (act && act.count) || 0;
    var allItems = activityItemsOf(act);
    if (allItems.length > count) count = allItems.length;
    return {
      date: date, slot: slot || '10:00', count: count, firstAt: (act && act.firstAt) || 0, lastAt: (act && act.lastAt) || 0,
      summary: summarizeItems(allItems), comment: reportComment(count), generatedAt: genAt || Date.now(),
      /* v5.5.15: 카드별 이용 시간·활동 포인트 스냅샷(있을 때만) */
      cards: normCards(act && act.cards), points: normPoints(act && act.points)
    };
  }
  function recordActivity(type, label) {
    var date = todayKey(), now = Date.now();
    var a = data.activity[date];
    if (!a) a = data.activity[date] = { date: date, count: 0, firstAt: 0, lastAt: 0, items: [] };
    a.count = (a.count || 0) + 1;
    if (!a.firstAt) a.firstAt = now;
    a.lastAt = now;
    a.items = (a.items || []).concat([{ type: type, label: label, at: now }]).slice(-30);   /* v5.5.20: 최근 30건 보관 */
    persist();
    renderHome();
    if (cloud.status === 'online' && cloud.db) {
      /* v5.5.15: merge — 테이블이 같은 activity 문서에 기록한 cards/points 필드를 지우지 않는다 */
      try { cloudRoomPath().collection('activity').doc(date).set({ date: date, count: a.count, firstAt: a.firstAt, lastAt: a.lastAt, items: a.items, updatedAt: now }, { merge: true }).catch(function () { }); } catch (e) { }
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
    // v5.5.20: 가족 이벤트(count)가 없어도 메인 앱 활동 로그(cardItems: 카드·안면체크·두뇌놀이·OCR)가 있으면 리포트 생성
    if (!act || (!(act.count > 0) && !activityItemsOf(act).length)) return;
    act = { count: act.count || 0, firstAt: act.firstAt || 0, lastAt: act.lastAt || 0, items: act.items || [], cardItems: act.cardItems || [], cards: normCards(act.cards), points: normPoints(act.points) };
    var rep = buildReport(today, act, slot);
    // 같은 슬롯이라도 오늘 사용 기록이 바뀌었으면 리포트를 최신으로 다시 정리 (실시간 반영)
    var curCards = JSON.stringify((cur && cur.cards) || null), newCards = JSON.stringify(rep.cards || null);
    var curPts = JSON.stringify((cur && cur.points) || null), newPts = JSON.stringify(rep.points || null);
    if (cur && cur.slot === slot && cur.count === rep.count && cur.summary === rep.summary && cur.lastAt === rep.lastAt && curCards === newCards && curPts === newPts) return;
    data.reports[today] = rep;
    persist();
    renderHome();
    if (cloud.status === 'online' && cloud.db) {
      cloud.writingReport = true;
      try {
        cloudRoomPath().collection('reports').doc(today).set({ date: rep.date, slot: rep.slot, count: rep.count, firstAt: rep.firstAt, lastAt: rep.lastAt, summary: rep.summary, comment: rep.comment, generatedAt: rep.generatedAt, cards: rep.cards || null, points: rep.points || null })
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
  /** v5.5.12: '확인(ack)'된 긴급연락은 응급상황에서 제외한다 — 확인 후 홈·리포트로 돌아오면 빨간 응급 카드가 해제된다. */
  function activeEmergency() {
    var best = null;
    (data.emergencies || []).forEach(function (e) {
      if (e.status === 'active') { if (!best || e.createdAt > best.createdAt) best = e; }
    });
    return best;
  }
  /** v5.5.12: 최근 24시간 내 확인(ack) 완료된 긴급연락 — 정상 카드의 보조 줄에 이력만 차분히 표시 */
  function resolvedEmergencyNote() {
    var now = Date.now(), res = null;
    (data.emergencies || []).forEach(function (e) {
      if (e.status === 'ack' && e.ackAt && (now - e.ackAt) < 24 * 3600000) { if (!res || e.ackAt > res.ackAt) res = e; }
    });
    if (!res) return '';
    var when = todayKey(res.ackAt) === todayKey(now) ? fmtClock(res.ackAt) : (fmtDateShort(todayKey(res.ackAt)) + ' ' + fmtClock(res.ackAt));
    return '긴급연락 확인 완료 · ' + when + (res.ackBy ? ' (' + res.ackBy + ')' : '');
  }
  function computeSafety() {
    var role = parentRole();
    var emg = activeEmergency();
    if (emg) return { level: 'emergency', title: role + ' 긴급연락이 왔어요', badge: '긴급 연락 발생', sub: '긴급연락 · ' + fmtTime(emg.createdAt) };
    var inact = inactivity();
    var sub = inact.lastAt ? ('마지막 활동 · ' + fmtTime(inact.lastAt) + ' (' + fmtAgo(inact.lastAt) + ')') : '마지막 활동 · 없음';
    if (inact.low) {
      var todayLow = inact.todayCount < inact.minUses;
      var longGap = inact.lastAt > 0 && (Date.now() - inact.lastAt) > inact.hours * 3600000;
      if (!todayLow && longGap) return { level: 'warn', title: '장시간 미활동 · 안부 확인 필요', badge: '안부 확인 필요', sub: sub, reason: 'long' };
      return { level: 'warn', title: '최근 활동 없음 · 안부 확인 권장', badge: '안부 확인 권장', sub: sub, reason: 'low' };
    }
    return { level: 'calm', title: role + ' 활동 기록이 있어요', badge: '활동 기록 확인됨', sub: sub };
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
  function getNativeKeepAlive() { var p = nativePlugins(); return (p && p.FamilyKeepAlive) || null; }

  /* ------------------------------------------- v5.5.9: 백그라운드 상시 수신(무료 포그라운드 서비스) */
  function keepAliveAvailable() { return !!(state.native && getNativeKeepAlive()); }
  function applyKeepAliveStatus(res) {
    if (!res) return;
    var ka = state.ka;
    ka.loaded = true;
    ka.supported = !!res.supported;
    ka.running = !!res.running;
    ka.enabled = res.enabled !== false;
    ka.ignoring = res.ignoringBatteryOptimizations !== false;
    ka.roomId = String(res.roomId || ka.roomId || '');
    ka.pollIntervalSec = Number(res.pollIntervalSec) || 6;
    ka.lastPollAt = Number(res.lastPollAt) || 0;
    ka.lastError = String(res.lastError || '');
    ka.lastRefresh = Date.now();
    renderKeepAlive();
  }
  function renderKeepAlive() {
    var card = $('#mgKeepAliveCard'); if (!card) return;
    var avail = keepAliveAvailable();
    var sw = $('#mgKaToggle'), st = $('#mgKaStatus');
    var on = avail ? state.ka.enabled !== false : true;
    if (sw) {
      sw.disabled = !avail;
      sw.classList.toggle('on', on);
      sw.setAttribute('aria-checked', on ? 'true' : 'false');
    }
    card.dataset.ka = !avail ? 'web' : (!on ? 'off' : (state.ka.running ? 'on' : 'wait'));
    if (st) {
      if (!avail) st.textContent = '안드로이드 앱(APK) 설치 시 사용 가능해요';
      else if (!on) st.textContent = '꺼짐';
      else if (state.ka.running) st.textContent = '실행 중 · 방 ' + (state.ka.roomId || currentRoomId()) + (state.ka.ignoring ? '' : ' · 절전 예외 필요');
      else st.textContent = '켜는 중… · 방 ' + (state.ka.roomId || currentRoomId());
    }
  }
  function syncKeepAlive() {
    var n = getNativeKeepAlive();
    if (!state.native || !n || typeof n.syncConfig !== 'function') { renderKeepAlive(); return; }
    if (!state.ka.loaded) return;
    if (!data) return;
    try {
      var me = myMember();
      var payload = {
        enabled: state.ka.enabled !== false,
        roomId: currentRoomId(),
        role: (state.native && state.view === 'elder') ? 'senior' : 'guardian',
        myMemberId: me ? me.id : String((data.settings && data.settings.myMemberId) || ''),
        myName: me ? String(me.name || '') : '',
        parentRole: parentRole()
      };
      var key = [payload.enabled, payload.roomId, payload.role, payload.myMemberId, payload.myName, payload.parentRole].join('|');
      if (key === state.ka.lastKey) return;
      state.ka.lastKey = key;
      var p = n.syncConfig(payload);
      if (p && typeof p.then === 'function') p.then(function (res) {
        applyKeepAliveStatus(res);
        if (res && res.enabled && !res.running) setTimeout(function () { refreshKeepAliveStatus(true); }, 800);
      }, function () { });
    } catch (e) { }
  }
  function refreshKeepAliveStatus(force) {
    if (!keepAliveAvailable()) { renderKeepAlive(); return; }
    var ka = state.ka;
    if (!force && ka.lastRefresh && (Date.now() - ka.lastRefresh) < 1500) return;
    var n = getNativeKeepAlive();
    try {
      var p = n.getStatus();
      if (p && typeof p.then === 'function') p.then(applyKeepAliveStatus, function () { });
    } catch (e) { }
  }
  /* ==========================================================================
     v5.5.23: 긴급연락 알람 진단 (관리 탭) — 권한·배터리 최적화·전체 화면 알림·벨소리/볼륨·최근 실행 로그·5초 후 백그라운드 테스트
     ========================================================================== */
  function alarmDiagNative() {
    var n = getNativeNotify();
    return (state.native && n && typeof n.getAlarmDiagnostics === 'function') ? n : null;
  }
  function fmtAlarmTs(ts) {
    ts = Number(ts) || 0;
    if (!ts) return '없음';
    try { return vitalDateLabel(ts); } catch (e) { return new Date(ts).toLocaleString(); }
  }
  function alarmModeKo(mode) {
    if (mode === 'normal') return '소리 모드';
    if (mode === 'vibrate') return '진동 모드';
    if (mode === 'silent') return '무음 모드';
    return mode ? String(mode) : '-';
  }
  function setAdText(sel, text, cls) {
    var el = $(sel); if (!el) return;
    el.textContent = text;
    el.classList.remove('ok'); el.classList.remove('warn');
    if (cls) el.classList.add(cls);
  }
  function applyAlarmDiag(d) {
    state.alarmDiag = d || {};
    var ok = state.alarmDiag;
    if (!ok.supported) {
      setAdText('#adNotiState', '웹에서는 확인 불가', '');
      setAdText('#adBattState', '-', '');
      setAdText('#adFsiState', '-', '');
      setAdText('#adRinger', '-', '');
      setAdText('#adVolumes', '-', '');
      var sum0 = $('#accAlarmDiagSum'); if (sum0) sum0.textContent = '안드로이드 앱(APK)에서 확인 가능';
      return;
    }
    var notiOk = ok.notiPermission === 'granted' && ok.notificationEnabled !== false;
    setAdText('#adNotiState', ok.notiPermission === 'granted' ? (ok.notificationEnabled === false ? '앱 알림 꺼짐' : '허용됨') : (ok.notiPermission === 'denied' ? '차단됨' : '아직 허용 안 함'), notiOk ? 'ok' : 'warn');
    setAdText('#adBattState', ok.batteryOptimizationIgnored ? '제외됨 (좋음)' : '최적화 대상 (설정 필요)', ok.batteryOptimizationIgnored ? 'ok' : 'warn');
    if (Number(ok.sdkInt) >= 34) setAdText('#adFsiState', ok.canUseFullScreenIntent ? '허용됨' : '허용 안 됨 (설정 필요)', ok.canUseFullScreenIntent ? 'ok' : 'warn');
    else setAdText('#adFsiState', '기본 허용 (Android ' + String(ok.sdkInt || '') + ')', 'ok');
    setAdText('#adRinger', ok.ringerMode === 'normal' ? '🔊 소리 모드' : (ok.ringerMode === 'vibrate' ? '📳 진동 모드' : '🔇 무음 모드'), '');
    setAdText('#adVolumes', '알람 ' + (ok.alarmVolume == null ? '-' : ok.alarmVolume) + '/' + (ok.alarmMax == null ? '-' : ok.alarmMax)
      + ' · 알림 ' + (ok.notiVolume == null ? '-' : ok.notiVolume) + '/' + (ok.notiMax == null ? '-' : ok.notiMax), '');
    var log = $('#adLog');
    if (log) {
      var lines = [];
      if (ok.lastAlarmTime) {
        lines.push('최근 알람 시작: ' + fmtAlarmTs(ok.lastAlarmTime) + ' · ' + alarmModeKo(ok.lastAlarmMode));
        lines.push('진행 상태: ' + (ok.active ? '울리는 중 (' + alarmModeKo(ok.activeMode) + ')' : '정지'));
        lines.push('결과: ' + (ok.lastAlarmError ? '⚠ ' + ok.lastAlarmError : '정상 재생 · 오류 없음') + (ok.lastAlarmEvent ? ' [' + ok.lastAlarmEvent + ']' : ''));
      } else {
        lines.push('최근 알람 실행 기록 없음');
        if (ok.lastAlarmError) lines.push('최근 오류: ' + ok.lastAlarmError);
      }
      if (ok.lastAlarmStopTime) lines.push('마지막 정지: ' + fmtAlarmTs(ok.lastAlarmStopTime) + (ok.lastAlarmStopBy ? ' · ' + ok.lastAlarmStopBy : ''));
      lines.push('채널: ' + (ok.channel || 'emergency_alarm_v3') + ' · Android ' + (ok.sdkInt || '-'));
      log.textContent = lines.join('\n');
    }
    var sum = $('#accAlarmDiagSum');
    if (sum) {
      var bad = [];
      if (!notiOk) bad.push('알림 권한');
      if (!ok.batteryOptimizationIgnored) bad.push('배터리 최적화');
      if (Number(ok.sdkInt) >= 34 && !ok.canUseFullScreenIntent) bad.push('전체 화면 알림');
      sum.textContent = bad.length ? ('설정 필요: ' + bad.join(' · ')) : ('정상 · ' + alarmModeKo(ok.ringerMode));
    }
  }
  function refreshAlarmDiag(force) {
    var card = $('#accAlarmDiag'); if (!card) return;
    var n = alarmDiagNative();
    if (!n) {
      applyAlarmDiag({ supported: false });
      var t = $('#adTestBtn'); if (t) t.disabled = true;
      var lg = $('#adLog');
      if (lg) lg.textContent = '웹에서는 브라우저 알림·소리로 동작해요. 권한·배터리 최적화·백그라운드 5초 테스트는 안드로이드 가족앱(APK)에서 확인할 수 있어요.';
      return;
    }
    var d = state.alarmDiagRefresh && state.alarmDiagRefresh();
    if (d) {
      try { d.then(function (res) { applyAlarmDiag(res || {}); }, function () { }); } catch (e) { }
    }
  }
  window.__sfAlarmDiag = { refresh: refreshAlarmDiag, apply: applyAlarmDiag, get: function () { return state.alarmDiag || null; } };

  function initKeepAlive() {
    if (!keepAliveAvailable()) { renderKeepAlive(); return; }
    var n = getNativeKeepAlive();
    try {
      n.getStatus().then(function (res) { applyKeepAliveStatus(res); syncKeepAlive(); }, function () {
        state.ka.loaded = true; syncKeepAlive();
      });
    } catch (e) { state.ka.loaded = true; syncKeepAlive(); }
  }
  function onKeepAliveToggle() {
    if (!keepAliveAvailable()) { showPToast('안드로이드 앱(APK) 설치 시 사용 가능해요'); return; }
    var n = getNativeKeepAlive();
    var next = !(state.ka.enabled !== false);
    state.ka.enabled = next;
    state.ka.lastKey = '';
    renderKeepAlive();
    try {
      var p = n.setEnabled({ enabled: next });
      if (p && typeof p.then === 'function') p.then(function (res) {
        applyKeepAliveStatus(res);
        showPToast(next ? '백그라운드 상시 수신을 켰어요' : '백그라운드 상시 수신을 껐어요');
        if (next && !res.running) setTimeout(function () { refreshKeepAliveStatus(true); }, 800);
      }, function () { showPToast('상태를 바꾸지 못했어요'); });
    } catch (e) { showPToast('상태를 바꾸지 못했어요'); }
  }
  function onKeepAliveBattery() {
    if (!keepAliveAvailable()) { showPToast('안드로이드 앱(APK)에서 설정할 수 있어요'); return; }
    var n = getNativeKeepAlive();
    try {
      var p = n.requestBatteryOptimizationExemption();
      if (p && typeof p.then === 'function') p.then(function (res) {
        applyKeepAliveStatus(res);
        if (res && res.ignoringBatteryOptimizations) showPToast('이미 절전 예외가 허용되어 있어요');
        else if (res && res.opened) showPToast('절전 예외 화면에서 [허용]을 눌러 주세요');
      }, function () { });
    } catch (e) { }
  }
  function setKeepAliveForeground(fg) {
    var n = getNativeKeepAlive();
    if (!state.native || !n || typeof n.setAppForeground !== 'function') return;
    try { n.setAppForeground({ foreground: !!fg }); } catch (e) { }
  }
  function markKeepAliveSeen(ids) {
    var n = getNativeKeepAlive();
    if (!state.native || !n || typeof n.markSeen !== 'function') return;
    if (!ids || !ids.length) return;
    try { n.markSeen({ ids: ids }); } catch (e) { }
  }
  function bindNativeNotificationTap() {
    var n = getNativeNotify();
    if (!state.native || !n) return;
    var onTap = function (d) {
      var kind = String((d && d.kind) || '');
      var id = String((d && d.id) || '');
      if (kind === 'emergency') { switchTab('home'); renderAll(); }
      else if (kind === 'message') { switchTab('chat'); renderAll(); }
      else if (id.indexOf('health-') === 0) {
        /* v5.5.17: 건강정보 알림 탭 → 해당 상세(안면 활력) 또는 펼친 건강 체크(OCR)로 이동 */
        var parts = id.split('-');
        var hk = parts[1] || '', hid = parts.slice(2).join('-');
        switchTab('home');
        if (hk === 'vital') { renderAll(); openVitalDetail(hid); }
        else {
          renderAll(); setAccordion('health', true);
          setTimeout(function () {
            var li = document.querySelector('#ocrList .ocr-item[data-ocr-id="' + hid.replace(/"/g, '') + '"]') || document.querySelector('#ocrList .ocr-item');
            if (li) { try { li.scrollIntoView({ block: 'center' }); } catch (e) { } li.classList.add('pulse'); setTimeout(function () { li.classList.remove('pulse'); }, 1800); }
          }, 300);
        }
      }
    };
    try { if (typeof n.addListener === 'function') n.addListener('notificationTapped', onTap); } catch (e) { }
    try {
      if (typeof n.getLaunchIntent === 'function') {
        n.getLaunchIntent().then(function (d) { if (d && d.kind) onTap(d); }, function () { });
      }
    } catch (e) { }
  }

  function stopSpeaking() {
    try { if (window.speechSynthesis && window.speechSynthesis.cancel) window.speechSynthesis.cancel(); } catch (e) { }
    var n = getNativeTts();
    if (n && state.native) { try { n.stop(); } catch (e) { } }
  }
  /* v5.5.8 — 시니어가 듣기 편한 차분하고 따뜻한 TTS 톤 (rate 0.86 · pitch 0.90) */
  var TTS_RATE = 0.86, TTS_PITCH = 0.90;
  function scoreKoreanVoice(v) {
    var name = String((v && v.name) || '');
    var pats = [/google\s*한국어/i, /google.*korean/i, /samsung|삼성/i, /yuna|유나/i, /sora|소라/i, /heami|희미/i, /kyuri|교리|jihye|지혜/i, /premium|enhanced|고품질/i];
    var sc = 0;
    for (var i = 0; i < pats.length; i++) { if (pats[i].test(name)) { sc = (pats.length - i) * 10; break; } }
    if (v && v.localService) sc += 1;
    return sc;
  }
  function pickKoreanVoice() {
    try {
      var synth = window.speechSynthesis; if (!synth || !synth.getVoices) return null;
      var voices = synth.getVoices() || [];
      if (!voices.length) return null;
      var ko = voices.filter(function (v) { return /^ko([-_]|$)/i.test(String((v && v.lang) || '')); });
      if (!ko.length) return null;
      ko.sort(function (a, b) { return scoreKoreanVoice(b) - scoreKoreanVoice(a); });
      return ko[0];
    } catch (e) { return null; }
  }
  function speakText(text) {
    text = String(text || '').trim(); if (!text) return;
    stopSpeaking();
    var n = getNativeTts();
    if (n && state.native) {
      try { n.speak({ text: text, lang: 'ko-KR', rate: TTS_RATE, pitch: TTS_PITCH }); return; } catch (e) { }
    }
    try {
      if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
        var u = new window.SpeechSynthesisUtterance(text);
        u.lang = 'ko-KR'; u.rate = TTS_RATE; u.pitch = TTS_PITCH;
        var v = pickKoreanVoice(); if (v) u.voice = v;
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
    if (step !== 'choice') closeChatModal();
    state.estep = step;
    var app = $('#app'); if (app) app.dataset.estep = step;
    var map = { main: 'eStepMain', home: 'eStepHome', choice: 'eStepChoice', talk: 'eStepTalk', select: 'eStepSelect', inbox: 'eStepInbox' };
    ESTEPS.forEach(function (s) { var el = $('#' + map[s]); if (el) el.classList.toggle('on', s === step); });
    if (step === 'home') renderMainHome();
    if (step === 'choice') renderChoice();
    if (step === 'talk') { hideSttNote(); updateTalkButtons(); updateTalkMsgBtn(); refreshRelTimes(); setTimeout(function () { var ta = $('#eTalkText'); if (ta && state.pendingText) ta.value = state.pendingText; }, 0); }
    if (step === 'select') renderSelect();
    if (step === 'inbox') { renderInbox(); }
    else { clearTimeout(inboxReadTimer); inboxReadTimer = null; }
    if (step === 'main') { renderElderMain(); updateTalkMsgBtn(); }
    /* v5.5.11: 받은 안부 목록일 때만 플로팅 < 뒤로가기 표시 (스크롤과 무관하게 항상 보임) */
    var ifb = $('#inboxFloatBack'); if (ifb) ifb.hidden = (step !== 'inbox');
    var scr = $('#elderScreen'); if (scr) scr.dataset.step = step;
  }

  /* --------------------------------------------------- v5.5.8: 메인 UI · 2:1 선택 화면 */
  function renderMainHome() {
    var nm = parentRole() || '어르신';
    var u = $('#stUserName'); if (u) u.textContent = nm;
    /* v5.5.11: 이름 끝에 '님'이 있으면 뒤의 '님' 숨김 (중복 호칭 방지) */
    var nim = $('#stUserNim'); if (nim) nim.hidden = /님$/.test(String(nm).trim());
    var c = $('#stClock'); if (c) c.textContent = fmtClock(Date.now());
    renderGuardianNames();
  }
  function renderChoice() { renderGuardianNames(); }
  function renderGuardianNames() {
    if (!data) return;
    var name = primaryGuardianName();
    var t = $('#eElderTalkTitle'); if (t) t.textContent = name + '에게 말로 전하기';
    var h = $('#eTalkTitle'); if (h) h.textContent = name + '에게 말로 전하기';
    var c = $('#choiceFamilyTitle'); if (c) c.textContent = name + '에게 한마디 전하기';
    var pn = $('#mgPrimaryNow');
    if (pn) {
      var ex = explicitPrimaryName();
      var f = firstRegisteredGuardian();
      if (ex) pn.textContent = ex + (data.settings.primaryGuardianId ? ' (기기관리자)' : ' (직접 지정)');
      else if (f) pn.textContent = (String(f.name || '').trim() || memberLabel(f)) + ' (첫 등록자 기본값)';
      else pn.textContent = '가족 (기본값)';
    }
    var inp = $('#mgPrimaryName');
    if (inp && document.activeElement !== inp) inp.value = explicitPrimaryName();
  }
  function openChoice() { setElderStep('choice'); }
  function openChatModal() {
    var modal = $('#chatModal'); if (!modal) return;
    var frame = $('#chatFrame'); var loading = $('#chatLoading'); var offline = $('#chatOffline');
    modal.hidden = false;
    if (loading) loading.classList.remove('hide');
    if (offline) offline.hidden = true;
    var done = false;
    if (frame) {
      frame.onload = function () { if (done) return; done = true; clearTimeout(chatModal.loadTimer); if (loading) loading.classList.add('hide'); };
      try { frame.src = CHAT_URL; } catch (e) { }
    }
    clearTimeout(chatModal.loadTimer);
    chatModal.loadTimer = setTimeout(function () { if (!done) { if (loading) loading.classList.add('hide'); if (offline) offline.hidden = false; } }, 9000);
    window.__chatOpened = (window.__chatOpened || 0) + 1;
    window.__chatUrl = CHAT_URL;
  }
  function closeChatModal() {
    clearTimeout(chatModal.loadTimer);
    var modal = $('#chatModal'); if (modal) modal.hidden = true;
    try { var f = $('#chatFrame'); if (f) { f.onload = null; f.src = 'about:blank'; } } catch (e) { }
  }
  var chatModal = { loadTimer: null };
  function openExternalChat() {
    var sh = getNativeShell();
    if (sh && sh.openExternal && state.native) { try { sh.openExternal({ url: CHAT_URL }); return; } catch (e) { } }
    try { window.open(CHAT_URL, '_blank', 'noopener'); } catch (e) { }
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
      $('#eLatestFrom').textContent = appendNim(msgSenderLabel(m)) + '의 안부';
      $('#eLatestTime').textContent = fmtClock(m.at);
      /* v5.5.13: "마지막 수신 메시지" 라벨 옆 큰 상대 시간 (방금 전 / 00분 전 / 0시간 00분 전) */
      var rt = $('#eLatestRelTime');
      if (rt) { rt.setAttribute('data-rel-at', String(Number(m.at) || 0)); rt.textContent = relTimeText(m.at); }
      $('#eLatestText').textContent = m.text;
    } else {
      latest.hidden = true; empty.hidden = false;
    }
  }
  /* v5.5.13: 마지막 수신 메시지 상대 시간 — 5분 미만 '방금 전' · 5분 이상~1시간 미만 '00분 전' · 1시간 이상 '0시간 00분 전' */
  function relTimeText(at, now) {
    var t = Number(at) || 0;
    if (!t) return '';
    var diff = Math.max(0, (now || Date.now()) - t);
    var min = Math.floor(diff / 60000);
    if (min < 5) return '방금 전';
    if (min < 60) return min + '분 전';
    var h = Math.floor(min / 60), mm = min % 60;
    return h + '시간 ' + mm + '분 전';
  }
  function refreshRelTimes() {
    if (typeof document === 'undefined') return;
    var now = Date.now();
    var els = document.querySelectorAll('[data-rel-at]');
    Array.prototype.forEach.call(els, function (el) {
      var at = Number(el.getAttribute('data-rel-at')) || 0;
      if (at > 0) el.textContent = relTimeText(at, now);
    });
  }
  window.__sfRelTime = relTimeText;
  window.__sfRefreshRelTimes = refreshRelTimes;
  /* v5.5.13: 말로 전하기 화면 [메시지 확인하기] 종 배지 — 안 읽은 가족 메시지 수 (0이면 숨김) */
  function elderUnreadCount() {
    return (data && data.messages ? data.messages : []).filter(function (m) { return m && m.from === 'family' && !elderReadBy(m); }).length;
  }
  function updateTalkMsgBtn() {
    var n = elderUnreadCount();
    var b = $('#eTalkMsgBadge');
    if (b) { b.hidden = n <= 0; b.textContent = n > 99 ? '99+' : String(n); }
    window.__talkUnread = n;
  }
  /* v5.5.11: 받은 안부 카드의 읽음 상태 — readBy 에 'elder' 가 있으면 (확인함), 없으면 (미확인) */
  function elderReadBy(m) { return (m && Array.isArray(m.readBy) ? m.readBy : []).indexOf('elder') >= 0; }
  var inboxReadTimer = null;
  /* v5.5.11: 목록 진입 직후에는 (미확인) 상태를 먼저 보여 주고, 잠시 뒤 자동 읽음 처리 → (확인함)으로 전환 */
  function scheduleInboxRead(delay) {
    clearTimeout(inboxReadTimer);
    inboxReadTimer = setTimeout(function () {
      inboxReadTimer = null;
      if (state.estep !== 'inbox' || !elderVisible()) return;
      var changed = markFamilyReadByElder();
      if (changed) { renderInbox(); renderHome(); }
      window.__inboxReadDone = (window.__inboxReadDone || 0) + 1;
    }, delay == null ? 900 : delay);
  }
  function renderInbox() {
    var list = (data.messages || []).filter(function (m) { return m.from === 'family'; }).sort(function (a, b) { return (b.at || 0) - (a.at || 0); }).slice(0, 15);
    var box = $('#eInboxList');
    if (!box) return;
    if (!list.length) { box.innerHTML = '<p class="e-empty">아직 받은 안부가 없어요.</p>'; return; }
    var todayStr = todayKey();
    box.innerHTML = list.map(function (m, idx) {
      var read = elderReadBy(m);
      /* v5.5.15: 오늘(로컬 KST 연-월-일) 수신 메시지는 따뜻한 색 카드 + '오늘' 뱃지로 구분 */
      var isToday = todayKey(m.at) === todayStr;
      /* v5.5.13: 목록 최상단(가장 최신) 메시지 옆에도 '마지막 수신 메시지' 라벨 + 큰 상대 시간 */
      var isLatest = (idx === 0);
      var relHtml = isLatest ? ('<span class="e-inbox-rel"><small>마지막 수신 메시지</small><strong data-rel-at="' + (Number(m.at) || 0) + '">' + esc(relTimeText(m.at)) + '</strong></span>') : '';
      var todayHtml = isToday ? '<span class="e-today-badge">오늘</span>' : '';
      /* v5.5.21: 맨 위(가장 최근 수신) 카드 1건에만 큼직한 [답장하기] 버튼 — 누르면 음성인식 메시지 보내기(말로 전하기) 화면으로 이동 */
      var replyHtml = isLatest ? ('<button type="button" class="e-inbox-reply-btn" data-reply="' + esc(m.id) + '"><svg class="ic"><use href="#i-wave"/></svg>답장하기</button>') : '';
      return '<div class="e-inbox-item ' + (read ? 'is-read' : 'is-unread') + (isToday ? ' is-today' : '') + (isLatest ? ' is-latest' : '') + '" data-read="' + (read ? '1' : '0') + '" data-today="' + (isToday ? '1' : '0') + '"><div class="e-inbox-head' + (isLatest ? ' has-rel' : '') + '"><span class="e-av">' + esc((m.senderRole || '가족').slice(0, 1)) + '</span><b>' + esc(msgSenderLabel(m)) + '</b>' + todayHtml + relHtml + '<em>' + esc(fmtClock(m.at)) + '</em></div>'
        + '<p class="e-inbox-text">' + esc(m.text) + '</p>'
        + '<div class="e-inbox-foot">'
        + '<button type="button" class="e-read-btn" data-listen="' + esc(m.id) + '"><svg class="ic"><use href="#i-speaker"/></svg>읽어 주기</button>'
        + '<span class="e-inbox-state ' + (read ? 'is-read' : 'is-unread') + '">' + (read ? '(확인함)' : '(미확인)') + '</span>'
        + replyHtml
        + '</div></div>';
    }).join('');
    if (hasUnreadInbox(list) && state.estep === 'inbox' && elderVisible()) scheduleInboxRead(900);
    state.inboxDay = todayStr;
  }
  function hasUnreadInbox(list) { return (list || []).some(function (m) { return !elderReadBy(m); }); }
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
    if (emg && emg.status === 'ack' && emg.ackBy) { ack.textContent = appendNim(emg.ackBy) + '이 확인했어요'; ack.hidden = false; }
    else { ack.hidden = true; }
  }

  /* ------------------------------------------------------------ 어르신 긴급연락 */
  function triggerElderEmergency() {
    if (state.elderEmgId) { renderElderEmg(); return; }
    var emg = { id: uid('emg'), createdAt: Date.now(), status: 'active', ackBy: '', ackAt: 0, senderName: elderName() };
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
    // v5.5.10: 테이블(어르신 화면)에 가족 메시지가 도착하면 '딩동댕'(C5→E5→G5) 차임음
    try { playChime(); } catch (e) { }
    if (state.estep === 'inbox') renderInbox();
    showReplyPopup(m);
  }
  /** v5.5.10: 받은 안부 확인(inbox)을 열면 가족 메시지를 어르신이 읽음(readBy 'elder')으로 표시 — 메인 UI 배지 차감 */
  function markFamilyReadByElder() {
    var changed = false;
    (data.messages || []).forEach(function (m) {
      if (m.from !== 'family') return;
      var rb = m.readBy || [];
      if (rb.indexOf('elder') >= 0) return;
      m.readBy = rb.concat(['elder']); changed = true;
      cloudAddRead(m.id, 'elder');
    });
    if (changed) { persist(); updateTalkMsgBtn(); }
    return changed;
  }
  function showReplyPopup(m) {
    state.popupMsgId = m.id;
    var name = m.senderName || m.senderRole || '가족';
    $('#elderPopupTitle').textContent = appendNim(name) + '으로부터 안부연락이 왔습니다';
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

  /* ------------------------------------------------------------ v0.2.1: 홈으로 돌아가기 → v5.5.8: 메인 UI로 이동 */
  function goElderHome() {
    if (state.embed) {
      // 안드로이드 시니어테이블에 내장된 가족 모듈: 실제 메인 UI(../index.html)로 돌아간다
      try { location.href = '../index.html'; } catch (e) { }
      return;
    }
    // 가족앱 단독(웹·APK 체험)에서는 마음On 시니어테이블 메인 UI(16:9 4카드)로 이동한다
    setElderStep('home');
  }

  /* ------------------------------------------------------------ 말하기 · STT (텍스트 전용) */
  /* v0.2.1 — Android Chrome Web Speech 중복 폭주 버그 수정
     · final 은 같은 resultIndex 재전달 시 덮어쓰기 (finalChunks[i] = text)
     · interim 은 매 이벤트마다 초기화하고 표시용으로만 합친다 (영구 누적 금지)
     · 이전 final 접두어가 다음 결과에 또 포함되어 오는 경우 접미-접두 겹침을 제거한다 */
  var stt = { gen: 0, rec: null, listening: false, finalText: '', interimText: '', finalChunks: {}, finalPrefix: '', nativeHandles: [], anchor: '', appendMode: false };

  function webSR() { return window.SpeechRecognition || window.webkitSpeechRecognition || null; }
  function showSttNote(msg) { var el = $('#eSttNote'); if (!el) return; el.textContent = msg; el.hidden = false; }
  function hideSttNote() { var el = $('#eSttNote'); if (el) el.hidden = true; }
  function setListeningUI(on) {
    state.listening = !!on; stt.listening = !!on;
    var btn = $('#eTalkListenBtn'); if (btn) btn.classList.toggle('on', !!on && !stt.appendMode);
    var ab = $('#eTalkAppendBtn'); if (ab) ab.classList.toggle('on', !!on && !!stt.appendMode);
    var lbl = $('#eTalkListenLabel'); if (lbl) lbl.textContent = (on && !stt.appendMode) ? '듣고 있어요' : '말하기';
    var st = $('#eListenState'); if (st) st.classList.toggle('on', !!on);
    var tx = $('#eListenText'); if (tx) tx.textContent = on ? (stt.appendMode ? '이어서 듣고 있어요. 천천히 이어 말씀하세요…' : '듣고 있어요. 천천히 말씀하세요…') : '[말하기]를 누르면 다시 들을 수 있어요';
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
    if (code === 'no-speech' || code === 'no_match' || code === 'speech_timeout') return '잘 듣지 못했어요. [다시하기]를 눌러 다시 말씀해 주세요.';
    if (code === 'network' || code === 'network_timeout') return '음성 인식 서버에 연결하지 못했어요. 아래 칸에 직접 입력해 주세요.';
    if (code === 'busy') return '음성 인식기가 바빠요. 잠시 뒤 [다시하기]를 눌러 주세요.';
    return '음성 인식에 문제가 생겼어요. [다시하기]를 눌러 주세요.';
  }
  function sttResetBuffer() {
    stt.finalText = ''; stt.interimText = '';
    stt.finalChunks = {}; stt.finalPrefix = '';
  }
  /** 이전 문자열의 끝(접미)과 다음 문자열의 앞(접두)이 겹치면 겹친 부분을 잘라낸다 */
  function sttOverlapTrim(prev, next) {
    prev = String(prev == null ? '' : prev).trim();
    next = String(next == null ? '' : next).trim();
    if (!next) return '';
    if (!prev) return next;
    var max = Math.min(prev.length, next.length);
    for (var len = max; len >= 2; len--) {
      if (prev.slice(prev.length - len) === next.slice(0, len)) return next.slice(len).replace(/^[\s.,!?~]+/, '').trim();
    }
    if (prev.length === 1 && next.charAt(0) === prev) return next.slice(1).replace(/^[\s.,!?~]+/, '').trim();
    // 띄어쓰기만 다른 겹침도 제거
    var ps = prev.replace(/\s+/g, ''), ns = next.replace(/\s+/g, '');
    var nl = 0, m2 = Math.min(ps.length, ns.length);
    for (var l = m2; l >= 2; l--) { if (ps.slice(ps.length - l) === ns.slice(0, l)) { nl = l; break; } }
    if (nl) {
      var cnt = 0, k = 0;
      for (; k < next.length && cnt < nl; k++) { if (!/\s/.test(next.charAt(k))) cnt++; }
      return next.slice(k).replace(/^[\s.,!?~]+/, '').trim();
    }
    return next;
  }
  function sttJoin(prev, next) {
    prev = String(prev == null ? '' : prev).trim();
    next = String(next == null ? '' : next).trim();
    if (!next) return prev;
    if (!prev) return next;
    var add = sttOverlapTrim(prev, next);
    if (!add) return prev;
    return prev + ' ' + add;
  }
  function sttFinalFromChunks(beforeIdx) {
    var keys = Object.keys(stt.finalChunks || {}).map(Number).filter(function (n) { return !isNaN(n); }).sort(function (a, b) { return a - b; });
    if (typeof beforeIdx === 'number') keys = keys.filter(function (k) { return k < beforeIdx; });
    var out = stt.finalPrefix || '';
    keys.forEach(function (k) { out = sttJoin(out, stt.finalChunks[k]); });
    return out;
  }
  function sttOnFinal(idx, text) {
    text = String(text == null ? '' : text).trim();
    if (!text) return;
    var cur = stt.finalChunks[idx];
    if (cur === text) return;                 // 같은 인덱스 재전달 — 덮어쓰기(무시)로 중복 차단
    if (cur == null) { stt.finalChunks[idx] = text; return; }
    var merged = sttJoin(cur, text);
    if (merged === text) { stt.finalChunks[idx] = text; return; }  // 이전 문장 전체를 포함해 다시 온 경우 → 최신 전체로 덮어쓰기
    if (merged === cur) return;               // 더 짧은 재전달 → 무시
    if (text.indexOf(cur) === 0) { stt.finalChunks[idx] = text; return; }
    // Android Chrome 누적 재전달: 이번 final 이 앞선 확정 문장까지 통째로 포함한 '전체 문장'인 경우
    // (예: idx1 final = "잘 지내고 있냐 아침은 잘 먹었다") → 전체 문장 하나로 덮어쓰기
    if (text.length > cur.length && text.slice(text.length - cur.length) === cur) {
      var before = sttFinalFromChunks(idx);
      if (!before) { stt.finalPrefix = ''; stt.finalChunks = {}; stt.finalChunks[idx] = text; return; }
      var head = text.slice(0, text.length - cur.length).trim();
      if (head === before || head.replace(/\s+/g, '') === before.replace(/\s+/g, '') || sttJoin(before, head) === before) {
        stt.finalPrefix = '';
        stt.finalChunks = {};
        stt.finalChunks[idx] = text;
        return;
      }
    }
    // 같은 인덱스가 새 문장으로 재시작된 경우: 기존 확정 문장은 prefix 로 고정하고 새 문장 시작
    stt.finalPrefix = sttFinalFromChunks();
    stt.finalChunks = {};
    stt.finalChunks[idx] = text;
  }
  function startListening(opts) {
    opts = opts || {};
    if (state.listening) return;
    hideSttNote();
    var ta0 = $('#eTalkText');
    var curText = (ta0 && ta0.value || '').trim();
    // v5.5.10: [이어서 말하기] = 기존 문장을 고정(anchor)으로 두고 뒤에 새 인식 문장을 결합(중복 제거 유지)
    stt.appendMode = !!opts.append;
    stt.anchor = stt.appendMode ? (typeof opts.anchor === 'string' ? opts.anchor : curText) : '';
    if (!stt.appendMode && curText) showSttNote('새로 말씀하시는 내용으로 바꿔 드려요. 이어서 말하려면 [이어서 말하기]를 눌러 주세요.');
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
      stt.rec = r; sttResetBuffer();
      r.lang = 'ko-KR'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
      r.onstart = function () { if (gen !== stt.gen) return; setListeningUI(true); };
      r.onresult = function (ev) {
        if (gen !== stt.gen || !ev) return;
        var res = ev.results || [];
        var interimParts = [];
        for (var i = 0; i < res.length; i++) {
          var rr = res[i]; if (!rr) continue;
          var t = String((rr[0] && rr[0].transcript) || '').trim();
          if (!t) continue;
          if (rr.isFinal) sttOnFinal(i, t);   // isFinal 항목만 인덱스별 덮어쓰기
          else interimParts.push(t);          // interim 은 이번 이벤트의 값으로만 사용
        }
        stt.interimText = interimParts.join(' ').trim();  // 매 이벤트마다 초기화 (영구 누적 금지)
        stt.finalText = sttFinalFromChunks();
        var combined = sttJoin(stt.anchor, sttJoin(stt.finalText, stt.interimText));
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
    stt.anchor = ''; stt.appendMode = false;
    sttResetBuffer();
    updateTalkButtons();
    hideSttNote();
    setTimeout(function () { startListening({ append: false }); }, 100);
  }
  /** v5.5.10: [이어서 말하기] — 기존 문장 유지 + 공백 하나 두고 새 인식 문장을 덧붙임(append) */
  function appendListening() {
    var ta = $('#eTalkText');
    var base = (ta && ta.value || '').trim();
    if (state.listening) {
      // 듣고 있는 중이면 미확정 interim 꼬리를 뺀 '확정 문장'을 기존 문장(anchor)으로 삼는다
      var committed = sttJoin(stt.anchor || '', stt.finalText || '').trim();
      if (committed) { base = committed; setTalkText(committed); }
    }
    stopListening(true);
    sttResetBuffer();
    hideSttNote();
    setTimeout(function () { startListening({ append: true, anchor: base }); }, 90);
  }
  /** v5.5.13: [뒤로가기] — 메인 UI 로 이동 (내장 모듈 embed 는 실제 메인 UI ../index.html · 단독 웹은 홈 화면으로 안전 복귀) */
  function talkBack() {
    stopListening(true);
    goElderHome();
  }
  function startNativeStt(n) {
    var gen = ++stt.gen;
    sttResetBuffer();
    unbindNativeStt();
    var add = function (name, cb) {
      try {
        var p = n.addListener(name, function (d) { if (gen !== stt.gen) return; cb(d || {}); });
        if (p && p.then) p.then(function (h) { if (h) { if (gen !== stt.gen) { try { h.remove && h.remove(); } catch (e) { } } else stt.nativeHandles.push(h); } }, function () { });
        else if (p) stt.nativeHandles.push(p);
      } catch (e) { }
    };
    // FamilyStt 는 항상 '전체 최신 문장'을 보낸다 — anchor(이어서 말하기의 기존 문장) 뒤에 결합하고 중복은 sttJoin 이 제거한다
    add('begin', function () { setListeningUI(true); });
    add('partial', function (d) { if (d.text) { var t = String(d.text).trim(); stt.finalText = t; stt.interimText = ''; setTalkText(sttJoin(stt.anchor, t) || t); } });
    add('result', function (d) { if (d.text) { var t = String(d.text).trim(); stt.finalText = t; stt.interimText = ''; setTalkText(sttJoin(stt.anchor, t) || t); } });
    add('error', function (d) { showSttNote(sttErrorText(d.code || '')); });
    add('end', function () { stt.listening = false; setListeningUI(false); });
    try {
      n.start().then(function () { if (gen === stt.gen) setListeningUI(true); }, function () {
        if (gen === stt.gen) { setListeningUI(false); showSttNote('음성 인식을 시작하지 못했어요. 아래 칸에 직접 입력해 주세요.'); }
      });
      setListeningUI(true);
    } catch (e) { setListeningUI(false); showSttNote('음성 인식을 시작하지 못했어요. 아래 칸에 직접 입력해 주세요.'); }
  }

  function openTalk(from) {
    state.talkFrom = from || 'main';
    state.pendingText = '';
    var ta = $('#eTalkText'); if (ta) ta.value = '';
    stt.anchor = ''; stt.appendMode = false;
    sttResetBuffer();
    setElderStep('talk');
    updateTalkButtons();
    // v0.2.1: [가족에게 말로 전하기]를 누르면 말하기 화면 진입과 동시에 음성인식을 바로 시작
    if (!state.listening) startListening({ append: false });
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
    var msg = { id: uid('msg'), from: 'elder', text: text, at: Date.now(), targets: targets, readBy: [], senderName: elderName(), delivery: 'sent' };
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
  /* v0.2.1: 보호자 폰의 소리/진동/무음 설정을 존중한다
     normal → 사이렌 소리 + 진동 반복 · vibrate → 진동만 반복 · silent → 전체 화면 빨간 표시만 */
  function ringerModeNote(mode) {
    if (mode === 'vibrate') return '휴대폰 진동 모드에 맞춰 진동으로만 알려 드려요.';
    if (mode === 'silent') return '휴대폰 무음 모드에 맞춰 소리·진동 없이 화면으로만 알려 드려요.';
    if (mode === 'normal') return '';
    return '웹에서는 OS 진동 모드를 감지하지 못할 수 있어요.';
  }
  function getRingerMode(cb) {
    var n = getNativeNotify();
    if (!(state.native && n && typeof n.getRingerMode === 'function')) { cb(state.native ? 'normal' : 'web'); return; }
    var done = false;
    var finish = function (res) {
      if (done) return; done = true;
      var m = (res && res.mode) ? String(res.mode) : 'normal';
      if (m !== 'normal' && m !== 'vibrate' && m !== 'silent') m = 'normal';
      cb(m);
    };
    try {
      var p = n.getRingerMode();
      if (p && typeof p.then === 'function') p.then(finish, function () { finish({ mode: 'normal' }); });
      else finish(p);
    } catch (e) { finish({ mode: 'normal' }); }
    setTimeout(function () { finish({ mode: 'normal' }); }, 1500);
  }
  /* v5.5.21: 네이티브 반복 알람(소리 모드 응급음+진동 반복 · 진동 모드 진동 반복 · [확인]까지)을 쓸 수 있는지 */
  function nativeAlarmSupported() {
    var n = getNativeNotify();
    return !!(state.native && n && typeof n.startEmergencyAlarm === 'function');
  }
  function applyAlarmFeedback(mode, isTest) {
    alarm.mode = mode;
    window.__sirenMode = mode;
    var note = $('#emgNote');
    if (note) note.textContent = ringerModeNote(mode);
    if (alarm.vibTimer) { clearInterval(alarm.vibTimer); alarm.vibTimer = null; }
    stopSirenAudio();
    window.__sirenAudio = false;
    window.__nativeAlarm = false;
    var n = getNativeNotify();
    /* v5.5.21: 실제 기기(APK) · 테스트 아님 → 네이티브 반복 알람 (백그라운드·잠금화면에서도 [확인]까지 계속) */
    if (!isTest && nativeAlarmSupported()) {
      var role = parentRole();
      var title = role + ' 긴급연락!';
      var body = role + '가 긴급연락을 보냈어요. 앱에서 [확인]을 눌러 주세요.';
      try {
        var res = n.startEmergencyAlarm({ mode: mode, id: alarm.emgId ? String(alarm.emgId) : '', title: title, body: body });
        if (res && typeof res.then === 'function') res.catch(function () { });
      } catch (e) { }
      window.__nativeAlarm = true;
      window.__sirenAudio = (mode === 'normal');
      return;
    }
    if (mode === 'silent') return;                 // 무음: 빨간 전체 화면 표시만 (소리·진동 없음)
    if (mode !== 'vibrate') {                      // 소리 모드(또는 웹): Web Audio 사이렌
      startSirenAudio();
      window.__sirenAudio = !!(alarm.ctx || alarm.osc);
    }
    doVibrate();                                   // 소리 모드·진동 모드 모두 진동 반복
    alarm.vibTimer = setInterval(doVibrate, 1750);
  }
  function startAlarm(emg, isTest) {
    if (alarm.active && !isTest) return;
    if (alarm.active) stopAlarm();
    alarm.active = true; alarm.test = !!isTest; alarm.emgId = emg.id; alarm.mode = 'pending';
    var token = ++alarm.modeToken;
    window.__sirenActive = true; window.__sirenAudio = false;
    var role = parentRole();
    $('#emgTag').textContent = isTest ? '긴급 알림 테스트' : '긴급연락';
    $('#emgTitle').textContent = isTest ? '긴급 알림 테스트' : (role + ' 긴급연락!');
    $('#emgSub').innerHTML = isTest ? '긴급 알림 테스트예요.<br>[확인]을 누르면 멈춰요.'
      : (esc(role) + '가 긴급연락을 보냈어요.<br>[확인]을 누르면 바로 전화가 연결돼요.');
    $('#emgWhen').textContent = '보낸 시각 · ' + fmtTime(emg.createdAt || Date.now());
    $('#emgNote').textContent = '';
    $('#emgAckBtn').textContent = '확인';
    $('#emgAlarm').hidden = false;
    getRingerMode(function (mode) { if (!alarm.active || token !== alarm.modeToken) return; applyAlarmFeedback(mode, isTest); });
    if (!isTest) {
      var n = getNativeNotify();
      /* v5.5.21: startEmergencyAlarm 을 지원하는 APK 는 applyAlarmFeedback 안에서 알림까지 함께 띄운다 — 구버전 APK 만 showEmergency 폴백 */
      if (n && n.showEmergency && !nativeAlarmSupported()) {
        try { n.showEmergency({ title: role + ' 긴급연락!', body: role + '가 긴급연락을 보냈어요. 앱에서 [확인]을 눌러 주세요.', id: String(emg.id) }); } catch (e) { }
      }
    }
  }
  function stopAlarm() {
    if (!alarm.active && $('#emgAlarm').hidden) return;
    alarm.active = false; alarm.modeToken += 1; alarm.mode = 'web';
    window.__sirenActive = false; window.__sirenAudio = false; window.__nativeAlarm = false;
    if (alarm.vibTimer) { clearInterval(alarm.vibTimer); alarm.vibTimer = null; }
    try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) { }
    var n = getNativeNotify();
    /* v5.5.21: 네이티브 반복 알람(응급음·진동·알림·WakeLock)까지 즉시 완전 정지 — [확인] · 취소/해제 · ack 공통 */
    if (n && n.stopEmergencyAlarm) { try { n.stopEmergencyAlarm({}); } catch (e) { } }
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
    if (!onChat) showPToast(elderName() + ': ' + String(m.text || '').slice(0, 40));
    tryNativeNotify(m);
    if (onChat) scheduleMarkRead();
  }
  function tryNativeNotify(m) {
    var n = getNativeNotify();
    if (!n || !state.native) return;
    var body = elderName() + ': ' + String(m.text || '').slice(0, 80);
    try {
      n.show({ title: elderName() + '의 새 안부', body: body, id: String(m.id) }).then(function (res) {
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
    syncKeepAlive();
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

  /** v5.5.10: 앱 아이콘 클릭·재진입 시 항상 '홈·리포트' 탭에서 시작 (알림 딥링크 진입은 native 가 걸러낸다) */
  function goHomeTabFromLauncher() {
    try {
      if (state.listening) stopListening(true);
      var pop = $('#elderReplyPopup'); if (pop) pop.hidden = true;
      state.popupMsgId = null;
      try { closeChatModal(); } catch (e) { }
      try { closeReportDetail(); } catch (e) { }
      if (state.view === 'elder' && state.trial) switchView('family', false);
      state.filter = state.filter || 'all';
      switchTab('home');
      renderAll();
      try { window.scrollTo(0, 0); var pc = $('#pContent'); if (pc) pc.scrollTop = 0; } catch (e) { }
    } catch (e) { }
  }
  window.__sfGoHomeTab = goHomeTabFromLauncher;

  function renderConn() {
    var st = cloud.status;
    var app = $('#app'); if (app) app.dataset.cloud = st;
    var conn = $('#pConn');
    if (st === 'online') { renderPresence(); return; }
    if (conn) conn.textContent = st === 'connecting' ? '연결 중…' : '로컬 모드';
  }
  function renderHeader() {
    renderConn();
    var nm = elderName();
    var pr = $('#pParentRole'); if (pr) pr.textContent = nm;
    // v5.5.10: 입력창 placeholder 도 현재 사용자 이름으로 즉시 동기화
    var inp = $('#chatInput'); if (inp) inp.placeholder = nm + '께 전할 말을 적어 주세요';
    var av = $('#pMeAvatar'); if (av) { var me = myMember(); av.textContent = me ? ((me.rel || me.name || '나').slice(0, 1) || '나') : '나'; }
    renderPresence();
  }
  function renderSafety() {
    var s = computeSafety();
    var card = $('#safetyCard');
    if (card) { card.dataset.level = s.level; card.dataset.reason = s.reason || ''; }
    var t = $('#safetyTitle'); if (t) t.textContent = s.title;
    var sub = $('#safetySub'); if (sub) sub.textContent = s.sub;
    var b = $('#safetyBadge'); if (b) b.textContent = s.badge;
    /* v5.5.12: 확인(ack) 완료된 긴급연락은 빨간 응급 카드를 해제하고, 정상 카드 보조 줄에 이력만 남긴다 */
    var rs = $('#safetyResolved');
    if (rs) {
      var note = (s.level === 'emergency') ? '' : resolvedEmergencyNote();
      rs.textContent = note; rs.hidden = !note;
    }
    var cardEl = $('#safetyCard'); if (cardEl) cardEl.dataset.resolved = (s.level === 'emergency' || !resolvedEmergencyNote()) ? '0' : '1';
    var banner = $('#inactiveBanner'); if (banner) banner.hidden = s.level !== 'warn';
    var call = $('#btnCallElder');
    if (call) call.innerHTML = '<svg class="ic"><use href="#i-phone"/></svg>' + (parentPhone() ? '전화 걸기' : '전화번호 등록');
  }
  /* v5.5.12: 시각 표시 — '오전/오후' 라벨과 '11:46' 숫자를 분리해 좁은 칸·큰 글씨에서도 절대 말줄임(...) 없이 줄바꿈만 되도록 */
  function clockPartsHtml(ts) {
    var s = fmtClock(ts);
    var i = s.indexOf(' ');
    if (i < 0) return esc(s);
    return '<span class="t-ap">' + esc(s.slice(0, i)) + '</span> <span class="t-hm">' + esc(s.slice(i + 1)) + '</span>';
  }
  /* ==========================================================================
     v5.5.15 — 메인 4개 카드 이용 시간 · 활동 포인트 (테이블 card-usage.js → activity/{date}.cards·points)
     4카드 고정 순서: 큰글씨 TV 리모컨 · 오늘의 건강체크 · 두뇌 튼튼 놀이 · 할머니비서 대화하기
     ========================================================================== */
  var CARD_DEFS = [
    { key: 'remote', label: '큰글씨 TV 리모컨' },
    { key: 'health', label: '오늘의 건강체크' },
    { key: 'brain', label: '두뇌 튼튼 놀이' },
    { key: 'voice', label: '할머니비서 대화하기' }
  ];
  function normCardUse(c) {
    c = (c && typeof c === 'object') ? c : {};
    return {
      sec: Math.max(0, Math.floor(Number(c.sec) || 0)),
      count: Math.max(0, Math.floor(Number(c.count) || 0)),
      firstAt: Math.max(0, Number(c.firstAt) || 0),
      lastAt: Math.max(0, Number(c.lastAt) || 0)
    };
  }
  /** cards 객체가 있으면 4카드 고정 순서로 정규화(이용 기록이 전혀 없으면 null) · 없으면 null */
  function normCards(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var out = {}, any = false;
    CARD_DEFS.forEach(function (d) {
      var c = normCardUse(raw[d.key]);
      out[d.key] = c;
      if (c.sec > 0 || c.count > 0) any = true;
    });
    return any ? out : null;
  }
  /** points 객체 { today, total } — 둘 다 0이면 null */
  function normPoints(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var today = Math.max(0, Math.floor(Number(raw.today) || 0));
    var total = Math.max(0, Math.floor(Number(raw.total) || 0));
    if (!today && !total) return null;
    return { today: today, total: total };
  }
  /** 이용 시간 표기: 60초 미만 'M초' · 이상 'N분' 또는 'N분 M초' */
  function fmtUseSec(sec) {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    if (sec < 60) return sec + '초';
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + '분' + (s ? (' ' + s + '초') : '');
  }
  function fmtPts(n) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    try { return n.toLocaleString('ko-KR'); } catch (e) { return String(n); }
  }
  function hasCardsField(x) { return !!(x && typeof x === 'object' && x.cards && typeof x.cards === 'object'); }
  function hasPointsField(x) { return !!(x && typeof x === 'object' && x.points && typeof x.points === 'object'); }

  /** v5.5.12: 항목별 이용 내역 집계 (실제 저장된 items 만) */
  function activityBreakdown(items) {
    var map = {}, order = [];
    (items || []).forEach(function (it) {
      var label = normActivityLabel(it.label || it.type);
      if (!map[label]) { map[label] = { label: label, count: 0, firstAt: 0, lastAt: 0 }; order.push(label); }
      map[label].count += 1;
      var at = Number(it.at) || 0;
      if (at) {
        if (!map[label].firstAt || at < map[label].firstAt) map[label].firstAt = at;
        if (at > map[label].lastAt) map[label].lastAt = at;
      }
    });
    return order.map(function (k) { return map[k]; }).sort(function (a, b) { return b.count - a.count; });
  }
  /* v5.5.23: 리포트 요약 문자열을 항목별로 복원 — 라벨 안의 ' · '(예: '기기 화면 읽기 · 혈당 (혈당 81 mg/dL) 1회')를
     끊지 않고, 같은 활동은 수치와 상관없이 하나로 합산한다 (항목(items)이 없는 과거 리포트용) */
  function parseSummarySegments(summary) {
    var parts = String(summary || '').split('·').map(function (x) { return x.trim(); }).filter(function (x) { return !!x; });
    var out = [], buf = '';
    parts.forEach(function (p) {
      var seg = buf ? (buf + ' · ' + p) : p;
      var m = seg.match(/^(.*?)\s*(\d+)\s*회$/);
      if (m && m[1].trim()) { out.push({ label: m[1].trim(), count: parseInt(m[2], 10) }); buf = ''; }
      else buf = seg;
    });
    if (buf) out.push({ label: buf, count: null });
    return out;
  }
  function parseSummaryBreakdown(summary) {
    var groups = {}, order = [];
    parseSummarySegments(summary).forEach(function (seg) {
      var l = normActivityLabel(seg.label);
      if (!groups[l]) { groups[l] = { label: l, count: seg.count, firstAt: 0, lastAt: 0, _cnt: seg.count != null }; order.push(l); }
      else if (seg.count != null) { groups[l].count = (groups[l]._cnt ? groups[l].count : 0) + seg.count; groups[l]._cnt = true; }
    });
    return order.map(function (k) { return groups[k]; }).sort(function (a, b) { return (b.count || 0) - (a.count || 0); });
  }
  /** 저장된 요약 문장을 그룹핑·합산한 깔끔한 요약으로 (예: '긴급연락 8회 · 오늘의 건강체크 12회 · 기기 화면 읽기 · 혈당 5회') */
  function cleanSummaryText(summary) {
    var raw = String(summary || '');
    if (!raw.trim()) return '';
    var bd = parseSummaryBreakdown(raw);
    var counted = bd.filter(function (b) { return b.count != null; });
    var others = bd.filter(function (b) { return b.count == null; });
    if (!counted.length) return raw.trim();
    return counted.map(function (b) { return b.label + ' ' + b.count + '회'; })
      .concat(others.map(function (b) { return b.label; })).join(' · ');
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
      elFirst.innerHTML = rep.firstAt ? clockPartsHtml(rep.firstAt) : '-';
      elLast.innerHTML = rep.lastAt ? clockPartsHtml(rep.lastAt) : '-';
      elSum.textContent = rep.count > 0 ? ('주요 활동 내역 · ' + (cleanSummaryText(rep.summary) || '기록 없음')) : '오늘은 활동 내역이 없어요.';
      // 저장된 옛 문구가 남아 있어도 항상 중립적인 '활동 기록' 문구로 표시
      elCom.textContent = reportComment(rep.count || 0);
    } else {
      elStatus.textContent = times.length ? ('오늘 리포트는 ' + times[0] + '에 전달돼요 · 지금까지 ' + (act.count || 0) + '회 활동') : '리포트 시각을 관리 탭에서 정해 주세요';
      elCount.textContent = (act.count || 0) + '회';
      elFirst.innerHTML = act.firstAt ? clockPartsHtml(act.firstAt) : '-';
      elLast.innerHTML = act.lastAt ? clockPartsHtml(act.lastAt) : '-';
      var liveItems = activityItemsOf(act);   /* v5.5.20: 카드·세부 활동 포함 요약 */
      elSum.textContent = ((act.count || 0) > 0 || liveItems.length) ? ('주요 활동 내역 · ' + (summarizeItems(liveItems) || '기록 없음')) : '아직 오늘 활동 기록이 없어요.';
      elCom.textContent = '';
    }
    var keys = Object.keys(data.reports || {}).filter(function (k) { return k !== today; }).sort().reverse().slice(0, 7);
    var hist = $('#reportHistory'), cnt = $('#repHistCount');
    if (cnt) cnt.textContent = keys.length ? (keys.length + '일') : '';
    if (hist) hist.innerHTML = keys.length ? keys.map(function (k) {
      var r = data.reports[k];
      var dt = fmtDateShort(k);
      return '<div class="rh-row" data-report="' + esc(k) + '"><div class="rh-line">'
        + '<span class="rh-date">' + esc(dt) + '</span><span class="rh-count">' + (r.count || 0) + '회</span>'
        + '<span class="rh-sum">' + esc(cleanSummaryText(r.summary) || reportComment(r.count || 0)) + '</span>'
        + '<button type="button" class="pc-link rh-more" data-report-more="' + esc(k) + '" aria-label="' + esc(dt) + ' 리포트 자세히 보기">자세히 보기 →</button>'
        + '</div></div>';
    }).join('') : '<div class="rh-empty">아직 지난 리포트가 없어요.</div>';
    if (state.repDetail) renderReportDetail();
  }

  /* ==========================================================================
     v5.5.12 — 리포트 자세히 보기 (오늘 · 지난 리포트 상세 시트)
     실제 저장된 activity / reports 값만 표시한다 (없는 값은 '-' 또는 안내 문구).
     ========================================================================== */
  function reportDetailModel() {
    var d = state.repDetail; if (!d) return null;
    var isPast = d.kind === 'past';
    var date = isPast ? String(d.date || '') : todayKey();
    var rep = (data.reports || {})[date] || null;
    var act = (data.activity || {})[date] || null;
    var times = validReportTimes(data.settings.reportTimes);
    var hhmm = currentHHMM();
    var passed = times.filter(function (t) { return t <= hhmm; });
    var slot = passed.length ? passed[passed.length - 1] : '';
    var liveRep = !!(rep && slot);
    var base;
    if (isPast) base = rep || act;
    else base = liveRep ? rep : (act || rep);
    base = base || { count: 0, firstAt: 0, lastAt: 0 };
    var count = Number(base.count) || 0;
    var firstAt = Number(base.firstAt) || 0;
    var lastAt = Number(base.lastAt) || 0;
    /* v5.5.20: activity 문서의 items(가족 이벤트) + cardItems(메인 4대 카드·안면체크·두뇌놀이·OCR 등) 를 합쳐 집계 */
    var items = activityItemsOf(act);
    var summary = isPast
      ? String(cleanSummaryText((rep && rep.summary) || (items.length ? summarizeItems(items) : '') || ''))
      : (liveRep ? String(cleanSummaryText(rep.summary || '')) : summarizeItems(items));
    var breakdown = items.length ? activityBreakdown(items) : parseSummaryBreakdown(summary);
    var recorded = 0; breakdown.forEach(function (b) { recorded += (Number(b.count) || 0); });
    if (recorded > count) count = recorded;   /* 카드·세부 활동까지 합치면 저장된 횟수보다 많을 수 있음 */
    var basis = '';
    if (breakdown.length) {
      if (items.length) basis = (recorded < count) ? ('전체 ' + count + '회 중 최근 기록 ' + recorded + '건 기준') : ('전체 ' + count + '회 기준');
      else basis = '요약 기록 기준 · 항목별 시각은 저장되어 있지 않아요';
    }
    var timeline = items.filter(function (it) { return Number(it.at) > 0; }).slice()
      .sort(function (a, b) { return Number(b.at) - Number(a.at); });
    /* v5.5.15: 카드별 이용 시간 · 활동 포인트 (activity 우선, 없으면 report 스냅샷) — 필드 자체가 없는 과거 기록은 legacy */
    var cardsRaw = hasCardsField(act) || hasCardsField(rep);
    var cards = normCards(act && act.cards) || normCards(rep && rep.cards) || null;
    var pointsRaw = hasPointsField(act) || hasPointsField(rep);
    var points = normPoints(act && act.points) || normPoints(rep && rep.points) || null;
    var status = '';
    if (isPast) {
      if (rep) status = (rep.slot || '10:00') + ' 리포트' + (rep.generatedAt ? ' · ' + fmtClock(rep.generatedAt) + ' 정리' : '');
      else status = '이 날짜의 리포트는 없고 활동 기록만 있어요.';
    } else if (liveRep) {
      status = slot + ' 리포트가 도착했어요 · ' + fmtClock(rep.generatedAt || Date.now()) + ' 정리';
    } else if (times.length) {
      status = '오늘 리포트는 ' + times[0] + '에 전달돼요 · 지금까지 ' + count + '회 활동';
    } else {
      status = '리포트 시각을 관리 탭에서 정해 주세요';
    }
    return {
      isPast: isPast, date: date, title: isPast ? '지난 활동 리포트' : '오늘의 활동 리포트', count: count,
      firstAt: firstAt, lastAt: lastAt, summary: summary, breakdown: breakdown, basis: basis, recorded: recorded,
      timeline: timeline, status: status, found: !!(rep || act), liveRep: liveRep, slot: slot,
      cards: cards, cardsRaw: cardsRaw, points: points, pointsRaw: pointsRaw
    };
  }
  function renderReportDetail() {
    var box = $('#reportDetail'); if (!box || box.hidden) return;
    var m = reportDetailModel(); if (!m) return;
    var titleEl = $('#rdTitle'); if (titleEl) titleEl.textContent = m.title;
    var body = $('#rdBody'); if (!body) return;
    var h = '';
    h += '<section class="rd-card">';
    h += '<div class="rd-date">' + esc(fmtDateShort(m.date)) + (m.isPast ? '' : ' · 오늘') + '</div>';
    h += '<p class="rd-sub" id="rdStatus">' + esc(m.status) + '</p>';
    h += '<div class="rd-stats">'
      + '<div><small>총 활동 횟수</small><b id="rdCount">' + m.count + '회</b></div>'
      + '<div><small>첫 활동</small><b id="rdFirst" class="tval">' + (m.firstAt ? clockPartsHtml(m.firstAt) : '-') + '</b></div>'
      + '<div><small>마지막 활동</small><b id="rdLast" class="tval">' + (m.lastAt ? clockPartsHtml(m.lastAt) : '-') + '</b></div>'
      + '</div></section>';
    /* v5.5.15: 카드별 이용 시간 — 4개 카드 고정 순서 · 큰 이용 시간 + 막대 + 진입 횟수 */
    h += '<section class="rd-card" id="rdCardUsage"><h3 class="rd-h3">카드별 이용 시간</h3>';
    if (m.cards) {
      var maxSec = 0;
      CARD_DEFS.forEach(function (d) { var c = m.cards[d.key]; if (c && c.sec > maxSec) maxSec = c.sec; });
      h += '<ul class="rd-cards" id="rdCards">';
      CARD_DEFS.forEach(function (d) {
        var c = m.cards[d.key] || normCardUse(null);
        var pct = maxSec > 0 ? Math.round(c.sec / maxSec * 100) : 0;
        var zero = (c.sec <= 0 && c.count <= 0);
        h += '<li class="rd-cu-item' + (zero ? ' is-zero' : '') + '" data-card="' + d.key + '">'
          + '<div class="rd-cu-top"><span class="rd-cu-label">' + esc(d.label) + '</span>'
          + '<span class="rd-cu-count">' + c.count + '회</span></div>'
          + '<div class="rd-cu-time">' + esc(fmtUseSec(c.sec)) + '</div>'
          + '<div class="rd-cu-bar" aria-hidden="true"><i style="width:' + (pct > 0 ? Math.max(4, pct) : 0) + '%"></i></div>'
          + '</li>';
      });
      h += '</ul>';
    } else if (m.cardsRaw) {
      h += '<p class="rd-empty" id="rdCardsEmpty">아직 카드별 이용 기록이 없어요.</p>';
    } else {
      h += '<p class="rd-empty" id="rdCardsLegacy">카드별 집계 도입 전 기록</p>';
    }
    h += '</section>';
    /* v5.5.15: 활동 포인트 — 오늘 +X P · 누적 Y P */
    h += '<section class="rd-card" id="rdCardPoints"><h3 class="rd-h3">활동 포인트</h3>';
    if (m.points) {
      h += '<div class="rd-pts" id="rdPoints">'
        + '<div class="rd-pt-box rd-pt-today"><b id="rdPointsToday">오늘 +' + fmtPts(m.points.today) + ' P</b></div>'
        + '<div class="rd-pt-box rd-pt-total"><b id="rdPointsTotal">누적 ' + fmtPts(m.points.total) + ' P</b></div>'
        + '</div>'
        + (m.isPast ? '<p class="rd-points-note" id="rdPointsNote">※ 지난 리포트의 \'오늘 +P\'는 이 날짜 하루 동안 쌓인 활동 포인트예요.</p>' : '');
    } else {
      h += '<p class="rd-empty" id="rdPointsEmpty">' + (m.pointsRaw ? '아직 활동 포인트 기록이 없어요.' : '활동 포인트 기록이 없어요.') + '</p>';
    }
    h += '</section>';
    /* v5.5.17: 항목별 이용 내역 — 실제 이벤트 기록(breakdown)이 있을 때만 표시, 비어 있으면 섹션 자체를 숨김 */
    if (m.breakdown.length) {
      h += '<section class="rd-card" id="rdBreakdownCard"><h3 class="rd-h3">항목별 활동 내역' + (m.basis ? '<span class="rd-tag" id="rdBasis">' + esc(m.basis) + '</span>' : '') + '</h3>';
      h += '<ul class="rd-items" id="rdItems">';
      m.breakdown.forEach(function (b) {
        var pct = (m.recorded > 0 && b.count != null) ? Math.round(b.count / m.recorded * 100) : null;
        h += '<li class="rd-item"><div class="rd-item-top"><span class="rd-it-label">' + esc(b.label) + '</span>'
          + (b.count != null ? '<span class="rd-it-count">' + b.count + '회</span>' : '')
          + (pct != null ? '<span class="rd-it-pct">' + pct + '%</span>' : '') + '</div>'
          + (pct != null ? '<div class="rd-bar" aria-hidden="true"><i style="width:' + Math.max(4, pct) + '%"></i></div>' : '')
          + '</li>';
      });
      h += '</ul></section>';
    }
    if (m.timeline.length) {
      var TL_DEFAULT = 20;   /* v5.5.20: 기본 20건까지 표시 + [더 보기] 로 전체 확장 */
      var tlMore = !!state.repDetailMore;
      var tlShow = tlMore ? m.timeline : m.timeline.slice(0, TL_DEFAULT);
      h += '<section class="rd-card"><h3 class="rd-h3">최근 활동 <span class="rd-tag">최근 순 · ' + m.timeline.length + '건</span></h3><ul class="rd-tl" id="rdTimeline">';
      tlShow.forEach(function (it) {
        h += '<li><span class="rd-tl-time">' + clockPartsHtml(Number(it.at)) + '</span><span class="rd-tl-label">' + esc(String(it.label || it.type || '이용')) + '</span></li>';
      });
      h += '</ul>';
      if (m.timeline.length > TL_DEFAULT) {
        h += '<button type="button" class="rd-more-btn" id="rdTimelineMore">' + (tlMore ? '접기 ▴' : ('더 보기 ▾ (' + (m.timeline.length - TL_DEFAULT) + '건 더)')) + '</button>';
      }
      h += '</section>';
    } else if (m.count > 0) {
      h += '<section class="rd-card"><h3 class="rd-h3">최근 활동</h3><p class="rd-empty">활동 시각이 저장되어 있지 않아요.</p></section>';
    }
    body.innerHTML = h;
  }
  function openReportDetail(kind, date, openerSel) {
    if (!data) return;
    state.repDetail = { kind: kind === 'past' ? 'past' : 'today', date: date || '' };
    state.repDetailMore = false;
    state.repDetailOpener = openerSel || (kind === 'past' ? ('[data-report-more="' + String(date || '') + '"]') : '#reportMoreBtn');
    var box = $('#reportDetail'); if (!box) return;
    box.hidden = false;
    renderReportDetail();
    var body = $('#rdBody'); if (body) body.scrollTop = 0;
    var app = $('#app'); if (app) app.dataset.repdetail = state.repDetail.kind;
    var bk = $('#rdBack'); if (bk) { try { bk.focus(); } catch (e) { } }
  }
  function closeReportDetail() {
    var box = $('#reportDetail'); if (!box || box.hidden) return;
    box.hidden = true;
    var op = state.repDetailOpener;
    state.repDetail = null; state.repDetailOpener = '';
    var app = $('#app'); if (app) app.dataset.repdetail = '';
    if (op) { var el = document.querySelector(op); if (el && typeof el.focus === 'function') { try { el.focus(); } catch (e) { } } }
  }
  window.__sfReportDetail = { open: openReportDetail, close: closeReportDetail };
  /* ==========================================================================
     v5.5.16 — 오늘의 안면 활력 체크 카드 · 건강 체크 기록(OCR 시험판) · 상세 시트
     ========================================================================== */
  function vitalDateLabel(ts) {
    var d = new Date(ts || Date.now());
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ') ' + fmtClock(ts || Date.now());
  }
  function updateHealthAccSummary() {
    var el = $('#healthAccSum'); if (!el) return;
    var v = (data.vitalResults || [])[0] || null;
    var o = (data.healthOcr || [])[0] || null;
    var parts = [];
    if (v) parts.push('안면 활력 ' + v.stage + '단계 ' + v.totalScore + '점');
    if (o) parts.push('OCR ' + (o.text || o.label || '기록'));
    el.textContent = parts.length ? parts.join(' · ') : '기록 없음';
  }
  /* v5.5.17: 접힘 상태 간략 요약(얼굴 썸네일 + 1~2줄) + 우측 고정 [자세히 보기] 버튼 */
  function renderVitalCard() {
    var list = data.vitalResults || [];
    var latest = list[0] || null;
    var box = $('#vitalLatest'); if (!box) return;
    var upd = $('#hvUpdated');
    var recentWrap = $('#vitalRecentWrap'), recent = $('#vitalRecent');
    if (!latest) {
      if (upd) upd.textContent = '기록 없음';
      box.innerHTML = '<p class="hv-empty" id="hvEmpty">아직 기록이 없어요. 스마트 활력테이블에서 측정을 마치면 결과와 얼굴 사진이 여기에 도착해요.</p>';
      if (recentWrap) recentWrap.hidden = true;
      if (recent) recent.innerHTML = '';
      updateHealthAccSummary();
      return;
    }
    if (upd) upd.textContent = fmtAgo(latest.measuredAt || latest.createdAt) + ' · 총 ' + list.length + '건';
    var vcnt = $('#vitalCount'); if (vcnt) vcnt.textContent = list.length ? ('총 ' + list.length + '건') : '';
    var h = '<div class="hacc-row" id="haccVitalRow">';
    if (latest.capture) h += '<img class="hv-thumb hacc-thumb" id="hvThumb" src="' + esc(latest.capture) + '" alt="' + esc(elderName()) + ' 얼굴 캡처 사진" />';
    h += '<div class="hacc-txt">'
      + '<div class="hv-stage" id="hvStage">' + esc((latest.weatherEmoji ? latest.weatherEmoji + ' ' : '') + latest.stage + '단계 · ' + latest.stageName) + '</div>'
      + '<div class="hv-meta"><span class="hv-score" id="hvScore">종합 <b>' + latest.totalScore + '점</b> · ' + esc(latest.rangeLabel) + '</span>'
      + '<span class="hv-dot">·</span><span class="hv-when" id="hvWhen">' + esc(vitalDateLabel(latest.measuredAt || latest.createdAt)) + '</span></div>'
      + '</div>'
      + '<button type="button" class="hacc-more-btn" id="vitalMoreBtn" data-vital-open="' + esc(latest.id) + '" aria-label="오늘의 안면 활력 체크 자세히 보기">자세히 보기</button>'
      + '</div>';
    box.innerHTML = h;
    if (recentWrap) recentWrap.hidden = false;
    if (recent) {
      recent.innerHTML = list.slice(0, 5).map(function (r, i) {
        return '<button type="button" class="hv-rec-row' + (i === 0 ? ' is-latest' : '') + '" data-vital-open="' + esc(r.id) + '">'
          + '<span class="hv-rec-when">' + esc(vitalDateLabel(r.measuredAt || r.createdAt)) + '</span>'
          + '<span class="hv-rec-stage">' + esc(r.stage + '단계 · ' + r.totalScore + '점') + '</span>'
          + '<span class="hv-rec-go">보기 →</span></button>';
      }).join('');
    }
    updateHealthAccSummary();
  }
  /* v5.5.19: 혈압(대한고혈압학회 기준 요약)·혈당·체온 참고 분류 (메인 OCR 확인 팝업과 동일 기준 — ※ 참고용 기준, 의료진단 아님)
     level: normal | caution | elevated | high | low | recheck · tone: green | amber | orange | red */
  function ocrHealthVerdict(type, v) {
    v = v || {};
    function num(x) { var n = parseFloat(String(x == null ? '' : x).replace(',', '.')); return isFinite(n) ? n : NaN; }
    function out(level, tone, label, note) { return { level: level, tone: tone, label: label, note: note || '', pulse: null }; }
    if (type === 'bp') {
      var s = num(v.systolic), d = num(v.diastolic), p = num(v.pulse);
      var hasS = isFinite(s), hasD = isFinite(d), hasP = isFinite(p);
      if (!hasS && !hasD && !hasP) return null;
      var badS = hasS && (s < 50 || s > 260);
      var badD = hasD && (d < 25 || d > 160);
      var badP = hasP && (p < 30 || p > 220);
      var swapped = hasS && hasD && s <= d;
      var res;
      if (badS || badD || badP || swapped) {
        res = out('recheck', 'red', '측정값 재확인 필요', '실제 측정값으로 보기 어려운 수치예요. 숫자를 다시 확인해 주세요.');
      } else if ((hasS && s < 90) || (hasD && d < 60)) {
        res = out('low', 'red', '낮음 · 확인 필요', '혈압이 낮은 편이에요. 어지러움·피로가 있으면 쉬어 주세요.');
      } else if ((hasS && s >= 160) || (hasD && d >= 100)) {
        res = out('stage2', 'crimson', '고혈압 2기 (매우 높음)', '수축기 160 이상 또는 이완기 100 이상이에요. 안정 후 다시 재어 보고 바로 진료를 받아 보세요.');
      } else if ((hasS && s >= 140) || (hasD && d >= 90)) {
        res = out('stage1', 'red', '고혈압 1기 (높음)', '수축기 140~159 또는 이완기 90~99 구간이에요. 안정을 취한 뒤 다시 재어 보고 진료를 받아 보세요.');
      } else if ((hasS && s >= 130) || (hasD && d >= 80)) {
        res = out('elevated', 'orange', '고혈압 전단계', '수축기 130~139 또는 이완기 80~89 구간이에요. 짠 음식·운동을 챙기고 가까운 의원에서 확인해 보세요.');
      } else if (hasS && s >= 120 && (!hasD || d < 80)) {
        res = out('caution', 'amber', '주의혈압', '수축기 120~129 · 이완기 80 미만 구간이에요. 5분 안정 후 다시 확인해 보세요.');
      } else if (hasS && hasD) {
        res = out('normal', 'green', '정상혈압', '수축기 120 미만 · 이완기 80 미만 범위예요.');
      } else {
        res = out('caution', 'amber', '일부 항목 확인 필요', '수축기·이완기를 모두 입력하면 정확히 분류해요.');
      }
      if (hasP && !badP) {
        if (p < 60 || p > 100) res.pulse = out('caution', 'amber', '맥박 주의', '맥박이 60~100 회/분을 벗어났어요.');
        else res.pulse = out('normal', 'green', '맥박 정상', '맥박 60~100 회/분 범위예요.');
      }
      return res;
    }
    var val = num(v.value != null ? v.value : v);
    if (!isFinite(val)) return null;
    if (type === 'glucose') {
      if (val < 20 || val > 600) return out('recheck', 'red', '측정값 재확인 필요', '실제 측정값으로 보기 어려운 수치예요.');
      if (val < 70) return out('low', 'red', '저혈당 주의', '혈당이 70 mg/dL 미만이에요. 당분을 섭취하고 상태를 확인해 주세요.');
      if (val < 140) {
        if (val >= 100) return out('normal', 'green', '정상혈당', '70~139 mg/dL 범위예요. 공복 기준 100~125면 당뇨병 전단계예요. 식전·식후 여부에 따라 기준이 다릅니다.');
        return out('normal', 'green', '정상혈당', '70~139 mg/dL 범위예요. 식전·식후 여부에 따라 기준이 다릅니다. (공복 100 미만 · 식후 2시간 140 미만)');
      }
      if (val < 200) return out('caution', 'amber', '당뇨병 전단계 (주의)', '140~199 mg/dL — 식후 2시간 기준 구간이에요. 식전·식후 여부에 따라 기준이 다릅니다.');
      return out('high', 'red', '높음 · 확인 필요', '200 mg/dL 이상이에요. 식전·식후 여부에 따라 기준이 다릅니다. 공복 상태라면 다시 확인해 주세요.');
    }
    if (type === 'temp') {
      if (val < 30 || val > 45) return out('recheck', 'red', '측정값 재확인 필요', '실제 체온으로 보기 어려운 수치예요.');
      if (val < 36.0) return out('low', 'red', '낮음 (저체온 주의)', '36.0℃ 미만이에요. 몸을 따뜻하게 하고 다시 재어 보세요.');
      if (val <= 37.2) return out('normal', 'green', '정상', '36.0~37.2℃ 범위예요.');
      if (val <= 37.9) return out('caution', 'amber', '미열 · 주의', '37.3~37.9℃ — 미열 구간이에요. 수분을 챙기고 쉬어 주세요.');
      return out('high', 'red', '발열', '38.0℃ 이상이에요. 계속되면 진료를 받아 보세요.');
    }
    if (type === 'weight') {
      if (val < 15 || val > 300) return out('recheck', 'red', '측정값 재확인 필요', '실제 체중으로 보기 어려운 수치예요.');
      return out('normal', 'green', '기록', '체중은 기록만 저장해요.');
    }
    return null;
  }
  /* v5.5.19: 전체 기준치 비교표 데이터 — 국내 공식 기관 기준을 자체 HTML/CSS 텍스트·색 막대 표로 구현(이미지 미사용) · 일상 참고용 */
  function ocrVerdictScale(type) {
    if (type === 'bp') return {
      name: '혈압', unit: 'mmHg',
      rows: [
        { level: 'low', tone: 'red', label: '낮음 · 확인 필요', range: '수축기 90 미만 또는 이완기 60 미만' },
        { level: 'normal', tone: 'green', label: '정상혈압', range: '수축기 120 미만 그리고 이완기 80 미만' },
        { level: 'caution', tone: 'amber', label: '주의혈압', range: '수축기 120~129 그리고 이완기 80 미만' },
        { level: 'elevated', tone: 'orange', label: '고혈압 전단계', range: '수축기 130~139 또는 이완기 80~89' },
        { level: 'stage1', tone: 'red', label: '고혈압 1기 (높음)', range: '수축기 140~159 또는 이완기 90~99' },
        { level: 'stage2', tone: 'crimson', label: '고혈압 2기 (매우 높음)', range: '수축기 160 이상 또는 이완기 100 이상' }
      ],
      note: '가정혈압은 진료실보다 낮아 135/85 이상을 높게 보며, 맥박은 60~100 회/분 참고',
      source: '출처: 대한고혈압학회 진료지침 · 질병관리청'
    };
    if (type === 'glucose') return {
      name: '혈당', unit: 'mg/dL',
      rows: [
        { level: 'low', tone: 'red', label: '저혈당 주의', range: '70 mg/dL 미만' },
        { level: 'normal', tone: 'green', label: '정상혈당', range: '공복 100 미만 · 식후 2시간 140 미만' },
        { level: 'caution', tone: 'amber', label: '당뇨병 전단계 (주의)', range: '공복 100~125 · 식후 2시간 140~199' },
        { level: 'high', tone: 'red', label: '높음 · 확인 필요', range: '공복 126 이상 · 식후 2시간·무작위 200 이상' }
      ],
      note: '식전·식후 여부에 따라 기준이 다릅니다 · 단일 수치는 70~139 정상혈당, 140~199 당뇨병 전단계, 200 이상 높음으로 표시해요',
      source: '출처: 대한당뇨병학회 진료지침'
    };
    if (type === 'temp') return {
      name: '체온', unit: '℃',
      rows: [
        { level: 'low', tone: 'red', label: '낮음 (저체온 주의)', range: '36.0℃ 미만' },
        { level: 'normal', tone: 'green', label: '정상', range: '36.0~37.2℃' },
        { level: 'caution', tone: 'amber', label: '미열 · 주의', range: '37.3~37.9℃' },
        { level: 'high', tone: 'red', label: '발열', range: '38.0℃ 이상' }
      ],
      note: '고막/직장 38.0℃↑ · 구강 37.5℃↑ · 겨드랑이 37.2℃↑ 발열 참고',
      source: '출처: 질병관리청 국가건강정보포털 · 국립암센터'
    };
    return null;
  }
  function ocrVerdictScaleHtml(r, v) {
    var sc = ocrVerdictScale(r && r.type);
    if (!sc || !v) return '';
    var id = String((r && r.id) || '');
    var open = !!state.ocrScaleOpen[id];
    var rows = sc.rows.map(function (row) {
      var active = row.level === v.level;
      return '<div class="ocr-scale-row tone-' + row.tone + (active ? ' is-current' : '') + '"' + (active ? ' aria-current="true"' : '') + '>'
        + '<span class="os-label">' + esc(row.label) + (active ? ' <span class="ocr-scale-cur">← 현재</span>' : '') + '</span>'
        + '<span class="os-range">' + esc(row.range) + '</span></div>';
    }).join('');
    return '<button type="button" class="ocr-scale-toggle" data-ocr-scale="' + esc(id) + '" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="ocrScale-' + esc(id) + '">' + (open ? '📊 기준치 접기 ▴' : '📊 기준치 보기 ▾') + '</button>'
      + '<div class="ocr-scale" id="ocrScale-' + esc(id) + '" data-ocr-scale-panel="' + esc(id) + '"' + (open ? '' : ' hidden') + '>'
      + rows
      + '<div class="ocr-scale-ref">※ 의료기기가 아닌 일상 참고·도움용이며, 정확한 진단은 의료진과 상의하세요.</div>'
      + '<div class="ocr-scale-note">참고: ' + esc(sc.note) + '</div>'
      + '<div class="ocr-scale-src">' + esc(sc.source) + '</div>'
      + '</div>';
  }
  function ocrVerdictOf(r) {
    if (!r) return null;
    try { return ocrHealthVerdict(r.type, r); } catch (e) { return null; }
  }
  function ocrVerdictBadgeHtml(r) {
    var v = ocrVerdictOf(r);
    if (!v) return '';
    return '<span class="ocr-verdict-badge ' + v.tone + '" data-level="' + v.level + '">' + esc(v.label) + '</span>';
  }
  function ocrVerdictBlockHtml(r) {
    var v = ocrVerdictOf(r);
    if (!v) return '';
    var pulse = v.pulse ? '<span class="ocr-verdict-pulse' + (v.pulse.level === 'normal' ? '' : ' warn') + '">♥ ' + esc(v.pulse.label) + ' — ' + esc(v.pulse.note) + '</span>' : '';
    return '<div class="ocr-verdict" data-level="' + v.level + '" data-tone="' + v.tone + '">'
      + '<div class="ocr-verdict-row"><span class="ocr-verdict-badge ' + v.tone + '">' + esc(v.label) + '</span>' + pulse + '</div>'
      + (v.note ? '<div class="ocr-verdict-note">' + esc(v.note) + '</div>' : '')
      + ocrVerdictScaleHtml(r, v)
      + '</div>';
  }
  function ocrValueText(r) {
    if (!r) return '';
    if (r.type === 'bp') return '혈압 ' + (r.systolic || 0) + '/' + (r.diastolic || 0) + ' mmHg · 맥박 ' + (r.pulse || 0) + '회/분';
    return (r.label || '') + ' ' + (r.value || 0) + ' ' + (r.unit || '');
  }
  /* v5.5.17: OCR 접힘 요약 1~2줄 + 우측 고정 [자세히 보기] 버튼 · 펼침 영역에 전체 OCR 기록 */
  function renderHealthOcr() {
    var list = data.healthOcr || [];
    var brief = $('#ocrBrief');
    var box = $('#ocrList');
    var cnt = $('#ocrCount'); if (cnt) cnt.textContent = list.length ? (list.length + '건') : '';
    var expandWrap = $('#ocrExpandWrap');
    if (brief) {
      if (!list.length) {
        brief.innerHTML = '<p class="ocr-empty" id="ocrEmpty">아직 OCR로 보낸 건강 체크 기록이 없어요.</p>';
      } else {
        var r = list[0];
        /* v5.5.23: 좁은 모바일(390px)에서 뱃지·수치·판정·버튼이 겹치지 않게 2행 구조로 정돈
           1행: [OCR 시험판] + 수치 · 2행: 판정 뱃지 + 측정 시각 (+ 총 건수) · 버튼은 모바일에서 아래 전체 폭 */
        brief.innerHTML = '<div class="hacc-row hacc-ocr-row" id="haccOcrRow">'
          + '<div class="hacc-txt">'
          + '<div class="ocr-brief-main" id="ocrBriefMain"><span class="ocr-badge">[OCR 시험판]</span><b class="ocr-brief-val" id="ocrBriefVal">' + esc(ocrValueText(r)) + '</b></div>'
          + '<div class="ocr-brief-meta" id="ocrBriefMeta">' + ocrVerdictBadgeHtml(r)
          + '<span class="hv-when" id="ocrBriefWhen">' + esc(vitalDateLabel(r.measuredAt || r.createdAt)) + '</span>'
          + (list.length > 1 ? '<span class="hv-dot">·</span><span class="hv-score">총 ' + list.length + '건</span>' : '') + '</div>'
          + '</div>'
          + '<button type="button" class="hacc-more-btn" id="ocrMoreBtn" aria-label="건강 체크 기록(OCR) 자세히 보기">자세히 보기</button>'
          + '</div>';
      }
    }
    if (box) {
      if (!list.length) box.innerHTML = '';
      else box.innerHTML = '<ul class="ocr-list" id="ocrItems">' + list.slice(0, 8).map(function (r) {
        var big = (r.type === 'bp')
          ? ((r.systolic || 0) + '/' + (r.diastolic || 0) + ' <small>mmHg</small> · 맥박 ' + (r.pulse || 0) + '회/분')
          : ((r.value || 0) + ' <small>' + esc(r.unit || '') + '</small>');
        return '<li class="ocr-item" data-ocr-id="' + esc(r.id) + '" data-ocr-type="' + esc(r.type) + '">'
          + '<div class="ocr-top"><span class="ocr-badge">[OCR 시험판]</span><span class="ocr-label">' + esc(r.label || '') + '</span><span class="ocr-when">' + esc(fmtClock(r.measuredAt || r.createdAt)) + '</span></div>'
          + '<div class="ocr-val">' + big + '</div>'
          + ocrVerdictBlockHtml(r)
          + '<div class="ocr-sub">' + esc(fmtDateShort(todayKey(r.measuredAt || r.createdAt))) + ' · ' + esc(elderName()) + ' · 눈으로 확인 후 전송</div>'
          + '</li>';
      }).join('') + '</ul>';
    }
    if (expandWrap) expandWrap.hidden = !list.length;
    updateHealthAccSummary();
  }
  function findVital(id) {
    var l = data.vitalResults || [];
    for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
    return l[0] || null;
  }
  function vitalDetailRows(v) {
    return [
      ['종합 상태', v.stage + '단계 · ' + v.stageName + ' (' + v.rangeLabel + ') · 종합 ' + v.totalScore + '점'],
      ['심박 · 이완도', v.avgHeart + ' BPM'],
      ['호흡 리듬', v.avgBreath + ' 회/분'],
      ['눈 깜빡임 · 피로', v.avgBlink + ' 회/분 · 눈뜨임 ' + v.eyeOpenPct + '%'],
      ['표정 · 교류 활력', v.avgEmotion + ' 점 · 미소 ' + v.smilePct + '%'],
      ['상체 정렬 · 자세', v.avgPosture + ' 점 · 기울기 ' + v.shoulderAngleDeg + '°'],
      ['시선 반응 체크', v.gazeReactionMs + ' ms · 집중 ' + v.gazeFocusScore + '점'],
      ['교감 · 부교감 신경 균형', '교감 ' + v.sympatheticPct + '% · 부교감 ' + v.parasympatheticPct + '% · 거북목 ' + v.neckForwardScore + '/100 · ' + v.ansGrade],
      ['측정 시각', v.measuredAtText || vitalDateLabel(v.measuredAt || v.createdAt)]
    ];
  }
  function renderVitalDetail() {
    var box = $('#vitalDetail'); if (!box || box.hidden) return;
    var v = findVital(state.vitalDetail && state.vitalDetail.id);
    var titleEl = $('#vdTitle'); if (titleEl) titleEl.textContent = '오늘의 안면 활력 체크';
    var body = $('#vdBody'); if (!body) return;
    if (!v) { body.innerHTML = '<section class="rd-card"><p class="rd-empty">아직 기록이 없어요.</p></section>'; return; }
    var ts = v.measuredAt || v.createdAt;
    var h = '';
    h += '<section class="rd-card" id="vdHeadCard">';
    h += '<div class="rd-date">' + esc(fmtDateShort(todayKey(ts))) + (todayKey(ts) === todayKey() ? ' · 오늘' : '') + '</div>';
    h += '<p class="rd-sub" id="vdWhen">측정 시각 · ' + esc(v.measuredAtText || fmtClock(ts)) + '</p>';
    h += '<div class="vd-score-row"><span class="vd-emoji">' + esc(v.weatherEmoji || '🙂') + '</span><div><b id="vdStage">' + esc(v.stage + '단계 · ' + v.stageName) + '</b><small id="vdScore">' + esc(v.rangeLabel + ' · 종합 ' + v.totalScore + '점') + '</small></div></div>';
    h += '</section>';
    h += '<section class="rd-card" id="vdCaptureCard"><h3 class="rd-h3">' + esc(elderName()) + ' 캡처 사진</h3>';
    if (v.capture) h += '<img class="vd-capture" id="vdCapture" src="' + esc(v.capture) + '" alt="' + esc(elderName()) + ' 얼굴 캡처 사진" />';
    else h += '<p class="rd-empty" id="vdNoCapture">캡처 사진이 저장되어 있지 않아요.</p>';
    h += '</section>';
    h += '<section class="rd-card" id="vdTableCard"><h3 class="rd-h3">측정 결과 정리 <span class="rd-tag">메일과 동일한 항목</span></h3>';
    h += '<dl class="vd-table" id="vdTable">';
    vitalDetailRows(v).forEach(function (r) {
      h += '<div class="vd-row"><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>';
    });
    h += '</dl></section>';
    if (v.fullCombinedText) {
      h += '<section class="rd-card" id="vdSummaryCard"><h3 class="rd-h3">안내 문장</h3><p class="vd-text" id="vdSummary">' + esc(v.fullCombinedText) + '</p>'
        + (v.voicePrompt ? '<p class="vd-quote">🔊 음성 안내: "' + esc(v.voicePrompt) + '"</p>' : '') + '</section>';
    }
    if (v.gazeGuideTitle) {
      h += '<section class="rd-card" id="vdGazeCard"><h3 class="rd-h3">시선 반응 체크</h3><p class="vd-text" id="vdGazeTitle">' + esc(v.gazeGuideTitle) + '</p><p class="rd-sub">' + esc(v.gazeGuideDesc) + '</p></section>';
    }
    body.innerHTML = h;
  }
  function openVitalDetail(id) {
    if (!data) return;
    state.vitalDetail = { id: id || ((data.vitalResults || [])[0] || {}).id || '' };
    var box = $('#vitalDetail'); if (!box) return;
    box.hidden = false;
    renderVitalDetail();
    var body = $('#vdBody'); if (body) body.scrollTop = 0;
    var bk = $('#vdBack'); if (bk) { try { bk.focus(); } catch (e) { } }
  }
  function closeVitalDetail() {
    var box = $('#vitalDetail'); if (!box || box.hidden) return;
    box.hidden = true;
    state.vitalDetail = null;
  }
  window.__sfVitalDetail = { open: openVitalDetail, close: closeVitalDetail };
  window.__sfOcrVerdict = ocrHealthVerdict;
  window.__sfOcrVerdictScale = ocrVerdictScale;
  function renderHealth() {
    renderVitalCard();
    renderHealthOcr();
    if (state.vitalDetail) renderVitalDetail();
  }

  function renderRecent() {
    var me = myMember();
    // v0.2.1: 대화 탭과 동일하게 위쪽=이전, 아래쪽=신규(오름차순)
    var list = visibleMessagesFor(me).slice(-2);
    var box = $('#homeRecent'); if (!box) return;
    box.innerHTML = list.length ? list.map(function (m) {
      var who = m.from === 'elder' ? elderName() : msgSenderLabel(m);
      return '<div class="rc-row"><div class="rc-meta"><b>' + esc(who) + '</b><span>' + esc(fmtClock(m.at)) + '</span></div><div class="rc-text">' + esc(m.text) + '</div></div>';
    }).join('') : '<div class="rh-empty">아직 주고받은 안부가 없어요.</div>';
  }
  function renderHome() {
    if (!data) return;
    renderHeader();
    renderHealthAlert();
    renderSafety();
    renderReport();
    renderHealth();
    renderRecent();
  }

  function bubbleHtml(m) {
    if (m.from === 'elder') {
      var readers = readerLabels(m);
      var stateTxt = readers.length ? (esc(readers.map(appendNim).join(', ')) + '이 확인했어요') : '아직 확인 전';
      return '<div class="bubble-row elder" data-id="' + esc(m.id) + '">'
        + '<div class="bubble-meta"><b>' + esc(elderName()) + '</b><span>' + esc(fmtClock(m.at)) + '</span></div>'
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
      : '<div class="tl-empty">아직 주고받은 안부가 없어요.<br>' + esc(elderName()) + '가 말을 걸면 여기에 보여요.</div>';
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
    // 등록된 보호자 목록 (v5.5.8: [대표 보호자] 간편 지정 버튼)
    var box = $('#mgMembers');
    var list = data.families || [];
    var effPrimary = effectivePrimaryId();
    box.innerHTML = list.length ? list.map(function (f) {
      var isMe = me && f.id === me.id;
      var isPrimary = effPrimary && f.id === effPrimary;
      return '<div class="mm-row" data-member="' + esc(f.id) + '"><span class="mm-av">' + esc((f.rel || '보').slice(0, 1)) + '</span>'
        + '<span class="mm-txt"><strong>' + esc(memberLabel(f)) + '</strong><small>' + esc(f.phone || '연락처 없음') + (f.registered ? '' : ' · 기본 예시') + '</small></span>'
        + (isMe ? '<span class="mm-me">나</span>' : '')
        + '<button type="button" class="mm-primary' + (isPrimary ? ' on' : '') + '" data-primary="' + esc(f.id) + '" aria-pressed="' + (isPrimary ? 'true' : 'false') + '">' + (isPrimary ? '★ 대표 보호자' : '대표 보호자') + '</button>'
        + '</div>';
    }).join('') : '<div class="mm-empty">아직 등록된 보호자가 없어요.</div>';
    renderGuardianNames();
    renderAccSummaries();
    renderKeepAlive();
    if (state.native) refreshKeepAliveStatus(false);
  }
  /* ------------------------------------------------ v0.2.1: 관리 탭 아코디언 (v5.5.8: 알림·긴급 추가 → 4개) */
  var ACC_MAP = {
    profile: { card: '#accProfile', head: '#accProfileHead', body: '#accProfileBody' },
    parent: { card: '#accParent', head: '#accParentHead', body: '#accParentBody' },
    report: { card: '#accReport', head: '#accReportHead', body: '#accReportBody' },
    notify: { card: '#accNotify', head: '#accNotifyHead', body: '#accNotifyBody' },
    alarmdiag: { card: '#accAlarmDiag', head: '#accAlarmDiagHead', body: '#accAlarmDiagBody' },   /* v5.5.23: 긴급연락 알람 진단 */
    health: { card: '#healthAcc', head: '#healthAccHead', body: '#healthAccBody' }   /* v5.5.17: 건강 체크 통합 펼침 메뉴 */
  };
  var accTimers = {};
  function renderAccSummaries() {
    if (!data) return;
    var me = myMember();
    var n = (data.families || []).length;
    var ps = $('#accProfileSum');
    if (ps) ps.textContent = (me ? memberLabel(me) : '보호자 미등록') + ' · 등록 ' + n + '명';
    var pas = $('#accParentSum');
    if (pas) pas.textContent = parentRole() + ' · ' + (parentPhone() || '전화번호 미등록');
    var rs = $('#accReportSum');
    if (rs) {
      var rt = validReportTimes(data.settings.reportTimes);
      var h = data.settings.inactiveHours == null ? 4 : data.settings.inactiveHours;
      var mu = data.settings.minUses == null ? 1 : data.settings.minUses;
      rs.textContent = '매일 ' + (rt.length ? rt.join(' · ') : '시각 없음') + ' / ' + h + '시간·' + mu + '회';
    }
    var ns = $('#accNotifySum');
    if (ns) {
      var on = state.notifyState === 'granted';
      ns.textContent = (on ? '알림 켜짐' : '알림 꺼짐') + ' · 방 ' + (cloud.roomId || currentRoomId());
    }
  }
  function setAccordion(name, open) {
    var m = ACC_MAP[name]; if (!m) return;
    var card = $(m.card), head = $(m.head), body = $(m.body);
    if (!card || !head || !body) return;
    open = !!open;
    state.acc[name] = open;
    clearTimeout(accTimers[name]);
    card.classList.toggle('open', open);
    head.setAttribute('aria-expanded', open ? 'true' : 'false');
    var txt = head.querySelector('.acc-chev-txt'); if (txt) txt.textContent = open ? '접기' : '펼치기';
    if (open) {
      body.hidden = false;
      if (name === 'alarmdiag' && typeof refreshAlarmDiag === 'function') { try { refreshAlarmDiag(true); } catch (e) { } }
      body.style.maxHeight = '0px';
      void body.offsetHeight;
      requestAnimationFrame(function () {
        if (!state.acc[name]) return;
        body.style.maxHeight = (body.scrollHeight + 18) + 'px';
        accTimers[name] = setTimeout(function () { if (state.acc[name]) body.style.maxHeight = 'none'; }, 300);
      });
    } else {
      body.style.maxHeight = body.scrollHeight + 'px';
      void body.offsetHeight;
      requestAnimationFrame(function () { if (!state.acc[name]) body.style.maxHeight = '0px'; });
      accTimers[name] = setTimeout(function () { if (!state.acc[name]) body.hidden = true; }, 290);
    }
  }
  function toggleAccordion(name) { setAccordion(name, !state.acc[name]); }
  function collapseAfterSave(name, toastMsg) {
    renderAccSummaries();
    setAccordion(name, false);
    showPToast(toastMsg || '저장했어요');
  }
  function syncRoleChips() {
    var roleEl = $('#mgRole'); var cur = roleEl ? roleEl.value.trim() : '';
    $$('#mgRoleChips button').forEach(function (b) { b.classList.toggle('on', b.dataset.role === cur); });
  }
  function renderNotifyBtn() {
    var btn = $('#mgNotifyBtn');
    if (btn) {
      var span = btn.querySelector('span');
      if (span) {
        var st = state.notifyState;
        if (st === 'granted') { btn.classList.add('on'); span.textContent = '휴대폰 알림 켜짐 · 누르면 테스트 알림'; }
        else if (st === 'denied') { btn.classList.add('on'); span.textContent = '설정에서 알림 허용 필요'; }
        else if (st === 'web') { btn.classList.remove('on'); span.textContent = '휴대폰 알림 (APK 앱에서 지원)'; }
        else { btn.classList.remove('on'); span.textContent = '휴대폰 알림 받기'; }
      }
    }
    renderAccSummaries();
  }
  function initAlarmDiag() {
    var n = getNativeNotify();
    if (state.native && n && typeof n.getAlarmDiagnostics === 'function') {
      state.alarmDiagRefresh = function () { return n.getAlarmDiagnostics({}); };
      refreshAlarmDiag(true);
    } else setTimeout(function () { refreshAlarmDiag(true); }, 300);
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
    renderGuardianNames();
    updateTalkMsgBtn();
    refreshRelTimes();
    /* v5.5.10: 받은 안부 확인(inbox) 화면은 메시지 스냅샷이 도착하면 다시 그린다(그때 읽음 readBy 'elder' 도 기록) */
    if (state.estep === 'inbox') renderInbox();
    if (state.estep === 'home' || state.estep === 'choice') { var sc = $('#stClock'); if (sc) sc.textContent = fmtClock(Date.now()); }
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
    var sc = $('#stClock'); if (sc) sc.textContent = fmtClock(now.getTime());
    renderHome();
    renderElderMain();
    updateTalkMsgBtn();
    refreshRelTimes();
    checkDailyReport();
    /* v5.5.15: 받은 안부 목록을 열어 둔 채 날짜가 바뀌면 '오늘' 카드 색 구분을 다시 그린다 */
    if (state.estep === 'inbox' && elderVisible() && state.inboxDay !== todayKey()) renderInbox();
  }

  /* ==========================================================================
     이벤트
     ========================================================================== */
  function saveSettings(patch, msgEl, okMsg, accName) {
    Object.keys(patch).forEach(function (k) { data.settings[k] = patch[k]; });
    persist();
    checkDailyReport();
    renderAll();
    var finish = function (ok) {
      if (msgEl) { $(msgEl).textContent = ok ? okMsg : (okMsg + ' · 가족방에는 연결되면 함께 저장돼요'); $(msgEl).classList.remove('err'); }
      if (accName) collapseAfterSave(accName, ok ? '저장했어요' : '이 기기에 저장했어요 · 가족방 연결 시 함께 저장돼요');
    };
    if (cloud.status === 'online' && cloud.db) { cloudWriteProfile().then(finish); } else finish(true);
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
    syncKeepAlive();
    if (cloud.status === 'online' && cloud.db) {
      cloudWriteMember(m).then(function (ok) {
        if (ok) { data.settings.pendingProfile = false; persist(); msg.textContent = '저장했어요 · 가족방에 보호자로 등록됐어요.'; msg.classList.remove('err'); collapseAfterSave('profile', '보호자 정보를 저장했어요'); }
        else { msg.textContent = '이 기기에는 저장했어요 · 가족방에 연결되면 함께 등록돼요.'; msg.classList.add('err'); }
      });
    } else {
      msg.textContent = '이 기기에는 저장했어요 · 가족방에 연결되면 함께 등록돼요.';
      msg.classList.remove('err');
      collapseAfterSave('profile', '보호자 정보를 저장했어요');
    }
  }
  function saveParentInfo() {
    var role = ($('#mgParentRole').value || '').trim() || '어머니';
    var phone = ($('#mgParentPhone').value || '').trim();
    var msg = $('#mgParentMsg');
    if (!phone) { msg.textContent = '긴급 시 연결할 전화번호를 적어 주세요.'; msg.classList.add('err'); return; }
    saveSettings({ parentRole: role, parentPhone: phone }, '#mgParentMsg', '저장했어요 · 긴급 시 이 번호로 전화가 연결돼요.', 'parent');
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
    saveSettings({ reportTimes: rt, inactiveHours: hours, minUses: minUses }, '#mgSettingsMsg', '저장했어요 · 리포트 시각 ' + rt.join(', ') + ' · 미활동 ' + hours + '시간', 'report');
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
    /* v5.5.12: 리포트 '자세히 보기 →' — 오늘(오늘의 테이블 이용 리포트) / 지난 리포트(날짜별) 상세 시트 */
    on('#reportMoreBtn', 'click', function () { openReportDetail('today'); });
    on('#reportHistory', 'click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-report-more]') : null;
      if (!btn) return;
      var dt = btn.getAttribute('data-report-more') || '';
      openReportDetail('past', dt, '[data-report-more="' + dt + '"]');
    });
    on('#rdBack', 'click', closeReportDetail);
    on('#rdCloseBtn', 'click', closeReportDetail);
    /* v5.5.20: 최근 활동 [더 보기] 확장 */
    on('#rdBody', 'click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('#rdTimelineMore') : null;
      if (!b) return;
      state.repDetailMore = !state.repDetailMore;
      renderReportDetail();
    });
    on('#reportDetail', 'click', function (ev) { if (ev.target === $('#reportDetail')) closeReportDetail(); });
    /* v5.5.16: 오늘의 안면 활력 체크 — 상세 시트 · 최근 기록 목록 */
    on('#healthAcc', 'click', function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest('[data-vital-open]') : null;
      if (!t) return;
      openVitalDetail(t.getAttribute('data-vital-open') || '');
    });
    /* v5.5.17: 건강 체크 통합 펼침 메뉴 — OCR [자세히 보기] → 펼치고 OCR 목록으로 이동 */
    on('#healthAcc', 'click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('#ocrMoreBtn') : null;
      if (!b) return;
      setAccordion('health', true);
      setTimeout(function () {
        var w = $('#ocrExpandWrap'); if (w && w.scrollIntoView) { try { w.scrollIntoView({ block: 'center' }); } catch (e) { } }
      }, 260);
    });
    /* v5.5.19: 건강 체크 기록(OCR) 카드 — [📊 기준치 보기 ▾] 전체 기준치 비교표 펼치기/접기 */
    on('#healthAcc', 'click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('.ocr-scale-toggle') : null;
      if (!btn) return;
      var id = btn.getAttribute('data-ocr-scale') || '';
      var panel = document.getElementById('ocrScale-' + id);
      var willOpen = !(state.ocrScaleOpen[id] === true);
      if (willOpen) state.ocrScaleOpen[id] = true; else delete state.ocrScaleOpen[id];
      if (panel) panel.hidden = !willOpen;
      btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      btn.textContent = willOpen ? '📊 기준치 접기 ▴' : '📊 기준치 보기 ▾';
    });
    /* v5.5.17: 건강정보 도착 중요 알림 배너 */
    on('#healthAlertOpen', 'click', onHealthAlertOpen);
    on('#healthAlertClose', 'click', function (ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); closeHealthAlert(); });
    on('#healthAlertBanner', 'click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('button') : null;
      if (b) return;
      onHealthAlertOpen();
    });
    on('#vdBack', 'click', closeVitalDetail);
    on('#vdCloseBtn', 'click', closeVitalDetail);
    on('#vitalDetail', 'click', function (ev) { if (ev.target === $('#vitalDetail')) closeVitalDetail(); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' || ev.key === 'Esc') {
        if (state.repDetail) { ev.preventDefault(); closeReportDetail(); }
        else if (state.vitalDetail) { ev.preventDefault(); closeVitalDetail(); }
      }
    });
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
    on('#mgSavePrimary', 'click', savePrimaryFromInput);
    on('#mgPrimaryName', 'keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); savePrimaryFromInput(); } });
    on('#mgMembers', 'click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-primary]') : null;
      if (!btn) return;
      onPrimaryButtonClick(btn.getAttribute('data-primary'));
    });
    on('#mgNotifyBtn', 'click', onNotifyClick);
    on('#mgKaToggle', 'click', onKeepAliveToggle);
    on('#mgKaBatteryBtn', 'click', onKeepAliveBattery);
    on('#mgSirenTest', 'click', function () { startAlarm({ id: 'test', createdAt: Date.now() }, true); });
    /* v5.5.23: 긴급연락 알람 진단 카드 이벤트 */
    on('#adNotiBtn', 'click', function () {
      var n = getNativeNotify(); if (!(state.native && n)) { showPToast('안드로이드 앱(APK)에서만 설정을 열 수 있어요'); return; }
      try { if (n.openSettings) n.openSettings({}); } catch (e) { }
    });
    on('#adBattBtn', 'click', function () {
      var n = getNativeNotify(); if (!(state.native && n && n.openBatteryOptimizationSettings)) { showPToast('안드로이드 앱(APK)에서만 설정을 열 수 있어요'); return; }
      try { var p = n.openBatteryOptimizationSettings({}); if (p && p.catch) p.catch(function () { }); } catch (e) { }
    });
    on('#adFsiBtn', 'click', function () {
      var n = getNativeNotify(); if (!(state.native && n && n.openFullScreenIntentSettings)) { showPToast('안드로이드 앱(APK)에서만 설정을 열 수 있어요'); return; }
      try { var p = n.openFullScreenIntentSettings({}); if (p && p.catch) p.catch(function () { }); } catch (e) { }
    });
    on('#adTestBtn', 'click', function () {
      var n = getNativeNotify();
      if (!(state.native && n && typeof n.scheduleTestAlarm === 'function')) { showPToast('안드로이드 앱(APK)에서만 백그라운드 테스트를 할 수 있어요'); return; }
      var msg = '5초 뒤 알람이 울려요 · 지금 홈으로 나가거나 화면을 꺼 보세요';
      try {
        var p = n.scheduleTestAlarm({ delayMs: 5000, title: parentRole() + ' 긴급연락 알람 테스트', body: '5초 뒤에 울려요. 알림의 [✔ 확인]을 누르면 멈춰요.' });
        if (p && p.then) p.then(function () { showPToast(msg); refreshAlarmDiag(true); }, function () { showPToast('테스트 알람을 예약하지 못했어요'); });
        else showPToast(msg);
      } catch (e) { showPToast('테스트 알람을 예약하지 못했어요'); }
    });
    if (typeof initAlarmDiag === 'function') initAlarmDiag();
    on('#mgRoomApply', 'click', applyRoomFromInput);
    on('#mgRoomCopy', 'click', copyRoomCode);
    on('#mgElderTrial', 'click', function () { switchView('elder', true); setElderStep('main'); renderElder(); });
    Object.keys(ACC_MAP).forEach(function (name) {
      on(ACC_MAP[name].head, 'click', function () { toggleAccordion(name); });
    });

    // 어르신 화면
    on('#elderExitBtn', 'click', function () { switchView('family', false); });
    on('#elderEmgBtn', 'click', triggerElderEmergency);
    on('#elderEmgCancel', 'click', cancelElderEmergency);
    on('#btnElderTalk', 'click', function () { openTalk('main'); });
    on('#btnElderInbox', 'click', function () { setElderStep('inbox'); });
    on('#btnElderHome', 'click', goElderHome);
    // v5.5.8: 메인 UI 4카드 · 할머니비서 2/3:1/3 선택 화면 · 할머니비서 앱 내 열기
    on('#stCardGrandma', 'click', openChoice);
    on('#stCardRemote', 'click', function () { showElderToast('실제 시니어테이블에서 큰글씨 TV 리모컨을 열어요'); });
    on('#stCardHealth', 'click', function () { showElderToast('실제 시니어테이블에서 오늘의 건강체크를 열어요'); });
    on('#stCardBrain', 'click', function () { showElderToast('실제 시니어테이블에서 두뇌 튼튼 놀이를 열어요'); });
    on('#choiceBack', 'click', function () { setElderStep('home'); });
    on('#btnChoiceGrandma', 'click', openChatModal);
    on('#btnChoiceFamily', 'click', function () { closeChatModal(); openTalk('choice'); });
    on('#chatModalClose', 'click', closeChatModal);
    on('#chatModal', 'click', function (ev) { if (ev.target === $('#chatModal')) closeChatModal(); });
    on('#chatNewWindow', 'click', openExternalChat);
    on('#chatOpenExternal', 'click', openExternalChat);
    on('#talkBack', 'click', function () { setElderStep('main'); });
    on('#selectBack', 'click', function () { setElderStep('talk'); if (!state.listening) startListening({ append: false }); });
    on('#inboxBack', 'click', function () { setElderStep('main'); });
    /* v5.5.11: 받은 안부 목록 플로팅 < 뒤로가기 → 말로 전하기로 이동해 바로 답장 */
    on('#inboxFloatBack', 'click', function () { if (state.listening) stopListening(true); openTalk('inbox'); });
    /* v5.5.11: 말로 전하기 우측 하단 홈 아이콘 → 시니어테이블 메인 UI 홈으로 */
    on('#eTalkHomeFab', 'click', function () { stopListening(true); goElderHome(); });
    on('#eTalkText', 'input', updateTalkButtons);
    on('#eTalkListenBtn', 'click', function () { if (state.listening && !stt.appendMode) stopListening(false); else { stopListening(true); startListening({ append: false }); } });
    // v5.5.10: [이어서 말하기] — 기존 문장 유지 + 뒤에 새 문장 덧붙임 · [다시하기] · [뒤로가기]
    // v5.5.10: [이어서 말하기] — 항상 기존 문장을 유지한 채 새 문장을 이어 붙이는 append 세션을 (다시) 시작
    on('#eTalkAppendBtn', 'click', appendListening);
    on('#eTalkAgainBtn', 'click', restartListening);
    on('#eTalkBackBtn', 'click', talkBack);
    /* v5.5.13: [메시지 확인하기] — 최신 메시지 화면(어르신 메인: 최신 안부 카드 + 말로 전하기 + 받은 안부/홈)으로 이동 */
    on('#eTalkMsgBtn', 'click', function () { stopListening(true); setElderStep('main'); renderElderMain(); updateTalkMsgBtn(); });
    on('#mgSoundTest', 'click', function () { unlockChimeAudio(); var ok = playChime(); showPToast(ok ? "알림음('딩동댕')을 들려드려요" : '이 기기에서는 소리를 낼 수 없어요'); });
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
    /* v5.5.21: 메시지 확인하기(최신 메시지 1건) 화면의 [답장하기] → 음성인식 메시지 보내기(가족에게 말로 전하기) 화면 */
    on('#eLatestReplyBtn', 'click', function () { if (state.listening) stopListening(true); openTalk('main'); });
    on('#eInboxList', 'click', function (ev) {
      /* v5.5.21: 최신 카드 1건의 [답장하기] → 음성인식 말로 전하기 화면으로 바로 이동 */
      var rbtn = ev.target && ev.target.closest ? ev.target.closest('[data-reply]') : null;
      if (rbtn) { if (state.listening) stopListening(true); openTalk('inbox'); return; }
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
      var vis = document.visibilityState === 'visible';
      setKeepAliveForeground(vis);
      onPresenceVisibility(vis);
      if (vis && state.tab === 'chat' && familyVisible()) scheduleMarkRead();
      if (vis) { try { refreshAlarmDiag(true); } catch (e) { } }
    });
    // v5.5.10: 웹/PWA 재진입(pageshow persisted) 시에도 항상 홈·리포트 탭에서 시작
    window.addEventListener('pageshow', function (ev) { if (ev && ev.persisted) goHomeTabFromLauncher(); });
    // v5.5.10: 페이지 닫힘 · 앱 전환 시 테이블 전원 꺼짐(presence online:false) best-effort
    window.addEventListener('pagehide', function () { window.__sfPresenceOffline(); });
    window.addEventListener('beforeunload', function () { window.__sfPresenceOffline(); });
    // v5.5.10: 10초 주기 타이머로 heartbeat 경과(25~30초) 재검사
    setInterval(function () { if (cloud.status === 'online') renderPresence(); }, 10000);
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
    /* v5.5.17: 초기 로드 시 이미 있는 과거 기록은 알림 대상에서 제외 — 지금 이후 새 문서만 "중요확인" 알림 */
    cloud.healthBaselineAt = Date.now();
    cloud.knownVital = {}; cloud.knownOcr = {};
    (data.vitalResults || []).forEach(function (x) { if (x && x.id) cloud.knownVital[x.id] = true; });
    (data.healthOcr || []).forEach(function (x) { if (x && x.id) cloud.knownOcr[x.id] = true; });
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
    state.embed = qs.get('embed') === '1';
    state.trial = state.view === 'elder' && !state.embed;

    bindEvents();
    applyView();
    setElderStep('main');
    var qStep = qs.get('estep');
    if (qStep === 'talk') openTalk(state.embed ? 'embedEntry' : 'main');
    else if (qStep && ['main', 'home', 'choice', 'select', 'inbox'].indexOf(qStep) >= 0) setElderStep(qStep);
    cloudConnect();
    switchTab('home');
    renderAll();
    refreshNotifyState();
    bindNativeNotificationTap();
    setKeepAliveForeground(document.visibilityState === 'visible');
    initKeepAlive();
    tick();
    setInterval(tick, 15000);
    /* v5.5.13: 열려 있는 동안 30초 간격으로 '마지막 수신 메시지' 상대 시간 자동 갱신 */
    setInterval(function () { refreshRelTimes(); }, 30000);
    registerSW();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
