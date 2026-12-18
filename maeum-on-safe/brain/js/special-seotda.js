/* ============================================================
   special-seotda.js — 진짜 룰 섯다 (2~3인 AI 대전)
   - 1~10월 화투 20장 (각 달 2장: 광/열끗 + 띠)
   - 1장 확인 → 1차 베팅 → 2장째 공개 → 2차 베팅 → 족보 대결
   - 베팅: 삥 · 체크 · 콜 · 따당 · 하프 · 다이 · 올인
   - 족보: 38광땡 > 18·13광땡 > 장땡~1땡 > 알리 > 독사 > 구삥 > 장삥 > 장사 > 세륙
           > 갑오(9끗) > 8끗~1끗 > 망통  + 특수: 암행어사 · 땡잡이 · 구사 · 멍텅구리 구사(재경기)
   - 판돈은 포인트(P) — 이기면 판돈 획득, 지면 베팅한 포인트만큼 잃음
   ============================================================ */
(function () {
  'use strict';
  var ART = window.HWATU_ART;

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function fmt(n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR'); }

  /* ---------------- 족보 판정 ---------------- */
  function handInfo(cards) {
    var c1 = cards[0], c2 = cards[1];
    var m1 = c1.month, m2 = c2.month;
    var a = Math.min(m1, m2), b = Math.max(m1, m2);
    var ids = [c1.id, c2.id];
    function has(id) { return ids.indexOf(id) >= 0; }
    /* 광땡 */
    if (has('m03_gwang') && has('m08_gwang')) return { rank: 1000, name: '38광땡', special: null };
    if (has('m01_gwang') && has('m08_gwang')) return { rank: 900, name: '18광땡', special: null };
    if (has('m01_gwang') && has('m03_gwang')) return { rank: 900, name: '13광땡', special: null };
    /* 땡 */
    if (m1 === m2) return { rank: 800 + m1, name: m1 === 10 ? '장땡' : (m1 === 1 ? '1땡(삥땡)' : m1 + '땡'), special: null };
    /* 특수 족보 */
    if (has('m03_gwang') && has('m07_yeol')) return { rank: 0, name: '땡잡이', special: 'ttangjabi' };
    if (has('m04_yeol') && has('m07_yeol')) return { rank: 0, name: '암행어사', special: 'amhaeng' };
    if (has('m04_yeol') && has('m09_yeol')) return { rank: 0, name: '멍텅구리 구사', special: 'meonggusa' };
    if (a === 4 && b === 9) return { rank: 0, name: '구사', special: 'gusa' };
    /* 중간 족보 */
    var mid = { '1,2': [700, '알리'], '1,4': [690, '독사'], '1,9': [680, '구삥'], '1,10': [670, '장삥'], '4,10': [660, '장사'], '4,6': [650, '세륙'] };
    var key = a + ',' + b;
    if (mid[key]) return { rank: mid[key][0], name: mid[key][1], special: null };
    /* 끗 */
    var k = (m1 + m2) % 10;
    return { rank: 500 + k, name: k === 9 ? '갑오' : (k === 0 ? '망통' : k + '끗'), special: null };
  }

  function resolveShowdown(list) {
    var info = list.map(function (x) {
      var inf = handInfo(x.cards);
      return { pid: x.pid, cards: x.cards, info: inf, effRank: inf.rank, effName: inf.name, note: '' };
    });
    var has38 = info.some(function (x) { return x.info.rank === 1000; });
    var hasGwangTtaeng = info.some(function (x) { return x.info.rank === 900; });
    info.forEach(function (x) {
      var i = x.info;
      if (i.special === 'amhaeng') {
        if (hasGwangTtaeng && !has38) { x.effRank = 950; x.effName = '암행어사 (광땡 잡기!)'; }
        else { x.effRank = 501; x.effName = '암행어사 → 1끗'; }
      } else if (i.special === 'ttangjabi') {
        var hasTtaeng19 = info.some(function (o) { return o !== x && o.info.rank >= 801 && o.info.rank <= 809; });
        if (hasTtaeng19) { x.effRank = 809.5; x.effName = '땡잡이 (땡 잡기!)'; }
        else { x.effRank = 500; x.effName = '땡잡이 → 망통'; }
      }
    });
    var replay = false, gusaNote = '';
    info.forEach(function (x) {
      if (x.info.special === 'gusa' || x.info.special === 'meonggusa') {
        var others = info.filter(function (o) { return o !== x; });
        var highestOther = 0;
        others.forEach(function (o) { if (o.effRank > highestOther) highestOther = o.effRank; });
        var limit = x.info.special === 'meonggusa' ? 809 : 700;
        if (highestOther <= limit) {
          replay = true; x.effRank = 0; x.effName = x.info.name + ' (재경기!)'; x.note = 'replay';
          gusaNote = x.info.name;
        } else {
          x.effRank = 503; x.effName = x.info.name + ' → 3끗'; x.note = '3끗';
        }
      }
    });
    if (replay) return { replay: true, tie: false, info: info, gusa: gusaNote };
    var max = -1;
    info.forEach(function (x) { if (x.effRank > max) max = x.effRank; });
    var top = info.filter(function (x) { return x.effRank === max; });
    if (top.length > 1) return { replay: true, tie: true, info: info };
    return { replay: false, winnerPid: top[0].pid, max: max, info: info };
  }

  /* ---------------- 게임 ---------------- */
  function start(body, ui, session) {
    var ANTE = 100, UNIT = 100;
    var st = {
      phase: 'setup', playerCount: 3, players: [], pot: 0, round: 0,
      currentBet: 0, turnIdx: 0, firstIdx: 0, message: '', log: [],
      revealAll: false, settleInfo: null, revealInfo: null, replayPending: false,
      showRank: false, pendingSeed: false
    };

    function shop() { return window.MaeumGameWallet || window.MaeumShop || null; }
    function points() { return shop() ? shop().getPoints() : 0; }
    function spend(n) { return shop() ? shop().spendPoints(n, '섯다 베팅') : false; }
    function add(n) { if (shop()) shop().addPoints(n, '섯다 승리'); }

    function buildPlayers(count) {
      st.players = [{ pid: 'me', name: '나', isAI: false }];
      for (var i = 1; i < count; i++) st.players.push({ pid: 'ai' + i, name: 'AI ' + i, isAI: true });
      st.players.forEach(function (p) {
        p.cards = []; p.alive = true; p.roundBet = 0; p.totalBet = 0; p.acted = false; p.allIn = false;
      });
      st.firstIdx = 0;
    }

    function aliveCount() { return st.players.filter(function (p) { return p.alive; }).length; }
    function nextAliveFrom(idx) {
      var n = st.players.length;
      for (var k = 0; k < n; k++) { var i = (idx + k) % n; if (st.players[i].alive) return i; }
      return 0;
    }

    function startRound(replaySamePot) {
      if (st.phase === 'setup') return;
      if (!replaySamePot) {
        if (points() < ANTE) {
          st.phase = 'setup';
          st.message = '게임 코인이 부족합니다. 무료 시드를 받거나 고스톱·슬롯에서 게임 코인을 모아 보세요.';
          render();
          return;
        }
        if (!spend(ANTE)) { render(); return; }
        st.pot = ANTE * st.players.length;
        st.players.forEach(function (p) { p.alive = true; p.totalBet = ANTE; });
        /* 선 돌리기 */
        st.firstIdx = nextAliveFrom(st.firstIdx + 1);
      }
      var deck = shuffle(ART.seotdaDeck());
      var di = 0;
      st.players.forEach(function (p) {
        p.cards = []; p.roundBet = 0; p.acted = false; p.allIn = false;
        if (p.alive) p.cards.push(deck[di++]);
      });
      st._deck = deck.slice(di);
      st.deckLeft = st._deck.length;
      st.round = 1;
      st.currentBet = 0;
      st.revealAll = false;
      st.settleInfo = null;
      st.revealInfo = null;
      st.replayPending = false;
      st.turnIdx = nextAliveFrom(st.firstIdx);
      st.phase = 'bet';
      st.message = replaySamePot ? '🔄 재경기! 새 패를 받고 1차 베팅을 시작합니다.' : '🂡 1차 베팅 — 첫 번째 패를 확인하고 베팅하세요.';
      st.log = [];
      if (st.log.length > 30) st.log = st.log.slice(0, 30);
      render();
      scheduleAI();
    }

    function needsAction(p) {
      if (!p.alive || p.allIn) return false;
      if (!p.acted) return true;
      return p.roundBet < st.currentBet;
    }
    function nextActor(fromIdx) {
      var n = st.players.length;
      for (var k = 1; k <= n; k++) {
        var i = (fromIdx + k) % n;
        if (st.players[i].alive && !st.players[i].allIn && (!st.players[i].acted || st.players[i].roundBet < st.currentBet)) return i;
      }
      return -1;
    }

    function roundComplete() {
      if (aliveCount() === 1) { var w = st.players.filter(function (p) { return p.alive; })[0]; awardPot(w.pid, null, true); return; }
      if (st.round === 1) {
        /* 2장째 배분 — 남은 덱에서 한 장씩 (중복 없음) */
        var rest = shuffle(st._deck || []);
        st.players.forEach(function (p) { if (p.alive) { p.cards.push(rest.pop()); p.roundBet = 0; p.acted = false; p.allIn = false; } });
        st._deck = rest;
        st.round = 2;
        st.currentBet = 0;
        st.turnIdx = nextAliveFrom(st.firstIdx);
        st.phase = 'bet';
        st.message = '🂡 2차 베팅 — 두 번째 패가 나왔습니다! 족보를 확인하고 베팅하세요.';
        st.log.unshift('🂡 두 번째 패가 배분되었습니다.');
        render();
        scheduleAI();
      } else {
        showdown();
      }
    }

    function showdown() {
      st.phase = 'showdown';
      st.revealAll = true;
      var alive = st.players.filter(function (p) { return p.alive; });
      if (alive.length === 1) { awardPot(alive[0].pid, null, true); return; }
      var res = resolveShowdown(alive.map(function (p) { return { pid: p.pid, cards: p.cards }; }));
      st.revealInfo = res;
      if (res.replay) {
        st.message = res.tie ? '🤝 무승부! 판돈(' + fmt(st.pot) + ' 코인)을 그대로 두고 재경기합니다.' : '🔄 ' + (res.gusa || '구사') + '! 판돈(' + fmt(st.pot) + ' 코인)을 그대로 두고 재경기합니다.';
        st.replayPending = true;
        render();
        session.setTimeout(function () { if (st.phase === 'showdown' && st.replayPending) { st.replayPending = false; startRound(true); } }, 1900);
        return;
      }
      awardPot(res.winnerPid, res, false);
    }

    function awardPot(winnerPid, res, isFold) {
      var w = null;
      st.players.forEach(function (p) { if (p.pid === winnerPid) w = p; });
      var pot = st.pot;
      var mine = w && w.pid === 'me';
      if (mine) add(pot);
      st.settleInfo = { winnerPid: winnerPid, pot: pot, res: res, fold: !!isFold };
      st.phase = 'settle';
      st.revealAll = true;
      st.message = mine ? '🏆 내가 이겼습니다! 판돈 ' + fmt(pot) + ' 코인 획득!' : (isFold ? '🏳️ 모두 다이! ' + (w ? w.name : '') + '가 판돈 ' + fmt(pot) + ' 코인을 가져갑니다.' : '🤖 ' + (w ? w.name : '') + ' 승리 — 판돈 ' + fmt(pot) + ' 코인');
      ui.sfx(mine ? 'win' : 'bad');
      render();
    }

    function doAction(idx, type) {
      if (st.phase !== 'bet') return;
      var p = st.players[idx];
      if (!p || !p.alive) return;
      var toCall = st.currentBet - p.roundBet;
      if (type === 'check' && toCall > 0) type = 'call';
      if (type === 'pping' && st.currentBet > 0) type = 'call';
      if (type === 'call' && toCall <= 0) type = 'check';
      if (type === 'allin' && toCall <= 0) type = 'check';

      var pay = 0, label = '';
      if (type === 'die') { label = '다이'; }
      else if (type === 'check') { label = '체크'; }
      else if (type === 'pping') { pay = UNIT; label = '삥'; }
      else if (type === 'call') { pay = toCall; label = '콜'; }
      else if (type === 'ttadan') { pay = toCall + st.currentBet; label = '따당'; }
      else if (type === 'half') { pay = toCall + Math.floor((st.pot + toCall) / 2); label = '하프'; }
      else if (type === 'allin') { pay = p.isAI ? Math.max(0, toCall) : Math.min(points(), Math.max(0, toCall)); label = '올인'; }
      else return;

      /* 내 지갑 확인 */
      if (!p.isAI && pay > 0) {
        if (pay > points()) { ui.toast('게임 코인이 부족합니다'); return; }
        if (!spend(pay)) return;
      }

      if (type === 'die') {
        p.alive = false; p.acted = true;
      } else if (type === 'check') {
        p.acted = true;
      } else if (type === 'pping') {
        p.roundBet += pay; st.pot += pay; p.totalBet += pay;
        if (p.roundBet > st.currentBet) st.currentBet = p.roundBet;
        p.acted = true;
      } else if (type === 'call') {
        p.roundBet += pay; st.pot += pay; p.totalBet += pay; p.acted = true;
      } else if (type === 'ttadan' || type === 'half') {
        p.roundBet += pay; st.pot += pay; p.totalBet += pay;
        st.currentBet = Math.max(st.currentBet, p.roundBet);
        p.acted = true;
      } else if (type === 'allin') {
        if (pay > 0) { p.roundBet += pay; st.pot += pay; p.totalBet += pay; }
        p.allIn = true; p.acted = true;
      }
      st.log.unshift((p.isAI ? '🤖 ' : '🙋 ') + p.name + ': ' + label + (pay > 0 ? ' ' + fmt(pay) + 'P' : ''));
      if (st.log.length > 12) st.log.length = 12;
      st.lastAction = (p.isAI ? '🤖 ' : '🙋 ') + p.name + ' — ' + label + (pay > 0 ? ' (+' + fmt(pay) + ' 코인)' : '');

      /* 승부 종료 확인 */
      var alive = st.players.filter(function (x) { return x.alive; });
      if (alive.length === 1) { awardPot(alive[0].pid, null, true); return; }
      var ni = nextActor(idx);
      if (ni === -1) { roundComplete(); return; }
      st.turnIdx = ni;
      render();
      scheduleAI();
    }

    function scheduleAI() {
      if (st.phase !== 'bet') return;
      var p = st.players[st.turnIdx];
      if (!p || !p.isAI) return;
      var idx = st.turnIdx;
      session.setTimeout(function () {
        if (st.phase !== 'bet' || st.turnIdx !== idx || !st.players[idx] || !st.players[idx].isAI) return;
        aiAct(idx);
      }, 850);
    }

    function aiAct(idx) {
      var p = st.players[idx];
      if (!p || !p.alive || st.phase !== 'bet') return;
      var toCall = st.currentBet - p.roundBet;
      var strength = 40;
      if (st.round === 1) {
        var c = p.cards[0];
        strength = 28 + c.month * 4 + (c.kind === 'gwang' ? 30 : 0) + (c.kind === 'yeol' ? 15 : 0);
        if (c.month === 10) strength = 86;
      } else {
        var inf = handInfo(p.cards);
        if (inf.rank >= 1000) strength = 100;
        else if (inf.rank >= 900) strength = 98;
        else if (inf.rank >= 800) strength = 95;
        else if (inf.rank >= 650) strength = 82;
        else if (inf.rank >= 509) strength = 58;
        else if (inf.rank >= 503) strength = 40;
        else strength = 18 + (inf.special === 'amhaeng' || inf.special === 'ttangjabi' ? 10 : 0);
        /* 1차에서 광을 들고 있었다면 땡잡이/암행어사 가능성 약간 가산 */
      }
      var r = Math.random();
      var type;
      if (st.currentBet === 0) {
        if (strength >= 62 && r < 0.85) type = 'pping';
        else if (strength >= 45 && r < 0.45) type = 'pping';
        else type = 'check';
      } else {
        if (st.currentBet >= 800) {
          type = (strength < 28 && toCall > 0) ? 'die' : 'call';
        } else if (strength < 25 && toCall >= UNIT) {
          type = r < 0.8 ? 'die' : 'call';
        } else if (strength < 38 && toCall >= UNIT * 2) {
          type = r < 0.55 ? 'die' : 'call';
        } else if (strength >= 88 && r < 0.55) {
          type = r < 0.4 ? 'ttadan' : 'half';
        } else if (strength >= 72 && r < 0.35) {
          type = 'ttadan';
        } else {
          type = 'call';
        }
      }
      doAction(idx, type);
    }

    /* ---------------- 렌더링 ---------------- */
    function cardHtml(card, cls) {
      return '<div class="sd-card ' + (cls || '') + '">' + ART.svg(card) + '<span class="sd-card-label">' + card.label + '</span></div>';
    }
    function backHtml(cls) {
      return '<div class="sd-card back ' + (cls || '') + '">' + ART.backSvg() + '</div>';
    }

    function renderSetup() {
      var pts = points();
      var canSeed = shop() && shop().canClaimSeedToday();
      var h = '<div class="seotda-wrap setup"><div class="sd-setup-card">' +
        '<div class="sd-title">🃏 진짜 룰 섯다</div>' +
        '<div class="sd-desc">1~10월 화투 <b>20장</b>으로 겨루는 2장 섯다!<br>첫 장 확인 → <b>1차 베팅</b> → 두 번째 장 공개 → <b>2차 베팅</b> → 족보 대결</div>' +
        '<div class="sd-wallet">💎 보유 게임 코인 <b>' + fmt(pts) + ' 코인</b> <span class="sd-rate">(게임 코인 전용 · 상품 할인 불가)</span></div>' +
        '<div class="sd-ante">판돈 <b>1인 ' + ANTE + ' 코인</b> · 기본 베팅 ' + UNIT + ' 코인 · 최대 베팅 800 코인</div>';
      if (pts < ANTE) {
        h += '<div class="sd-nopoint">게임 코인이 부족해 판돈을 낼 수 없어요.</div>';
        if (canSeed) h += '<button class="sd-seed-btn" data-sd-act="seed">🎁 오늘의 무료 시드 +' + fmt(shop().DAILY_SEED) + ' 코인 받기</button>';
        else h += '<div class="sd-nopoint">오늘의 무료 시드는 이미 받았습니다. 내일 다시 받거나 고스톱·슬롯에서 게임 코인을 모아 보세요.</div>';
      } else {
        h += '<div class="sd-start-btns">' +
          '<button class="sd-start-btn" data-sd-act="start" data-count="2">👤 2인 대전<small>나 vs AI 1명</small></button>' +
          '<button class="sd-start-btn" data-sd-act="start" data-count="3">👥 3인 대전<small>나 vs AI 2명</small></button>' +
          '</div>';
      }
      h += '<div class="sd-rules"><b>족보 순위</b><br>38광땡 &gt; 18·13광땡 &gt; 장땡~1땡 &gt; 알리 &gt; 독사 &gt; 구삥 &gt; 장삥 &gt; 장사 &gt; 세륙 &gt; 갑오(9끗) &gt; 8끗~1끗 &gt; 망통<br><b>특수</b> · 암행어사(4월열끗+7월열끗 → 13·18광땡 잡기) · 땡잡이(3광+7월열끗 → 1~9땡 잡기) · 구사(4+9 → 알리 이하와 재경기) · 멍텅구리 구사(4열끗+9열끗 → 9땡 이하와 재경기)</div>' +
        '<button class="sd-shop-inline" data-sd-act="open-shop">🛒 포인트 쇼핑하기</button>' +
        '</div></div>';
      return h;
    }

    function renderBet() {
      var h = '<div class="seotda-wrap">';
      /* 상대들 */
      h += '<div class="sd-opponents">';
      st.players.forEach(function (p, i) {
        if (!p.isAI) return;
        var showCard = st.revealAll || st.phase === 'settle' || st.phase === 'showdown';
        var stTxt = p.alive ? (p.acted ? '' : '⏳') : '❌ 다이';
        h += '<div class="sd-opp' + (p.alive ? '' : ' dead') + (st.turnIdx === i && st.phase === 'bet' ? ' turn' : '') + '">' +
          '<div class="sd-opp-head"><span class="sd-name">🤖 ' + p.name + '</span> <span class="sd-status">' + stTxt + '</span></div>' +
          '<div class="sd-opp-cards">' + p.cards.map(function (c) { return showCard ? cardHtml(c, 'small') : backHtml('small'); }).join('') + '</div>' +
          '<div class="sd-opp-bet">이번 베팅 ' + fmt(p.roundBet) + ' 코인' + (p.allIn ? ' · 올인' : '') + '</div>' +
          '</div>';
      });
      h += '</div>';
      /* 중앙 */
      h += '<div class="sd-center">' +
        '<div class="sd-pot"><span class="sd-pot-label">💰 판돈</span> <b>' + fmt(st.pot) + ' 코인</b></div>' +
        '<div class="sd-round-badge">' + (st.round === 1 ? '1차 베팅' : '2차 베팅') + '</div>' +
        '<div class="sd-msg">' + st.message + '</div>' +
        (st.lastAction ? '<div class="sd-last">' + st.lastAction + '</div>' : '') +
        '</div>';
      /* 내 패 */
      var me = st.players[0];
      var inf = me.cards.length === 2 ? handInfo(me.cards) : null;
      h += '<div class="sd-me">' +
        '<div class="sd-my-cards">' +
        me.cards.map(function (c) { return cardHtml(c, 'my'); }).join('') +
        '<div class="sd-my-info">' +
        '<div class="sd-my-name">🙋 나' + (me.alive ? '' : ' · ❌ 다이') + '</div>' +
        '<div class="sd-my-jokbo">' + (inf ? '족보: <b>' + inf.name + '</b>' : (me.cards[0] ? '첫 장: <b>' + me.cards[0].label + '</b> <small>(2장째를 받으면 족보 완성)</small>' : '')) + '</div>' +
        '<div class="sd-my-bet">이번 베팅 ' + fmt(me.roundBet) + ' 코인 · 보유 <b>' + fmt(points()) + ' 코인</b></div>' +
        '</div></div>';
      /* 베팅 버튼 */
      var isMyTurn = st.phase === 'bet' && st.turnIdx === 0 && me.alive && !me.allIn;
      var toCall = st.currentBet - me.roundBet;
      var btn = function (act, txt, cls, dis) {
        return '<button class="sd-bet-btn ' + (cls || '') + '" data-sd-act="bet" data-type="' + act + '"' + (isMyTurn && !dis ? '' : ' disabled') + '>' + txt + '</button>';
      };
      h += '<div class="sd-bet-bar">';
      if (st.currentBet === 0 || toCall <= 0) {
        h += btn('check', '✋ 체크<small>거는 금액 없음</small>', 'blue');
        h += btn('pping', '삥<small>+' + fmt(UNIT) + ' 코인</small>', 'green', points() < UNIT);
      } else {
        var afford = points() >= toCall;
        h += btn('call', '콜<small>+' + fmt(toCall) + ' 코인</small>', 'blue', !afford);
        h += btn('ttadan', '따당<small>+' + fmt(toCall + st.currentBet) + ' 코인</small>', 'orange', points() >= toCall + st.currentBet || st.currentBet >= 800);
        h += btn('half', '하프<small>+' + fmt(toCall + Math.floor((st.pot + toCall) / 2)) + ' 코인</small>', 'purple', points() >= toCall + Math.floor((st.pot + toCall) / 2) || st.currentBet >= 800);
      }
      h += btn('die', '❌ 다이<small>이번 판 포기</small>', 'red');
      h += '</div>';
      if (isMyTurn && st.currentBet > 0 && points() < toCall) {
        h += '<div class="sd-allin-row"><span>보유 게임 코인이 부족해요: </span>' + '<button class="sd-bet-btn small" data-sd-act="bet" data-type="allin">올인 (' + fmt(points()) + ' 코인)</button></div>';
      }
      if (st.phase === 'bet' && st.turnIdx !== 0) h += '<div class="sd-wait">🤖 상대가 베팅 중...</div>';
      h += '</div>';
      /* 로그 */
      h += '<div class="sd-log">' + st.log.slice(0, 2).map(function (l) { return '<span>' + l + '</span>'; }).join('') + '</div>';
      h += '</div>';
      if (st.showRank) {
        h += '<div class="sd-rank-modal" data-sd-act="close-rank"><div class="sd-rank-card" data-sd-act="none"><div class="sd-rank-title">📖 섯다 족보표</div>' +
          '<div class="sd-rank-body">38광땡(3광+8광) · 18광땡(1광+8광) · 13광땡(1광+3광) · 장땡(10두장) ~ 1땡(같은 달 두 장)<br>알리(1+2) · 독사(1+4) · 구삥(1+9) · 장삥(1+10) · 장사(4+10) · 세륙(4+6)<br>갑오(합 9) · 8끗~1끗(합의 끝자리) · 망통(합 0)<br><b>특수</b> 암행어사(4열끗+7열끗, 13·18광땡 잡기) · 땡잡이(3광+7열끗, 1~9땡 잡기) · 구사(4+9) · 멍텅구리 구사(4열끗+9열끗)<br><small>화면을 누르면 닫힙니다.</small></div></div></div>';
      }
      return h;
    }

    function renderSettle() {
      var s = st.settleInfo;
      var h = renderBet();
      var h2 = '<div class="sd-settle-modal"><div class="sd-settle-card">';
      var w = null;
      st.players.forEach(function (p) { if (p.pid === s.winnerPid) w = p; });
      var mine = s.winnerPid === 'me';
      h2 += '<div class="sd-settle-title">' + (mine ? '🏆 내가 이겼습니다!' : '🤖 ' + (w ? w.name : '') + ' 승리') + '</div>';
      h2 += '<div class="sd-settle-pot">' + (mine ? '+' + fmt(s.pot) + ' 코인 획득!' : '판돈 ' + fmt(s.pot) + ' 코인') + '</div>';
      h2 += '<div class="sd-settle-players">';
      st.players.forEach(function (p) {
        var inf = p.cards.length === 2 ? handInfo(p.cards) : null;
        var winner = p.pid === s.winnerPid;
        h2 += '<div class="sd-sp' + (winner ? ' win' : '') + (p.alive ? '' : ' dead') + '">' +
          '<div class="sd-sp-cards">' + p.cards.map(function (c) { return cardHtml(c, 'small'); }).join('') + '</div>' +
          '<div class="sd-sp-info"><b>' + (p.isAI ? '🤖 ' : '🙋 ') + p.name + '</b> ' + (winner ? '👑 ' : '') + (p.alive ? '' : '(다이)') +
          '<br><span class="sd-sp-jokbo">' + (inf ? inf.name : '-') + '</span>' +
          (s.fold ? '' : '<br><small>베팅 ' + fmt(p.totalBet) + ' 코인</small>') + '</div></div>';
      });
      h2 += '</div>';
      if (s.res && s.res.info) {
        h2 += '<div class="sd-res-notes">' + s.res.info.filter(function (x) { return x.effName && x.effName !== x.info.name; }).map(function (x) { return '<span class="sd-res-chip">' + x.effName + '</span>'; }).join('') + '</div>';
      }
      h2 += '<div class="sd-settle-btns">' +
        '<button class="sd-bet-btn green big" data-sd-act="next-round">▶ 다음 판 (' + ANTE + ' 코인)</button>' +
        '<button class="sd-bet-btn big" data-sd-act="quit">🏁 게임 종료</button>' +
        '</div></div></div>';
      return h + h2;
    }

    function render() {
      var html = '';
      if (st.phase === 'setup') html = renderSetup();
      else if (st.phase === 'settle') html = renderSettle();
      else html = renderBet();
      if (st.phase === 'bet' || st.phase === 'showdown') {
        /* 족보 보기 버튼 (작게 상단 우측) */
        html = '<button class="sd-rank-btn" data-sd-act="open-rank">📖 족보</button>' + html;
      }
      body.innerHTML = html;
    }

    /* ---------------- 이벤트 ---------------- */
    body.onclick = function (ev) {
      var el = ev.target.closest ? ev.target.closest('[data-sd-act]') : null;
      if (!el) return;
      var act = el.getAttribute('data-sd-act');
      if (act === 'none') return;
      if (act === 'start') {
        st.playerCount = Number(el.getAttribute('data-count')) || 3;
        buildPlayers(st.playerCount);
        st.phase = 'bet';
        st.pot = 0;
        startRound(false);
        ui.sfx('tap');
      } else if (act === 'seed') {
        if (shop()) { var r = shop().claimDailySeed(); if (r.ok) { ui.toast('무료 시드 +' + fmt(r.amount) + ' 코인를 받았습니다!'); ui.sfx('good'); render(); } else ui.toast(r.message); }
      } else if (act === 'open-shop') {
        if (shop()) shop().open();
      } else if (act === 'bet') {
        var type = el.getAttribute('data-type');
        if (st.phase !== 'bet' || st.turnIdx !== 0) return;
        ui.sfx('tap');
        doAction(0, type);
      } else if (act === 'next-round') {
        ui.sfx('tap');
        startRound(false);
      } else if (act === 'quit') {
        ui.sfx('tap');
        var s = st.settleInfo;
        ui.finish({
          title: s && s.winnerPid === 'me' ? '🏆 섯다 승리!' : '🃏 섯다 게임 끝',
          icon: s && s.winnerPid === 'me' ? '🏆' : '🃏',
          scoreText: s ? (s.winnerPid === 'me' ? '+' + fmt(s.pot) + ' 코인' : '판돈 ' + fmt(s.pot) + ' 코인') : '',
          msg: '보유 게임 코인: ' + fmt(points()) + ' 코인 (게임 코인 전용 · 상품 할인 불가) · 쇼핑몰에서는 참여 누적 포인트로 할인받으세요!',
          speak: false
        });
      } else if (act === 'open-rank') {
        st.showRank = true; render();
      } else if (act === 'close-rank') {
        if (ev.target.closest && ev.target.closest('.sd-rank-card') && el === ev.target.closest('.sd-rank-card')) return;
        st.showRank = false; render();
      }
    };

    /* 첫 화면 */
    if (window.SPECIAL_SEOTDA) window.SPECIAL_SEOTDA._state = st;
    render();
    ui.setInfo('2~3인 AI 대전');
  }

  window.SPECIAL_SEOTDA = { start: start, _handInfo: handInfo, _resolveShowdown: resolveShowdown, _handInfoByIds: function (ids) { return handInfo([ART.get(ids[0]), ART.get(ids[1])]); } };
})();
