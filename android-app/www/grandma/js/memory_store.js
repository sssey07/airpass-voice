/* ============================================================
   memory_store.js — 마음On v4.0 할머니비서 대화 기억 저장 (최근 100개 + 영구 기억)
   ------------------------------------------------------------
   · 최근 대화 100턴 영구 보관: localStorage 'maeumon_grandma_history_v40'
     + PC용 web_server.py  GET/POST /api/grandma-memory ↔ grandma_memory.json
       파일에 자동 저장·자동 복원 (앱을 닫았다 열어도 이어서 기억!)
   · 영구 일정/중요 기억(permanentMemories): 'maeumon_grandma_permanent_v40'
     — 병원 일정·가족 모임·동창회·약 복용·생일·기념일·약속·전화번호 등 키워드/날짜
       패턴이 감지되면 자동 저장. 100개 롤링에서 절대 삭제되지 않는다.
     — AI 시스템 프롬프트에 항상 전체를 최신순으로 주입한다.
   · v3.x 버그 원인: 'airpass_senior_memory_v1' 에 24턴만 localStorage 로만 저장 →
       파일(JSON) 영구 저장·복원이 없어 브라우저/WebView 데이터가 바뀌면 사라졌고
       (PC·앱·GitHub 주소마다 localStorage 가 따로 놀았음) 영구 일정 분리도 없었다.
   ============================================================ */
