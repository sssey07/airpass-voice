/* ============================================================
   maeum-points.js — 마음On v2.7 공용 포인트/게임코인 저장소
   - 참여 누적 포인트(🏬 마음온 백화점 할인용) : localStorage 'maeumon_special_points_v1'
   - 게임 코인(법적 적용 버전 전용)   : localStorage 'maeumon_game_coins_v1'
   - 참여 보상 1일 1회 기록           : localStorage 'maeumon_participation_awards_v1'
   ※ 홈(index.html) · 건강체크(vital) · 두뇌놀이(brain) 어디서든 같은 키를 읽는다.
   ============================================================ */
(function () {
  'use strict';

  function isSafe() {
    return window.MAEUM_SAFE === true || window.MAEUM_EDITION === 'safe';
  }
  /* 같은 오리진(예: GitHub Pages /maeum-on/ 과 /maeum-on-safe/)에서도 두 버전이
     localStorage 포인트를 섞지 않도록 법적 적용(safe) 버전은 별도 키를 쓴다. */
  var KEY_SUFFIX = isSafe() ? '_safe' : '';
  var PKEY = 'maeumon_special_points' + KEY_SUFFIX + '_v1';
  var GKEY = 'maeumon_game_coins' + KEY_SUFFIX + '_v1';
  var AKEY = 'maeumon_participation_awards' + KEY_SUFFIX + '_v1';

  var AWARD_HEALTH = 500;   /* 오늘의 건강체크(생체인식) 측정 완료 */
  var AWARD_AIFIT = 200;    /* 아이핏 9988 핸디형 1회 참여 완료 */
  var GAME_DAILY_SEED = 2000;

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function readJSON(key, def) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return def;
      var v = JSON.parse(raw);
      return (v && typeof v === 'object') ? v : def;
    } catch (e) { return def; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }
  function notify(detail) {
    try {
      if (typeof document !== 'undefined' && document.dispatchEvent) {
        document.dispatchEvent(new CustomEvent('maeum-points-change', { detail: detail || {} }));
      }
    } catch (e) {}
  }

  /* ---------- 참여 누적 포인트(🏬 마음온 백화점 할인용) ---------- */
  function defaultPoints() {
    return { points: 0, totalEarned: 0, usedOrders: 0, orders: [], adminPin: '1234', lastSeedDate: '' };
  }
  function normalizePoints(s) {
    if (!s || typeof s !== 'object') s = defaultPoints();
    var d = defaultPoints();
    for (var k in d) { if (s[k] == null) s[k] = d[k]; }
    s.points = Math.max(0, Math.floor(Number(s.points) || 0));
    s.totalEarned = Math.max(0, Math.floor(Number(s.totalEarned) || 0));
    s.usedOrders = Math.max(0, Math.floor(Number(s.usedOrders) || 0));
    if (!Array.isArray(s.orders)) s.orders = [];
    if (!s.adminPin) s.adminPin = '1234';
    return s;
  }
  function getPointsState() { return normalizePoints(readJSON(PKEY, null)); }
  function addParticipation(amount, reason) {
    amount = Math.round(Number(amount) || 0);
    var s = getPointsState();
    if (amount > 0) {
      s.points += amount;
      s.totalEarned += amount;
      s.lastEarnReason = reason || '';
      s.lastEarnAt = new Date().toISOString();
      writeJSON(PKEY, s);
      notify({ points: s.points, added: amount, reason: reason || '' });
    }
    return s;
  }

  /* ---------- 1일 1회 참여 보상 기록 ---------- */
  function claimDailySlot(slotKey) {
    var today = todayStr();
    var rec = readJSON(AKEY, {});
    if (!rec || rec.day !== today || !Array.isArray(rec.slots)) rec = { day: today, slots: [] };
    var key = String(slotKey || '');
    if (!key) return false;
    if (rec.slots.indexOf(key) !== -1) return false;
    rec.slots.push(key);
    writeJSON(AKEY, rec);
    return true;
  }
  function hasDailySlot(slotKey) {
    var rec = readJSON(AKEY, {});
    return !!(rec && rec.day === todayStr() && Array.isArray(rec.slots) && rec.slots.indexOf(String(slotKey)) !== -1);
  }
  function getDailyAwards() {
    var rec = readJSON(AKEY, {});
    if (!rec || rec.day !== todayStr()) return [];
    return Array.isArray(rec.slots) ? rec.slots.slice() : [];
  }

  /* ---------- 게임 코인(법적 적용 버전 전용) ---------- */
  function defaultCoins() { return { coins: 0, totalEarned: 0, lastSeedDate: '', lastReason: '' }; }
  function getGameCoinsState() {
    var c = readJSON(GKEY, null);
    if (!c || typeof c !== 'object') c = defaultCoins();
    var d = defaultCoins();
    for (var k in d) { if (c[k] == null) c[k] = d[k]; }
    c.coins = Math.max(0, Math.floor(Number(c.coins) || 0));
    c.totalEarned = Math.max(0, Math.floor(Number(c.totalEarned) || 0));
    return c;
  }
  function writeGameCoins(c) { writeJSON(GKEY, c); notify({ gameCoins: c.coins }); return c; }

  window.MaeumPoints = {
    SAFE: isSafe(),
    EDITION: window.MAEUM_EDITION || 'proto',
    PKEY: PKEY, GKEY: GKEY, AKEY: AKEY,
    AWARD_HEALTH: AWARD_HEALTH, AWARD_AIFIT: AWARD_AIFIT, GAME_DAILY_SEED: GAME_DAILY_SEED,
    todayStr: todayStr,
    getPointsState: getPointsState,
    addParticipation: addParticipation,
    claimDailySlot: claimDailySlot,
    hasDailySlot: hasDailySlot,
    getDailyAwards: getDailyAwards,
    getGameCoinsState: getGameCoinsState,
    writeGameCoins: writeGameCoins
  };

  /* ---------- 게임 지갑 어댑터 ----------
     원 기획안(proto) : 게임 지갑 = 🏬 마음온 백화점 포인트(MaeumShop) 그대로
     법적 적용(safe)  : 게임 지갑 = 별도 '게임 코인' (상품 할인 · 참여 포인트와 완전 분리) */
  function gameWallet() {
    if (!isSafe()) {
      var S = window.MaeumShop;
      return {
        SAFE: false,
        DAILY_SEED: (S && S.DAILY_SEED) || GAME_DAILY_SEED,
        getPoints: function () { return S ? S.getPoints() : 0; },
        addPoints: function (n, reason) { if (S) S.addPoints(n, reason); },
        spendPoints: function (n, reason) { return S ? S.spendPoints(n, reason) : false; },
        canClaimSeedToday: function () { return S ? S.canClaimSeedToday() : false; },
        claimDailySeed: function () { return S ? S.claimDailySeed() : { ok: false, message: '지갑을 불러오지 못했습니다.' }; },
        unit: function () { return 'P'; }
      };
    }
    return {
      SAFE: true,
      DAILY_SEED: GAME_DAILY_SEED,
      getPoints: function () { return getGameCoinsState().coins; },
      addPoints: function (n, reason) {
        n = Math.round(Number(n) || 0);
        if (n <= 0) return getGameCoinsState().coins;
        var c = getGameCoinsState();
        c.coins += n; c.totalEarned += n; c.lastReason = reason || '';
        writeGameCoins(c);
        if (window.MaeumShop && window.MaeumShop.refreshHud) { try { window.MaeumShop.refreshHud(); } catch (e) {} }
        return c.coins;
      },
      spendPoints: function (n, reason) {
        n = Math.round(Number(n) || 0);
        if (n <= 0) return true;
        var c = getGameCoinsState();
        if (c.coins < n) return false;
        c.coins -= n; c.lastReason = reason || '';
        writeGameCoins(c);
        if (window.MaeumShop && window.MaeumShop.refreshHud) { try { window.MaeumShop.refreshHud(); } catch (e) {} }
        return true;
      },
      canClaimSeedToday: function () { return getGameCoinsState().lastSeedDate !== todayStr(); },
      claimDailySeed: function () {
        var c = getGameCoinsState();
        if (c.lastSeedDate === todayStr()) return { ok: false, message: '오늘의 무료 게임 코인은 이미 받았습니다.' };
        c.lastSeedDate = todayStr();
        c.coins += GAME_DAILY_SEED; c.totalEarned += GAME_DAILY_SEED;
        writeGameCoins(c);
        if (window.MaeumShop && window.MaeumShop.refreshHud) { try { window.MaeumShop.refreshHud(); } catch (e) {} }
        return { ok: true, amount: GAME_DAILY_SEED };
      },
      unit: function () { return '코인'; }
    };
  }

  /* shop.js 로드 전에도 안전하게 호출할 수 있도록 getter 로 노출 */
  Object.defineProperty(window, 'MaeumGameWallet', {
    configurable: true,
    get: function () { return gameWallet(); }
  });

  notify({ points: getPointsState().points });
})();
