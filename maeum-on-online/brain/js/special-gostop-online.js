/* ============================================================
   special-gostop-online.js — 마음On v2.9 고스톱 온라인 대전 · QR 패 컨트롤러
   - 모드 A: 폰 QR 개인 패 컨트롤러 (한 테이블 2~4인)
       테이블(호스트) = 방 코드 + QR + 좌석 접속 상태 + 공용 바닥패/먹은패/점수/턴만 표시
       (각자 손패는 테이블에 표시하지 않음 · 0장/가림)
       스마트폰 컨트롤러(controller.html?room=XXXX&role=controller) = 내 손패만 크게 + 터치로 패 내기 + 고/스톱/흔들기
   - 모드 B: 테이블 간 실시간 온라인 대전 (🌐 온라인 대전)
       방 만들기(호스트) / 방 번호로 참가(게스트) · 2~4인
       호스트가 게임 상태(바닥패·덱·턴·점수·먹은패)를 권위 있게 관리, 참가자는 자기 손패만 받아 플레이
   - 대화: 시니어 원터치 인사 6종 + 직접 입력 + 말풍선 토스트 + TTS + 🎤 WebRTC 음성 대화
   ============================================================ */
(function () {
  'use strict';
  var ART = window.HWATU_ART;
  var NET = window.GOSTOP_NET;
  var CHAT = window.GOSTOP_CHAT;
  var VOICE = window.GOSTOP_VOICE;
  var SEAT_NAMES = ['1번 어르신', '2번 어르신', '3번 어르신', '4번 어르신'];
  var SEAT_COLORS = ['#1e6b57', '#b45309', '#7c3aed', '#0369a1'];
  var POINTS_PER_SCORE = 1000;

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function randInt(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; }
  function fmt(n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR'); }
  function nm(i) { return SEAT_NAMES[i] || ((i + 1) + '번'); }
  function evalGostop(got) { return window.SPECIAL_GOSTOP._evalGostop(got); }
  function settleMultiScore(a, b, c, d, e) { return window.SPECIAL_GOSTOP._settleMultiScore(a, b, c, d, e); }

  /* ---------------- 카드 렌더 도우미 ---------------- */
  function cardDiv(c, cls, attrs) {
    var card = typeof c === 'string' ? ART.get(c) : c;
    if (!card) return '';
    return '<div class="hw-card ' + (cls || '') + '" ' + (attrs || '') + '>' + ART.svg(card) + '</div>';
  }
  function miniGotHtml(ids) {
    if (!ids || !ids.length) return '<span class="onl-none">먹은 패 없음</span>';
    return ids.map(function (id) {
      var c = ART.get(id);
      return '<span class="onl-mini" title="' + esc(c ? c.label : id) + '">' + ART.svg(id) + '</span>';
    }).join('');
  }

  /* ============================================================
     1) 권위 있는 게임 엔진 (호스트) — v2.8 테이블 룰 그대로
     ============================================================ */
  function createEngine(mode, count, hostSeat, ui) {
    var eng = {
      mode: mode, count: count, hostSeat: hostSeat, ui: ui || null,
      handSize: count === 2 ? 10 : 7,
      floorSize: count === 2 ? 8 : 6,
      threshold: count === 2 ? 7 : 3,
      activeOrder: [], st: null, started: false, round: 0,
      onChange: null
    };
    for (var i = 0; i < count; i++) eng.activeOrder.push(i);

    function say(t) { if (eng.ui && eng.ui.say) eng.ui.say(t); }
    function sfx(k) { if (eng.ui && eng.ui.sfx) eng.ui.sfx(k); }
    function changed() { if (typeof eng.onChange === 'function') eng.onChange(); }
    function curSeat() { return eng.st ? eng.activeOrder[eng.st.turnPos] : -1; }
    function totalShake() { var t = 0; eng.activeOrder.forEach(function (i) { t += eng.st.shake[i] || 0; }); return t; }
    function drawCard() { return eng.st.deck.length ? eng.st.deck.pop() : null; }
    function addPoints(n, reason) {
      var shop = window.MaeumGameWallet || window.MaeumShop || null;
      if (shop && shop.addPoints) shop.addPoints(n, reason);
    }

    function chongtongOf(hand) {
      var cnt = {};
      for (var i = 0; i < hand.length; i++) { cnt[hand[i].month] = (cnt[hand[i].month] || 0) + 1; if (cnt[hand[i].month] === 4) return hand[i].month; }
      return 0;
    }
    function otherSeatsAfter(who) {
      var out = [], idx = eng.activeOrder.indexOf(who);
      for (var k = 1; k < eng.activeOrder.length; k++) out.push(eng.activeOrder[(idx + k) % eng.activeOrder.length]);
      return out;
    }
    function stealPi(from, to) {
      var g = eng.st.got[from], idx = -1, i;
      for (i = 0; i < g.length; i++) if (g[i].kind === 'pi' && !g[i].double) { idx = i; break; }
      if (idx < 0) for (i = 0; i < g.length; i++) if (g[i].kind === 'pi' || g[i].kind === 'bonus') { idx = i; break; }
      if (idx < 0) return null;
      var c = g.splice(idx, 1)[0];
      eng.st.got[to].push(c);
      return c;
    }
    function stealPiFromNext(who) {
      var sts = otherSeatsAfter(who);
      for (var k = 0; k < sts.length; k++) { var c = stealPi(sts[k], who); if (c) return { card: c, from: sts[k] }; }
      return null;
    }
    function addEvents(events) { var st = eng.st; events.forEach(function (e) { if (e.t) st.lastEvents.push(e); }); }

    function handleFlipped(who, flipped, events) {
      var st = eng.st;
      if (flipped.kind === 'bonus') { st.got[who].push(flipped); events.push({ t: '보너스 쌍피 획득! (+2 피)', s: 'good' }); return; }
      var fm = flipped.month, same = [], i;
      for (i = 0; i < st.floor.length; i++) if (st.floor[i].month === fm) same.push(i);
      if (same.length === 0) { st.floor.push(flipped); events.push({ t: '뒤집은 ' + flipped.label + ' → 바닥', s: '' }); }
      else if (same.length === 1) {
        var fc = st.floor[same[0]]; st.floor.splice(same[0], 1);
        st.got[who].push(flipped, fc);
        events.push({ t: '뒤집은 ' + flipped.label + ' + ' + fc.label + ' 먹기', s: 'good' });
      } else {
        var a = st.floor[same[0]], b = st.floor[same[1]];
        st.floor.splice(same[1], 1); st.floor.splice(same[0], 1);
        st.got[who].push(flipped, a, b);
        events.push({ t: '뒤집은 ' + flipped.label + ' 3장 먹기', s: 'good' });
      }
    }

    function playCard(who, idx) {
      var st = eng.st;
      if (!st || st.ended || st.phase !== 'play' || curSeat() !== who) return false;
      var hand = st.hands[who];
      var card = hand[idx];
      if (!card) return false;
      hand.splice(idx, 1);
      var events = [];
      st.lastEvents = [];
      st.lastResult = null;
      var m = card.month;

      var pileIdx = -1;
      for (var i = 0; i < st.piles.length; i++) if (st.piles[i].month === m) { pileIdx = i; break; }
      if (pileIdx >= 0) {
        var pile = st.piles.splice(pileIdx, 1)[0];
        st.got[who].push(card, pile.cards[0], pile.cards[1], pile.cards[2]);
        st.lastResult = { type: '뻑먹기', msg: '💥 뻑 먹기! ' + nm(who) + '이(가) ' + m + '월 3장을 모두 가져왔어요!' };
        events.push({ t: '뻑 먹기! ' + m + '월 4장 획득', s: 'good' });
        if (stealPiFromNext(who)) events.push({ t: '상대에게서 피 1장 받기', s: 'pi' });
        addEvents(events);
        afterPlay(who);
        return true;
      }

      var sameIdx = [];
      for (var j = 0; j < st.floor.length; j++) if (st.floor[j].month === m) sameIdx.push(j);

      if (sameIdx.length === 0) {
        st.floor.push(card);
        events.push({ t: nm(who) + ': 바닥에 ' + card.label + ' 깔기', s: '' });
        var flipped = drawCard();
        if (flipped) {
          if (flipped.kind === 'bonus') { st.got[who].push(flipped); events.push({ t: '보너스 쌍피 획득! (+2 피)', s: 'good' }); }
          else if (flipped.month === m) {
            var ci = -1;
            for (var k = st.floor.length - 1; k >= 0; k--) if (st.floor[k].month === m) { ci = k; break; }
            if (ci >= 0) {
              var fc0 = st.floor.splice(ci, 1)[0];
              st.got[who].push(fc0, flipped);
              st.lastResult = { type: '쪽', msg: '🎯 쪽! ' + nm(who) + '이(가) ' + m + '월 패를 먹고 상대에게서 피 1장을 받았어요!' };
              events.push({ t: '쪽! ' + m + '월 먹기', s: 'good' });
              if (stealPiFromNext(who)) events.push({ t: '상대에게서 피 1장 받기', s: 'pi' });
            }
          } else handleFlipped(who, flipped, events);
        }
      } else if (sameIdx.length === 1) {
        var f1 = st.floor[sameIdx[0]];
        st.floor.splice(sameIdx[0], 1);
        var fl1 = drawCard();
        if (!fl1) st.got[who].push(card, f1);
        else if (fl1.kind === 'bonus') {
          st.got[who].push(card, f1, fl1);
          events.push({ t: card.label + ' + ' + f1.label + ' 먹기', s: 'good' });
          events.push({ t: '보너스 쌍피 획득! (+2 피)', s: 'good' });
        } else if (fl1.month === m) {
          st.piles.push({ month: m, cards: [card, f1, fl1] });
          st.lastResult = { type: '뻑', msg: '💀 뻑! ' + m + '월 3장이 바닥에 쌓였어요.' };
          events.push({ t: '뻑! ' + m + '월 3장이 바닥에 쌓임', s: 'bad' });
        } else {
          st.got[who].push(card, f1);
          events.push({ t: card.label + ' + ' + f1.label + ' 먹기', s: 'good' });
          handleFlipped(who, fl1, events);
        }
      } else if (sameIdx.length === 2) {
        var g1 = st.floor[sameIdx[0]], g2 = st.floor[sameIdx[1]];
        st.floor.splice(sameIdx[1], 1); st.floor.splice(sameIdx[0], 1);
        var fl2 = drawCard();
        if (!fl2) st.got[who].push(card, g1, g2);
        else if (fl2.month === m) {
          st.got[who].push(card, g1, g2, fl2);
          st.shake[who]++;
          st.lastResult = { type: '따닥', msg: '💥 따닥! ' + nm(who) + '이(가) ' + m + '월 4장을 먹고 피 1장 받았어요! (폭탄 ×2)' };
          events.push({ t: '따닥! 4장 먹기 + 폭탄', s: 'good' });
          if (stealPiFromNext(who)) events.push({ t: '상대에게서 피 1장 받기', s: 'pi' });
        } else if (fl2.kind === 'bonus') {
          st.got[who].push(card, g1, g2, fl2);
          events.push({ t: card.label + ' 3장 먹기', s: 'good' });
          events.push({ t: '보너스 쌍피 획득! (+2 피)', s: 'good' });
        } else {
          st.got[who].push(card, g1, g2);
          events.push({ t: card.label + ' 3장 먹기', s: 'good' });
          handleFlipped(who, fl2, events);
        }
      } else {
        st.floor.push(card);
        events.push({ t: nm(who) + ': 바닥에 ' + card.label + ' 깔기', s: '' });
      }
      addEvents(events);
      afterPlay(who);
      return true;
    }

    function canShake(i, month) {
      var st = eng.st;
      if (!st || st.phase !== 'play' || curSeat() !== i) return false;
      if (st.shaken[i] && st.shaken[i][month]) return false;
      if (st.piles.some(function (p) { return p.month === month; })) return false;
      if (st.floor.some(function (f) { return f.month === month; })) return false;
      var cnt = 0;
      st.hands[i].forEach(function (c) { if (c.month === month) cnt++; });
      return cnt >= 3;
    }
    function shakeableMonths(i) {
      var st = eng.st, out = [];
      if (!st || st.phase !== 'play' || curSeat() !== i) return out;
      var cnt = {};
      st.hands[i].forEach(function (c) { cnt[c.month] = (cnt[c.month] || 0) + 1; });
      Object.keys(cnt).forEach(function (m) { if (cnt[m] >= 3 && canShake(i, Number(m))) out.push(Number(m)); });
      return out;
    }
    function doShake(i, month) {
      var st = eng.st;
      if (!canShake(i, month)) return false;
      st.shake[i]++;
      st.shaken[i] = st.shaken[i] || {};
      st.shaken[i][month] = true;
      st.lastResult = { type: '흔들기', msg: '🫨 ' + nm(i) + ' ' + month + '월 흔들기! (이번 판 배수 ×2)' };
      sfx('good'); say(month + '월 흔들기!');
      changed();
      return true;
    }

    function afterPlay(who) {
      var st = eng.st;
      if (!st.lastResult && st.lastEvents && st.lastEvents.length) st.lastResult = { type: '', msg: st.lastEvents.map(function (e) { return e.t; }).join(' · ') };
      var sc = evalGostop(st.got[who]);
      if (sc.total >= st.threshold) {
        st.phase = 'decide'; st.decideSeat = who;
        st.turnNotice = '🔥 ' + nm(who) + ' ' + sc.total + '점 — 고 또는 스톱 선택 중';
        say(nm(who) + ' ' + sc.total + '점. 고 또는 스톱을 선택하세요.');
        sfx('good');
        changed();
        return;
      }
      advanceTurn();
    }
    function allHandsEmpty() {
      var st = eng.st;
      for (var i = 0; i < eng.activeOrder.length; i++) if (st.hands[eng.activeOrder[i]].length > 0) return false;
      return true;
    }
    function advanceTurn() {
      var st = eng.st;
      if (!st || st.ended) return;
      if (allHandsEmpty()) { endDraw(); return; }
      var len = eng.activeOrder.length, guard = 0;
      do { st.turnPos = (st.turnPos + 1) % len; guard++; } while (st.hands[curSeat()].length === 0 && guard < len);
      st.phase = 'play'; st.decideSeat = -1;
      st.turnNotice = '▶ ' + nm(curSeat()) + ' 차례';
      say('다음 차례, ' + nm(curSeat()) + '.');
      changed();
    }
    function decideGo(who) {
      var st = eng.st;
      if (!st || st.ended || st.phase !== 'decide' || st.decideSeat !== who) return false;
      st.goCount[who]++;
      st.lastResult = { type: '고', msg: '🔥 ' + nm(who) + ': "고!" 한 판 더 갑니다! (현재 ' + evalGostop(st.got[who]).total + '점)' };
      st.phase = 'play'; st.decideSeat = -1;
      sfx('good'); say(nm(who) + ' 고!');
      advanceTurn();
      return true;
    }
    function decideStop(who) {
      var st = eng.st;
      if (!st || st.ended || st.phase !== 'decide' || st.decideSeat !== who) return false;
      settle(who);
      return true;
    }
    function settle(winner) {
      var st = eng.st;
      if (!st || st.ended) return;
      st.ended = true; st.phase = 'settle'; st.decideSeat = -1;
      var losers = eng.activeOrder.filter(function (i) { return i !== winner; });
      var calc = settleMultiScore(
        st.got[winner],
        losers.map(function (i) { return st.got[i]; }),
        st.goCount[winner],
        totalShake(),
        losers.map(function (i) { return st.goCount[i]; })
      );
      var pts = (winner === eng.hostSeat) ? calc.finalScore * POINTS_PER_SCORE : 0;
      if (pts > 0) addPoints(pts, '고스톱 승리');
      st.settlement = {
        winner: winner, winnerName: nm(winner), draw: false, chongtong: false,
        base: calc.base, go: calc.go, score: calc.score, mult: calc.mult, finalScore: calc.finalScore,
        notes: calc.notes, pts: pts, e: calc.e,
        losers: losers.map(function (i) { return { i: i, name: nm(i), score: evalGostop(st.got[i]).total }; })
      };
      st.turnNotice = '🏆 ' + nm(winner) + ' 승리! (' + calc.finalScore + '점)';
      sfx(winner === eng.hostSeat ? 'win' : 'good');
      say(nm(winner) + ' 승리! ' + calc.finalScore + '점.');
      changed();
    }
    function endDraw() {
      var st = eng.st;
      if (!st || st.ended) return;
      st.ended = true; st.phase = 'settle';
      var rows = eng.activeOrder.map(function (i) { return nm(i) + ' ' + evalGostop(st.got[i]).total + '점'; });
      st.settlement = { draw: true, winner: null, winnerName: '', finalScore: 0, pts: 0, notes: ['아무도 스톱하지 못해 나가리(무승부)입니다.', rows.join(' · ')], base: 0, mult: 1, score: 0, go: 0, losers: [] };
      st.turnNotice = '😮 나가리 (무승부)';
      say('나가리. 무승부입니다.');
      changed();
    }

    eng.newGame = function () {
      var deck = ART.fullDeck();
      var bonus = deck.filter(function (c) { return c.kind === 'bonus'; })[0];
      var rest = shuffle(deck.filter(function (c) { return c.kind !== 'bonus'; }));
      var hands = {}, got = {}, goCount = {}, shake = {}, shaken = {};
      var pos = 0;
      for (var i = 0; i < count; i++) {
        hands[i] = rest.slice(pos, pos + eng.handSize); pos += eng.handSize;
        got[i] = []; goCount[i] = 0; shake[i] = 0; shaken[i] = {};
      }
      var floor = rest.slice(pos, pos + eng.floorSize); pos += eng.floorSize;
      var dk = rest.slice(pos);
      if (bonus) dk.splice(randInt(0, dk.length), 0, bonus);
      eng.round++;
      eng.st = {
        round: eng.round, hands: hands, got: got, goCount: goCount, shake: shake, shaken: shaken,
        floor: floor, deck: dk, piles: [], turnPos: 0, phase: 'play', decideSeat: -1, ended: false,
        settlement: null, lastResult: null, lastEvents: [],
        turnNotice: '🀄 첫 차례: ' + nm(eng.activeOrder[0]), message: ''
      };
      eng.started = true;
      var st = eng.st;
      var ct = -1;
      eng.activeOrder.forEach(function (i) { if (ct < 0 && chongtongOf(hands[i])) ct = i; });
      if (ct >= 0) {
        st.ended = true; st.phase = 'settle';
        var pts = (ct === eng.hostSeat) ? 10 * POINTS_PER_SCORE : 0;
        if (pts) addPoints(pts, '고스톱 총통');
        st.settlement = { chongtong: true, winner: ct, winnerName: nm(ct), finalScore: 10, pts: pts, notes: ['총통! ' + nm(ct) + '이(가) 같은 달 4장을 받았습니다 (10점)'], base: 10, mult: 1, score: 10, draw: false, go: 0, losers: [] };
        say(nm(ct) + ' 총통으로 이겼습니다.');
      } else {
        say('고스톱 온라인 ' + count + '인 경기를 시작합니다. ' + nm(eng.activeOrder[0]) + ' 차례입니다.');
      }
      changed();
      return st;
    };

    function cardIds(arr) { return (arr || []).map(function (c) { return c.id; }); }

    eng.publicState = function () {
      var st = eng.st;
      if (!st) return null;
      var got = {}, scores = {}, counts = {}, goCount = {}, shake = {}, handCounts = {};
      for (var i = 0; i < count; i++) {
        got[i] = cardIds(st.got[i]);
        var sc = evalGostop(st.got[i]);
        scores[i] = sc.total;
        counts[i] = { gwang: sc.gwangCount, yeol: sc.yeolCount, ddi: sc.ddiCount, pi: sc.piValue };
        goCount[i] = st.goCount[i] || 0;
        shake[i] = st.shake[i] || 0;
        handCounts[i] = st.hands[i] ? st.hands[i].length : 0;
      }
      return {
        t: 'state', mode: eng.mode, count: count, round: eng.round, threshold: eng.threshold, started: eng.started,
        floor: cardIds(st.floor),
        piles: st.piles.map(function (p) { return { month: p.month, cards: cardIds(p.cards) }; }),
        deckCount: st.deck.length,
        got: got, scores: scores, counts: counts, goCount: goCount, shake: shake, handCounts: handCounts,
        turnSeat: st.ended ? -1 : curSeat(), phase: st.phase, decideSeat: st.decideSeat, ended: st.ended,
        lastResult: st.lastResult, turnNotice: st.turnNotice, settlement: st.settlement,
        shakeTotal: totalShake()
      };
    };
    eng.stateForSeat = function (seat) {
      var s = eng.publicState();
      if (!s) return null;
      var st = eng.st;
      s.mySeat = seat;
      s.myHand = (seat >= 0 && st.hands[seat]) ? cardIds(st.hands[seat]) : [];
      s.myShakeable = (seat >= 0 && !st.ended && st.phase === 'play' && curSeat() === seat) ? shakeableMonths(seat) : [];
      s.myDecide = !st.ended && st.phase === 'decide' && st.decideSeat === seat;
      return s;
    };

    eng.playCard = playCard;
    eng.doShake = doShake;
    eng.decideGo = decideGo;
    eng.decideStop = decideStop;
    eng.curSeat = curSeat;
    return eng;
  }

  /* ============================================================
     공용 버튼/배지 도우미
     ============================================================ */
  function connInfo(state, transport) {
    if (state === 'connected' && transport === 'local') return { cls: 'local', text: '같은 기기 연결', emoji: '🟢' };
    return { cls: state, text: NET.statusText(state), emoji: NET.statusEmoji(state) };
  }

  function cleanupBinder(body, session, fn) {
    var done = false;
    function run() {
      if (done) return; done = true;
      try { fn(); } catch (e) {}
    }
    var iv = setInterval(function () {
      if (!session || session.alive === false || !document.body.contains(body)) { clearInterval(iv); run(); }
    }, 700);
    if (session && typeof session.on === 'function') session.on(window, 'pagehide', run);
    return run;
  }

  /* ============================================================
     2) 호스트 세션 — QR 모드(테이블) · 온라인 대전(호스트)
     ============================================================ */
  function startHostSession(opts) {
    var mode = opts.mode;                 /* 'qr' | 'online' */
    var count = opts.count;
    var body = opts.body, ui = opts.ui, session = opts.session;
    var hostSeat = mode === 'online' ? 0 : -1;
    var eng = createEngine(mode, count, hostSeat, ui);

    var room = NET.genRoomCode();
    var host = null;
    var seatClient = [null, null, null, null];
    var seatOnline = [false, false, false, false];
    var seatVoice = [false, false, false, false];
    var ridSeat = {};
    var hostVoice = false;
    var chat = null;
    var closed = false;
    var autoStartTimer = null;
    var hostState = 'waiting';
    var hostTransport = 'webrtc';
    var qrUrl = NET.controllerUrl(room);
    var roomRetries = 0;
    var stageEl = null, chatWrap = null;

    /* DOM: 무대(매번 다시 그림) + 대화 패널(고정) */
    body.innerHTML = '';
    stageEl = document.createElement('div');
    stageEl.className = 'onl-stage';
    chatWrap = document.createElement('div');
    chatWrap.className = 'gc-fixed ' + (mode === 'qr' ? 'gc-fixed-qr' : 'gc-fixed-online');
    body.appendChild(stageEl);
    body.appendChild(chatWrap);

    function nmSeat(i) { return nm(i); }

    function seatInfo() {
      var arr = [];
      for (var i = 0; i < count; i++) {
        var connected = (mode === 'online' && i === 0) ? true : !!seatOnline[i];
        arr.push({ i: i, name: nm(i), connected: connected, voice: !!seatVoice[i], isHost: (mode === 'online' && i === 0) });
      }
      return arr;
    }
    function decor(s) {
      if (!s) return s;
      s.seats = seatInfo();
      s.room = room;
      s.hostSeat = hostSeat;
      return s;
    }
    function connectedCount() {
      var n = 0;
      for (var i = 0; i < count; i++) {
        if (mode === 'online' && i === 0) { n++; continue; }
        if (seatOnline[i]) n++;
      }
      return n;
    }
    function firstFreeSeat() {
      for (var i = 0; i < count; i++) {
        if (mode === 'online' && i === 0) continue;
        if (!seatClient[i]) return i;
      }
      return -1;
    }
    function announce(text) {
      if (ui && ui.say) ui.say(text);
    }
    function rosterList() {
      var list = [];
      list.push({ seat: hostSeat, name: mode === 'qr' ? '테이블' : nm(0), peerId: host ? host.hostPeerId : '', voice: hostVoice, isHost: true });
      for (var s = 0; s < count; s++) {
        if (mode === 'online' && s === 0) continue;
        var c = seatClient[s];
        if (c && host && host.clients[c.id]) list.push({ seat: s, name: nm(s), peerId: c.peerId || '', voice: !!c.voice, isHost: false });
      }
      return list;
    }
    function broadcastRoster() {
      if (closed || !host) return;
      var l = rosterList();
      host.broadcast({ t: 'roster', list: l });
      if (VOICE) VOICE.setRoster(l);
    }

    /* ----- 네트워크 이벤트 ----- */
    function onJoin(client, rejoin, info) {
      if (closed) return;
      var seat = client.seat;
      var valid = seat >= 0 && seat < count && !(mode === 'online' && seat === 0) && (!seatClient[seat] || seatClient[seat] === client);
      if (!valid) {
        var want = ridSeat[client.rid];
        if (want != null && want >= 0 && want < count && !(mode === 'online' && want === 0) && (!seatClient[want] || seatClient[want] === client)) seat = want;
        else seat = firstFreeSeat();
      }
      if (seat < 0) { host.send(client.id, { t: 'rejected', reason: 'full' }); host.drop(client.id, 'full'); return; }
      client.seat = seat;
      seatClient[seat] = client;
      ridSeat[client.rid] = seat;
      seatOnline[seat] = true;
      client.voice = !!seatVoice[seat];

      var w = { t: 'welcome', seat: seat, count: count, mode: mode, started: eng.started, names: SEAT_NAMES.slice(0, count), hostSeat: hostSeat, room: room, seats: seatInfo() };
      if (eng.started && eng.st) w.state = decor(eng.stateForSeat(seat));
      host.send(client.id, w);

      if (!rejoin) {
        if (mode === 'qr') announce(nm(seat) + '님이 접속했습니다.');
        render();
      }
      broadcastRoster();
      syncAll();
      broadcastLobby();
      render();
      maybeAutoStart();
    }

    function broadcastLobby() {
      if (closed || !host || eng.started) return;
      host.broadcast({ t: 'lobby', seats: seatInfo(), count: count, room: room });
    }

    function onLeave(client, reason) {
      var seat = client.seat;
      if (seat >= 0 && seatClient[seat] === client) {
        seatClient[seat] = null;
        seatOnline[seat] = false;
        seatVoice[seat] = false;
      }
      if (autoStartTimer) { clearTimeout(autoStartTimer); autoStartTimer = null; }
      broadcastRoster();
      syncAll();
      broadcastLobby();
      render();
    }

    function tryChangeSeat(client, want) {
      if (eng.started) return;
      want = Number(want);
      if (!(want >= 0 && want < count)) return;
      if (mode === 'online' && want === 0) return;
      if (seatClient[want] && seatClient[want] !== client) { host.send(client.id, { t: 'seat-denied', seat: want }); return; }
      if (seatClient[client.seat] === client) seatClient[client.seat] = null;
      client.seat = want;
      seatClient[want] = client;
      ridSeat[client.rid] = want;
      host.send(client.id, { t: 'welcome', seat: want, count: count, mode: mode, started: eng.started, names: SEAT_NAMES.slice(0, count), hostSeat: hostSeat, room: room, seats: seatInfo() });
      broadcastRoster();
      broadcastLobby();
      render();
    }

    function broadcastChat(seat, text, kind) {
      text = String(text == null ? '' : text).trim().slice(0, 120);
      if (!text) return;
      var msg = { t: 'chat', seat: seat, who: seat >= 0 ? nm(seat) : '테이블', text: text, kind: kind || 'text' };
      host.broadcast(msg);
      if (chat) chat.receive({ who: msg.who, text: msg.text, kind: msg.kind });
    }

    /* 테이블에서 직접 보내는 말 — 상대에게만 전송 (내 화면 로그는 채팅 패널이 이미 추가) */
    function sendOwnChat(text, kind) {
      text = String(text == null ? '' : text).trim().slice(0, 120);
      if (!text) return;
      var msg = { t: 'chat', seat: hostSeat, who: hostSeat >= 0 ? nm(hostSeat) : '테이블', text: text, kind: kind || 'text' };
      host.broadcast(msg);
    }

    function onMessage(client, msg) {
      if (closed || !msg) return;
      var seat = client.seat;
      if (msg.t === 'chat') { broadcastChat(seat, msg.text, msg.kind); return; }
      if (msg.t === 'voice') {
        client.voice = !!msg.on;
        if (seat >= 0) seatVoice[seat] = client.voice;
        broadcastRoster();
        return;
      }
      if (msg.t === 'seat') { tryChangeSeat(client, msg.seat); return; }
      if (!eng.started || !eng.st) return;
      if (msg.t === 'play') { if (seat >= 0) eng.playCard(seat, Number(msg.idx)); return; }
      if (msg.t === 'shake') { if (seat >= 0) eng.doShake(seat, Number(msg.month)); return; }
      if (msg.t === 'go') { if (seat >= 0) eng.decideGo(seat); return; }
      if (msg.t === 'stop') { if (seat >= 0) eng.decideStop(seat); return; }
    }

    function syncAll() {
      if (closed || !host || !eng.started) return;
      for (var s = 0; s < count; s++) {
        var c = seatClient[s];
        if (c && host.clients[c.id]) host.send(c.id, decor(eng.stateForSeat(s)));
      }
    }

    eng.onChange = function () { syncAll(); render(); };

    function maybeAutoStart() {
      if (closed || eng.started || autoStartTimer) return;
      if (connectedCount() >= count) {
        autoStartTimer = setTimeout(function () {
          autoStartTimer = null;
          if (closed || eng.started) return;
          if (connectedCount() >= count) startGame();
        }, 1200);
      }
    }
    function startGame() {
      if (closed || eng.started) return;
      if (connectedCount() < count) return;
      eng.newGame();
    }
    function newRound() {
      if (closed) return;
      eng.newGame();
    }

    /* ----- 호스트 생성 (방 코드 충돌 시 새 코드로 재시도) ----- */
    function createHost() {
      if (closed) return;
      if (host) { try { host.close(); } catch (e) {} host = null; }
      qrUrl = NET.controllerUrl(room);
      host = NET.createHost({ room: room, maxClients: count });
      host.onJoin = onJoin;
      host.onLeave = onLeave;
      host.onMessage = onMessage;
      host.onError = function (err) {
        if (closed) return;
        if (err === 'unavailable-id' && roomRetries < 4) {
          roomRetries++;
          room = NET.genRoomCode();
          setTimeout(createHost, 300);
          return;
        }
      };
      host.onStatus = function (st) {
        hostState = st.state;
        updateConnChip();
      };
      if (VOICE) VOICE.init({ peer: host.peer, myPeerId: host.hostPeerId, myKey: 'host', roster: rosterList(), onStatus: function (info) { if (chat) chat.setVoice(info.text, info.enabled, false); } });
    }

    /* ----- 대화 패널 ----- */
    chat = CHAT.mount(chatWrap, {
      title: mode === 'qr' ? '💬 테이블 대화' : '💬 대화',
      collapsed: true,
      onSend: function (text, kind) {
        sendOwnChat(text, kind);
      },
      onVoiceClick: function () { toggleHostVoice(); }
    });
    function toggleHostVoice() {
      if (!VOICE) return;
      if (VOICE.isEnabled()) { VOICE.disable(); hostVoice = false; broadcastRoster(); chat.setVoice(VOICE.info().text, false, false); return; }
      VOICE.enable().then(function (r) {
        if (r.ok) { hostVoice = true; broadcastRoster(); }
        else { hostVoice = false; chat.setVoice(r.text || '마이크를 켤 수 없어요', false, false); setTimeout(function () { var i = VOICE.info(); chat.setVoice(i.text, i.enabled, false); }, 4000); }
      });
    }

    var cleanup = cleanupBinder(body, session, function () {
      if (closed) return;
      closed = true;
      if (autoStartTimer) clearTimeout(autoStartTimer);
      try { if (VOICE) VOICE.reset(); } catch (e) {}
      try { if (chat) chat.destroy(); } catch (e) {}
      try { if (host) host.close(); } catch (e) {}
      if (stageEl && stageEl.parentNode) stageEl.parentNode.removeChild(stageEl);
      if (chatWrap && chatWrap.parentNode) chatWrap.parentNode.removeChild(chatWrap);
    });
    if (session && typeof session.on === 'function') session.on(window, 'beforeunload', cleanup);

    /* ----- 클릭 처리 ----- */
    stageEl.addEventListener('click', function (ev) {
      var el = ev.target.closest ? ev.target.closest('[data-onl-act]') : null;
      if (!el) return;
      var act = el.getAttribute('data-onl-act');
      if (act === 'start') { ui.sfx('pop'); startGame(); return; }
      if (act === 'newround') { ui.sfx('pop'); newRound(); return; }
      if (act === 'setup') {
        ui.sfx('tap');
        cleanup();
        if (window.SPECIAL_GOSTOP && window.SPECIAL_GOSTOP.start) window.SPECIAL_GOSTOP.start(body, ui, session);
        return;
      }
      if (act === 'leave') {
        ui.sfx('tap');
        cleanup();
        if (window.SPECIAL_GOSTOP_ONLINE) window.SPECIAL_GOSTOP_ONLINE.startOnlineLobby(body, ui, session);
        return;
      }
      if (act === 'card') {
        if (mode !== 'online') return;
        var idx = Number(el.getAttribute('data-idx'));
        if (!eng.st || eng.st.ended || eng.st.phase !== 'play' || eng.curSeat() !== 0) return;
        ui.sfx('tap');
        eng.playCard(0, idx);
        return;
      }
      if (act === 'shake') {
        if (mode !== 'online') return;
        ui.sfx('tap');
        eng.doShake(0, Number(el.getAttribute('data-month')));
        return;
      }
      if (act === 'go') { if (mode !== 'online') return; ui.sfx('tap'); eng.decideGo(0); return; }
      if (act === 'stop') { if (mode !== 'online') return; ui.sfx('tap'); eng.decideStop(0); return; }
      if (act === 'copyurl') {
        try { if (navigator.clipboard) navigator.clipboard.writeText(qrUrl); if (ui.toast) ui.toast('컨트롤러 주소를 복사했어요'); } catch (e) {}
        return;
      }
    });

    function updateConnChip() {
      var el = stageEl.querySelector('.onl-conn');
      if (!el) return;
      var ci = connInfo(hostState, 'webrtc');
      el.className = 'onl-conn st-' + ci.cls;
      el.innerHTML = ci.emoji + ' ' + esc(ci.text) + (mode === 'qr' ? (hostState === 'waiting' ? ' · 방 열림' : '') : '');
    }

    function render() {
      if (closed) return;
      var html;
      if (mode === 'qr') html = qrHostHtml();
      else html = onlineHostHtml();
      stageEl.innerHTML = html;
      if (mode === 'qr') drawQr();
      updateConnChip();
    }

    function drawQr() {
      var box = stageEl.querySelector('#qrBox');
      if (!box || typeof window.QRCode !== 'function') return;
      try {
        box.innerHTML = '';
        new window.QRCode(box, { text: qrUrl, width: 240, height: 240, colorDark: '#0f172a', colorLight: '#ffffff', correctLevel: window.QRCode.CorrectLevel.M });
      } catch (e) { box.textContent = qrUrl; }
    }

    /* ----- QR 테이블 화면 ----- */
    function qrHostHtml() {
      var s = eng.started && eng.st ? decor(eng.stateForSeat(-1)) : null;
      var connected = connectedCount();
      var html = '<div class="onl-wrap onl-qr">';
      html += '<div class="onl-topbar">' +
        '<div class="onl-tb-left"><span class="onl-logo">📱 폰으로 내 패 보기 <small>QR 패 컨트롤러 · ' + count + '인</small></span></div>' +
        '<div class="onl-tb-right">' +
          '<span class="onl-room">방 코드 <b>' + esc(room) + '</b></span>' +
          '<span class="onl-conn st-waiting">🟡 연결 중…</span>' +
          '<button class="onl-btn ghost" data-onl-act="setup">⚙ 인원 다시 선택</button>' +
        '</div></div>';
      html += '<div class="qr-grid">';

      /* 왼쪽: QR 카드 */
      html += '<aside class="qr-card">' +
        '<div class="qr-card-title">📷 폰 카메라로 QR을 찍어 주세요</div>' +
        '<div id="qrBox" class="qr-box"></div>' +
        '<div class="qr-code-line">방 코드 <b>' + esc(room) + '</b></div>' +
        '<div class="qr-url-line" title="' + esc(qrUrl) + '">' + esc(qrUrl.replace(/^https?:\/\//, '')) + '</div>' +
        '<div class="qr-tip">QR을 찍으면 폰에 <b>내 패만 보이는 컨트롤러</b>가 열립니다.<br>또는 폰에서 위 주소를 열고 방 코드를 입력하세요.</div>' +
        '<div class="qr-count">접속 <b>' + connected + '</b> / ' + count + '명</div>' +
      '</aside>';

      /* 가운데: 공용 바닥 + 턴 + 시작 버튼 */
      html += '<main class="qr-center">';
      if (!s) {
        html += '<div class="onl-lobby">' +
          '<div class="onl-lobby-title">📱 폰으로 접속해 주세요</div>' +
          '<div class="onl-lobby-desc">각자 폰으로 QR을 찍으면 <b>' + count + '개 좌석</b>이 채워지고<br>모두 접속하면 자동으로 게임이 시작됩니다.</div>' +
          '<div class="onl-lobby-count"><b>' + connected + '</b> / ' + count + '명 접속</div>' +
          '<div class="onl-lobby-seats">' + seatChipsHtml() + '</div>' +
          '<button class="onl-big-btn start" data-onl-act="start"' + (connected >= count ? '' : ' disabled') + '>▶ 지금 시작</button>' +
          '</div>';
      } else {
        html += centerBlockHtml(s, { big: true, hideHint: true });
        if (s.ended) {
          html += '<div class="qr-after-end">' +
            '<button class="onl-big-btn start" data-onl-act="newround">🔄 같은 인원으로 한 판 더</button>' +
            '<button class="onl-big-btn ghost" data-onl-act="setup">⚙ 인원 다시 선택</button>' +
            '</div>';
        }
      }
      html += '</main>';

      /* 오른쪽: 좌석 접속 상태 + 점수/먹은패 (손패는 숨김 — 0장) */
      html += '<aside class="qr-seats">';
      for (var i = 0; i < count; i++) {
        var online = !!seatOnline[i];
        var isTurn = s && !s.ended && s.phase === 'play' && s.turnSeat === i;
        var isDecide = s && !s.ended && s.phase === 'decide' && s.decideSeat === i;
        html += '<div class="qr-seat ' + (online ? 'on' : 'off') + ((isTurn || isDecide) ? ' is-turn' : '') + '" data-qr-seat="' + i + '" style="--sc:' + SEAT_COLORS[i] + '">' +
          '<div class="qr-seat-head"><span class="qr-seat-name">🙋 ' + nm(i) + '</span>' +
            '<span class="qr-seat-status">' + (online ? (seatVoice[i] ? '🟢 접속됨 · 🎤' : '🟢 접속됨') : '⚪ 대기중') + '</span></div>';
        if (s) {
          html += '<div class="qr-seat-score">' + (s.scores[i] >= s.threshold ? '🔥 ' : '') + s.scores[i] + '점' + (s.goCount[i] ? ' · 고 ' + s.goCount[i] : '') +
            ((isTurn || isDecide) ? ' <span class="qr-turn-chip">' + (isDecide ? '고/스톱 선택' : '▶ 차례') + '</span>' : '') + '</div>' +
            '<div class="qr-seat-meta">광 ' + s.counts[i].gwang + ' · 열끗 ' + s.counts[i].yeol + ' · 띠 ' + s.counts[i].ddi + ' · 피 ' + s.counts[i].pi + '장</div>' +
            '<div class="qr-seat-got">' + miniGotHtml(s.got[i]) + '</div>';
        }
        html += '<div class="qr-seat-lock">🔒 손패 ' + (s ? s.handCounts[i] : 0) + '장 · 폰에서 확인</div>' +
        '</div>';
      }
      html += '</aside>';
      html += '</div>';

      /* 결정/결산 안내 배너 (테이블은 조작하지 않고 상태만 크게 표시) */
      if (s && !s.ended && s.phase === 'decide' && s.decideSeat >= 0) {
        var ds = s.decideSeat;
        html += '<div class="onl-modal"><div class="onl-modal-card compact">' +
          '<div class="onl-modal-title">🔥 ' + nm(ds) + ' ' + s.scores[ds] + '점 — 폰에서 고/스톱을 고르는 중</div>' +
          '<div class="onl-modal-sub">' + nm(ds) + '의 폰 화면에 큰 고/스톱 버튼이 떠 있습니다.</div>' +
          '</div></div>';
      }
      if (s && s.ended && s.settlement) html += settleModalHtml(s, { allowNewRound: true, isHost: true });
      html += '</div>';
      return html;
    }

    function seatChipsHtml() {
      var h = '';
      for (var i = 0; i < count; i++) {
        h += '<span class="onl-seat-chip ' + (seatOnline[i] ? 'on' : 'off') + '">' + nm(i) + ' ' + (seatOnline[i] ? '🟢 접속됨' : '⚪ 대기중') + '</span>';
      }
      return h;
    }

    /* ----- 온라인 대전 호스트 화면 (테이블 뷰 = 게스트와 동일, 호스트 권한 버튼 추가) ----- */
    function onlineHostHtml() {
      var s = eng.started && eng.st ? decor(eng.stateForSeat(0)) : null;
      return onlineViewHtml(s, {
        role: 'host', mySeat: 0, room: room, count: count, hostSeat: 0,
        started: eng.started, connected: connectedCount(),
        connText: NET.statusText(hostState), connCls: hostState, connEmoji: NET.statusEmoji(hostState),
        seats: seatInfo(), lobbySeats: seatInfo()
      });
    }

    /* 시작 */
    createHost();
    render();

    return { eng: eng, host: host, cleanup: cleanup, startGame: startGame, newRound: newRound };
  }

  /* ============================================================
     공용 뷰 조각 — 바닥/턴/결산 모달
     ============================================================ */
  function centerBlockHtml(s, opts) {
    opts = opts || {};
    var html = '';
    html += '<div class="onl-floor-head">🀄 바닥 <span class="onl-chip">🂠 덱 ' + s.deckCount + '장</span>' +
      (s.shakeTotal ? '<span class="onl-chip gold">✖ 배수 ' + Math.pow(2, s.shakeTotal) + '</span>' : '') + '</div>';
    html += '<div class="onl-floor' + (opts.big ? ' big' : '') + '">';
    s.piles.forEach(function (p) {
      html += '<div class="onl-pile">' + p.cards.map(function (id) { return cardDiv(id, 'pile'); }).join('') + '<span class="onl-pile-badge">뻑 ' + p.month + '월 ×3</span></div>';
    });
    s.floor.forEach(function (id) { html += cardDiv(id, 'floor'); });
    if (!s.floor.length && !s.piles.length) html += '<span class="onl-none">바닥이 비어 있어요</span>';
    html += '</div>';

    var bannerCls = 'onl-banner', bannerTxt = s.turnNotice || '';
    if (s.started && !s.ended) {
      if (s.phase === 'decide' && s.decideSeat >= 0) {
        bannerTxt = '🔥 ' + nm(s.decideSeat) + ' ' + s.scores[s.decideSeat] + '점 — 고 또는 스톱 선택 중';
        bannerCls += ' decide';
      } else if (s.mySeat != null && s.turnSeat === s.mySeat && s.phase === 'play') {
        bannerTxt = '🟢 내 차례! 손패에서 낼 패를 눌러 주세요';
        bannerCls += ' mine';
      } else if (s.turnSeat >= 0) {
        bannerTxt = '⏳ ' + nm(s.turnSeat) + ' 차례';
      }
    }
    if (s.ended) bannerCls += ' done';
    html += '<div class="onl-banner ' + bannerCls + '" data-turn-notice="1">' + esc(bannerTxt) + '</div>';
    if (s.lastResult && s.lastResult.msg) html += '<div class="onl-msg" data-msg="1">' + s.lastResult.msg + '</div>';
    return html;
  }

  function settleModalHtml(s, opts) {
    opts = opts || {};
    var st = s.settlement;
    if (!st) return '';
    var title, sub, big = '';
    if (st.draw) { title = '😮 나가리 (무승부)'; sub = '덱이 모두 떨어져 아무도 스톱하지 못했어요.'; }
    else if (st.chongtong) {
      title = '🀄 총통! ' + esc(st.winnerName) + ' 같은 달 4장!';
      sub = '같은 달 4장을 손에 받으면 바로 승리합니다. (10점)';
      big = st.winner === s.hostSeat && s.hostSeat >= 0 ? '+' + fmt(st.pts) + ' P 적립' : '총통 승리!';
    } else {
      title = '🏆 ' + esc(st.winnerName) + ' 승리! (' + st.finalScore + '점)';
      sub = st.winner === s.mySeat ? '스톱! 내가 이겼습니다. 축하합니다!' : esc(st.winnerName) + '이(가) 먼저 스톱했어요. 다음 판도 화이팅!';
      big = (st.winner === s.hostSeat && s.hostSeat >= 0) ? '+' + fmt(st.pts) + ' P 적립' : '승리 점수 ' + st.finalScore + '점';
    }
    var html = '<div class="onl-modal"><div class="onl-modal-card settle">' +
      '<div class="onl-modal-title">' + title + '</div>' +
      '<div class="onl-modal-sub">' + sub + '</div>' +
      '<div class="onl-notes">' + (st.notes || []).map(function (n) { return '<span class="onl-note-chip">' + esc(n) + '</span>'; }).join('') + '</div>';
    if (!st.draw && !st.chongtong) {
      html += '<div class="onl-calc-line">기본 ' + st.base + '점' + (st.go ? ' + ' + st.go + '고 ' + st.go + '점' : '') + ' = ' + st.score + '점 × 배수 ' + st.mult + ' = <b>' + st.finalScore + '점</b></div>';
      if (st.losers && st.losers.length) html += '<div class="onl-modal-sub">다른 좌석: ' + st.losers.map(function (l) { return esc(l.name) + ' ' + l.score + '점'; }).join(' · ') + '</div>';
    }
    html += '<div class="onl-big-pts">' + big + '</div>';
    html += '<div class="onl-modal-btns">';
    if (opts.allowNewRound) html += '<button class="onl-mbtn newround" data-onl-act="newround">🔄 한 판 더</button>';
    else html += '<div class="onl-wait-next">호스트가 새 판을 시작하면 자동으로 이어집니다</div>';
    html += '</div></div></div>';
    return html;
  }

  /* ============================================================
     3) 온라인 대전 공용 테이블 뷰 (호스트 · 게스트)
     ============================================================ */
  function onlineViewHtml(s, ctx) {
    var role = ctx.role, mySeat = ctx.mySeat, room = ctx.room;
    var seats = (s && s.seats) || ctx.seats || [];
    var isLobby = !s || !s.started;
    var html = '<div class="onl-wrap onl-online role-' + role + '">';

    html += '<div class="onl-topbar">' +
      '<div class="onl-tb-left"><span class="onl-logo">🌐 온라인 대전 <small>' + ctx.count + '인</small></span>' +
      '<span class="onl-badge ' + role + '">' + (role === 'host' ? '🏠 호스트' : '👤 게스트') + '</span>' +
      '<span class="onl-room">방 코드 <b>' + esc(room) + '</b></span></div>' +
      '<div class="onl-tb-right">' +
        '<span class="onl-conn st-' + esc(ctx.connCls || 'connected') + '" id="onlConnChip">' + (ctx.connEmoji || '🟢') + ' ' + esc(ctx.connText || '연결됨') + '</span>' +
        '<span class="onl-meseat">내 자리 <b>' + nm(mySeat) + '</b></span>' +
        '<button class="onl-btn ghost" data-onl-act="leave">나가기</button>' +
      '</div></div>';

    if (isLobby) {
      html += '<div class="onl-lobby">' +
        '<div class="onl-lobby-title">' + (role === 'host' ? '🔑 게스트를 기다리는 중…' : '⏳ 호스트가 게임을 시작하기를 기다리는 중…') + '</div>' +
        '<div class="onl-lobby-room">방 코드 <b>' + esc(room) + '</b></div>' +
        '<div class="onl-lobby-desc">' + (role === 'host'
          ? '게스트는 <b>🌐 온라인 대전 → 방 번호로 참가</b>에서 위 방 코드를 입력하면 됩니다.<br>모두 접속하면 자동으로 시작합니다.'
          : '내 자리: <b>' + nm(mySeat) + '</b> · 테이블이 시작하면 내 손패가 여기에 나타납니다.') + '</div>' +
        '<div class="onl-lobby-seats">' + seats.map(function (st) {
          return '<span class="onl-seat-chip ' + (st.connected ? 'on' : 'off') + '">' + esc(st.name) + ' ' + (st.connected ? '🟢 접속됨' : '⚪ 대기중') + '</span>';
        }).join('') + '</div>' +
        '<div class="onl-lobby-count">접속 <b>' + (ctx.connected != null ? ctx.connected : seats.filter(function (x) { return x.connected; }).length) + '</b> / ' + ctx.count + '명</div>' +
        (role === 'host'
          ? '<button class="onl-big-btn start" data-onl-act="start"' + (seats.every(function (x) { return x.connected; }) ? '' : ' disabled') + '>▶ 게임 시작</button>'
          : '<div class="onl-lobby-wait">📱 같은 방 코드를 입력한 다른 테이블도 함께 참여합니다</div>') +
        '</div>';
      html += '</div>';
      return html;
    }

    /* 좌석 스트립 */
    html += '<div class="onl-seats">';
    seats.forEach(function (st) {
      var i = st.i;
      var isTurn = !s.ended && s.phase === 'play' && s.turnSeat === i;
      var isDecide = !s.ended && s.phase === 'decide' && s.decideSeat === i;
      var cls = 'onl-seat' + ((isTurn || isDecide) ? ' is-turn' : '') + (i === mySeat ? ' is-me' : '') + (!st.connected ? ' offline' : '');
      html += '<div class="' + cls + '" data-seat="' + i + '" style="--sc:' + SEAT_COLORS[i] + '">' +
        '<div class="onl-seat-top"><span class="onl-seat-name">' + (st.isHost ? '🏠 ' : '🙋 ') + esc(st.name) + '</span>' +
          (i === mySeat ? '<span class="onl-tag me">나</span>' : '') +
          (st.voice ? '<span class="onl-tag voice">🎤</span>' : '') +
          (!st.connected ? '<span class="onl-tag off">연결 끊김</span>' : '') + '</div>' +
        '<div class="onl-seat-score">' + (s.scores[i] >= s.threshold ? '🔥 ' : '') + s.scores[i] + '점' + (s.goCount[i] ? ' <small>고 ' + s.goCount[i] + '</small>' : '') +
          ((isTurn || isDecide) ? ' <span class="onl-turn-chip">' + (isDecide ? '고/스톱' : '▶ 차례') + '</span>' : '') + '</div>' +
        '<div class="onl-seat-meta">광 ' + s.counts[i].gwang + ' · 열끗 ' + s.counts[i].yeol + ' · 띠 ' + s.counts[i].ddi + ' · 피 ' + s.counts[i].pi + '장 · 🂠 ' + s.handCounts[i] + '장</div>' +
        '<div class="onl-seat-got">' + miniGotHtml(s.got[i]) + '</div>' +
        '</div>';
    });
    html += '</div>';

    /* 가운데: 바닥 + 턴 */
    html += '<div class="onl-center">' + centerBlockHtml(s) + '</div>';

    /* 내 손패 */
    var myTurn = !s.ended && s.phase === 'play' && s.turnSeat === mySeat;
    html += '<div class="onl-me' + (myTurn ? ' my-turn' : '') + '">' +
      '<div class="onl-me-head">' +
        '<span class="onl-me-title">🙋 내 손패 <b>' + (s.myHand ? s.myHand.length : 0) + '장</b></span>' +
        '<span class="onl-my-score">내 점수 <b>' + s.scores[mySeat] + '점</b></span>' +
        '<span class="onl-me-meta">광 ' + baz(s.counts[mySeat].gwang) + ' · 열끗 ' + s.counts[mySeat].yeol + ' · 띠 ' + s.counts[mySeat].ddi + ' · 피 ' + s.counts[mySeat].pi + '장</span>' +
      '</div>' +
      (myTurn && s.myShakeable && s.myShakeable.length
        ? '<div class="onl-shake-row">' + s.myShakeable.map(function (m) { return '<button class="onl-shake-btn" data-onl-act="shake" data-month="' + m + '">🫨 ' + m + '월 흔들기 (×2)</button>'; }).join('') + '</div>'
        : '') +
      '<div class="onl-hand' + (myTurn ? ' active' : '') + '">' +
        ((s.myHand || []).length === 0 ? '<span class="onl-none">손에 든 패가 없어요</span>'
          : s.myHand.map(function (id, k) {
              return '<div class="hw-card hand onl-hcard' + (myTurn ? ' playable' : '') + '"' + (myTurn ? ' data-onl-act="card" data-idx="' + k + '"' : '') + ' data-card="' + id + '">' + ART.svg(id) + '</div>';
            }).join('')) +
      '</div>' +
      '</div>';

    /* 고/스톱 모달 */
    if (!s.ended && s.phase === 'decide' && s.decideSeat === mySeat) {
      html += '<div class="onl-modal"><div class="onl-modal-card">' +
        '<div class="onl-modal-title">🎉 내 차례! ' + s.scores[mySeat] + '점 — 고 또는 스톱</div>' +
        '<div class="onl-modal-chips">' + scoreChipsHtml(s, mySeat) + '</div>' +
        '<div class="onl-modal-sub">스톱하면 이 점수로 이깁니다. 고를 부르면 한 판 더 이어집니다.</div>' +
        '<div class="onl-modal-btns">' +
          '<button class="onl-mbtn stop" data-onl-act="stop">🛑 스톱<small>이기기</small></button>' +
          '<button class="onl-mbtn go" data-onl-act="go">🔥 고<small>계속하기</small></button>' +
        '</div></div></div>';
    } else if (!s.ended && s.phase === 'decide' && s.decideSeat >= 0) {
      var ds = s.decideSeat;
      html += '<div class="onl-modal"><div class="onl-modal-card compact">' +
        '<div class="onl-modal-title">🔥 ' + nm(ds) + ' ' + s.scores[ds] + '점 — 고/스톱 선택 중</div>' +
        '<div class="onl-modal-sub">' + nm(ds) + '이(가) 고 또는 스톱을 고르면 이어집니다.</div></div></div>';
    }

    /* 결산 모달 */
    if (s.ended && s.settlement) html += settleModalHtml(s, { allowNewRound: role === 'host', isHost: role === 'host' });

    html += '</div>';
    return html;
  }
  function baz(n) { return n || 0; }
  function scoreChipsHtml(s, seat) { return ''; }

  /* ============================================================
     4) 진입 메뉴 — QR 인원 선택 · 온라인 로비 · 게스트 참가
     ============================================================ */
  function onlineMenuShell(title, desc, inner) {
    return '<div class="gostop-wrap setup-wrap onl-menu-wrap">' +
      '<div class="gt-setup-card onl-menu-card">' +
      '<div class="gt-setup-title">' + title + '</div>' +
      '<div class="gt-setup-desc">' + desc + '</div>' + inner +
      '<button class="onl-big-btn ghost" data-onl-act="back">← 고스톱 메뉴로</button>' +
      '</div></div>';
  }

  window.SPECIAL_GOSTOP_ONLINE = {
    /* 📱 QR 패 컨트롤러 — 2~4인 선택 */
    startQrChoose: function (body, ui, session) {
      var html = onlineMenuShell('📱 폰으로 내 패 보기 — QR 패 컨트롤러',
        '테이블 화면에 <b>방 코드 · QR</b>이 뜨고, 각자 폰으로 QR을 찍으면 <b>내 손패만 크게</b> 보이는 컨트롤러가 열립니다.<br>패를 터치하면 테이블로 바로 전달되고, <b>고/스톱·흔들기</b>도 폰에서 고릅니다. (테이블 화면은 모든 손패를 가림)',
        '<div class="gt-setup-grid onl-count-grid">' +
        '<button class="gt-mode-btn m2" data-onl-count="2"><span class="gt-mode-emoji">👥</span><span class="gt-mode-name">2인 · 2대의 폰</span><span class="gt-mode-sub">10장씩 · 바닥 8장 · 7점부터 고/스톱</span></button>' +
        '<button class="gt-mode-btn m3" data-onl-count="3"><span class="gt-mode-emoji">📐</span><span class="gt-mode-name">3인 · 3대의 폰</span><span class="gt-mode-sub">7장씩 · 바닥 6장 · 3점부터 고/스톱</span></button>' +
        '<button class="gt-mode-btn m4" data-onl-count="4"><span class="gt-mode-emoji">🎴</span><span class="gt-mode-name">4인 · 4대의 폰</span><span class="gt-mode-sub">7장씩 · 바닥 6장 · 3점부터 고/스톱</span></button>' +
        '</div>' +
        '<div class="gt-setup-rule">🎤💬 QR 모드에서도 <b>대화 패널</b>(원터치 인사 6종 · 직접 입력 · 음성 대화)을 쓸 수 있습니다.</div>');
      body.innerHTML = html;
      body.onchange = null;
      body.onclick = function (ev) {
        var t = ev.target.closest ? ev.target.closest('[data-onl-count]') : null;
        if (t) {
          ui.sfx('pop');
          startHostSession({ mode: 'qr', count: Number(t.getAttribute('data-onl-count')), body: body, ui: ui, session: session });
          return;
        }
        var b = ev.target.closest ? ev.target.closest('[data-onl-act="back"]') : null;
        if (b) { ui.sfx('tap'); window.SPECIAL_GOSTOP.start(body, ui, session); }
      };
    },

    /* 🌐 온라인 대전 — 방 만들기 / 방 번호로 참가 */
    startOnlineLobby: function (body, ui, session) {
      var html = onlineMenuShell('🌐 온라인 대전 — 테이블 간 실시간 대전',
        '호스트 테이블이 게임 상태(바닥패·덱·턴·점수·먹은패)를 관리하고, 참가 테이블은 <b>자기 손패만</b> 받아 플레이합니다.<br>실시간 동기화 · 🎤 음성 대화 · 💬 원터치 인사/채팅 included. (2~4인)',
        '<div class="onl-lobby-grid">' +
          '<div class="onl-lobby-card host">' +
            '<div class="onl-lobby-card-title">🏠 방 만들기 (호스트)</div>' +
            '<div class="onl-lobby-card-sub">방 코드를 만들어 게스트를 기다립니다 · 내 자리는 1번 어르신</div>' +
            '<div class="onl-count-btns">' +
              '<button data-onl-host-count="2">2인</button><button data-onl-host-count="3">3인</button><button data-onl-host-count="4">4인</button>' +
            '</div>' +
          '</div>' +
          '<div class="onl-lobby-card guest">' +
            '<div class="onl-lobby-card-title">🔑 방 번호로 참가 (게스트)</div>' +
            '<div class="onl-lobby-card-sub">호스트가 알려 준 4자리 방 코드를 입력합니다</div>' +
            '<div class="onl-join-row">' +
              '<input id="onlRoomInput" class="onl-room-input" type="tel" inputmode="numeric" maxlength="4" placeholder="0000" aria-label="방 코드" />' +
              '<button class="onl-big-btn start" data-onl-act="join-guest">참가하기 ▶</button>' +
            '</div>' +
          '</div>' +
        '</div>');
      body.innerHTML = html;
      body.onchange = null;
      body.onclick = function (ev) {
        var hc = ev.target.closest ? ev.target.closest('[data-onl-host-count]') : null;
        if (hc) { ui.sfx('pop'); startHostSession({ mode: 'online', count: Number(hc.getAttribute('data-onl-host-count')), body: body, ui: ui, session: session }); return; }
        var jb = ev.target.closest ? ev.target.closest('[data-onl-act="join-guest"]') : null;
        if (jb) {
          var inp = document.getElementById('onlRoomInput');
          var code = NET.normalizeRoom(inp ? inp.value : '');
          if (code.length !== 4) { if (ui.toast) ui.toast('4자리 방 코드를 입력해 주세요'); if (inp) inp.focus(); return; }
          ui.sfx('pop');
          startGuestSession(body, ui, session, code);
          return;
        }
        var b = ev.target.closest ? ev.target.closest('[data-onl-act="back"]') : null;
        if (b) { ui.sfx('tap'); window.SPECIAL_GOSTOP.start(body, ui, session); }
      };
    },

    startQrHost: function (body, ui, session, count) {
      return startHostSession({ mode: 'qr', count: count, body: body, ui: ui, session: session });
    },
    startOnlineHost: function (body, ui, session, count) {
      return startHostSession({ mode: 'online', count: count, body: body, ui: ui, session: session });
    },
    startGuest: function (body, ui, session, room) {
      return startGuestSession(body, ui, session, room);
    },
    _onlineViewHtml: onlineViewHtml
  };

  /* ============================================================
     5) 온라인 게스트 세션
     ============================================================ */
  function startGuestSession(body, ui, session, room) {
    body.innerHTML = '';
    var stageEl = document.createElement('div');
    stageEl.className = 'onl-stage';
    body.appendChild(stageEl);
    var chatWrap = document.createElement('div');
    chatWrap.className = 'gc-fixed gc-fixed-online';
    body.appendChild(chatWrap);

    var client = null, chat = null;
    var state = null;
    var welcomeInfo = null;
    var connState = 'connecting', connTransport = 'none';
    var closed = false;
    var rid = null;
    try { rid = sessionStorage.getItem('gc_guest_rid_' + room) || null; } catch (e) {}
    if (!rid) { rid = NET.genRid(); try { sessionStorage.setItem('gc_guest_rid_' + room, rid); } catch (e) {} }

    function cleanup() {
      if (closed) return;
      closed = true;
      try { if (VOICE) VOICE.reset(); } catch (e) {}
      try { if (chat) chat.destroy(); } catch (e) {}
      try { if (client) client.close(); } catch (e) {}
      if (stageEl && stageEl.parentNode) stageEl.parentNode.removeChild(stageEl);
      if (chatWrap && chatWrap.parentNode) chatWrap.parentNode.removeChild(chatWrap);
    }
    var doneCleanup = cleanupBinder(body, session, cleanup);
    if (session && typeof session.on === 'function') session.on(window, 'beforeunload', cleanup);

    function connChip() {
      var ci = connInfo(connState, connTransport);
      return { text: ci.text, cls: ci.cls, emoji: ci.emoji };
    }

    function render() {
      if (closed) return;
      var ci = connChip();
      var html = onlineViewHtml(state, {
        role: 'guest', mySeat: (state && state.mySeat != null) ? state.mySeat : (welcomeInfo ? welcomeInfo.seat : 0), room: room,
        count: welcomeInfo ? welcomeInfo.count : 2, hostSeat: 0,
        started: !!(state && state.started), connected: 0,
        connText: ci.text, connCls: ci.cls, connEmoji: ci.emoji,
        seats: (state && state.seats) || (welcomeInfo && welcomeInfo.seats) || lobbySeats()
      });
      stageEl.innerHTML = html;
    }
    function lobbySeats() {
      var count = welcomeInfo ? welcomeInfo.count : 2;
      var arr = [];
      for (var i = 0; i < count; i++) {
        arr.push({ i: i, name: nm(i), connected: (i === 0) || (welcomeInfo && welcomeInfo.seat === i), voice: false, isHost: i === 0 });
      }
      return arr;
    }

    chat = CHAT.mount(chatWrap, {
      title: '💬 대화', collapsed: true,
      onSend: function (text, kind) { if (client) client.send({ t: 'chat', text: text, kind: kind || 'text' }); },
      onVoiceClick: function () { toggleVoice(); }
    });

    function refreshVoiceUi(vi) {
      if (!chat) return;
      var local = connTransport === 'local';
      vi = vi || (VOICE ? VOICE.info() : { text: '', enabled: false });
      chat.setVoice(local ? '같은 기기 연습 모드에서는 음성 통화를 쓸 수 없어요 (실제 다른 기기에서는 사용 가능)' : vi.text, local ? false : !!vi.enabled, local);
    }

    function toggleVoice() {
      if (!VOICE || !client) return;
      if (connTransport === 'local') { chat.setVoice('같은 기기 연습 모드에서는 음성 통화를 쓸 수 없어요 — 실제 다른 기기에서는 사용할 수 있습니다', false, true); return; }
      if (VOICE.isEnabled()) { VOICE.disable(); client.send({ t: 'voice', on: false }); chat.setVoice(VOICE.info().text, false, false); return; }
      VOICE.enable().then(function (r) {
        if (r.ok) { client.send({ t: 'voice', on: true }); }
        else chat.setVoice(r.text || '마이크를 켤 수 없어요', false, false);
      });
    }

    function applyState(s) {
      state = s;
      render();
    }

    /* 연결 중 화면 */
    function renderConnecting() {
      var ci = connChip();
      stageEl.innerHTML = '<div class="onl-wrap onl-online role-guest">' +
        '<div class="onl-lobby">' +
        '<div class="onl-lobby-title">🔑 방 <b>' + esc(room) + '</b> 에 연결하는 중…</div>' +
        '<div class="onl-conn-line st-' + ci.cls + '">' + ci.emoji + ' ' + esc(ci.text) + '</div>' +
        '<div class="onl-lobby-desc">호스트 테이블이 방을 열고 있으면 곧 연결됩니다.<br>잠시만 기다려 주세요.</div>' +
        '<button class="onl-big-btn ghost" data-onl-act="leave">← 취소하고 돌아가기</button>' +
        '</div></div>';
    }
    renderConnecting();

    stageEl.addEventListener('click', function (ev) {
      var el = ev.target.closest ? ev.target.closest('[data-onl-act]') : null;
      if (!el) return;
      var act = el.getAttribute('data-onl-act');
      if (act === 'leave') {
        ui.sfx('tap');
        cleanup();
        window.SPECIAL_GOSTOP_ONLINE.startOnlineLobby(body, ui, session);
        return;
      }
      if (!client) return;
      if (act === 'card') {
        if (!state || state.ended || state.phase !== 'play' || state.turnSeat !== state.mySeat) return;
        ui.sfx('tap');
        client.send({ t: 'play', idx: Number(el.getAttribute('data-idx')) });
        return;
      }
      if (act === 'shake') { ui.sfx('tap'); client.send({ t: 'shake', month: Number(el.getAttribute('data-month')) }); return; }
      if (act === 'go') { ui.sfx('tap'); client.send({ t: 'go' }); return; }
      if (act === 'stop') { ui.sfx('tap'); client.send({ t: 'stop' }); return; }
    });

    client = NET.join({
      room: room, role: 'guest', rid: rid,
      onOpen: function (w, info) {
        /* 전송 연결(__welcome) — 좌석 정보는 게임 welcome 메시지로 따로 온다 */
        if (closed) return;
        if (VOICE) VOICE.init({ peer: client.peer, myPeerId: client.peerId, onStatus: refreshVoiceUi });
        refreshVoiceUi();
      },
      onMessage: function (d) {
        if (closed) return;
        if (d.t === 'welcome') {
          var firstWelcome = !welcomeInfo;
          welcomeInfo = d;
          connState = 'connected';
          if (d.state) state = d.state; else if (!d.started) state = null;
          render();
          if (firstWelcome && ui && ui.say) ui.say('방 ' + room + '에 연결되었습니다. ' + nm(d.seat) + '입니다.');
          return;
        }
        if (d.t === 'state') { applyState(d); return; }
        if (d.t === 'chat') { if (chat) chat.receive({ who: d.who || (d.seat >= 0 ? nm(d.seat) : '테이블'), text: d.text, kind: d.kind }); return; }
        if (d.t === 'roster') { if (VOICE) VOICE.setRoster(d.list); return; }
        if (d.t === 'lobby') {
          if (welcomeInfo) welcomeInfo.seats = d.seats || welcomeInfo.seats;
          if (d.count) welcomeInfo.count = d.count;
          if (!state) render();
          return;
        }
        if (d.t === 'rejected') { if (ui && ui.toast) ui.toast('방이 가득 찼어요'); return; }
      },
      onStatus: function (st) {
        connState = st.state; connTransport = st.transport;
        refreshVoiceUi();
        if (st.state === 'rejected') {
          stageEl.innerHTML = '<div class="onl-wrap onl-online role-guest"><div class="onl-lobby">' +
            '<div class="onl-lobby-title">😥 방이 가득 찼어요</div>' +
            '<div class="onl-lobby-desc">방 <b>' + esc(room) + '</b>의 좌석이 모두 찼습니다. 다른 방 코드로 참가해 주세요.</div>' +
            '<button class="onl-big-btn ghost" data-onl-act="leave">← 돌아가기</button></div></div>';
          return;
        }
        if (!welcomeInfo && st.state === 'connected') return;
        if (welcomeInfo) render(); else renderConnecting();
      }
    });
    return { client: client, cleanup: cleanup };
  }
})();
