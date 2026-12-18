/* ============================================================
   shop.js — 마음On 스페셜 포인트 지갑 · 할인 쇼핑몰 · 히든 관리자 백도어
   - 누적 포인트: 10 포인트 = 1원
   - 할인 혜택: 처음 3회 주문까지 최대 100% 할인, 4회차부터 최대 30% 할인
   - 상품관리: 숨겨진 ⚙ 아이콘(또는 제목 5번 터치) → 관리자 번호(기본 1234)
   - 상품 등록/수정/삭제/품절 · CSV·JSON 일괄 등록(100개 이상) · 주문/초기화
   저장소: localStorage
     - maeumon_special_points_v1 : { points, totalEarned, usedOrders, orders, adminPin, lastSeedDate }
     - maeumon_shop_products_v1  : [ { id, name, price, category, desc, image, emoji, color, soldOut } ]
   ============================================================ */
(function () {
  'use strict';

  var POINTS_KEY = 'maeumon_special_points_v1';
  var PRODUCTS_KEY = 'maeumon_shop_products_v1';
  var FULL_DISCOUNT_LIMIT = 3;
  var POINTS_PER_WON = 10;          /* 10 포인트 = 1원 */
  var AFTER_LIMIT_RATE = 0.3;       /* 4회차부터 최대 30% */
  var DEFAULT_PIN = '1234';
  var DAILY_SEED = 2000;

  var COLORS = ['#fee2e2', '#ffedd5', '#fef9c3', '#dcfce7', '#e0f2fe', '#ede9fe', '#fce7f3', '#e2e8f0'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmt(n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR'); }
  function won(n) { return fmt(n) + '원'; }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function nowStr() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') +
      ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function toast(msg) {
    try { if (window.BRAIN_APP && window.BRAIN_APP.toast) { window.BRAIN_APP.toast(msg); return; } } catch (e) {}
    try {
      var t = document.getElementById('toast');
      if (t) { t.textContent = msg; t.classList.add('show'); setTimeout(function () { t.classList.remove('show'); }, 2400); }
    } catch (e) {}
  }
  function sfx(kind) { try { if (window.BRAIN_APP && window.BRAIN_APP.sfx) window.BRAIN_APP.sfx(kind); } catch (e) {} }

  /* ---------------- 저장소 ---------------- */
  function defaultState() {
    return { points: 0, totalEarned: 0, usedOrders: 0, orders: [], adminPin: DEFAULT_PIN, lastSeedDate: '' };
  }
  function loadState() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(POINTS_KEY) || 'null'); } catch (e) { s = null; }
    if (!s || typeof s !== 'object') s = defaultState();
    var d = defaultState();
    for (var k in d) { if (s[k] == null) s[k] = d[k]; }
    s.points = Math.max(0, Math.floor(Number(s.points) || 0));
    s.totalEarned = Math.max(0, Math.floor(Number(s.totalEarned) || 0));
    s.usedOrders = Math.max(0, Math.floor(Number(s.usedOrders) || 0));
    if (!Array.isArray(s.orders)) s.orders = [];
    if (!s.adminPin) s.adminPin = DEFAULT_PIN;
    return s;
  }
  var state = loadState();
  function saveState() {
    try { localStorage.setItem(POINTS_KEY, JSON.stringify(state)); return true; }
    catch (e) { toast('저장 공간이 부족합니다. 상품 이미지를 줄이거나 오래된 주문을 정리해 주세요.'); return false; }
  }

  function sampleProducts() {
    var S = [
      ['극세사 무릎 담요', 19900, '생활용품', '겨울에 무릎을 따뜻하게 덮어 주는 부드러운 극세사 담요', '🧣', '#fee2e2'],
      ['온열 찜질기 (허리·복부)', 49000, '건강용품', '허리와 배를 따뜻하게 찜질해 주는 전기 온열 찜질기', '🔥', '#ffedd5'],
      ['자동 혈압계', 59000, '건강용품', '버튼 한 번으로 혈압을 재어 큰 화면에 보여 주는 혈압계', '🩺', '#e0f2fe'],
      ['독서용 LED 돋보기', 32000, '생활용품', '작은 글씨도 크고 밝게 보여 주는 LED 돋보기', '🔍', '#fef9c3'],
      ['미끄럼방지 실내화', 15900, '생활용품', '발이 편하고 바닥에 미끄러지지 않는 가벼운 실내화', '🥿', '#dcfce7'],
      ['홍삼 건강 선물세트', 89000, '식품', '활력에 좋은 홍삼 농축액 선물세트 (30포)', '🎁', '#fee2e2'],
      ['목·어깨 안마기', 79000, '건강용품', '목과 어깨를 시원하게 풀어 주는 진동 안마기', '💆', '#ede9fe'],
      ['보온 도자기 머그컵', 12900, '생활용품', '따뜻한 차를 오래 유지해 주는 뚜껑 있는 도자기 컵', '☕', '#fef9c3'],
      ['휴대용 라디오', 39000, '전자제품', '큰 버튼과 커다란 스피커가 달린 휴대용 라디오', '📻', '#e0f2fe'],
      ['종합 비타민 세트', 29900, '식품', '하루 한 알로 챙기는 시니어 종합 비타민 (3개월분)', '💊', '#dcfce7'],
      ['접이식 등받이 지팡이', 45000, '건강용품', '앉을 때 등받이로 받쳐 주는 접이식 지팡이', '🦯', '#e2e8f0'],
      ['스마트워치 (심박·걸음)', 129000, '전자제품', '심박수와 걸음을 크게 보여 주는 시니어 스마트워치', '⌚', '#ede9fe']
    ];
    return S.map(function (a, i) {
      return { id: 'p' + String(i + 1).padStart(3, '0'), name: a[0], price: a[1], category: a[2], desc: a[3], emoji: a[4], color: a[5], image: '', soldOut: false };
    });
  }
  function loadProducts() {
    var p = null;
    try { p = JSON.parse(localStorage.getItem(PRODUCTS_KEY) || 'null'); } catch (e) { p = null; }
    if (!Array.isArray(p)) { p = sampleProducts(); try { localStorage.setItem(PRODUCTS_KEY, JSON.stringify(p)); } catch (e) {} }
    p.forEach(function (x, i) { if (!x.id) x.id = 'p' + Date.now() + '_' + i; if (x.color == null) x.color = COLORS[i % COLORS.length]; if (x.emoji == null) x.emoji = '🎁'; });
    return p;
  }
  var products = loadProducts();
  function saveProducts() {
    try { localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products)); return true; }
    catch (e) { toast('상품 저장 공간이 부족합니다. 이미지가 큰 상품은 줄여서 다시 올려 주세요.'); return false; }
  }

  /* ---------------- 포인트 API ---------------- */
  function getPoints() { return state.points; }
  function getUsedOrders() { return state.usedOrders; }
  function fullRemaining() { return Math.max(0, FULL_DISCOUNT_LIMIT - state.usedOrders); }
  function addPoints(n, reason) {
    n = Math.round(Number(n) || 0);
    if (n <= 0) return state.points;
    state.points += n;
    state.totalEarned += n;
    saveState();
    refreshHud();
    return state.points;
  }
  function spendPoints(n, reason) {
    n = Math.round(Number(n) || 0);
    if (n <= 0) return true;
    if (state.points < n) return false;
    state.points -= n;
    saveState();
    refreshHud();
    return true;
  }
  function canClaimSeedToday() { return state.lastSeedDate !== todayStr(); }
  function claimDailySeed() {
    if (!canClaimSeedToday()) return { ok: false, message: '오늘의 무료 시드는 이미 받았습니다.' };
    state.lastSeedDate = todayStr();
    state.points += DAILY_SEED;
    state.totalEarned += DAILY_SEED;
    saveState();
    refreshHud();
    return { ok: true, amount: DAILY_SEED };
  }

  /* ---------------- 할인 계산 (정확한 공식) ----------------
     10 포인트 = 1원 → maxDiscountFromPoints = floor(points / 10)
     usedOrders < 3  : cap = price          (최대 100%)
     usedOrders >= 3 : cap = floor(price*0.3) (최대 30%)
     적용 할인 = min(cap, maxDiscountFromPoints)
     사용 포인트 = 할인액 * 10, 최종 결제액 = price - 할인액
  ---------------------------------------------------------- */
  function calcDiscount(price) {
    price = Math.max(0, Math.floor(Number(price) || 0));
    var maxFromPoints = Math.floor(state.points / POINTS_PER_WON);
    var isFull = state.usedOrders < FULL_DISCOUNT_LIMIT;
    var cap = isFull ? price : Math.floor(price * AFTER_LIMIT_RATE);
    var maxWon = Math.max(0, Math.min(cap, maxFromPoints));
    return {
      price: price,
      points: state.points,
      usedOrders: state.usedOrders,
      fullRemaining: fullRemaining(),
      isFullRate: isFull,
      ratePercent: isFull ? 100 : 30,
      maxFromPoints: maxFromPoints,
      cap: cap,
      maxWon: maxWon,
      maxUsedPoints: maxWon * POINTS_PER_WON,
      usedPoints: maxWon * POINTS_PER_WON,
      finalPrice: price - maxWon
    };
  }
  function calcDiscountWith(price, discountWon) {
    var c = calcDiscount(price);
    var d = Math.max(0, Math.floor(Number(discountWon) || 0));
    if (d > c.maxWon) d = c.maxWon;
    return { discountWon: d, usedPoints: d * POINTS_PER_WON, finalPrice: price - d, maxWon: c.maxWon, maxUsedPoints: c.maxUsedPoints, cap: c.cap, ratePercent: c.ratePercent, isFullRate: c.isFullRate, fullRemaining: c.fullRemaining, maxFromPoints: c.maxFromPoints };
  }

  /* ---------------- 주문 ---------------- */
  function placeOrder(productId, discountWon) {
    var p = null;
    for (var i = 0; i < products.length; i++) if (products[i].id === productId) { p = products[i]; break; }
    if (!p) return { ok: false, message: '상품을 찾을 수 없습니다.' };
    if (p.soldOut) return { ok: false, message: '품절된 상품입니다.' };
    var price = Math.max(0, Math.floor(Number(p.price) || 0));
    var calc = calcDiscountWith(price, discountWon);
    if (calc.usedPoints > state.points) return { ok: false, message: '포인트가 부족합니다.' };
    state.points -= calc.usedPoints;
    state.usedOrders += 1;
    var order = {
      id: '주문 ' + nowStr().slice(2, 10).replace(/[- ]/g, '') + '-' + String(state.orders.length + 1).padStart(3, '0'),
      productId: p.id,
      name: p.name,
      price: price,
      discountWon: calc.discountWon,
      usedPoints: calc.usedPoints,
      finalPrice: calc.finalPrice,
      ratePercent: calc.ratePercent,
      fullApplied: calc.isFullRate,
      date: nowStr()
    };
    state.orders.unshift(order);
    saveState();
    refreshHud();
    return { ok: true, order: order };
  }
  function getOrders() { return state.orders.slice(); }

  /* ---------------- 상품 관리 ---------------- */
  function genId() { return 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36); }
  function addProduct(data) {
    var name = String(data.name || '').trim();
    if (!name) return { ok: false, message: '상품명을 입력해 주세요.' };
    var price = Math.max(0, Math.floor(Number(String(data.price).replace(/[^0-9.-]/g, '')) || 0));
    var p = {
      id: data.id || genId(),
      name: name,
      price: price,
      category: String(data.category || '기타').trim() || '기타',
      desc: String(data.desc || '').trim(),
      image: String(data.image || '').trim(),
      emoji: String(data.emoji || '🎁').trim().slice(0, 4) || '🎁',
      color: data.color || COLORS[products.length % COLORS.length],
      soldOut: !!data.soldOut
    };
    products.unshift(p);
    saveProducts();
    return { ok: true, product: p };
  }
  function updateProduct(id, data) {
    for (var i = 0; i < products.length; i++) {
      if (products[i].id === id) {
        var p = products[i];
        if (data.name != null) p.name = String(data.name).trim() || p.name;
        if (data.price != null) p.price = Math.max(0, Math.floor(Number(String(data.price).replace(/[^0-9.-]/g, '')) || 0));
        if (data.category != null) p.category = String(data.category).trim() || '기타';
        if (data.desc != null) p.desc = String(data.desc).trim();
        if (data.image != null) p.image = String(data.image).trim();
        if (data.emoji != null) p.emoji = String(data.emoji).trim().slice(0, 4) || '🎁';
        if (data.soldOut != null) p.soldOut = !!data.soldOut;
        saveProducts();
        return { ok: true, product: p };
      }
    }
    return { ok: false, message: '상품을 찾을 수 없습니다.' };
  }
  function removeProduct(id) {
    var before = products.length;
    products = products.filter(function (p) { return p.id !== id; });
    saveProducts();
    return products.length !== before;
  }

  /* CSV 한 줄 파서 (따옴표 지원) */
  function parseCsvLine(line) {
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (q) {
        if (ch === '"') {
          if (line[i + 1] === '"') { cur += '"'; i++; } else q = false;
        } else cur += ch;
      } else {
        if (ch === '"') q = true;
        else if (ch === ',') { out.push(cur); cur = ''; }
        else cur += ch;
      }
    }
    out.push(cur);
    return out.map(function (s) { return s.trim(); });
  }
  function bulkAdd(text) {
    text = String(text || '').trim();
    if (!text) return { ok: false, added: 0, errors: ['내용이 비어 있습니다.'] };
    var items = [], errors = [];
    if (text[0] === '[' || text[0] === '{') {
      try {
        var j = JSON.parse(text);
        if (!Array.isArray(j)) j = [j];
        j.forEach(function (o) {
          if (o && typeof o === 'object') {
            items.push({ name: o.name || o['상품명'], price: o.price != null ? o.price : o['가격'], category: o.category || o['카테고리'], desc: o.desc || o.description || o['설명'], image: o.image || o['이미지URL'] || o['이미지'], emoji: o.emoji || o['이모지'], soldOut: o.soldOut || o['품절'] });
          }
        });
      } catch (e) { return { ok: false, added: 0, errors: ['JSON 형식 오류: ' + e.message] }; }
    } else {
      var lines = text.split(/\r?\n/).filter(function (l) { return l.trim(); });
      var start = 0;
      if (lines.length && /상품명|name/i.test(lines[0]) && /가격|price/i.test(lines[0])) start = 1;
      for (var i = start; i < lines.length; i++) {
        var cols = parseCsvLine(lines[i]);
        if (!cols.length || !cols[0]) { continue; }
        items.push({ name: cols[0], price: cols[1], category: cols[2] || '기타', desc: cols[3] || '', image: cols[4] || '', emoji: cols[5] || '🎁' });
      }
    }
    var added = 0;
    items.forEach(function (it, idx) {
      if (!it.name) { errors.push((idx + 1) + '번째: 상품명 없음'); return; }
      var r = addProduct(it);
      if (r.ok) added++; else errors.push((idx + 1) + '번째: ' + r.message);
    });
    if (added) saveProducts();
    return { ok: added > 0, added: added, total: items.length, errors: errors };
  }

  /* ---------------- 이미지 자동 리사이징 ---------------- */
  function processImageFile(file, cb) {
    try {
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var maxW = 320, maxH = 320;
          var sc = Math.min(1, maxW / img.width, maxH / img.height);
          var w = Math.max(1, Math.round(img.width * sc)), h = Math.max(1, Math.round(img.height * sc));
          try {
            var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
            var ctx = cv.getContext('2d');
            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            cb(cv.toDataURL('image/jpeg', 0.62), img.width, img.height, w, h);
          } catch (e) { cb(null); }
        };
        img.onerror = function () { cb(null); };
        img.src = reader.result;
      };
      reader.onerror = function () { cb(null); };
      reader.readAsDataURL(file);
    } catch (e) { cb(null); }
  }

  /* ---------------- 화면 갱신 (HUD) ---------------- */
  function refreshHud() {
    var label = '💎 ' + fmt(state.points) + ' P';
    ['gPointsBadge', 'listPointsBadge'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = label;
    });
    var sp = document.getElementById('shopPoints');
    if (sp) sp.textContent = fmt(state.points) + ' P';
    try { document.dispatchEvent(new CustomEvent('maeum-points-change', { detail: { points: state.points } })); } catch (e) {}
  }

  /* ---------------- 쇼핑몰 UI ---------------- */
  var view = 'shop';          /* shop | detail | orders | pin | admin */
  var detailId = null;
  var detailDiscount = null;
  var lastOrder = null;
  var adminTab = 'add';
  var adminEditId = null;
  var adminPinBuffer = '';
  var adminPinError = '';
  var titleTapCount = 0, titleTapTimer = null;
  var tempImage = '';         /* 등록 폼에서 미리보기 중인 이미지 */
  var bulkResult = null;

  function ensureOverlay() {
    var ov = document.getElementById('shopOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'shopOverlay';
      ov.className = 'shop-overlay hidden';
      document.body.appendChild(ov);
      ov.addEventListener('click', onOverlayClick);
      ov.addEventListener('input', onOverlayInput);
      ov.addEventListener('change', onOverlayChange);
    }
    return ov;
  }

  function open(initialView) {
    var ov = ensureOverlay();
    view = initialView || 'shop';
    lastOrder = null;
    adminPinBuffer = ''; adminPinError = ''; tempImage = ''; adminEditId = null;
    render();
    ov.classList.remove('hidden');
    refreshHud();
    sfx('tap');
  }
  function close() {
    var ov = document.getElementById('shopOverlay');
    if (ov) ov.classList.add('hidden');
    sfx('tap');
  }
  function isOpen() {
    var ov = document.getElementById('shopOverlay');
    return !!(ov && !ov.classList.contains('hidden'));
  }

  function productImgHtml(p, cls) {
    if (p.image) return '<img class="' + (cls || '') + '" src="' + esc(p.image) + '" alt="' + esc(p.name) + '" onerror="this.style.display=\'none\'" />';
    return '<div class="prod-emoji ' + (cls || '') + '" style="background:' + esc(p.color || '#e2e8f0') + '">' + esc(p.emoji || '🎁') + '</div>';
  }

  function discountBannerHtml() {
    var rem = fullRemaining();
    if (rem > 0) {
      return '<div class="shop-benefit full">🎁 <b>100% 할인 혜택 ' + rem + '/' + FULL_DISCOUNT_LIMIT + '회 남음</b> <span>(4회차부터 최대 30%)</span></div>';
    }
    return '<div class="shop-benefit after">🏷️ <b>지금부터 최대 30% 할인</b> <span>(100% 할인 혜택 0/3회 사용 완료)</span></div>';
  }

  function headerHtml() {
    return '<div class="shop-top">' +
      '<div class="shop-title" data-action="title-tap">🛒 포인트 할인 쇼핑몰</div>' +
      '<div class="shop-points-wrap"><span class="shop-points-label">보유 포인트</span> <span id="shopPoints" class="shop-points">' + fmt(state.points) + ' P</span></div>' +
      '<div class="shop-top-btns">' +
      '<button class="shop-btn ghost" data-action="orders">📋 주문내역</button>' +
      '<button class="shop-btn ghost" data-action="close">✕ 닫기</button>' +
      '<button class="shop-admin-dot" data-action="admin-pin" title="상품관리">⚙</button>' +
      '</div></div>' +
      '<div class="shop-subbar"><span class="rate-note">10 포인트 = 1원</span>' + discountBannerHtml() + '</div>';
  }

  function render() {
    var ov = ensureOverlay();
    var html = '<div class="shop-panel">';
    if (view === 'shop') html += headerHtml() + shopBodyHtml();
    else if (view === 'detail') html += headerHtml() + detailBodyHtml();
    else if (view === 'orders') html += headerHtml() + ordersBodyHtml();
    else if (view === 'pin') html += headerHtml() + pinBodyHtml();
    else if (view === 'admin') html += headerHtml() + adminBodyHtml();
    html += '<div class="shop-corner-dot" data-action="admin-pin" title="상품관리"></div>';
    html += '</div>';
    ov.innerHTML = html;
    if (view === 'detail') {
      var sl = document.getElementById('discountRange');
      if (sl && detailDiscount == null) detailDiscount = Number(sl.max);
    }
    if (view === 'admin' && adminTab === 'add') bindAdminForm();
    refreshHud();
  }

  /* ----- 쇼핑 목록 ----- */
  function shopBodyHtml() {
    var cats = [];
    products.forEach(function (p) { if (cats.indexOf(p.category) === -1) cats.push(p.category); });
    var h = '<div class="shop-content">';
    h += '<div class="shop-cat-row"><button class="shop-chip active" data-action="cat" data-cat="">전체 (' + products.length + ')</button>';
    cats.forEach(function (c) { h += '<button class="shop-chip" data-action="cat" data-cat="' + esc(c) + '">' + esc(c) + '</button>'; });
    h += '</div>';
    h += '<div class="shop-grid" id="shopGrid">';
    if (!products.length) h += '<div class="shop-empty">등록된 상품이 없습니다.<br>주소창 아래 ⚙ 아이콘으로 상품을 등록해 보세요.</div>';
    products.forEach(function (p) {
      var c = calcDiscount(p.price);
      var canFull = p.price > 0 && c.maxWon >= p.price;
      var badge = p.soldOut ? '<span class="prod-badge soldout">품절</span>' : (canFull ? '<span class="prod-badge full">100% 할인 가능!</span>' : (c.maxWon > 0 ? '<span class="prod-badge point">' + fmt(c.maxWon) + '원 할인 가능</span>' : ''));
      h += '<div class="prod-card' + (p.soldOut ? ' soldout' : '') + '" data-action="open-detail" data-id="' + esc(p.id) + '" data-cat="' + esc(p.category) + '">' +
        '<div class="prod-img">' + productImgHtml(p) + badge + '</div>' +
        '<div class="prod-body">' +
        '<div class="prod-name">' + esc(p.name) + '</div>' +
        '<div class="prod-cat">' + esc(p.category) + '</div>' +
        '<div class="prod-price">' + won(p.price) + '</div>' +
        '<div class="prod-desc">' + esc(p.desc || '') + '</div>' +
        '<div class="prod-foot"><span class="prod-p">최대 ' + fmt(c.maxWon) + '원 할인</span><span class="prod-go">할인 주문 ▶</span></div>' +
        '</div></div>';
    });
    h += '</div></div>';
    return h;
  }

  /* ----- 상품 상세 / 할인 주문 ----- */
  function detailBodyHtml() {
    var p = null;
    for (var i = 0; i < products.length; i++) if (products[i].id === detailId) { p = products[i]; break; }
    if (!p) return '<div class="shop-content"><div class="shop-empty">상품을 찾을 수 없습니다.</div></div>';
    var c = calcDiscount(p.price);
    var maxWon = c.maxWon;
    var d = (detailDiscount == null || detailDiscount > maxWon) ? maxWon : Math.max(0, detailDiscount);
    var usedP = d * POINTS_PER_WON;
    var finalP = p.price - d;
    var h = '<div class="shop-content detail-view">';
    h += '<div class="detail-back-row"><button class="shop-btn ghost" data-action="back-shop">← 쇼핑 목록</button></div>';
    if (lastOrder) {
      h += '<div class="order-success">' +
        '<div class="os-icon">✅</div>' +
        '<div class="os-title">주문이 완료되었습니다!</div>' +
        '<div class="os-line">주문번호 <b>' + esc(lastOrder.id) + '</b></div>' +
        '<div class="os-line">상품 <b>' + esc(lastOrder.name) + '</b></div>' +
        '<div class="os-line">정가 ' + won(lastOrder.price) + ' → 할인 <b>-' + won(lastOrder.discountWon) + '</b> → 최종 결제 <b class="os-final">' + won(lastOrder.finalPrice) + '</b></div>' +
        '<div class="os-line">사용 포인트 <b>-' + fmt(lastOrder.usedPoints) + ' P</b> · 남은 포인트 <b>' + fmt(state.points) + ' P</b></div>' +
        '<div class="os-actions"><button class="shop-btn primary" data-action="back-shop">🛒 쇼핑 계속하기</button><button class="shop-btn ghost" data-action="orders">📋 주문내역 보기</button></div>' +
        '</div>';
    }
    h += '<div class="detail-card">' +
      '<div class="detail-img">' + productImgHtml(p, 'big') + '</div>' +
      '<div class="detail-info">' +
      '<div class="detail-cat">' + esc(p.category) + (p.soldOut ? ' · <b class="soldout-txt">품절</b>' : '') + '</div>' +
      '<div class="detail-name">' + esc(p.name) + '</div>' +
      '<div class="detail-desc">' + esc(p.desc || '') + '</div>' +
      '<div class="detail-price">' + won(p.price) + '</div>' +
      '</div></div>';
    /* 할인 계산 박스 */
    var rem = fullRemaining();
    var rateTxt;
    if (c.isFullRate) {
      rateTxt = '🎁 <b>100% 할인 혜택 ' + rem + '/3회 남음</b> — 이번 주문은 최대 <b>100%</b>까지 포인트로 할인! (4회차부터 최대 30%)';
    } else {
      rateTxt = '🏷️ 100% 할인 혜택을 모두 사용했습니다 — 4회차부터는 최대 <b>30%</b>까지만 할인됩니다.';
    }
    h += '<div class="discount-box">' +
      '<div class="db-title">💳 포인트 할인 계산</div>' +
      '<div class="db-rate">' + rateTxt + '</div>' +
      '<div class="db-row"><span>보유 포인트</span><b>' + fmt(state.points) + ' P</b></div>' +
      '<div class="db-row"><span>포인트로 최대 할인 (10P=1원)</span><b>' + won(c.maxFromPoints) + '</b></div>' +
      '<div class="db-row"><span>이번 주문 할인 한도 (' + c.ratePercent + '%)</span><b>' + won(c.cap) + '</b></div>' +
      '<div class="db-row hl"><span>적용 가능한 최대 할인</span><b class="big">' + won(maxWon) + ' <small>(최대 ' + fmt(maxWon * POINTS_PER_WON) + ' P 사용)</small></b></div>';
    if (p.soldOut) {
      h += '<div class="db-blocked">품절된 상품이라 주문할 수 없습니다.</div>';
    } else if (maxWon <= 0) {
      h += '<div class="db-blocked">포인트가 부족합니다. (10P = 1원 · 고스톱·섯다·슬롯에서 포인트를 모아 보세요)</div>';
    } else {
      h += '<div class="db-slider-row"><span>사용할 할인</span><input id="discountRange" type="range" min="0" max="' + maxWon + '" step="1" value="' + d + '" /><b id="rangeVal">' + won(d) + '</b></div>' +
        '<div class="db-quick"><button class="shop-chip" data-action="set-discount" data-val="0">0원</button>' +
        '<button class="shop-chip" data-action="set-discount" data-val="half">50%</button>' +
        '<button class="shop-chip active" data-action="set-discount" data-val="max">최대 할인</button></div>';
    }
    h += '<div class="db-summary">' +
      '<div class="db-sum"><span>정가</span><b>' + won(p.price) + '</b></div>' +
      '<div class="db-sum minus"><span>할인</span><b id="sumDiscount">-' + won(d) + '</b></div>' +
      '<div class="db-sum minus"><span>사용 포인트</span><b id="sumPoints">-' + fmt(usedP) + ' P</b></div>' +
      '<div class="db-sum final"><span>최종 결제액</span><b id="sumFinal">' + won(finalP) + '</b></div>' +
      '</div>' +
      '<button id="orderBtn" class="shop-btn order" data-action="place-order" data-id="' + esc(p.id) + '"' + ((p.soldOut || maxWon <= 0) ? ' disabled' : '') + '>🧾 주문하기 · 최종 결제 ' + won(finalP) + '</button>' +
      '<div class="db-note">* 이 쇼핑몰은 마음On 포인트로 상품을 할인받는 주문 데모입니다. 주문 시 포인트가 차감되고 할인 사용 횟수가 1회 늘어납니다.</div>' +
      '</div>';
    h += '</div>';
    return h;
  }

  function updateDetailCalc() {
    var p = null;
    for (var i = 0; i < products.length; i++) if (products[i].id === detailId) { p = products[i]; break; }
    if (!p) return;
    var c = calcDiscount(p.price);
    var d = detailDiscount == null ? c.maxWon : Math.max(0, Math.min(c.maxWon, Math.floor(detailDiscount)));
    detailDiscount = d;
    var rv = document.getElementById('rangeVal'); if (rv) rv.textContent = won(d);
    var sl = document.getElementById('discountRange'); if (sl && Number(sl.value) !== d) sl.value = d;
    var sd = document.getElementById('sumDiscount'); if (sd) sd.textContent = '-' + won(d);
    var sp = document.getElementById('sumPoints'); if (sp) sp.textContent = '-' + fmt(d * POINTS_PER_WON) + ' P';
    var sf = document.getElementById('sumFinal'); if (sf) sf.textContent = won(p.price - d);
    var ob = document.getElementById('orderBtn');
    if (ob) ob.textContent = '🧾 주문하기 · 최종 결제 ' + won(p.price - d);
  }

  /* ----- 주문 내역 ----- */
  function ordersBodyHtml() {
    var h = '<div class="shop-content"><div class="detail-back-row"><button class="shop-btn ghost" data-action="back-shop">← 쇼핑 목록</button></div>';
    h += '<div class="orders-head"><div class="oh-title">📋 주문 내역 (' + state.orders.length + '건)</div>' +
      '<div class="oh-stat">사용 포인트 <b>' + fmt(state.orders.reduce(function (a, o) { return a + o.usedPoints; }, 0)) + ' P</b> · 받은 할인 <b>' + won(state.orders.reduce(function (a, o) { return a + o.discountWon; }, 0)) + '</b> · 할인 혜택 ' + (3 - Math.min(3, state.usedOrders)) + '/3회 남음</div></div>';
    if (!state.orders.length) h += '<div class="shop-empty">아직 주문 내역이 없습니다.</div>';
    else {
      h += '<div class="order-list">';
      state.orders.forEach(function (o) {
        h += '<div class="order-row"><div class="or-main"><b>' + esc(o.name) + '</b> <span class="or-id">' + esc(o.id) + '</span></div>' +
          '<div class="or-sub">' + esc(o.date) + ' · 정가 ' + won(o.price) + ' · 할인 -' + won(o.discountWon) + (o.fullApplied ? ' (100% 혜택)' : ' (최대 30%)') + ' · 사용 ' + fmt(o.usedPoints) + 'P · <b>결제 ' + won(o.finalPrice) + '</b></div></div>';
      });
      h += '</div>';
    }
    h += '</div>';
    return h;
  }

  /* ----- 관리자 PIN ----- */
  function pinBodyHtml() {
    var h = '<div class="shop-content"><div class="pin-wrap">';
    h += '<div class="pin-icon">🔐</div><div class="pin-title">관리자 상품관리</div>';
    h += '<div class="pin-sub">관리자 번호 4자리를 입력하세요</div>';
    h += '<div class="pin-dots" id="pinDots">' + [0, 1, 2, 3].map(function (i) { return '<span class="' + (i < adminPinBuffer.length ? 'on' : '') + '">●</span>'; }).join('') + '</div>';
    h += '<div class="pin-err" id="pinErr">' + esc(adminPinError) + '</div>';
    h += '<div class="pin-pad">';
    [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(function (n) { h += '<button class="pin-key" data-action="pin-key" data-key="' + n + '">' + n + '</button>'; });
    h += '<button class="pin-key fn" data-action="pin-key" data-key="back">⌫</button>' +
      '<button class="pin-key" data-action="pin-key" data-key="0">0</button>' +
      '<button class="pin-key ok" data-action="pin-key" data-key="ok">확인</button>';
    h += '</div>';
    h += '<button class="shop-btn ghost" data-action="back-shop" style="margin-top:0.6rem">← 쇼핑몰로 돌아가기</button>';
    h += '</div></div>';
    return h;
  }

  function pinPress(key) {
    if (key === 'back') { adminPinBuffer = adminPinBuffer.slice(0, -1); adminPinError = ''; render(); return; }
    if (key === 'ok') { pinSubmit(); return; }
    if (adminPinBuffer.length < 4) { adminPinBuffer += key; adminPinError = ''; sfx('tap'); }
    if (adminPinBuffer.length === 4) { pinSubmit(); return; }
    render();
  }
  function pinSubmit() {
    if (adminPinBuffer === String(state.adminPin)) {
      adminPinBuffer = ''; adminPinError = '';
      view = 'admin'; adminTab = 'add'; adminEditId = null; tempImage = '';
      sfx('good');
      render();
    } else {
      adminPinError = '관리자 번호가 올바르지 않습니다.'; adminPinBuffer = '';
      sfx('bad'); render();
      var pd = document.getElementById('pinDots'); if (pd) pd.classList.add('shake');
    }
  }

  /* ----- 관리자 화면 ----- */
  function adminBodyHtml() {
    var h = '<div class="shop-content admin-view">';
    h += '<div class="admin-head"><div class="admin-title">⚙ 상품관리 <span class="admin-sub">관리자 모드 · 상품 ' + products.length + '개</span></div>' +
      '<div class="admin-tabs">' +
      '<button class="shop-chip' + (adminTab === 'add' ? ' active' : '') + '" data-action="admin-tab" data-tab="add">➕ 상품 등록</button>' +
      '<button class="shop-chip' + (adminTab === 'list' ? ' active' : '') + '" data-action="admin-tab" data-tab="list">📦 상품 목록 (' + products.length + ')</button>' +
      '<button class="shop-chip' + (adminTab === 'bulk' ? ' active' : '') + '" data-action="admin-tab" data-tab="bulk">📥 일괄 등록 (CSV/JSON)</button>' +
      '<button class="shop-chip' + (adminTab === 'orders' ? ' active' : '') + '" data-action="admin-tab" data-tab="orders">🧾 주문·초기화</button>' +
      '<button class="shop-chip' + (adminTab === 'settings' ? ' active' : '') + '" data-action="admin-tab" data-tab="settings">🔑 관리자 번호 변경</button>' +
      '</div>' +
      '<button class="shop-btn ghost" data-action="back-shop">← 쇼핑몰로</button></div>';

    if (adminTab === 'add') h += adminAddHtml();
    else if (adminTab === 'list') h += adminListHtml();
    else if (adminTab === 'bulk') h += adminBulkHtml();
    else if (adminTab === 'orders') h += adminOrdersHtml();
    else if (adminTab === 'settings') h += adminSettingsHtml();
    h += '</div>';
    return h;
  }

  function adminAddHtml() {
    var editing = null;
    if (adminEditId) for (var i = 0; i < products.length; i++) if (products[i].id === adminEditId) editing = products[i];
    var img = tempImage || (editing ? editing.image : '');
    var h = '<div class="admin-card"><div class="ac-title">' + (editing ? '✏️ 상품 수정' : '➕ 새 상품 등록') + '</div>';
    h += '<div class="form-grid">';
    h += '<label class="fld"><span>상품명 *</span><input id="fName" type="text" placeholder="예) 극세사 무릎 담요" value="' + esc(editing ? editing.name : '') + '" /></label>';
    h += '<label class="fld"><span>가격 (원) *</span><input id="fPrice" type="number" min="0" step="100" placeholder="예) 19900" value="' + esc(editing ? editing.price : '') + '" /></label>';
    h += '<label class="fld"><span>카테고리</span><input id="fCategory" type="text" list="catList" placeholder="예) 생활용품" value="' + esc(editing ? editing.category : '') + '" /><datalist id="catList"><option value="생활용품"><option value="건강용품"><option value="식품"><option value="전자제품"><option value="선물"><option value="기타"></datalist></label>';
    h += '<label class="fld"><span>대표 이모지 (이미지 없을 때)</span><input id="fEmoji" type="text" maxlength="4" placeholder="🎁" value="' + esc(editing ? editing.emoji : '🎁') + '" /></label>';
    h += '<label class="fld wide"><span>상품 설명</span><textarea id="fDesc" rows="2" placeholder="간단한 상품 설명을 적어 주세요">' + esc(editing ? editing.desc : '') + '</textarea></label>';
    h += '<label class="fld wide"><span>상품 이미지 파일 (자동 리사이징 압축 저장)</span><input id="fImageFile" type="file" accept="image/*" /></label>';
    h += '<label class="fld wide"><span>또는 이미지 URL</span><input id="fImageUrl" type="text" placeholder="https://..." value="' + esc(editing ? (editing.image && editing.image.indexOf('data:') !== 0 ? editing.image : '') : '') + '" /></label>';
    h += '<label class="fld check"><input id="fSoldOut" type="checkbox"' + (editing && editing.soldOut ? ' checked' : '') + ' /><span>품절로 표시</span></label>';
    h += '</div>';
    h += '<div class="img-preview" id="imgPreview">' + (img ? '<img src="' + esc(img) + '" alt="미리보기" /><button class="shop-btn ghost small" data-action="clear-image">이미지 지우기</button>' : '<span class="ip-empty">이미지 미리보기</span>') + '</div>';
    h += '<div class="form-actions">';
    h += '<button class="shop-btn primary" data-action="save-product">' + (editing ? '💾 수정 저장' : '➕ 상품 등록') + '</button>';
    if (editing) h += '<button class="shop-btn ghost" data-action="cancel-edit">취소</button>';
    h += '<span class="form-note">이미지는 최대 320px JPEG로 자동 압축 저장됩니다. (100개 상품 등록 가능)</span>';
    h += '</div></div>';
    return h;
  }

  function adminListHtml() {
    var h = '<div class="admin-card"><div class="ac-title">📦 상품 목록 (' + products.length + '개) <span class="ac-sub">수정·품절·삭제</span></div>';
    h += '<div class="admin-prod-list" id="adminProdList">';
    if (!products.length) h += '<div class="shop-empty">등록된 상품이 없습니다.</div>';
    products.forEach(function (p) {
      h += '<div class="ap-row' + (p.soldOut ? ' soldout' : '') + '">' +
        '<div class="ap-img">' + productImgHtml(p) + '</div>' +
        '<div class="ap-info"><div class="ap-name">' + esc(p.name) + (p.soldOut ? ' <span class="ap-tag">품절</span>' : '') + '</div><div class="ap-sub">' + esc(p.category) + ' · <b>' + won(p.price) + '</b> · ' + esc(p.desc || '') + '</div></div>' +
        '<div class="ap-btns">' +
        '<button class="shop-btn small" data-action="edit-product" data-id="' + esc(p.id) + '">✏️ 수정</button>' +
        '<button class="shop-btn small" data-action="toggle-soldout" data-id="' + esc(p.id) + '">' + (p.soldOut ? '판매 재개' : '품절') + '</button>' +
        '<button class="shop-btn small danger" data-action="delete-product" data-id="' + esc(p.id) + '">🗑 삭제</button>' +
        '</div></div>';
    });
    h += '</div></div>';
    return h;
  }

  function adminBulkHtml() {
    var h = '<div class="admin-card"><div class="ac-title">📥 상품 일괄 등록 <span class="ac-sub">CSV 또는 JSON · 100개 이상도 한 번에!</span></div>';
    h += '<div class="bulk-help"><b>CSV 형식</b> (한 줄에 상품 하나, 첫 줄은 머리글이어도 됨):<br>' +
      '<code>상품명,가격,카테고리,설명,이미지URL,이모지</code><br>' +
      '예) <code>극세사 담요,19900,생활용품,따뜻한 담요,https://example.com/a.jpg,🧣</code><br>' +
      '<b>JSON 형식</b>: <code>[{"name":"상품명","price":19900,"category":"생활용품","desc":"설명","image":"","emoji":"🎁"}]</code><br>' +
      '* 이미지 URL은 비워도 됩니다. 이미지 파일 업로드는 <b>상품 등록</b> 탭에서 상품별로 올려 주세요.</div>';
    h += '<textarea id="bulkText" class="bulk-text" rows="6" placeholder="여기에 CSV 또는 JSON을 붙여넣으세요"></textarea>';
    h += '<div class="bulk-row"><label class="shop-btn small ghost file-label">📂 CSV/JSON 파일 불러오기<input id="bulkFile" type="file" accept=".csv,.json,text/csv,application/json" hidden /></label>' +
      '<button class="shop-btn primary" data-action="bulk-add">📥 일괄 등록 실행</button>' +
      '<button class="shop-btn ghost" data-action="csv-template">📄 CSV 양식 다운로드</button>' +
      '<button class="shop-btn ghost" data-action="bulk-clear">🧹 비우기</button></div>';
    if (bulkResult) {
      h += '<div class="bulk-result ' + (bulkResult.ok ? 'ok' : 'bad') + '">' + (bulkResult.ok ? '✅ ' : '⚠️ ') + esc(bulkResult.message) + (bulkResult.errors && bulkResult.errors.length ? '<br>· ' + bulkResult.errors.slice(0, 8).map(esc).join('<br>· ') : '') + '</div>';
    }
    h += '</div>';
    return h;
  }

  function adminOrdersHtml() {
    var usedP = state.orders.reduce(function (a, o) { return a + o.usedPoints; }, 0);
    var disc = state.orders.reduce(function (a, o) { return a + o.discountWon; }, 0);
    var h = '<div class="admin-card"><div class="ac-title">🧾 주문 내역 · 포인트 · 할인 횟수 관리</div>';
    h += '<div class="ao-stats">' +
      '<div class="ao-stat"><span>보유 포인트</span><b>' + fmt(state.points) + ' P</b></div>' +
      '<div class="ao-stat"><span>누적 획득 포인트</span><b>' + fmt(state.totalEarned) + ' P</b></div>' +
      '<div class="ao-stat"><span>100% 할인 사용</span><b>' + state.usedOrders + ' / 3회</b></div>' +
      '<div class="ao-stat"><span>총 주문</span><b>' + state.orders.length + '건</b></div>' +
      '<div class="ao-stat"><span>총 사용 포인트</span><b>' + fmt(usedP) + ' P</b></div>' +
      '<div class="ao-stat"><span>총 할인 금액</span><b>' + won(disc) + '</b></div>' +
      '</div>';
    h += '<div class="ao-reset-btns">' +
      '<button class="shop-btn small" data-action="reset-points">포인트 0으로 초기화</button>' +
      '<button class="shop-btn small" data-action="reset-used">할인 횟수 초기화 (3회로)</button>' +
      '<button class="shop-btn small" data-action="reset-orders">주문 내역 삭제</button>' +
      '<button class="shop-btn small" data-action="restore-samples">샘플 상품 12종 복원</button>' +
      '<button class="shop-btn small danger" data-action="reset-all">⚠ 전체 초기화</button>' +
      '</div>';
    h += '<div class="ao-order-list">';
    if (!state.orders.length) h += '<div class="shop-empty">아직 주문 내역이 없습니다.</div>';
    state.orders.forEach(function (o) {
      h += '<div class="ao-order"><b>' + esc(o.name) + '</b> <span class="or-id">' + esc(o.id) + '</span><br><span>' + esc(o.date) + ' · 정가 ' + won(o.price) + ' · 할인 -' + won(o.discountWon) + ' (' + esc(o.ratePercent) + '%) · 사용 ' + fmt(o.usedPoints) + 'P · 결제 ' + won(o.finalPrice) + '</span></div>';
    });
    h += '</div></div>';
    return h;
  }

  function adminSettingsHtml() {
    var h = '<div class="admin-card"><div class="ac-title">🔑 관리자 번호 변경</div>';
    h += '<div class="bulk-help">기본 관리자 번호는 <b>1234</b>입니다. 쇼핑몰 화면 오른쪽 위의 작은 <b>⚙</b> 아이콘(또는 쇼핑몰 제목 5번 터치)을 누르면 관리자 번호를 물어봅니다.</div>';
    h += '<div class="form-grid">' +
      '<label class="fld"><span>현재 관리자 번호</span><input id="pinCur" type="password" inputmode="numeric" maxlength="8" placeholder="현재 번호" /></label>' +
      '<label class="fld"><span>새 관리자 번호 (숫자 4자리)</span><input id="pinNew" type="password" inputmode="numeric" maxlength="8" placeholder="새 번호 4자리" /></label>' +
      '<label class="fld"><span>새 관리자 번호 확인</span><input id="pinNew2" type="password" inputmode="numeric" maxlength="8" placeholder="새 번호 다시" /></label>' +
      '</div>';
    h += '<div class="form-actions"><button class="shop-btn primary" data-action="change-pin">🔑 관리자 번호 변경</button>' +
      '<button class="shop-btn ghost" data-action="reset-pin">기본 1234로 되돌리기</button></div>';
    h += '<div class="pin-msg" id="pinMsg"></div></div>';
    return h;
  }

  function bindAdminForm() {
    var fi = document.getElementById('fImageFile');
    if (fi) {
      fi.addEventListener('change', function () {
        var f = fi.files && fi.files[0];
        if (!f) return;
        processImageFile(f, function (data, ow, oh, w, h) {
          if (!data) { toast('이미지를 읽지 못했습니다.'); return; }
          tempImage = data;
          adminEditId = adminEditId; /* 유지 */
          render();
          toast('이미지를 ' + w + '×' + h + '로 리사이징했습니다.');
        });
      });
    }
  }

  function saveProductFromForm() {
    var g = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
    var name = g('fName').trim();
    var price = g('fPrice');
    if (!name) { toast('상품명을 입력해 주세요.'); return; }
    if (String(price).trim() === '' || isNaN(Number(price))) { toast('가격(원)을 숫자로 입력해 주세요.'); return; }
    var url = g('fImageUrl').trim();
    var image = tempImage || url || '';
    var data = {
      name: name, price: price, category: g('fCategory') || '기타', desc: g('fDesc'), image: image, emoji: g('fEmoji') || '🎁',
      soldOut: !!(document.getElementById('fSoldOut') && document.getElementById('fSoldOut').checked)
    };
    var r;
    if (adminEditId) r = updateProduct(adminEditId, data);
    else r = addProduct(data);
    if (r.ok) {
      toast(adminEditId ? '상품을 수정했습니다.' : '상품이 등록되었습니다.');
      adminEditId = null; tempImage = '';
      adminTab = 'list';
      sfx('good');
      render();
    } else toast(r.message || '저장에 실패했습니다.');
  }

  function downloadCsvTemplate() {
    var rows = [
      '상품명,가격,카테고리,설명,이미지URL,이모지',
      '극세사 무릎 담요,19900,생활용품,겨울에 무릎을 따뜻하게 덮어 주는 담요,,🧣',
      '자동 혈압계,59000,건강용품,버튼 한 번으로 혈압을 재어 주는 혈압계,,🩺'
    ];
    try {
      var blob = new Blob(['\ufeff' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '마음On_상품일괄등록_양식.csv';
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { document.body.removeChild(a); URL.revokeObjectURL(a.href); } catch (e) {} }, 500);
      toast('CSV 양식을 내려받았습니다.');
    } catch (e) { toast('CSV 양식을 만들지 못했습니다.'); }
  }

  /* ---------------- 이벤트 처리 ---------------- */
  function onOverlayClick(ev) {
    var el = ev.target.closest ? ev.target.closest('[data-action]') : null;
    if (!el) return;
    var act = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');
    if (act === 'close') { close(); return; }
    if (act === 'orders') { view = 'orders'; render(); return; }
    if (act === 'back-shop') { view = 'shop'; lastOrder = null; adminTab = 'add'; render(); return; }
    if (act === 'title-tap') {
      titleTapCount++;
      clearTimeout(titleTapTimer);
      titleTapTimer = setTimeout(function () { titleTapCount = 0; }, 1200);
      if (titleTapCount >= 5) { titleTapCount = 0; view = 'pin'; adminPinBuffer = ''; adminPinError = ''; render(); }
      return;
    }
    if (act === 'admin-pin') { view = 'pin'; adminPinBuffer = ''; adminPinError = ''; render(); return; }
    if (act === 'pin-key') { pinPress(el.getAttribute('data-key')); return; }
    if (act === 'cat') {
      var cat = el.getAttribute('data-cat') || '';
      var chips = document.querySelectorAll('.shop-cat-row .shop-chip');
      chips.forEach(function (c) { c.classList.toggle('active', c === el); });
      document.querySelectorAll('#shopGrid .prod-card').forEach(function (card) {
        card.style.display = (!cat || card.getAttribute('data-cat') === cat) ? '' : 'none';
      });
      return;
    }
    if (act === 'open-detail') {
      for (var i = 0; i < products.length; i++) {
        if (products[i].id === id) {
          detailId = id; detailDiscount = null; lastOrder = null; view = 'detail'; render(); sfx('tap');
          return;
        }
      }
      return;
    }
    if (act === 'set-discount') {
      var p = null; for (var j = 0; j < products.length; j++) if (products[j].id === detailId) p = products[j];
      if (!p) return;
      var c = calcDiscount(p.price);
      var v = el.getAttribute('data-val');
      if (v === 'max') detailDiscount = c.maxWon;
      else if (v === 'half') detailDiscount = Math.floor(c.maxWon / 2);
      else detailDiscount = Number(v) || 0;
      updateDetailCalc();
      document.querySelectorAll('.db-quick .shop-chip').forEach(function (ch) { ch.classList.toggle('active', ch === el); });
      return;
    }
    if (act === 'place-order') {
      var priceP = null; for (var k = 0; k < products.length; k++) if (products[k].id === detailId) priceP = products[k];
      if (!priceP) return;
      var cc = calcDiscount(priceP.price);
      var d = detailDiscount == null ? cc.maxWon : Math.min(cc.maxWon, Math.max(0, Math.floor(detailDiscount)));
      var r = placeOrder(detailId, d);
      if (!r.ok) { toast(r.message); return; }
      lastOrder = r.order;
      sfx('win');
      render();
      return;
    }
    if (act === 'admin-tab') { adminTab = el.getAttribute('data-tab'); adminEditId = null; tempImage = ''; if (adminTab === 'add') { /* reset */ } render(); return; }
    if (act === 'clear-image') { tempImage = ''; var fu = document.getElementById('fImageUrl'); if (fu) fu.value = ''; render(); return; }
    if (act === 'save-product') { saveProductFromForm(); return; }
    if (act === 'cancel-edit') { adminEditId = null; tempImage = ''; render(); return; }
    if (act === 'edit-product') {
      adminEditId = id; tempImage = ''; adminTab = 'add'; render(); return;
    }
    if (act === 'toggle-soldout') {
      for (var m = 0; m < products.length; m++) if (products[m].id === id) { products[m].soldOut = !products[m].soldOut; }
      saveProducts(); render(); return;
    }
    if (act === 'delete-product') {
      if (confirm('이 상품을 삭제할까요?\n삭제 후에는 되돌릴 수 없습니다.')) {
        removeProduct(id); toast('상품을 삭제했습니다.'); render();
      }
      return;
    }
    if (act === 'bulk-add') {
      var ta = document.getElementById('bulkText');
      var res = bulkAdd(ta ? ta.value : '');
      if (res.ok) {
        bulkResult = { ok: true, message: res.added + '개 상품을 등록했습니다.' + (res.errors.length ? ' (건너뜀 ' + res.errors.length + '건)' : ''), errors: res.errors };
        toast(res.added + '개 상품을 등록했습니다.');
        adminTab = 'list';
        sfx('good');
      } else {
        bulkResult = { ok: false, message: '등록된 상품이 없습니다.', errors: res.errors };
        toast('일괄 등록에 실패했습니다. 형식을 확인해 주세요.');
      }
      render();
      return;
    }
    if (act === 'bulk-clear') { var ta2 = document.getElementById('bulkText'); if (ta2) ta2.value = ''; bulkResult = null; render(); return; }
    if (act === 'csv-template') { downloadCsvTemplate(); return; }
    if (act === 'reset-points') { if (confirm('보유 포인트와 누적 획득 포인트를 0으로 초기화할까요?')) { state.points = 0; state.totalEarned = 0; saveState(); refreshHud(); toast('포인트를 초기화했습니다.'); render(); } return; }
    if (act === 'reset-used') { if (confirm('100% 할인 사용 횟수를 0으로 되돌릴까요? (다시 3회 100% 할인 혜택)')) { state.usedOrders = 0; saveState(); toast('할인 횟수를 초기화했습니다.'); render(); } return; }
    if (act === 'reset-orders') { if (confirm('주문 내역을 모두 삭제할까요?')) { state.orders = []; saveState(); toast('주문 내역을 삭제했습니다.'); render(); } return; }
    if (act === 'restore-samples') { if (confirm('샘플 상품 12종을 목록 맨 앞에 다시 추가할까요?')) { var s = sampleProducts(); products = s.concat(products); saveProducts(); toast('샘플 상품 12종을 복원했습니다.'); render(); } return; }
    if (act === 'reset-all') { if (confirm('포인트·주문·할인 횟수·상품을 모두 처음 상태로 되돌릴까요?')) { state = defaultState(); saveState(); products = sampleProducts(); saveProducts(); adminPinBuffer = ''; adminTab = 'add'; adminEditId = null; tempImage = ''; refreshHud(); toast('전체 초기화가 완료되었습니다.'); render(); } return; }
    if (act === 'change-pin') {
      var cur = document.getElementById('pinCur'), n1 = document.getElementById('pinNew'), n2 = document.getElementById('pinNew2');
      var msg = document.getElementById('pinMsg');
      var err = '';
      if (cur.value !== String(state.adminPin)) err = '현재 관리자 번호가 올바르지 않습니다.';
      else if (!/^[0-9]{4}$/.test(n1.value)) err = '새 관리자 번호는 숫자 4자리로 입력해 주세요.';
      else if (n1.value !== n2.value) err = '새 관리자 번호가 서로 다릅니다.';
      if (err) { if (msg) { msg.textContent = err; msg.className = 'pin-msg bad'; } return; }
      state.adminPin = n1.value; saveState();
      if (msg) { msg.textContent = '✅ 관리자 번호가 변경되었습니다.'; msg.className = 'pin-msg good'; }
      cur.value = ''; n1.value = ''; n2.value = '';
      sfx('good');
      return;
    }
    if (act === 'reset-pin') { if (confirm('관리자 번호를 기본 1234로 되돌릴까요?')) { state.adminPin = DEFAULT_PIN; saveState(); toast('관리자 번호를 1234로 되돌렸습니다.'); } return; }
  }

  function onOverlayInput(ev) {
    if (ev.target && ev.target.id === 'discountRange') {
      detailDiscount = Number(ev.target.value) || 0;
      updateDetailCalc();
      document.querySelectorAll('.db-quick .shop-chip').forEach(function (ch) { ch.classList.remove('active'); });
    }
  }
  function onOverlayChange(ev) {
    if (ev.target && ev.target.id === 'bulkFile') {
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { var ta = document.getElementById('bulkText'); if (ta) { ta.value = String(rd.result || ''); toast('파일 내용을 불러왔습니다 (' + f.name + ')'); } };
      rd.onerror = function () { toast('파일을 읽지 못했습니다.'); };
      rd.readAsText(f, 'utf-8');
    }
  }

  /* 관리자 번호가 아직 기본값(1234)인지 알려 주는 디버그용 공개 (테스트용) */
  window.MaeumShop = {
    POINTS_KEY: POINTS_KEY, PRODUCTS_KEY: PRODUCTS_KEY,
    open: open, close: close, isOpen: isOpen,
    getPoints: getPoints, getUsedOrders: getUsedOrders, fullRemaining: fullRemaining,
    addPoints: addPoints, spendPoints: spendPoints,
    canClaimSeedToday: canClaimSeedToday, claimDailySeed: claimDailySeed, DAILY_SEED: DAILY_SEED,
    calcDiscount: calcDiscount, calcDiscountWith: calcDiscountWith,
    placeOrder: placeOrder, getOrders: getOrders,
    getProducts: function () { return products.slice(); },
    addProduct: addProduct, updateProduct: updateProduct, removeProduct: removeProduct, bulkAdd: bulkAdd,
    refreshHud: refreshHud,
    _debug: function () { return { state: JSON.parse(JSON.stringify(state)), view: view, adminTab: adminTab, productCount: products.length }; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refreshHud);
  else refreshHud();
})();
