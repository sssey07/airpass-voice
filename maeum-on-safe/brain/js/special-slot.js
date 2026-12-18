/* ============================================================
   special-slot.js — 카지노 슬롯머신 (5릴 × 3단 · 9페이라인)
   - 심볼: 7 · 다이아 · BAR · 복주머니 · 종 · 수박 · 체리 + WILD + SCATTER
   - SCATTER 3개 이상 → 프리 스핀(10/15/20회, ×2 배당)
   - 베팅: 라인 베팅 10/20/50/100 코인 × 9라인 = 90/180/450/900 코인
   - 당첨금은 게임 코인으로 적립 (게임 코인 전용 · 상품 할인 불가), 부족하면 일일 무료 시드 +2,000P
   ============================================================ */
(function () {
  'use strict';

  var SYMBOLS = {
    seven:   { name: '7',       pay: { 3: 60, 4: 250, 5: 1200 }, weight: 5 },
    diamond: { name: '다이아',  pay: { 3: 40, 4: 150, 5: 700 },  weight: 8 },
    bar:     { name: 'BAR',     pay: { 3: 25, 4: 80, 5: 300 },   weight: 10 },
    bag:     { name: '복주머니', pay: { 3: 18, 4: 50, 5: 200 },  weight: 12 },
    bell:    { name: '종',      pay: { 3: 12, 4: 30, 5: 100 },   weight: 14 },
    melon:   { name: '수박',    pay: { 3: 10, 4: 25, 5: 70 },    weight: 16 },
    cherry:  { name: '체리',    pay: { 3: 6, 4: 18, 5: 50 },     weight: 20 },
    wild:    { name: 'WILD',    pay: { 3: 120, 4: 500, 5: 2500 }, weight: 3 },
    scatter: { name: 'SCATTER', pay: null,                       weight: 2 }
  };
  var WEIGHT_TOTAL = 0;
  Object.keys(SYMBOLS).forEach(function (k) { WEIGHT_TOTAL += SYMBOLS[k].weight; });

  /* 9 페이라인 — [행(0 위,1 중간,2 아래) × 5열] */
  var PAYLINES = [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [2, 2, 2, 2, 2],
    [0, 1, 2, 1, 0],
    [2, 1, 0, 1, 2],
    [0, 0, 1, 0, 0],
    [2, 2, 1, 2, 2],
    [1, 0, 0, 0, 1],
    [1, 2, 2, 2, 1]
  ];
  var BET_LEVELS = [10, 20, 50, 100];
  var FREE_MULT = 2;

  function fmt(n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR'); }
  function randWeighted() {
    var r = Math.random() * WEIGHT_TOTAL;
    for (var k in SYMBOLS) {
      r -= SYMBOLS[k].weight;
      if (r < 0) return k;
    }
    return 'cherry';
  }
  function randGrid() {
    var g = [];
    for (var c = 0; c < 5; c++) { g.push([]); for (var r = 0; r < 3; r++) g[c].push(randWeighted()); }
    return g;
  }

  function symbolSvg(name) {
    var S = {
      seven: '<svg viewBox="0 0 100 100"><rect x="10" y="8" width="80" height="84" rx="16" fill="#b91c1c" stroke="#facc15" stroke-width="5"/><text x="50" y="76" text-anchor="middle" font-size="66" font-weight="900" fill="#fde047" stroke="#7f1d1d" stroke-width="2" font-family="Arial Black,Arial,sans-serif">7</text></svg>',
      diamond: '<svg viewBox="0 0 100 100"><polygon points="50,8 90,38 50,92 10,38" fill="#38bdf8" stroke="#0369a1" stroke-width="5" stroke-linejoin="round"/><polygon points="50,8 70,38 50,54 30,38" fill="#e0f2fe" opacity="0.85"/><polygon points="30,38 70,38 50,92" fill="#0ea5e9" opacity="0.55"/></svg>',
      bar: '<svg viewBox="0 0 100 100"><rect x="6" y="24" width="88" height="52" rx="10" fill="#111827" stroke="#facc15" stroke-width="5"/><text x="50" y="61" text-anchor="middle" font-size="32" font-weight="900" fill="#facc15" font-family="Arial Black,Arial,sans-serif">BAR</text></svg>',
      bag: '<svg viewBox="0 0 100 100"><path d="M50 18 C26 18 18 46 24 68 C30 90 70 90 76 68 C82 46 74 18 50 18 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="5"/><path d="M34 24 Q50 12 66 24 L62 34 Q50 26 38 34 Z" fill="#fde68a" stroke="#b45309" stroke-width="3"/><circle cx="50" cy="56" r="20" fill="#fef08a" stroke="#b45309" stroke-width="3"/><text x="50" y="64" text-anchor="middle" font-size="24" font-weight="900" fill="#b91c1c">福</text></svg>',
      bell: '<svg viewBox="0 0 100 100"><path d="M50 14 C28 14 24 44 18 68 L82 68 C76 44 72 14 50 14 Z" fill="#facc15" stroke="#b45309" stroke-width="5"/><rect x="40" y="8" width="20" height="10" rx="4" fill="#b45309"/><circle cx="50" cy="80" r="9" fill="#b45309"/><path d="M38 30 q4 -10 14 -10" stroke="#fff7cc" stroke-width="5" fill="none" stroke-linecap="round"/></svg>',
      melon: '<svg viewBox="0 0 100 100"><path d="M8 62 A42 42 0 0 1 92 62 Z" fill="#ef4444" stroke="#166534" stroke-width="5"/><path d="M8 62 A42 42 0 0 1 92 62" fill="none" stroke="#22c55e" stroke-width="11"/><path d="M8 62 A42 42 0 0 1 92 62" fill="none" stroke="#166534" stroke-width="3"/><ellipse cx="36" cy="54" rx="3" ry="5" fill="#111827"/><ellipse cx="56" cy="48" rx="3" ry="5" fill="#111827"/><ellipse cx="66" cy="56" rx="3" ry="5" fill="#111827"/><ellipse cx="46" cy="58" rx="3" ry="5" fill="#111827"/></svg>',
      cherry: '<svg viewBox="0 0 100 100"><path d="M50 12 C44 34 30 48 28 64 M50 12 C58 34 70 48 72 64" stroke="#15803d" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M50 12 C58 6 70 8 78 16 C68 22 58 20 50 12 Z" fill="#22c55e" stroke="#15803d" stroke-width="3"/><circle cx="28" cy="70" r="18" fill="#dc2626" stroke="#7f1d1d" stroke-width="4"/><circle cx="72" cy="70" r="18" fill="#dc2626" stroke="#7f1d1d" stroke-width="4"/><circle cx="23" cy="64" r="5" fill="#fca5a5"/><circle cx="67" cy="64" r="5" fill="#fca5a5"/></svg>',
      wild: '<svg viewBox="0 0 100 100"><polygon points="50,6 61,36 94,36 68,56 78,90 50,70 22,90 32,56 6,36 39,36" fill="#facc15" stroke="#b45309" stroke-width="4" stroke-linejoin="round"/><text x="50" y="58" text-anchor="middle" font-size="20" font-weight="900" fill="#7c2d12" font-family="Arial Black,Arial,sans-serif">WILD</text></svg>',
      scatter: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#7c3aed" stroke="#facc15" stroke-width="6"/><circle cx="50" cy="50" r="31" fill="none" stroke="#fde047" stroke-width="3" stroke-dasharray="6 4"/><text x="50" y="47" text-anchor="middle" font-size="17" font-weight="900" fill="#fde047" font-family="Arial Black,Arial,sans-serif">SCATTER</text><text x="50" y="68" text-anchor="middle" font-size="16" font-weight="900" fill="#ffffff">프리스핀</text></svg>'
    };
    return S[name] || '';
  }

  function evaluate(grid, lineBet, totalBet) {
    var wins = [], total = 0, scatterCount = 0;
    for (var c = 0; c < 5; c++) for (var r = 0; r < 3; r++) if (grid[c][r] === 'scatter') scatterCount++;
    for (var li = 0; li < PAYLINES.length; li++) {
      var line = PAYLINES[li];
      var syms = [];
      for (var x = 0; x < 5; x++) syms.push(grid[x][line[x]]);
      var base = null;
      for (var k = 0; k < 5; k++) { if (syms[k] !== 'wild' && syms[k] !== 'scatter') { base = syms[k]; break; } }
      if (base === null) { if (syms[0] === 'wild') base = 'wild'; else continue; }
      var count = 0;
      for (var k2 = 0; k2 < 5; k2++) {
        if (syms[k2] === base || (base !== 'wild' && syms[k2] === 'wild')) count++;
        else break;
      }
      var def = SYMBOLS[base];
      if (def && def.pay && count >= 3) {
        var amt = def.pay[count] * lineBet;
        wins.push({ line: li, symbol: base, count: count, amount: amt });
        total += amt;
      }
    }
    if (scatterCount >= 3) {
      var mult = scatterCount === 3 ? 2 : scatterCount === 4 ? 5 : 20;
      var samt = totalBet * mult;
      wins.push({ line: -1, symbol: 'scatter', count: scatterCount, amount: samt });
      total += samt;
    }
    return { wins: wins, total: total, scatterCount: scatterCount };
  }
  function freeSpinsFor(scatterCount) {
    if (scatterCount === 3) return 10;
    if (scatterCount === 4) return 15;
    if (scatterCount >= 5) return 20;
    return 0;
  }

  /* ---------------- 게임 ---------------- */
  function start(body, ui, session) {
    var REEL_CELLS = 36;
    var st = {
      betIdx: 0,
      grid: randGrid(),
      freeSpins: 0,
      spinning: false,
      lastWin: 0,
      lastWins: [],
      lastInfo: '',
      spinCount: 0,
      freeBanner: ''
    };
    function shop() { return window.MaeumGameWallet || window.MaeumShop || null; }
    function points() { return shop() ? shop().getPoints() : 0; }
    function lineBet() { return BET_LEVELS[st.betIdx]; }
    function totalBet() { return lineBet() * PAYLINES.length; }

    function q(id) { return document.getElementById(id); }

    function stripCellHtml(name, rowTag) {
      return '<div class="slot-cell"' + (rowTag != null ? ' data-row="' + rowTag + '" data-symbol="' + name + '"' : '') + '>' + symbolSvg(name) + '</div>';
    }

    function render() {
      var bet = lineBet(), tot = totalBet();
      var free = st.freeSpins;
      var canSpin = !st.spinning && (free > 0 || points() >= tot);
      var h = '<div class="slot-wrap">';
      /* 상단 바 */
      h += '<div class="slot-top">' +
        '<div class="slot-bet-box"><span class="slot-lbl">베팅</span>' +
        '<button class="slot-mini-btn" data-slot-act="bet-down"' + (st.spinning ? ' disabled' : '') + '>◀</button>' +
        '<b id="slotBetVal">' + fmt(bet) + ' 코인</b>' +
        '<button class="slot-mini-btn" data-slot-act="bet-up"' + (st.spinning ? ' disabled' : '') + '>▶</button>' +
        '<span class="slot-total">× 9라인 = <b>' + fmt(tot) + ' 코인</b></span></div>' +
        '<div class="slot-top-right">' +
        '<button class="slot-tool-btn" data-slot-act="toggle-pay">📋 배당표</button>' +
        '<button class="slot-tool-btn" data-slot-act="seed" id="slotSeedBtn">🎁 무료 시드</button>' +
        '</div></div>';
      /* 본체 */
      h += '<div class="slot-main">';
      h += '<div class="slot-machine">';
      h += '<div class="slot-reels" id="slotReels">';
      for (var c = 0; c < 5; c++) {
        h += '<div class="slot-reel" data-reel="' + c + '"><div class="slot-strip" data-strip="' + c + '">';
        for (var k = 0; k < REEL_CELLS; k++) {
          var isFinal = k >= REEL_CELLS - 3;
          var sym = st.grid[c][isFinal ? (k - (REEL_CELLS - 3)) : (Math.floor(Math.random() * 7))];
          if (!isFinal && Math.random() < 0.08) sym = 'seven';
          h += stripCellHtml(sym, isFinal ? (k - (REEL_CELLS - 3)) : null);
        }
        h += '</div></div>';
      }
      h += '</div>';
      h += '<svg class="slot-lines" id="slotLines" viewBox="0 0 500 300" preserveAspectRatio="none"></svg>';
      h += '<div class="slot-banner" id="slotBanner">' + (st.freeBanner || '') + '</div>';
      h += '</div>'; /* slot-machine */
      /* 사이드 */
      h += '<div class="slot-side">';
      h += '<div class="slot-side-top">' +
        '<div class="slot-balance">💎 보유 게임 코인<br><b id="slotBalVal">' + fmt(points()) + ' 코인</b></div>' +
        '<div class="slot-free' + (free > 0 ? ' on' : '') + '">🎁 무료 스핀<br><b id="slotFreeVal">' + free + '회</b>' + (free > 0 ? ' <span>×' + FREE_MULT + '</span>' : '') + '</div>' +
        '</div>';
      h += '<button class="slot-spin-btn" id="slotSpinBtn" data-slot-act="spin"' + (canSpin ? '' : ' disabled') + '>' +
        (st.spinning ? '🎰 회전 중...' : (free > 0 ? '🎁 무료 스핀!' : '🎰 스핀!')) + '<small>' + (free > 0 ? '무료 · ×' + FREE_MULT + ' 배당' : '총 ' + fmt(tot) + ' 코인 사용') + '</small></button>';
      h += '<div class="slot-msg" id="slotMsg">' + (st.lastInfo || '스핀 버튼을 눌러 시작하세요!') + '</div>';
      h += '<div class="slot-wins" id="slotWins">' + winsHtml() + '</div>';
      if (points() < tot && free === 0 && !st.spinning) {
        h += '<div class="slot-need">게임 코인이 부족해요. ' + (shop() && shop().canClaimSeedToday() ? '"🎁 무료 시드" 버튼을 눌러 오늘의 시드를 받으세요!' : '내일 다시 무료 시드를 받거나 고스톱·섯다에서 게임 코인을 모아 보세요.') + '</div>';
      }
      h += '</div></div>';
      if (st.showPay) h += payPanelHtml();
      h += '</div>';
      body.innerHTML = h;
      drawLines(st.lastWins || []);
      if (!st.spinning) scrollReelsToFinal();
    }

    function winsHtml() {
      if (!st.lastWins || !st.lastWins.length) return '';
      var h = '<div class="slot-win-total">🎉 당첨 +' + fmt(st.lastWin) + ' 코인</div>';
      st.lastWins.forEach(function (w) {
        if (w.line < 0) h += '<div class="slot-win-row">SCATTER × ' + w.count + ' → <b>+' + fmt(w.amount) + ' 코인</b></div>';
        else h += '<div class="slot-win-row">라인 ' + (w.line + 1) + ' · ' + SYMBOLS[w.symbol].name + ' × ' + w.count + ' → <b>+' + fmt(w.amount) + ' 코인</b></div>';
      });
      return h;
    }

    function payPanelHtml() {
      var rows = '';
      ['seven', 'diamond', 'bar', 'bag', 'bell', 'melon', 'cherry', 'wild'].forEach(function (k) {
        var s = SYMBOLS[k];
        rows += '<tr><td>' + s.name + '</td><td>' + s.pay[3] + '×</td><td>' + s.pay[4] + '×</td><td>' + s.pay[5] + '×</td></tr>';
      });
      return '<div class="slot-pay-modal" data-slot-act="close-pay"><div class="slot-pay-card" data-slot-act="none">' +
        '<div class="slot-pay-title">📋 슬롯 배당표 <small>(라인 베팅 기준 배수)</small></div>' +
        '<table class="slot-pay-table"><tr><th>심볼</th><th>3개</th><th>4개</th><th>5개</th></tr>' + rows + '</table>' +
        '<div class="slot-pay-note">⭐ <b>WILD</b>는 SCATTER를 뺀 모든 심볼을 대신합니다.<br>🎁 <b>SCATTER</b> 3개 이상 = 총 베팅 × 2/5/20 배당 + 프리 스핀 10/15/20회 (프리 스핀은 ×2 배당!)<br>🪙 모든 당첨금은 게임 코인으로 적립됩니다 (게임 코인 전용 · 상품 할인 불가)</div>' +
        '<button class="slot-pay-close" data-slot-act="close-pay">닫기</button>' +
        '</div></div>';
    }

    function scrollReelsToFinal() {
      Array.prototype.forEach.call(body.querySelectorAll('.slot-strip'), function (strip) {
        strip.style.transition = 'none';
        strip.style.transform = 'translateY(-' + ((REEL_CELLS - 3) / REEL_CELLS * 100) + '%)';
      });
    }

    function drawLines(wins) {
      var svg = q('slotLines');
      if (!svg) return;
      var colors = ['#facc15', '#22c55e', '#38bdf8', '#f472b6', '#fb923c', '#a78bfa', '#f87171', '#2dd4bf', '#eab308'];
      var h = '';
      (wins || []).forEach(function (w) {
        if (w.line < 0) return;
        var pts = PAYLINES[w.line].map(function (r, c) { return ((c + 0.5) * 100) + ',' + ((r + 0.5) * 100); }).join(' ');
        h += '<polyline points="' + pts + '" fill="none" stroke="' + colors[w.line % colors.length] + '" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>';
      });
      svg.innerHTML = h;
    }

    function highlightWins(wins) {
      Array.prototype.forEach.call(body.querySelectorAll('.slot-cell.win'), function (el) { el.classList.remove('win'); });
      if (!wins || !wins.length) return;
      var cells = {};
      wins.forEach(function (w) {
        if (w.line < 0) {
          for (var c = 0; c < 5; c++) for (var r = 0; r < 3; r++) if (st.grid[c][r] === 'scatter') cells[c + ',' + r] = true;
        } else {
          var line = PAYLINES[w.line];
          for (var x = 0; x < w.count; x++) cells[x + ',' + line[x]] = true;
        }
      });
      Object.keys(cells).forEach(function (key) {
        var p = key.split(','), c = p[0], r = p[1];
        var el = body.querySelector('.slot-reel[data-reel="' + c + '"] .slot-cell[data-row="' + r + '"]');
        if (el) el.classList.add('win');
      });
    }

    function updateInfoDom() {
      var bv = q('slotBetVal'); if (bv) bv.textContent = fmt(lineBet()) + ' 코인';
      var bal = q('slotBalVal'); if (bal) bal.textContent = fmt(points()) + ' 코인';
      var fv = q('slotFreeVal'); if (fv) fv.textContent = st.freeSpins + '회';
      var msg = q('slotMsg'); if (msg) msg.innerHTML = st.lastInfo || '';
      var winsEl = q('slotWins'); if (winsEl) winsEl.innerHTML = winsHtml();
      var ban = q('slotBanner'); if (ban) ban.innerHTML = st.freeBanner || '';
    }

    function spin() {
      if (st.spinning) return;
      var free = st.freeSpins > 0;
      var tot = totalBet();
      if (!free) {
        if (!shop()) { ui.toast('게임 코인 지갑을 불러오지 못했습니다.'); return; }
        if (points() < tot) {
          ui.toast('게임 코인이 부족합니다. 무료 시드를 받아 보세요!');
          ui.sfx('bad');
          return;
        }
        if (!shop().spendPoints(tot, '슬롯 베팅')) return;
      }
      st.spinning = true;
      st.spinCount++;
      st.lastWins = [];
      st.lastWin = 0;
      st.lastInfo = free ? '🎁 무료 스핀 회전 중... (×' + FREE_MULT + ' 배당)' : '🎰 릴이 돌아가는 중...';
      st.showPay = false;
      if (free) st.freeSpins--;
      st._spinWasFree = free;
      ui.sfx('tap');

      /* 결과 미리 뽑기 */
      var grid = randGrid();
      st.grid = grid;

      /* 스트립 구성 및 회전 애니메이션 */
      var maxTime = 0;
      for (var c = 0; c < 5; c++) {
        var strip = body.querySelector('.slot-strip[data-strip="' + c + '"]');
        if (!strip) continue;
        var sh = '';
        for (var k = 0; k < REEL_CELLS - 3; k++) sh += stripCellHtml(randWeighted(), null);
        for (var r = 0; r < 3; r++) sh += stripCellHtml(grid[c][r], r);
        strip.innerHTML = sh;
        strip.style.transition = 'none';
        strip.style.transform = 'translateY(0%)';
        /* reflow */
        void strip.offsetHeight;
        var dur = 0.75 + c * 0.13, delay = c * 0.07;
        strip.style.transition = 'transform ' + dur + 's cubic-bezier(0.15,0.75,0.2,1) ' + delay + 's';
        strip.style.transform = 'translateY(-' + ((REEL_CELLS - 3) / REEL_CELLS * 100) + '%)';
        maxTime = Math.max(maxTime, (dur + delay) * 1000);
      }
      /* 버튼 상태 */
      var sb = q('slotSpinBtn'); if (sb) { sb.disabled = true; sb.innerHTML = '🎰 회전 중...'; }
      var msg = q('slotMsg'); if (msg) msg.textContent = st.lastInfo;
      var ban = q('slotBanner'); if (ban) ban.textContent = '';
      var winsEl = q('slotWins'); if (winsEl) winsEl.innerHTML = '';
      var svg = q('slotLines'); if (svg) svg.innerHTML = '';

      session.setTimeout(function () { finishSpin(); }, Math.ceil(maxTime) + 120);
    }

    function finishSpin() {
      var wasFree = st._spinWasFree;
      var ev = evaluate(st.grid, lineBet(), totalBet());
      var totalWin = ev.total;
      if (wasFree) totalWin = totalWin * FREE_MULT;
      st.lastWins = ev.wins.map(function (w) { return { line: w.line, symbol: w.symbol, count: w.count, amount: wasFree ? w.amount * FREE_MULT : w.amount }; });
      st.lastWin = totalWin;
      var parts = [];
      if (totalWin > 0) {
        if (shop()) shop().addPoints(totalWin, '슬롯 당첨');
        parts.push('🎉 당첨 +' + fmt(totalWin) + ' 코인' + (wasFree ? ' (무료 스핀 ×' + FREE_MULT + ')' : ''));
        ui.sfx('win');
      } else {
        parts.push(wasFree ? '무료 스핀 — 아쉽게 꽝!' : '아쉽네요! 다음 스핀에 도전!');
        ui.sfx('bad');
      }
      /* scatter → 프리 스핀 */
      var addFree = freeSpinsFor(ev.scatterCount);
      if (addFree > 0) {
        st.freeSpins += addFree;
        st.freeBanner = '🎁 SCATTER × ' + ev.scatterCount + '! 프리 스핀 +' + addFree + '회 (×' + FREE_MULT + ' 배당)';
        parts.push(st.freeBanner);
        ui.sfx('win');
      } else {
        st.freeBanner = st.freeSpins > 0 ? '🎁 프리 스핀 ' + st.freeSpins + '회 남음 (×' + FREE_MULT + ' 배당)' : '';
      }
      st.lastInfo = parts.join(' · ');
      st.spinning = false;
      st.lastFreeWas = wasFree;

      highlightWins(st.lastWins);
      drawLines(st.lastWins);
      /* 사이드·상단 갱신 (전체 재렌더 없이) */
      updateInfoDom();
      var sb = q('slotSpinBtn');
      if (sb) {
        var freeNow = st.freeSpins;
        sb.disabled = !(freeNow > 0 || points() >= totalBet());
        sb.innerHTML = (freeNow > 0 ? '🎁 무료 스핀!' : '🎰 스핀!') + '<small>' + (freeNow > 0 ? '무료 · ×' + FREE_MULT + ' 배당' : '총 ' + fmt(totalBet()) + ' 코인 사용') + '</small>';
      }
      var fvWrap = body.querySelector('.slot-free');
      if (fvWrap) {
        fvWrap.classList.toggle('on', st.freeSpins > 0);
        fvWrap.innerHTML = '🎁 무료 스핀<br><b id="slotFreeVal">' + st.freeSpins + '회</b>' + (st.freeSpins > 0 ? ' <span>×' + FREE_MULT + '</span>' : '');
      }
      if (st.freeSpins > 0 && st.freeBanner) {
        var ban = q('slotBanner'); if (ban) ban.innerHTML = st.freeBanner;
      }
      /* 포인트 부족 안내가 새로 필요하면 전체 재렌더 (회전 끝났으므로 안전) */
      if (st.freeSpins === 0 && points() < totalBet()) {
        /* 사이드에 안내문만 추가 */
        var side = body.querySelector('.slot-side');
        if (side && !side.querySelector('.slot-need')) {
          var nd = document.createElement('div');
          nd.className = 'slot-need';
          nd.textContent = '게임 코인이 부족해요. ' + (shop() && shop().canClaimSeedToday() ? '"🎁 무료 시드" 버튼을 눌러 오늘의 시드를 받으세요!' : '내일 다시 무료 시드를 받거나 고스톱·섯다에서 게임 코인을 모아 보세요.');
          side.appendChild(nd);
        }
      }
    }

    function claimSeed() {
      if (!shop()) return;
      var r = shop().claimDailySeed();
      if (r.ok) {
        ui.toast('오늘의 무료 시드 +' + fmt(r.amount) + ' 코인를 받았습니다!');
        ui.sfx('good');
        st.lastInfo = '🎁 무료 시드 +' + fmt(r.amount) + ' 코인 충전 완료!';
        render();
      } else {
        ui.toast('오늘의 무료 시드는 이미 받았습니다. (하루 1회)');
        ui.sfx('bad');
      }
    }

    body.onclick = function (ev) {
      var el = ev.target.closest ? ev.target.closest('[data-slot-act]') : null;
      if (!el) return;
      var act = el.getAttribute('data-slot-act');
      if (act === 'none') return;
      if (act === 'spin') { spin(); }
      else if (act === 'bet-down') { if (!st.spinning) { st.betIdx = (st.betIdx + BET_LEVELS.length - 1) % BET_LEVELS.length; ui.sfx('tap'); st.lastWins = []; st.lastWin = 0; st.lastInfo = '베팅: 라인 ' + fmt(lineBet()) + ' 코인 × 9라인 = ' + fmt(totalBet()) + ' 코인'; render(); } }
      else if (act === 'bet-up') { if (!st.spinning) { st.betIdx = (st.betIdx + 1) % BET_LEVELS.length; ui.sfx('tap'); st.lastWins = []; st.lastWin = 0; st.lastInfo = '베팅: 라인 ' + fmt(lineBet()) + ' 코인 × 9라인 = ' + fmt(totalBet()) + ' 코인'; render(); } }
      else if (act === 'toggle-pay') { st.showPay = !st.showPay; render(); }
      else if (act === 'close-pay') { if (ev.target.closest && ev.target.closest('.slot-pay-card') && el === ev.target.closest('.slot-pay-card')) return; st.showPay = false; render(); }
      else if (act === 'seed') { claimSeed(); }
      else if (act === 'open-shop') { if (shop()) shop().open(); }
    };

    /* 포인트가 바뀌면(쇼핑몰 주문 등) 사이드 표시 갱신 */
    document.addEventListener('maeum-points-change', function () {
      if (!document.body.contains(body)) return;
      if (st.spinning) return;
      var bal = q('slotBalVal'); if (bal) bal.textContent = fmt(points()) + ' 코인';
      var sb = q('slotSpinBtn');
      if (sb) {
        var freeNow = st.freeSpins;
        sb.disabled = !(freeNow > 0 || points() >= totalBet());
      }
    });

    render();
    ui.setInfo('9페이라인');
    if (window.SPECIAL_SLOT) window.SPECIAL_SLOT._state = st;
    ui.say('슬롯머신을 시작합니다.');
  }

  window.SPECIAL_SLOT = {
    start: start, _evaluate: evaluate, _SYMBOLS: SYMBOLS, _PAYLINES: PAYLINES, _freeSpinsFor: freeSpinsFor, _symbolSvg: symbolSvg,
    _simulate: function (spins, betIdx) {
      var lb = BET_LEVELS[betIdx || 0];
      var spent = 0, won = 0, free = 0, spinsRun = 0, freeRun = 0;
      for (var i = 0; i < spins; i++) {
        var isFree = free > 0;
        if (isFree) { free--; freeRun++; } else { spent += lb * 9; }
        spinsRun++;
        var g = randGrid();
        var ev = evaluate(g, lb, lb * 9);
        won += isFree ? ev.total * FREE_MULT : ev.total;
        var af = freeSpinsFor(ev.scatterCount);
        if (af) free += af;
      }
      return { spinsRun: spinsRun, freeSpins: freeRun, spent: spent, won: won, rtp: spent ? won / spent : 0 };
    }
  };
})();