(function (global) {
  'use strict';

  var KEY = 'maeumon_grandma_history_v40';
  var PERM_KEY = 'maeumon_grandma_permanent_v40';
  var MAX_TURNS = 100;
  var SERVER_API = '/api/grandma-memory';
  var MAX_PROMPT_RECENT = 12;

  /* ---------- 영구 기억 자동 감지 ---------- */
  var DATE_RE = /(오늘|내일|모레|글피|이번\s*주|다음\s*주|담주|다음\s*달|내달|이번\s*달|(월|화|수|목|금|토|일)요일|\d{1,2}\s*월\s*\d{1,2}\s*일|\d{1,2}\s*일|\d{4}\s*년|[오전오후]+\s*\d{1,2}\s*시|\d{1,2}\s*시(\s*\d{1,2}\s*분)?|\d{1,2}\s*:\s*\d{2})/;
  var PHONE_RE = /(0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4})/;
  var KEY_RULES = [
    { kind: '병원일정', re: /(병원|진료|검진|치과|한의원|약국|재활|물리치료|검사\s*받|접종)/ },
    { kind: '가족모임', re: /(가족\s*모임|가족\s*행사|가족\s*식사|아들|딸|손주|손자|손녀|며느리|사위).*(모임|생일|결혼|돌|제사|추석|설날|명절|오기로|온다고|간다고|가요|와요)/ },
    { kind: '동창회', re: /(동창회|동기회|동창|계모임|동호회|친구\s*모임|모임)/ },
    { kind: '약복용', re: /(약\s*복용|먹는\s*약|약\s*먹을|혈압약|당뇨약|영양제|복용)/ },
    { kind: '생일/기념일', re: /(생일|기념일|결혼기념일|생신|환갑|칠순|팔순|돌잔치)/ },
    { kind: '약속', re: /(약속|만나기로|만나요|오기로|가기로|와서\s*놀|식사\s*하기로)/ },
    { kind: '전화번호', re: null }
  ];

  function detectPermanent(text) {
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return null;
    var hasDate = DATE_RE.test(t);
    var hasPhone = PHONE_RE.test(t);
    var kind = null;
    for (var i = 0; i < KEY_RULES.length; i++) {
      if (KEY_RULES[i].re && KEY_RULES[i].re.test(t)) { kind = KEY_RULES[i].kind; break; }
    }
    if (hasPhone) kind = kind || '전화번호';
    if (!kind) return null;
    /* 날짜·전화번호가 함께 있을 때만 영구 기억으로 저장 (단순 잡담·질문은 제외) */
    if (!(hasDate || hasPhone)) return null;
    /* 질문형("언제지?")은 저장하지 않는다 */
    if (/[?？]\s*$/.test(t) || /(언제야|언제지|언제예요|언제인가|뭐야|있나요)\s*$/ .test(t)) return null;
    return { text: t.slice(0, 140), kind: kind };
  }

  function cleanText(t, limit) {
    var s = String(t || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    return s.length > limit ? s.slice(0, limit) + '…' : s;
  }
  function stampOf(now) {
    now = now || new Date();
    return (now.getMonth() + 1) + '/' + now.getDate() + ' ' +
      String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  }
  function readJson(key, fallback) {
    try {
      var raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : fallback;
    } catch (e) { return fallback; }
  }
  function writeJson(key, val) {
    try { global.localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }

  /* ---------- 최근 대화 100턴 ---------- */
  function load() {
    var arr = readJson(KEY, []);
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      if (it && (it.u != null || it.b != null)) out.push(it);
    }
    return out.slice(-MAX_TURNS);
  }
  function save(arr) {
    arr = arr.slice(-MAX_TURNS);
    writeJson(KEY, arr);
    scheduleServerSync();
    return arr;
  }
  function addTurn(userText, botText) {
    var u = cleanText(userText, 160);
    var b = cleanText(botText, 220);
    if (!u && !b) return;
    var arr = load();
    var last = arr[arr.length - 1];
    if (last && last.u === u && last.b === b) return;
    var now = new Date();
    arr.push({ t: stampOf(now), u: u, b: b, at: now.getTime() });
    save(arr);
    /* 영구 일정/중요 기억 자동 분리 저장 */
    if (u) {
      var hit = detectPermanent(u);
      if (hit) addPermanent(hit.text, hit.kind, 'auto');
    }
  }

  /* ---------- 영구 기억 (100개 롤링에서 절대 삭제 안 됨) ---------- */
  function permanentList() {
    var arr = readJson(PERM_KEY, []);
    return arr.filter(function (x) { return x && x.text; });
  }
  function addPermanent(text, kind, src) {
    var t = cleanText(text, 140);
    if (!t) return null;
    var arr = permanentList();
    for (var i = 0; i < arr.length; i++) {
      if (arr[i].text === t) {
        arr[i].at = Date.now();
        arr[i].t = stampOf();
        writeJson(PERM_KEY, arr);
        scheduleServerSync();
        return arr[i];
      }
    }
    var item = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text: t, kind: kind || '중요 메모', src: src || 'manual', t: stampOf(), at: Date.now() };
    arr.push(item);
    writeJson(PERM_KEY, arr);
    scheduleServerSync();
    return item;
  }
  function removePermanent(id) {
    var arr = permanentList().filter(function (x) { return x.id !== id; });
    writeJson(PERM_KEY, arr);
    scheduleServerSync();
    return arr;
  }
  function clearPermanent() {
    writeJson(PERM_KEY, []);
    scheduleServerSync();
  }

  /* ---------- AI 시스템 프롬프트 ---------- */
  function buildPrompt() {
    var parts = [];
    var perms = permanentList();
    if (perms.length) {
      var lines = perms.slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); }).map(function (p, i) {
        return (i + 1) + '. [' + (p.kind || '중요 메모') + '] ' + p.text + (p.t ? ' (기억한 때 ' + p.t + ')' : '');
      });
      parts.push('어르신의 영구 기억(일정·중요 메모)입니다. "내 병원 일정 언제야?", "동창회 언제지?" 같은 질문에는 이 목록에서 정확히 찾아 답하세요:\n' + lines.join('\n'));
    }
    var arr = load();
    if (arr.length) {
      var recent = arr.slice(-MAX_PROMPT_RECENT).map(function (item) {
        var ps = [];
        if (item.u) ps.push('어르신: ' + item.u);
        if (item.b) ps.push('비서: ' + item.b);
        return '[' + (item.t || '') + '] ' + ps.join(' / ');
      });
      parts.push('이전 대화 기록입니다. 이미 나온 정보(사는 곳, 이름, 가족, 관심사 등)는 다시 묻지 말고 자연스럽게 이어서 대화하세요:\n' + recent.join('\n'));
    }
    return parts.join('\n\n');
  }

  function clear() {
    writeJson(KEY, []);
    scheduleServerSync();
  }

  function count() { return load().length; }
  function permanentCount() { return permanentList().length; }

  /* ---------- PC web_server.py 파일 영구 저장 (/api/grandma-memory) ---------- */
  var syncTimer = null;
  var lastSyncState = { ok: null, at: 0, error: '' };

  function canSync() {
    try {
      if (!/^https?:$/.test(global.location.protocol)) return false;
      var h = global.location.hostname || '';
      /* PC 로컬 서버(127.0.0.1 · localhost · 같은 Wi-Fi 사설 IP)에서만 파일 저장 API 사용.
         GitHub Pages 같은 정적 호스팅에서는 404 콘솔 오류가 나지 않게 건너뛴다. */
      if (h === 'localhost' || h === '127.0.0.1' || h === '::1') return true;
      if (/^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
      return false;
    } catch (e) { return false; }
  }
  function serverReachable() { return canSync(); }

  function scheduleServerSync() {
    if (!serverReachable()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(pushToServer, 500);
  }
  function pushToServer() {
    if (!serverReachable() || typeof fetch !== 'function') return Promise.resolve(false);
    var payload = { history: load(), permanent: permanentList(), updatedAt: Date.now() };
    return fetch(SERVER_API, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && j.ok) { lastSyncState = { ok: true, at: Date.now(), error: '' }; return true; }
      return false;
    }).catch(function (e) { lastSyncState = { ok: false, at: Date.now(), error: String((e && e.message) || e) }; return false; });
  }
  function mergeHistory(localArr, srvArr) {
    var byKey = {}, order = [];
    function keyOf(it) { return (it.at || 0) + '|' + (it.u || '') + '|' + (it.b || ''); }
    function pushAll(arr) {
      (arr || []).forEach(function (it) {
        if (!it) return;
        var k = keyOf(it);
        if (!byKey[k]) { byKey[k] = it; order.push(it); }
      });
    }
    pushAll(srvArr); pushAll(localArr);
    order.sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
    return order.slice(-MAX_TURNS);
  }
  function mergePermanent(localArr, srvArr) {
    var seen = {}, out = [];
    (localArr || []).concat(srvArr || []).forEach(function (p) {
      if (!p || !p.text || seen[p.text]) return;
      seen[p.text] = 1; out.push(p);
    });
    out.sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
    return out;
  }
  function syncFromServer() {
    if (!serverReachable() || typeof fetch !== 'function') return Promise.resolve(false);
    return fetch(SERVER_API, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.ok) return false;
      var localH = load(), localP = permanentList();
      var mergedH = mergeHistory(localH, j.history || []);
      var mergedP = mergePermanent(localP, j.permanent || []);
      writeJson(KEY, mergedH);
      writeJson(PERM_KEY, mergedP);
      var changedOnServer = (j.history || []).length !== mergedH.length || (j.permanent || []).length !== mergedP.length;
      if (changedOnServer) { clearTimeout(syncTimer); syncTimer = setTimeout(pushToServer, 300); }
      lastSyncState = { ok: true, at: Date.now(), error: '' };
      try { global.dispatchEvent(new CustomEvent('maeumon-grandma-memory-synced', { detail: { history: mergedH.length, permanent: mergedP.length } })); } catch (e) {}
      return true;
    }).catch(function (e) { lastSyncState = { ok: false, at: Date.now(), error: String((e && e.message) || e) }; return false; });
  }

  /* 시작 시 서버 JSON 자동 복원 */
  if (serverReachable()) {
    try { setTimeout(syncFromServer, 60); } catch (e) {}
  }

  global.MemoryStore = {
    KEY: KEY, PERM_KEY: PERM_KEY, MAX_TURNS: MAX_TURNS, SERVER_API: SERVER_API,
    addTurn: addTurn,
    buildPrompt: buildPrompt,
    list: load,
    count: count,
    clear: clear,
    permanentList: permanentList,
    permanentCount: permanentCount,
    addPermanent: addPermanent,
    removePermanent: removePermanent,
    clearPermanent: clearPermanent,
    detectPermanent: detectPermanent,
    syncFromServer: syncFromServer,
    pushToServer: pushToServer,
    syncState: function () { return lastSyncState; }
  };
})(window);
