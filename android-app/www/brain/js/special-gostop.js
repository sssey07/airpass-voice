/* ============================================================
   special-gostop.js — 진짜 룰 고스톱(맞고) v2.9 (QR 패 컨트롤러 · 온라인 대전 진입 포함)
   v4.2: 맞고(2인) 진입을 2갈래로 개편 — [🤖 AI랑 하기] / [👥 친구랑 하기 (2인 맞고)]
         → 친구랑 하기: [👁 가리기 (터치 가림막)] / [📱 QR로 따로 보기] 선택 카드
   - 1인 (AI 맞고) : 기존 1:1 AI 대전 (10장씩 + 바닥 8장 · 7점부터 고/스톱)
   - 2인 (앞·뒤 마주보기) : 아래 0° · 위 180° 회전 좌석 · 10장씩 · 7점부터
   - 3인 (3면 테이블) : 아래 0° · 왼쪽 90° · 위 180° · 7장씩 · 바닥 6장 · 3점부터
   - 4인 (4면 테이블) : 아래 0° · 오른쪽 -90° · 위 180° · 왼쪽 90° · 7장씩 · 바닥 6장 · 3점부터
                        (옵션: 3인 플레이 + 1명 쉬기 '광팔기')
   - standalone 테이블 가림막 : 2~4인은 모든 손패가 뒷면(back.svg)으로 잠김.
     내 차례 플레이어 좌석의 [👁 내 패 보기]를 누르면 자기 손패만 공개,
     패를 1장 내면 즉시 모두 다시 뒷면으로 잠기고 "다음 차례: N번 어르신" 안내.
     옵션 '모두 공개(연습용)' 토글.
   - 정식 족보: 오광15·사광4·삼광3·비삼광2·고도리5·홍단/청단/초단 각3
             · 열끗 5장~ · 띠 5장~ · 피 10장~(쌍피=2장)
   - 승리 시 점당 1,000 포인트 적립 (10P = 1원 · 1번 어르신=아래 좌석 승리 시)
   ============================================================ */
(function () {
  'use strict';
  var ART = window.HWATU_ART;
  var POINTS_PER_SCORE = 1000;

  function randInt(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function fmt(n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR'); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /* ---------------- 족보 계산 (정식 규칙) ---------------- */
  function evalGostop(got) {
    var gwang = [], yeol = [], ddi = [], piVal = 0;
    (got || []).forEach(function (c) {
      if (c.kind === 'gwang') gwang.push(c);
      else if (c.kind === 'yeol') yeol.push(c);
      else if (c.kind === 'ddi') ddi.push(c);
      else if (c.kind === 'pi') piVal += c.double ? 2 : 1;
      else if (c.kind === 'bonus') piVal += 2;
    });
    var items = [], total = 0;
    function add(label, pts) { if (pts > 0) { items.push({ label: label, pts: pts }); total += pts; } }

    var g = gwang.length;
    var hasRain = gwang.some(function (c) { return c.month === 12; });
    var gwangPts = 0;
    if (g >= 5) gwangPts = 15;
    else if (g === 4) gwangPts = 4;
    else if (g === 3) gwangPts = hasRain ? 2 : 3;
    if (gwangPts) add(g >= 5 ? '오광' : g === 4 ? '사광' : (hasRain ? '비삼광' : '삼광'), gwangPts);

    var y = yeol.length;
    if (y >= 5) add('열끗 ' + y + '장', y - 4);
    var y2 = false, y4 = false, y8 = false;
    yeol.forEach(function (c) { if (c.month === 2) y2 = true; if (c.month === 4) y4 = true; if (c.month === 8) y8 = true; });
    if (y2 && y4 && y8) add('고도리', 5);

    var d = ddi.length;
    if (d >= 5) add('띠 ' + d + '장', d - 4);
    var dm = {};
    ddi.forEach(function (c) { dm[c.month] = true; });
    if (dm[1] && dm[2] && dm[3]) add('홍단', 3);
    if (dm[6] && dm[9] && dm[10]) add('청단', 3);
    if (dm[4] && dm[5] && dm[7]) add('초단', 3);

    var piPts = piVal >= 10 ? piVal - 9 : 0;
    if (piPts) add('피 ' + piVal + '장', piPts);

    return {
      total: total, items: items,
      gwangCount: g, gwangPts: gwangPts,
      yeolCount: y, ddiCount: d, piValue: piVal, piPts: piPts
    };
  }

  /* 스톱 시 최종 점수 계산 (1:1 — 순수 함수 · 테스트 가능) */
  function settleScore(winnerGot, loserGot, goWinner, goLoser, shakeTotal) {
    var e = evalGostop(winnerGot);
    var el = evalGostop(loserGot);
    var base = e.total;
    var go = goWinner || 0;
    var score = base + go;
    var mult = 1;
    var notes = [];
    e.items.forEach(function (it) { notes.push(it.label + ' ' + it.pts + '점'); });
    if (go > 0) notes.push(go + '고 +' + go + '점');
    if (go >= 3) { var gm = Math.pow(2, go - 2); mult *= gm; notes.push('3고 이상 ×' + gm); }
    if (shakeTotal > 0) { var sm = Math.pow(2, shakeTotal); mult *= sm; notes.push('흔들기·폭탄 ' + shakeTotal + '회 ×' + sm); }
    if (e.piPts > 0 && el.piValue > 0 && el.piValue <= 7) { mult *= 2; notes.push('피박 ×2 (상대 피 ' + el.piValue + '장)'); }
    if (e.gwangPts > 0 && el.gwangCount === 0) { mult *= 2; notes.push('광박 ×2 (상대 광 0장)'); }
    if (e.yeolCount >= 7) { mult *= 2; notes.push('멍따 ×2 (열끗 ' + e.yeolCount + '장)'); }
    if ((goLoser || 0) > 0) { mult *= 2; notes.push('고박 ×2 (상대가 고를 외침)'); }
    var finalScore = score * mult;
    return { base: base, go: go, score: score, mult: mult, finalScore: finalScore, notes: notes, e: e, el: el };
  }

  /* 스톱 시 최종 점수 계산 (2~4인 테이블 — 순수 함수 · 테스트 가능) */
  function settleMultiScore(winnerGot, loserGots, goWinner, shakeTotal, loserGoCounts) {
    var e = evalGostop(winnerGot);
    var els = (loserGots || []).map(function (g) { return evalGostop(g); });
    var base = e.total;
    var go = goWinner || 0;
    var score = base + go;
    var mult = 1;
    var notes = [];
    e.items.forEach(function (it) { notes.push(it.label + ' ' + it.pts + '점'); });
    if (go > 0) notes.push(go + '고 +' + go + '점');
    if (go >= 3) { var gm = Math.pow(2, go - 2); mult *= gm; notes.push('3고 이상 ×' + gm); }
    if (shakeTotal > 0) { var sm = Math.pow(2, shakeTotal); mult *= sm; notes.push('흔들기·폭탄 ' + shakeTotal + '회 ×' + sm); }
    var piBak = null;
    els.forEach(function (el) { if (e.piPts > 0 && el.piValue > 0 && el.piValue <= 7) piBak = el; });
    if (piBak) { mult *= 2; notes.push('피박 ×2 (상대 피 ' + piBak.piValue + '장)'); }
    var gwangBak = els.some(function (el) { return e.gwangPts > 0 && el.gwangCount === 0; });
    if (gwangBak) { mult *= 2; notes.push('광박 ×2 (상대 광 0장)'); }
    if (e.yeolCount >= 7) { mult *= 2; notes.push('멍따 ×2 (열끗 ' + e.yeolCount + '장)'); }
    var goBak = (loserGoCounts || []).some(function (g) { return (g || 0) > 0; });
    if (goBak) { mult *= 2; notes.push('고박 ×2 (상대가 고를 외침)'); }
    var finalScore = score * mult;
    return { base: base, go: go, score: score, mult: mult, finalScore: finalScore, notes: notes, e: e, els: els };
  }

  /* ---------------- 공용 카드 렌더 도우미 ---------------- */
  function cardInner(card) { return ART.svg(card); }
  function cardDiv(card, cls) { return '<div class="hw-card ' + (cls || '') + '" data-hw-card="' + card.id + '">' + cardInner(card) + '</div>'; }
  function backDiv(cls) { return '<div class="hw-card back ' + (cls || '') + '">' + ART.backSvg() + '</div>'; }
  function miniGotHtml(got) {
    if (!got.length) return '<span class="gt-none">아직 모은 패 없음</span>';
    return got.map(function (c) { return '<span class="gt-mini" title="' + c.label + '">' + ART.svg(c) + '</span>'; }).join('');
  }
  function summaryHtml(got, sc) {
    var chips = sc.items.map(function (it) { return '<span class="gt-score-chip">' + it.label + ' ' + it.pts + '점</span>'; }).join('');
    return '<div class="gt-summary">' +
      '<span class="gt-total' + (sc.total >= 7 ? ' hot' : '') + '">' + (sc.total >= 7 ? '🔥 ' : '') + '점수 ' + sc.total + '점</span>' +
      chips +
      '<span class="gt-counts">광 ' + sc.gwangCount + ' · 열끗 ' + sc.yeolCount + ' · 띠 ' + sc.ddiCount + ' · 피 ' + sc.piValue + '장</span>' +
      '</div>';
  }

  /* ============================================================
     1) 1인 (AI 맞고) — v2.7 엔진 그대로
     ============================================================ */
  function startAIMode(body, ui, session) {
    var st = null;

    function shop() { return window.MaeumGameWallet || window.MaeumShop || null; }
    function addPoints(n, reason) { if (shop()) shop().addPoints(n, reason); }

    function newGame(silent) {
      var deck = ART.fullDeck();
      var bonus = deck.filter(function (c) { return c.kind === 'bonus'; })[0];
      var rest = shuffle(deck.filter(function (c) { return c.kind !== 'bonus'; }));
      st = {
        hands: { me: rest.slice(0, 10), ai: rest.slice(10, 20) },
        floor: rest.slice(20, 28),
        deck: rest.slice(28),
        piles: [],
        got: { me: [], ai: [] },
        turn: 'me',
        phase: 'play',
        goCount: { me: 0, ai: 0 },
        shake: { me: 0, ai: 0 },
        ended: false,
        lastResult: null,
        settlement: null,
        lastEvents: [],
        message: '내 차례! 손패를 눌러 내세요.'
      };
      /* 보너스 쌍피는 덱에 섞어 넣는다 */
      if (bonus) st.deck.splice(randInt(0, st.deck.length), 0, bonus);
      if (window.SPECIAL_GOSTOP) window.SPECIAL_GOSTOP._state = st;

      /* 총통(같은 달 4장) 체크 */
      var ct = chongtongOf(st.hands.me) ? 'me' : (chongtongOf(st.hands.ai) ? 'ai' : null);
      if (ct) {
        st.ended = true;
        st.phase = 'settle';
        st.settlement = { chongtong: true, winner: ct, finalScore: 10, pts: ct === 'me' ? 10 * POINTS_PER_SCORE : 0, notes: ['총통! 같은 달 4장을 받았습니다 (10점)'], base: 10, mult: 1, score: 10 };
        if (ct === 'me') addPoints(10 * POINTS_PER_SCORE, '고스톱 총통');
        render();
        return;
      }
      render();
      ui.say('고스톱을 시작합니다. 열 장씩 나누어 받았습니다.');
    }

    function chongtongOf(hand) {
      var cnt = {};
      for (var i = 0; i < hand.length; i++) { cnt[hand[i].month] = (cnt[hand[i].month] || 0) + 1; if (cnt[hand[i].month] === 4) return hand[i].month; }
      return 0;
    }

    function drawCard() { return st.deck.length ? st.deck.pop() : null; }

    function stealPi(from, to) {
      var g = st.got[from], idx = -1, i;
      for (i = 0; i < g.length; i++) if (g[i].kind === 'pi' && !g[i].double) { idx = i; break; }
      if (idx < 0) for (i = 0; i < g.length; i++) if (g[i].kind === 'pi' || g[i].kind === 'bonus') { idx = i; break; }
      if (idx < 0) return null;
      var c = g.splice(idx, 1)[0];
      st.got[to].push(c);
      return c;
    }

    function addEvents(events) {
      events.forEach(function (e) { if (e.t) st.lastEvents.push(e); });
    }

    function handleFlipped(who, flipped, events) {
      if (flipped.kind === 'bonus') {
        st.got[who].push(flipped);
        events.push({ t: '보너스 쌍피 획득! (+2 피)', s: 'good' });
        return;
      }
      var fm = flipped.month, same = [], i;
      for (i = 0; i < st.floor.length; i++) if (st.floor[i].month === fm) same.push(i);
      if (same.length === 0) {
        st.floor.push(flipped);
        events.push({ t: '뒤집은 ' + flipped.label + ' → 바닥', s: '' });
      } else if (same.length === 1) {
        var fc = st.floor[same[0]];
        st.floor.splice(same[0], 1);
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
      if (!st || st.ended || st.phase !== 'play' || st.turn !== who) return;
      var hand = st.hands[who];
      var card = hand[idx];
      if (!card) return;
      var opp = who === 'me' ? 'ai' : 'me';
      hand.splice(idx, 1);
      var events = [];
      st.lastEvents = [];
      st.lastResult = null;
      var m = card.month;

      /* 1) 바닥 뻑 더미(3장)와 같은 달이면 → 뻑 먹기 */
      var pileIdx = -1;
      for (var i = 0; i < st.piles.length; i++) if (st.piles[i].month === m) { pileIdx = i; break; }
      if (pileIdx >= 0) {
        var pile = st.piles.splice(pileIdx, 1)[0];
        st.got[who].push(card, pile.cards[0], pile.cards[1], pile.cards[2]);
        st.lastResult = { type: '뻑먹기', msg: '💥 뻑 먹기! 바닥에 쌓인 ' + m + '월 3장을 모두 가져왔어요!' };
        events.push({ t: '뻑 먹기! ' + m + '월 4장 획득', s: 'good' });
        if (stealPi(opp, who)) events.push({ t: '상대에게서 피 1장 받기', s: 'pi' });
        addEvents(events);
        afterPlay(who);
        return;
      }

      var sameIdx = [];
      for (var j = 0; j < st.floor.length; j++) if (st.floor[j].month === m) sameIdx.push(j);

      if (sameIdx.length === 0) {
        /* 바닥에 깔기 → 뒤집기 (같은 달 나오면 쪽) */
        st.floor.push(card);
        events.push({ t: '바닥에 ' + card.label + ' 깔기', s: '' });
        var flipped = drawCard();
        if (flipped) {
          if (flipped.kind === 'bonus') {
            st.got[who].push(flipped);
            events.push({ t: '보너스 쌍피 획득! (+2 피)', s: 'good' });
          } else if (flipped.month === m) {
            /* 쪽 */
            var ci = -1;
            for (var k = st.floor.length - 1; k >= 0; k--) if (st.floor[k].month === m) { ci = k; break; }
            if (ci >= 0) {
              var fc0 = st.floor.splice(ci, 1)[0];
              st.got[who].push(fc0, flipped);
              st.lastResult = { type: '쪽', msg: '🎯 쪽! ' + m + '월 패를 바로 먹고 상대에게서 피 1장을 받았어요!' };
              events.push({ t: '쪽! ' + m + '월 먹기', s: 'good' });
              if (stealPi(opp, who)) events.push({ t: '상대에게서 피 1장 받기', s: 'pi' });
            }
          } else {
            handleFlipped(who, flipped, events);
          }
        }
      } else if (sameIdx.length === 1) {
        var f1 = st.floor[sameIdx[0]];
        st.floor.splice(sameIdx[0], 1);
        var fl1 = drawCard();
        if (!fl1) {
          st.got[who].push(card, f1);
        } else if (fl1.kind === 'bonus') {
          st.got[who].push(card, f1, fl1);
          events.push({ t: card.label + ' + ' + f1.label + ' 먹기', s: 'good' });
          events.push({ t: '보너스 쌍피 획득! (+2 피)', s: 'good' });
        } else if (fl1.month === m) {
          /* 뻑: 3장이 바닥에 쌓임 */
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
        if (!fl2) {
          st.got[who].push(card, g1, g2);
        } else if (fl2.month === m) {
          /* 따닥: 4장 모두 + 피 1장 + 폭탄(×2) */
          st.got[who].push(card, g1, g2, fl2);
          st.shake[who]++;
          st.lastResult = { type: '따닥', msg: '💥 따닥! ' + m + '월 4장을 한꺼번에 먹고 피 1장 받았어요! (폭탄 ×2)' };
          events.push({ t: '따닥! 4장 먹기 + 폭탄', s: 'good' });
          if (stealPi(opp, who)) events.push({ t: '상대에게서 피 1장 받기', s: 'pi' });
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
        events.push({ t: '바닥에 ' + card.label + ' 깔기', s: '' });
      }
      addEvents(events);
      afterPlay(who);
    }

    function shake(who, month) {
      if (!st || st.ended || st.phase !== 'play' || st.turn !== who) return;
      if (who !== 'me') return;
      if (!canShake(month)) return;
      st.shake[who]++;
      st.shaken = st.shaken || {};
      st.shaken[month] = true;
      st.message = '🫨 ' + month + '월 흔들기! (이번 판 배수 ×2)';
      ui.sfx('good');
      ui.say(month + '월 흔들기!');
      render();
    }

    function canShake(month) {
      if (!st || st.phase !== 'play' || st.turn !== 'me') return false;
      if (st.shaken && st.shaken[month]) return false;
      if (st.piles.some(function (p) { return p.month === month; })) return false;
      if (st.floor.some(function (f) { return f.month === month; })) return false;
      var cnt = 0;
      st.hands.me.forEach(function (c) { if (c.month === month) cnt++; });
      return cnt >= 3;
    }

    function shakeableMonths() {
      var out = [];
      if (!st || st.phase !== 'play' || st.turn !== 'me') return out;
      var cnt = {};
      st.hands.me.forEach(function (c) { cnt[c.month] = (cnt[c.month] || 0) + 1; });
      Object.keys(cnt).forEach(function (m) { if (cnt[m] >= 3 && canShake(Number(m))) out.push(Number(m)); });
      return out;
    }

    function afterPlay(who) {
      if (!st.lastResult && st.lastEvents && st.lastEvents.length) {
        st.lastResult = { type: '', msg: st.lastEvents.map(function (e) { return e.t; }).join(' · ') };
      }
      var sc = evalGostop(st.got[who]);
      if (sc.total >= 7) {
        st.phase = 'decide';
        if (who === 'me') { render(); return; }
        aiDecide(sc);
        return;
      }
      advanceTurn();
    }

    function aiDecide(sc) {
      if (st.goCount.ai === 0 && sc.total <= 9 && Math.random() < 0.75) {
        st.goCount.ai++;
        st.lastResult = { type: '고', msg: '🤖 상대가 "고!"를 외쳤어요! (상대 ' + sc.total + '점)' };
        st.message = st.lastResult.msg;
        ui.say('상대가 고를 외쳤습니다.');
        render();
        session.setTimeout(function () { if (st && !st.ended) advanceTurn(); }, 900);
      } else {
        settle('ai');
      }
    }

    function advanceTurn() {
      if (!st || st.ended) return;
      if (st.hands.me.length === 0 && st.hands.ai.length === 0) {
        endDraw();
        return;
      }
      st.turn = st.turn === 'me' ? 'ai' : 'me';
      st.phase = 'play';
      if (st.turn === 'ai') {
        st.message = '🤖 상대가 생각 중...';
        render();
        session.setTimeout(function () { if (st && !st.ended && st.turn === 'ai' && st.phase === 'play') aiPlay(); }, 700);
      } else {
        st.message = '내 차례! 손패를 눌러 내세요.';
        if (st.lastResult) st.message = st.lastResult.msg;
        render();
      }
    }

    function aiPlay() {
      if (!st || st.ended || st.phase !== 'play' || st.turn !== 'ai') return;
      var hand = st.hands.ai, best = 0, bestScore = -999;
      for (var i = 0; i < hand.length; i++) {
        var c = hand[i], sc = 0, m = c.month;
        var hasPile = st.piles.some(function (p) { return p.month === m; });
        var same = 0;
        st.floor.forEach(function (f) { if (f.month === m) same++; });
        if (hasPile) sc += 14;
        else if (same === 2) sc += 12;
        else if (same === 1) sc += 8;
        else sc += 1;
        if (c.kind === 'gwang') sc += 4;
        if (c.kind === 'yeol') sc += 3;
        if (c.kind === 'ddi') sc += 2;
        sc += Math.random() * 2.5;
        if (sc > bestScore) { bestScore = sc; best = i; }
      }
      playCard('ai', best);
    }

    function playerGo() {
      if (!st || st.phase !== 'decide' || st.turn !== 'me') return;
      st.goCount.me++;
      st.lastResult = { type: '고', msg: '🔥 나: "고!" 한 판 더 갑니다! (현재 ' + evalGostop(st.got.me).total + '점)' };
      st.message = st.lastResult.msg;
      ui.sfx('good');
      ui.say('고!');
      advanceTurn();
    }
    function playerStop() {
      if (!st || st.phase !== 'decide' || st.turn !== 'me') return;
      settle('me');
    }

    function settle(winner) {
      if (!st || st.ended) return;
      st.ended = true;
      st.phase = 'settle';
      var loser = winner === 'me' ? 'ai' : 'me';
      var calc = settleScore(st.got[winner], st.got[loser], st.goCount[winner], st.goCount[loser], st.shake.me + st.shake.ai);
      var pts = winner === 'me' ? calc.finalScore * POINTS_PER_SCORE : 0;
      if (pts > 0) addPoints(pts, '고스톱 승리');
      st.settlement = {
        winner: winner, base: calc.base, go: calc.go, score: calc.score, mult: calc.mult,
        finalScore: calc.finalScore, notes: calc.notes, pts: pts,
        e: calc.e, el: calc.el, chongtong: false
      };
      ui.sfx(winner === 'me' ? 'win' : 'bad');
      render();
    }

    function endDraw() {
      if (!st || st.ended) return;
      st.ended = true;
      st.phase = 'settle';
      var em = evalGostop(st.got.me), ea = evalGostop(st.got.ai);
      st.settlement = { draw: true, winner: null, finalScore: 0, pts: 0, notes: ['아무도 스톱하지 못해 나가리(무승부)입니다.', '내 점수 ' + em.total + '점 · 상대 점수 ' + ea.total + '점'], base: 0, mult: 1, score: 0 };
      render();
    }

    /* ---------------- 렌더링 ---------------- */
    function render() {
      if (!st) return;
      var meSc = evalGostop(st.got.me), aiSc = evalGostop(st.got.ai);
      var html = '<div class="gostop-wrap">';

      /* 상대 영역 */
      html += '<div class="gt-opp">' +
        '<div class="gt-player-row">' +
        '<span class="gt-who ai">🤖 상대</span>' +
        '<span class="gt-total' + (aiSc.total >= 7 ? ' hot' : '') + '">점수 ' + aiSc.total + '점' + (st.goCount.ai ? ' · 고 ' + st.goCount.ai : '') + '</span>' +
        '<span class="gt-counts">광 ' + aiSc.gwangCount + ' · 열끗 ' + aiSc.yeolCount + ' · 띠 ' + aiSc.ddiCount + ' · 피 ' + aiSc.piValue + '장</span>' +
        '<span class="gt-handcount">🤖 손패 ' + st.hands.ai.length + '장</span>' +
        '</div>' +
        '<div class="gt-mini-row opp">' + miniGotHtml(st.got.ai) + '</div>' +
        '</div>';

      /* 가운데: 바닥 + 더미 + 메시지 */
      html += '<div class="gt-center">';
      html += '<div class="gt-floor-zone">' +
        '<div class="gt-floor-label">🀄 바닥 <span class="gt-deck-badge">🂠 덱 ' + st.deck.length + '장</span>' +
        (st.shake.me + st.shake.ai ? '<span class="gt-mult-badge">✖ 배수 ' + Math.pow(2, st.shake.me + st.shake.ai) + '</span>' : '') +
        '</div>' +
        '<div class="gt-floor-cards">';
      st.piles.forEach(function (p) {
        html += '<div class="gt-pile" data-month="' + p.month + '">';
        p.cards.forEach(function (c) { html += cardDiv(c, 'pile'); });
        html += '<span class="gt-pile-badge">뻑 ' + p.month + '월 ×3</span></div>';
      });
      st.floor.forEach(function (c) { html += cardDiv(c, 'floor'); });
      if (!st.floor.length && !st.piles.length) html += '<span class="gt-none">바닥이 비어 있어요</span>';
      html += '</div></div>';
      html += '<div class="gt-msg">' + (st.lastResult ? st.lastResult.msg : st.message) + '</div>';
      html += '</div>';

      /* 내 영역 */
      html += '<div class="gt-me">' +
        '<div class="gt-player-row">' +
        '<span class="gt-who me">🙋 나</span>' + summaryHtml(st.got.me, meSc) +
        (st.goCount.me ? '<span class="gt-go-badge">고 ' + st.goCount.me + '</span>' : '') +
        '</div>' +
        '<div class="gt-mini-row me">' + miniGotHtml(st.got.me) + '</div>' +
        '<div class="gt-hand">';
      var shakable = shakeableMonths();
      st.hands.me.forEach(function (c, i) {
        var playable = st.phase === 'play' && st.turn === 'me';
        html += '<div class="hw-card hand' + (playable ? ' playable' : '') + '" data-hw-hand="' + i + '" data-month="' + c.month + '">' + cardInner(c) + '</div>';
      });
      html += '</div>';
      /* 흔들기 버튼 */
      if (shakable.length) {
        html += '<div class="gt-shake-row">';
        shakable.forEach(function (m) {
          html += '<button class="gt-shake-btn" data-hw-act="shake" data-month="' + m + '">🫨 ' + m + '월 흔들기 (×2)</button>';
        });
        html += '</div>';
      }
      html += '</div>';

      /* 결정 모달 */
      if (st.phase === 'decide' && st.turn === 'me' && !st.ended) {
        var sc = evalGostop(st.got.me);
        html += '<div class="gt-modal"><div class="gt-modal-card">' +
          '<div class="gt-modal-title">🎉 ' + sc.total + '점! 고 또는 스톱</div>' +
          '<div class="gt-modal-chips">' + sc.items.map(function (it) { return '<span class="gt-score-chip">' + it.label + ' ' + it.pts + '점</span>'; }).join('') + '</div>' +
          (st.goCount.me ? '<div class="gt-modal-note">지금까지 고 ' + st.goCount.me + '회</div>' : '') +
          '<div class="gt-modal-btns">' +
          '<button class="gt-modal-btn stop" data-hw-act="stop">🛑 스톱 (이기기)<small>+' + fmt(sc.total * POINTS_PER_SCORE) + ' P</small></button>' +
          '<button class="gt-modal-btn go" data-hw-act="go">🔥 고 (계속하기)<small>배수·점수 올리기</small></button>' +
          '</div></div></div>';
      }

      /* 결산 모달 */
      if (st.phase === 'settle' && st.settlement) {
        var s = st.settlement;
        var title, sub, big;
        if (s.draw) {
          title = '😮 나가리 (무승부)';
          sub = '덱이 모두 떨어져 아무도 스톱하지 못했어요.';
          big = '0 P';
        } else if (s.chongtong) {
          title = s.winner === 'me' ? '🀄 총통! 같은 달 4장!' : '🤖 상대가 총통!';
          sub = '같은 달 4장을 손에 받으면 바로 승리합니다. (10점)';
          big = s.winner === 'me' ? '+' + fmt(s.pts) + ' P 적립' : '0 P';
        } else if (s.winner === 'me') {
          title = '🏆 승리! ' + s.finalScore + '점';
          sub = '스톱! 내가 이겼습니다.';
          big = '+' + fmt(s.pts) + ' P 적립 (10P = 1원)';
        } else {
          title = '🤖 상대 승리 (' + s.finalScore + '점)';
          sub = '상대가 먼저 스톱했어요. 다음 판에 도전!';
          big = '0 P';
        }
        html += '<div class="gt-modal"><div class="gt-modal-card settle">' +
          '<div class="gt-modal-title">' + title + '</div>' +
          '<div class="gt-modal-sub">' + sub + '</div>' +
          '<div class="gt-notes">' + (s.notes || []).map(function (n) { return '<span class="gt-note-chip">' + n + '</span>'; }).join('') + '</div>';
        if (!s.draw && !s.chongtong) {
          html += '<div class="gt-calc-line">기본 ' + s.base + '점' + (s.go ? ' + ' + s.go + '고 ' + s.go + '점' : '') + ' = ' + s.score + '점 × 배수 ' + s.mult + ' = <b>' + s.finalScore + '점</b></div>';
        }
        html += '<div class="gt-big-pts' + (s.winner === 'me' ? ' win' : '') + '">' + big + '</div>' +
          '<div class="gt-modal-btns"><button class="gt-modal-btn stop" data-hw-act="finish">확인</button></div>' +
          '</div></div>';
      }

      html += '</div>';
      body.innerHTML = html;
      if (st.phase === 'play' && st.turn === 'me') {
        Array.prototype.forEach.call(body.querySelectorAll('.hw-card.hand.playable'), function (el) {
          el.addEventListener('click', function () {
            var idx = Number(el.getAttribute('data-hw-hand'));
            ui.sfx('tap');
            playCard('me', idx);
          });
        });
      }
    }

    /* 이벤트 위임 (재시작 시 이전 리스너 교체) */
    body.onchange = null;
    body.onclick = function (ev) {
      var actEl = ev.target.closest ? ev.target.closest('[data-hw-act]') : null;
      if (!actEl) return;
      var act = actEl.getAttribute('data-hw-act');
      if (act === 'go') { ui.sfx('tap'); playerGo(); }
      else if (act === 'stop') { ui.sfx('tap'); playerStop(); }
      else if (act === 'shake') { shake('me', Number(actEl.getAttribute('data-month'))); }
      else if (act === 'finish') {
        var s = st.settlement;
        ui.sfx('tap');
        finishToResult(s);
      }
    };

    function finishToResult(s) {
      if (!s) return;
      var title = '고스톱 결과';
      var scoreText = '';
      var msg = '';
      if (s.draw) { title = '나가리 (무승부)'; scoreText = '0 P'; msg = s.notes.join(' '); }
      else if (s.chongtong) { title = s.winner === 'me' ? '🀄 총통 승리!' : '상대 총통'; scoreText = s.winner === 'me' ? '+' + fmt(s.pts) + ' P' : '0 P'; msg = '총통 10점'; }
      else if (s.winner === 'me') { title = '🏆 고스톱 승리!'; scoreText = s.finalScore + '점 · +' + fmt(s.pts) + ' P 적립'; msg = (s.notes || []).join(' / '); }
      else { title = '🤖 상대 승리'; scoreText = s.finalScore + '점'; msg = '아쉽지만 다음 판에 다시 도전해 보세요!'; }
      ui.finish({ title: title, icon: s.winner === 'me' ? '🏆' : (s.draw ? '😮' : '🤖'), scoreText: scoreText, msg: msg, speak: false });
    }

    newGame();
  }

  /* ============================================================
     2) 2~4인 테이블 회전 + 내 패 가림막 모드
     ============================================================ */
  var SEAT_ROT = {
    2: [0, 180],           /* 아래(0°) · 위(180°) — 앞·뒤 마주보기 */
    3: [0, 90, 180],       /* 아래(0°) · 왼쪽(90°) · 위(180°) — 3면 테이블 */
    4: [0, -90, 180, 90]   /* 아래(0°) · 오른쪽(-90°) · 위(180°) · 왼쪽(90°) — 4면 테이블 */
  };
  var SEAT_COLORS = ['#fbbf24', '#38bdf8', '#f472b6', '#4ade80'];

  function startTableMode(body, ui, session, count, opts) {
    opts = opts || {};
    var gwangpali = count === 4 && !!opts.gwangpali;   /* 4인: 3인 플레이 + 1명(4번) 쉬기 */
    var openAll = !!opts.openAll;                        /* 연습용: 모두 공개 */
    var rots = SEAT_ROT[count];
    var threshold = count === 2 ? 7 : 3;                /* 3~4인 공식 룰: 3점 이상부터 고/스톱 */
    var handSize = count === 2 ? 10 : 7;
    var floorSize = count === 2 ? 8 : 6;
    var idleSeat = gwangpali ? 3 : -1;
    var seatNames = ['1번 어르신', '2번 어르신', '3번 어르신', '4번 어르신'];
    var activeOrder = [];
    for (var a = 0; a < count; a++) if (a !== idleSeat) activeOrder.push(a);

    var st = null;

    function shop() { return window.MaeumGameWallet || window.MaeumShop || null; }
    function addPoints(n, reason) { if (shop() && shop().addPoints) shop().addPoints(n, reason); }
    function nm(i) { return seatNames[i]; }
    function curSeat() { return st.activeOrder[st.turnPos]; }
    function totalShake() {
      var t = 0;
      st.activeOrder.forEach(function (i) { t += st.shake[i] || 0; });
      return t;
    }

    function newGame() {
      var deck = ART.fullDeck();
      var bonus = deck.filter(function (c) { return c.kind === 'bonus'; })[0];
      var rest = shuffle(deck.filter(function (c) { return c.kind !== 'bonus'; }));
      var hands = {}, got = {}, goCount = {}, shake = {}, shaken = {};
      var pos = 0;
      for (var i = 0; i < count; i++) {
        if (i === idleSeat) { hands[i] = []; got[i] = []; goCount[i] = 0; shake[i] = 0; continue; }
        hands[i] = rest.slice(pos, pos + handSize); pos += handSize;
        got[i] = []; goCount[i] = 0; shake[i] = 0;
      }
      var floor = rest.slice(pos, pos + floorSize); pos += floorSize;
      var dk = rest.slice(pos);
      if (bonus) dk.splice(randInt(0, dk.length), 0, bonus);

      st = {
        mode: 'table', count: count, gwangpali: gwangpali, openAll: openAll,
        seats: rots.map(function (r, i) { return { i: i, name: seatNames[i], rot: r, side: (r === 90 || r === -90), idle: i === idleSeat }; }),
        activeOrder: activeOrder.slice(),
        threshold: threshold, handSize: handSize, floorSize: floorSize,
        hands: hands, got: got, goCount: goCount, shake: shake, shaken: shaken,
        floor: floor, deck: dk, piles: [],
        turnPos: 0, phase: 'play', peek: null, decideSeat: -1,
        ended: false, settlement: null, lastResult: null, lastEvents: [],
        turnNotice: '🀄 첫 차례: ' + nm(activeOrder[0]),
        message: ''
      };
      if (window.SPECIAL_GOSTOP) window.SPECIAL_GOSTOP._state = st;

      /* 총통(같은 달 4장) 체크 */
      var ct = -1;
      activeOrder.forEach(function (i) { if (ct < 0 && chongtongOf(hands[i])) ct = i; });
      if (ct >= 0) {
        st.ended = true; st.phase = 'settle';
        var pts = ct === 0 ? 10 * POINTS_PER_SCORE : 0;
        if (pts) addPoints(pts, '고스톱 총통');
        st.settlement = { chongtong: true, winner: ct, winnerName: nm(ct), finalScore: 10, pts: pts, notes: ['총통! ' + nm(ct) + '이(가) 같은 달 4장을 받았습니다 (10점)'], base: 10, mult: 1, score: 10, draw: false, go: 0, losers: [] };
        render();
        ui.say(nm(ct) + ' 총통으로 이겼습니다.');
        return;
      }
      render();
      ui.say('고스톱 테이블 ' + count + '인 경기를 시작합니다. ' + nm(activeOrder[0]) + ' 차례입니다.');
    }

    function chongtongOf(hand) {
      var cnt = {};
      for (var i = 0; i < hand.length; i++) { cnt[hand[i].month] = (cnt[hand[i].month] || 0) + 1; if (cnt[hand[i].month] === 4) return hand[i].month; }
      return 0;
    }

    function drawCard() { return st.deck.length ? st.deck.pop() : null; }

    function otherSeatsAfter(who) {
      var out = [], idx = st.activeOrder.indexOf(who);
      for (var k = 1; k < st.activeOrder.length; k++) out.push(st.activeOrder[(idx + k) % st.activeOrder.length]);
      return out;
    }

    function stealPi(from, to) {
      var g = st.got[from], idx = -1, i;
      for (i = 0; i < g.length; i++) if (g[i].kind === 'pi' && !g[i].double) { idx = i; break; }
      if (idx < 0) for (i = 0; i < g.length; i++) if (g[i].kind === 'pi' || g[i].kind === 'bonus') { idx = i; break; }
      if (idx < 0) return null;
      var c = g.splice(idx, 1)[0];
      st.got[to].push(c);
      return c;
    }

    /* 쪽·뻑먹기·따닥: 다음 차례 플레이어부터 돌아가며 피 1장을 뺏어 온다 */
    function stealPiFromNext(who) {
      var sts = otherSeatsAfter(who);
      for (var k = 0; k < sts.length; k++) {
        var c = stealPi(sts[k], who);
        if (c) return { card: c, from: sts[k] };
      }
      return null;
    }

    function addEvents(events) { events.forEach(function (e) { if (e.t) st.lastEvents.push(e); }); }

    function handleFlipped(who, flipped, events) {
      if (flipped.kind === 'bonus') {
        st.got[who].push(flipped);
        events.push({ t: '보너스 쌍피 획득! (+2 피)', s: 'good' });
        return;
      }
      var fm = flipped.month, same = [], i;
      for (i = 0; i < st.floor.length; i++) if (st.floor[i].month === fm) same.push(i);
      if (same.length === 0) {
        st.floor.push(flipped);
        events.push({ t: '뒤집은 ' + flipped.label + ' → 바닥', s: '' });
      } else if (same.length === 1) {
        var fc = st.floor[same[0]];
        st.floor.splice(same[0], 1);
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
      if (!st || st.ended || st.phase !== 'play' || curSeat() !== who) return;
      var hand = st.hands[who];
      var card = hand[idx];
      if (!card) return;
      /* 패를 1장 내면 즉시 가림막 다시 잠금 */
      st.peek = null;
      hand.splice(idx, 1);
      var events = [];
      st.lastEvents = [];
      st.lastResult = null;
      var m = card.month;

      /* 1) 바닥 뻑 더미(3장)와 같은 달이면 → 뻑 먹기 */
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
        return;
      }

      var sameIdx = [];
      for (var j = 0; j < st.floor.length; j++) if (st.floor[j].month === m) sameIdx.push(j);

      if (sameIdx.length === 0) {
        /* 바닥에 깔기 → 뒤집기 (같은 달 나오면 쪽) */
        st.floor.push(card);
        events.push({ t: nm(who) + ': 바닥에 ' + card.label + ' 깔기', s: '' });
        var flipped = drawCard();
        if (flipped) {
          if (flipped.kind === 'bonus') {
            st.got[who].push(flipped);
            events.push({ t: '보너스 쌍피 획득! (+2 피)', s: 'good' });
          } else if (flipped.month === m) {
            /* 쪽 */
            var ci = -1;
            for (var k = st.floor.length - 1; k >= 0; k--) if (st.floor[k].month === m) { ci = k; break; }
            if (ci >= 0) {
              var fc0 = st.floor.splice(ci, 1)[0];
              st.got[who].push(fc0, flipped);
              st.lastResult = { type: '쪽', msg: '🎯 쪽! ' + nm(who) + '이(가) ' + m + '월 패를 먹고 상대에게서 피 1장을 받았어요!' };
              events.push({ t: '쪽! ' + m + '월 먹기', s: 'good' });
              if (stealPiFromNext(who)) events.push({ t: '상대에게서 피 1장 받기', s: 'pi' });
            }
          } else {
            handleFlipped(who, flipped, events);
          }
        }
      } else if (sameIdx.length === 1) {
        var f1 = st.floor[sameIdx[0]];
        st.floor.splice(sameIdx[0], 1);
        var fl1 = drawCard();
        if (!fl1) {
          st.got[who].push(card, f1);
        } else if (fl1.kind === 'bonus') {
          st.got[who].push(card, f1, fl1);
          events.push({ t: card.label + ' + ' + f1.label + ' 먹기', s: 'good' });
          events.push({ t: '보너스 쌍피 획득! (+2 피)', s: 'good' });
        } else if (fl1.month === m) {
          /* 뻑: 3장이 바닥에 쌓임 */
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
        if (!fl2) {
          st.got[who].push(card, g1, g2);
        } else if (fl2.month === m) {
          /* 따닥: 4장 모두 + 피 1장 + 폭탄(×2) */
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
    }

    function canShake(i, month) {
      if (!st || st.phase !== 'play' || curSeat() !== i) return false;
      if (st.shaken[i] && st.shaken[i][month]) return false;
      if (st.piles.some(function (p) { return p.month === month; })) return false;
      if (st.floor.some(function (f) { return f.month === month; })) return false;
      var cnt = 0;
      st.hands[i].forEach(function (c) { if (c.month === month) cnt++; });
      return cnt >= 3;
    }

    function shakeableMonths(i) {
      var out = [];
      if (!st || st.phase !== 'play' || curSeat() !== i) return out;
      var cnt = {};
      st.hands[i].forEach(function (c) { cnt[c.month] = (cnt[c.month] || 0) + 1; });
      Object.keys(cnt).forEach(function (m) { if (cnt[m] >= 3 && canShake(i, Number(m))) out.push(Number(m)); });
      return out;
    }

    function doShake(i, month) {
      if (!canShake(i, month)) return;
      st.shake[i]++;
      st.shaken[i] = st.shaken[i] || {};
      st.shaken[i][month] = true;
      st.lastResult = { type: '흔들기', msg: '🫨 ' + nm(i) + ' ' + month + '월 흔들기! (이번 판 배수 ×2)' };
      ui.sfx('good');
      ui.say(month + '월 흔들기!');
      render();
    }

    function afterPlay(who) {
      if (!st.lastResult && st.lastEvents && st.lastEvents.length) {
        st.lastResult = { type: '', msg: st.lastEvents.map(function (e) { return e.t; }).join(' · ') };
      }
      var sc = evalGostop(st.got[who]);
      if (sc.total >= st.threshold) {
        st.phase = 'decide';
        st.decideSeat = who;
        st.peek = null;
        ui.say(nm(who) + ' ' + sc.total + '점. 고 또는 스톱을 선택하세요.');
        render();
        return;
      }
      advanceTurn();
    }

    function allHandsEmpty() {
      for (var i = 0; i < st.activeOrder.length; i++) if (st.hands[st.activeOrder[i]].length > 0) return false;
      return true;
    }

    function advanceTurn() {
      if (!st || st.ended) return;
      if (allHandsEmpty()) { endDraw(); return; }
      var len = st.activeOrder.length, guard = 0;
      do { st.turnPos = (st.turnPos + 1) % len; guard++; } while (st.hands[curSeat()].length === 0 && guard < len);
      st.phase = 'play';
      st.peek = null;
      st.decideSeat = -1;
      var who = curSeat();
      st.turnNotice = '다음 차례: ' + nm(who);
      ui.say('다음 차례, ' + nm(who) + '. 내 패 보기를 눌러 주세요.');
      render();
    }

    function togglePeek(i) {
      if (!st || st.ended || st.phase !== 'play') return;
      if (curSeat() !== i) return;
      if (st.openAll) return;
      st.peek = (st.peek === i) ? null : i;
      ui.sfx(st.peek === i ? 'pop' : 'tap');
      render();
    }

    function decideGo() {
      if (!st || st.ended || st.phase !== 'decide' || st.decideSeat < 0) return;
      var who = st.decideSeat;
      st.goCount[who]++;
      st.lastResult = { type: '고', msg: '🔥 ' + nm(who) + ': "고!" 한 판 더 갑니다! (현재 ' + evalGostop(st.got[who]).total + '점)' };
      st.phase = 'play';
      st.decideSeat = -1;
      st.peek = null;
      ui.sfx('good');
      ui.say(nm(who) + ' 고!');
      advanceTurn();
    }

    function decideStop() {
      if (!st || st.ended || st.phase !== 'decide' || st.decideSeat < 0) return;
      settle(st.decideSeat);
    }

    function settle(winner) {
      if (!st || st.ended) return;
      st.ended = true;
      st.phase = 'settle';
      st.peek = null;
      st.decideSeat = -1;
      var losers = st.activeOrder.filter(function (i) { return i !== winner; });
      var calc = settleMultiScore(
        st.got[winner],
        losers.map(function (i) { return st.got[i]; }),
        st.goCount[winner],
        totalShake(),
        losers.map(function (i) { return st.goCount[i]; })
      );
      var pts = winner === 0 ? calc.finalScore * POINTS_PER_SCORE : 0;
      if (pts > 0) addPoints(pts, '고스톱 승리');
      st.settlement = {
        winner: winner, winnerName: nm(winner), draw: false, chongtong: false,
        base: calc.base, go: calc.go, score: calc.score, mult: calc.mult, finalScore: calc.finalScore,
        notes: calc.notes, pts: pts, e: calc.e,
        losers: losers.map(function (i) { return { i: i, name: nm(i), score: evalGostop(st.got[i]).total }; })
      };
      ui.sfx(winner === 0 ? 'win' : 'good');
      render();
    }

    function endDraw() {
      if (!st || st.ended) return;
      st.ended = true;
      st.phase = 'settle';
      st.peek = null;
      var rows = st.activeOrder.map(function (i) { return nm(i) + ' ' + evalGostop(st.got[i]).total + '점'; });
      st.settlement = {
        draw: true, winner: null, winnerName: '', finalScore: 0, pts: 0,
        notes: ['아무도 스톱하지 못해 나가리(무승부)입니다.', rows.join(' · ')],
        base: 0, mult: 1, score: 0, go: 0, losers: []
      };
      render();
    }

    /* ---------------- 렌더링 ---------------- */
    function seatHtml(i) {
      var seat = st.seats[i];
      var isTurn = !st.ended && st.phase === 'play' && curSeat() === i;
      var isDecide = !st.ended && st.phase === 'decide' && st.decideSeat === i;
      var revealed = st.openAll || st.peek === i || st.phase === 'settle';
      var sc = evalGostop(st.got[i]);
      var hand = st.hands[i];
      var cls = 'gt-seat seat-' + i + (seat.side ? ' side' : '') + ((isTurn || isDecide) ? ' is-turn' : '') + (seat.idle ? ' is-idle' : '');
      var h = '<div class="' + cls + '" data-gt-seat="' + i + '" style="--rot:' + seat.rot + 'deg;--seat-color:' + SEAT_COLORS[i] + '">';
      h += '<div class="gt-seat-inner">';
      h += '<div class="gt-seat-head">' +
        '<span class="gt-who seat">' + (seat.idle ? '😴 ' : '🙋 ') + esc(nm(i)) + '</span>' +
        ((isTurn || isDecide) ? '<span class="gt-turn-chip">▶ ' + (isDecide ? '고/스톱 선택' : '내 차례') + '</span>' : '');
      if (seat.idle) {
        h += '<span class="gt-idle-chip">광팔기 · 이번 판 쉬는 중</span>';
      } else {
        h += '<span class="gt-total' + (sc.total >= st.threshold ? ' hot' : '') + '">' + (sc.total >= st.threshold ? '🔥 ' : '') + '점수 ' + sc.total + '점' + (st.goCount[i] ? ' · 고 ' + st.goCount[i] : '') + '</span>' +
          '<span class="gt-counts">광 ' + sc.gwangCount + ' · 열끗 ' + sc.yeolCount + ' · 띠 ' + sc.ddiCount + ' · 피 ' + sc.piValue + '장</span>' +
          '<span class="gt-handcount">🂠 ' + hand.length + '장' + (revealed ? ' · 공개' : ' · 🔒 뒷면') + '</span>';
        if (isTurn && revealed && !st.openAll) h += '<button class="gt-hide-btn" data-gt-act="peek" data-seat="' + i + '">🙈 패 숨기기</button>';
      }
      h += '</div>';

      if (!seat.idle) {
        h += '<div class="gt-mini-row seat">' + miniGotHtml(st.got[i]) + '</div>';
        h += '<div class="gt-seat-body"><div class="gt-seat-hand ' + (revealed ? 'open' : 'locked') + (isTurn ? ' turn' : '') + '" data-gt-hand="' + i + '">';
        if (!hand.length) h += '<span class="gt-none">손패 없음</span>';
        else if (revealed) {
          var playable = isTurn && st.phase === 'play';
          hand.forEach(function (c, k) {
            h += '<div class="hw-card hand' + (playable ? ' playable' : '') + '"' + (playable ? ' data-gt-act="card" data-seat="' + i + '" data-idx="' + k + '"' : '') + ' data-month="' + c.month + '">' + cardInner(c) + '</div>';
          });
        } else {
          hand.forEach(function () { h += backDiv('hand back'); });
          if (isTurn) h += '<button class="gt-peek-btn" data-gt-act="peek" data-seat="' + i + '">👁 내 패 보기</button>';
        }
        h += '</div></div>';
        var shakable = (isTurn && revealed && st.phase === 'play') ? shakeableMonths(i) : [];
        if (shakable.length) {
          h += '<div class="gt-shake-row">';
          shakable.forEach(function (m) { h += '<button class="gt-shake-btn" data-gt-act="shake" data-month="' + m + '">🫨 ' + m + '월 흔들기 (×2)</button>'; });
          h += '</div>';
        }
      }
      h += '</div></div>';
      return h;
    }

    function centerHtml() {
      var who = curSeat();
      var hint = '';
      if (!st.ended && st.phase === 'play') {
        if (st.openAll) hint = '👁 모두 공개(연습용)';
        else if (st.peek === who) hint = '낼 패를 골라 주세요';
        else hint = '[👁 내 패 보기]를 눌러 주세요';
      }
      var h = '<div class="gt-center-box">' +
        '<div class="gt-floor-label">🀄 바닥 <span class="gt-deck-badge">🂠 덱 ' + st.deck.length + '장</span>' +
        (totalShake() ? '<span class="gt-mult-badge">✖ 배수 ' + Math.pow(2, totalShake()) + '</span>' : '') +
        '</div>' +
        '<div class="gt-floor-cards">';
      st.piles.forEach(function (p) {
        h += '<div class="gt-pile" data-month="' + p.month + '">';
        p.cards.forEach(function (c) { h += cardDiv(c, 'pile'); });
        h += '<span class="gt-pile-badge">뻑 ' + p.month + '월 ×3</span></div>';
      });
      st.floor.forEach(function (c) { h += cardDiv(c, 'floor'); });
      if (!st.floor.length && !st.piles.length) h += '<span class="gt-none">바닥이 비어 있어요</span>';
      h += '</div>';
      h += '<div class="gt-turn-banner' + (st.ended ? ' done' : '') + '" data-turn-notice="1"><span class="gt-turn-main">' + esc(st.turnNotice) + '</span>' +
        (hint ? '<span class="gt-turn-hint">' + esc(hint) + '</span>' : '') + '</div>';
      var msg = st.lastResult ? st.lastResult.msg : st.message;
      if (msg) h += '<div class="gt-msg">' + msg + '</div>';
      h += '<div class="gt-center-tools"><button class="gt-small-btn" data-gt-act="setup">⚙ 인원 다시 선택</button></div>';
      h += '</div>';
      return h;
    }

    function render() {
      if (!st) return;
      var html = '<div class="gostop-wrap table-wrap count-' + st.count + '" data-count="' + st.count + '">';
      html += '<div class="gt-stage">';
      for (var s = 0; s < st.count; s++) html += seatHtml(s);
      html += centerHtml();

      /* 결정 모달 (현재 플레이어 방향으로 회전) */
      if (st.phase === 'decide' && st.decideSeat >= 0 && !st.ended) {
        var ds = st.decideSeat, dsc = evalGostop(st.got[ds]);
        var drot = st.seats[ds].rot;
        html += '<div class="gt-modal"><div class="gt-modal-card" style="transform: rotate(' + drot + 'deg)">' +
          '<div class="gt-modal-title">🎉 ' + esc(nm(ds)) + ' ' + dsc.total + '점! 고 또는 스톱</div>' +
          '<div class="gt-modal-chips">' + dsc.items.map(function (it) { return '<span class="gt-score-chip">' + it.label + ' ' + it.pts + '점</span>'; }).join('') + '</div>' +
          (st.goCount[ds] ? '<div class="gt-modal-note">지금까지 고 ' + st.goCount[ds] + '회</div>' : '') +
          '<div class="gt-modal-btns">' +
          '<button class="gt-modal-btn stop" data-gt-act="stop">🛑 스톱 (이기기)<small>' + (ds === 0 ? '+' + fmt(dsc.total * POINTS_PER_SCORE) + ' P' : '점수 ' + dsc.total + '점으로 승리') + '</small></button>' +
          '<button class="gt-modal-btn go" data-gt-act="go">🔥 고 (계속하기)<small>배수·점수 올리기</small></button>' +
          '</div></div></div>';
      }

      /* 결산 모달 (승리 좌석 방향으로 회전) */
      if (st.phase === 'settle' && st.settlement) {
        var s = st.settlement;
        var title, sub, big, srot = 0;
        if (s.draw) {
          title = '😮 나가리 (무승부)';
          sub = '덱이 모두 떨어져 아무도 스톱하지 못했어요.';
          big = '0 P';
        } else if (s.chongtong) {
          srot = st.seats[s.winner].rot;
          title = '🀄 총통! ' + esc(s.winnerName) + ' 같은 달 4장!';
          sub = '같은 달 4장을 손에 받으면 바로 승리합니다. (10점)';
          big = s.winner === 0 ? '+' + fmt(s.pts) + ' P 적립' : '총통 승리!';
        } else if (s.winner === 0) {
          srot = st.seats[0].rot;
          title = '🏆 승리! ' + esc(s.winnerName) + ' ' + s.finalScore + '점';
          sub = '스톱! 1번 어르신이 이겼습니다.';
          big = '+' + fmt(s.pts) + ' P 적립 (10P = 1원)';
        } else {
          srot = st.seats[s.winner].rot;
          title = '🏆 ' + esc(s.winnerName) + ' 승리! (' + s.finalScore + '점)';
          sub = esc(s.winnerName) + '이(가) 먼저 스톱했어요. 다음 판도 화이팅!';
          big = '승리 점수 ' + s.finalScore + '점';
        }
        html += '<div class="gt-modal"><div class="gt-modal-card settle" style="transform: rotate(' + srot + 'deg)">' +
          '<div class="gt-modal-title">' + title + '</div>' +
          '<div class="gt-modal-sub">' + sub + '</div>' +
          '<div class="gt-notes">' + (s.notes || []).map(function (n) { return '<span class="gt-note-chip">' + n + '</span>'; }).join('') + '</div>';
        if (!s.draw && !s.chongtong) {
          html += '<div class="gt-calc-line">기본 ' + s.base + '점' + (s.go ? ' + ' + s.go + '고 ' + s.go + '점' : '') + ' = ' + s.score + '점 × 배수 ' + s.mult + ' = <b>' + s.finalScore + '점</b></div>';
          if (s.losers && s.losers.length) {
            html += '<div class="gt-modal-sub">다른 좌석: ' + s.losers.map(function (l) { return esc(l.name) + ' ' + l.score + '점'; }).join(' · ') + '</div>';
          }
        }
        html += '<div class="gt-big-pts' + (s.winner === 0 ? ' win' : '') + '">' + big + '</div>' +
          '<div class="gt-modal-btns"><button class="gt-modal-btn stop" data-gt-act="finish">확인</button></div>' +
          '</div></div>';
      }

      html += '</div></div>';
      body.innerHTML = html;
      bindLongPress();
    }

    /* 내 차례에 잠긴 손패를 길게 누르면(0.5초) 내 패를 엶 */
    function bindLongPress() {
      var hEl = body.querySelector('.gt-seat-hand.locked.turn');
      if (!hEl) return;
      var seat = Number(hEl.getAttribute('data-gt-hand'));
      var tm = null;
      function clear() { if (tm) { clearTimeout(tm); tm = null; } }
      hEl.addEventListener('pointerdown', function (ev) {
        if (ev.target.closest && ev.target.closest('[data-gt-act]')) return;
        clear();
        tm = setTimeout(function () {
          tm = null;
          if (st && !st.ended && st.phase === 'play' && curSeat() === seat && !st.openAll) {
            st.peek = seat;
            ui.sfx('pop');
            render();
          }
        }, 500);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (evt) { hEl.addEventListener(evt, clear); });
    }

    function finishToResult(s) {
      if (!s) return;
      var title = '고스톱 결과';
      var scoreText = '';
      var msg = '';
      if (s.draw) { title = '나가리 (무승부)'; scoreText = '0 P'; msg = (s.notes || []).join(' '); }
      else if (s.chongtong) {
        title = s.winner === 0 ? '🀄 총통 승리!' : '🀄 ' + s.winnerName + ' 총통';
        scoreText = s.winner === 0 ? '+' + fmt(s.pts) + ' P' : '총통 10점';
        msg = s.winnerName + ' 총통 10점';
      } else if (s.winner === 0) {
        title = '🏆 고스톱 승리!'; scoreText = s.finalScore + '점 · +' + fmt(s.pts) + ' P 적립'; msg = (s.notes || []).join(' / ');
      } else {
        title = '🏆 ' + s.winnerName + ' 승리!'; scoreText = s.finalScore + '점'; msg = (s.notes || []).join(' / ');
      }
      ui.finish({
        title: title,
        icon: s.winner === 0 ? '🏆' : (s.draw ? '😮' : '🀄'),
        scoreText: scoreText, msg: msg, speak: false
      });
    }

    /* 이벤트 위임 */
    body.onchange = null;
    body.onclick = function (ev) {
      var el = ev.target.closest ? ev.target.closest('[data-gt-act]') : null;
      if (!el) return;
      var act = el.getAttribute('data-gt-act');
      if (act === 'peek') {
        ui.sfx('tap');
        togglePeek(Number(el.getAttribute('data-seat')));
      } else if (act === 'card') {
        var si = Number(el.getAttribute('data-seat'));
        var idx = Number(el.getAttribute('data-idx'));
        if (!st || st.ended || st.phase !== 'play' || curSeat() !== si) return;
        if (!(st.openAll || st.peek === si)) return;   /* 가림막: 내 패를 연 상태에서만 낼 수 있음 */
        ui.sfx('tap');
        playCard(si, idx);
      } else if (act === 'shake') {
        if (curSeat() >= 0 && (st.openAll || st.peek === curSeat())) doShake(curSeat(), Number(el.getAttribute('data-month')));
      } else if (act === 'go') {
        ui.sfx('tap'); decideGo();
      } else if (act === 'stop') {
        ui.sfx('tap'); decideStop();
      } else if (act === 'finish') {
        ui.sfx('tap'); finishToResult(st.settlement);
      } else if (act === 'setup') {
        ui.sfx('tap'); showSetup(body, ui, session);
      }
    };

    newGame();
  }

  /* ============================================================
     3) 시작 화면 — 인원 선택 (1~4인) + 가림막/연습 옵션
     ============================================================ */
  var setupSel = { openAll: false, gwangpali: false };

  function modeBtn(count, emoji, name, sub) {
    return '<button class="gt-mode-btn m' + count + '" data-gt-act="start" data-count="' + count + '">' +
      '<span class="gt-mode-emoji">' + emoji + '</span>' +
      '<span class="gt-mode-name">' + name + '</span>' +
      '<span class="gt-mode-sub">' + sub + '</span></button>';
  }

  function matchGoBtn(kind, emoji, name, sub) {
    return '<button class="gt-matchgo-btn ' + kind + '" data-gt-matchgo="' + kind + '">' +
      '<span class="gt-matchgo-emoji">' + emoji + '</span>' +
      '<span class="gt-matchgo-name">' + name + '</span>' +
      '<span class="gt-matchgo-sub">' + sub + '</span></button>';
  }

  function showSetup(body, ui, session) {
    var html = '<div class="gostop-wrap setup-wrap">' +
      '<div class="gt-setup-card">' +
      '<div class="gt-setup-title">🀄 진짜 고스톱 — 맞고(2인)부터 골라요</div>' +
      '<div class="gt-setup-desc">가정에서 가장 많이 하는 <b>맞고(2인)</b>는 아래에서 <b>AI랑</b> 또는 <b>친구랑</b> 골라요. 3인·4인 테이블과 온라인 대전은 그 아래에 있어요.</div>' +
      '<div class="gt-matchgo-grid">' +
        matchGoBtn('ai', '🤖', 'AI랑 하기', '혼자서 AI 상대와 바로 맞고 · 10장씩 · 바닥 8장 · 7점부터 고/스톱') +
        matchGoBtn('friend', '👥', '친구랑 하기 (2인 맞고)', '둘이서 한 화면 또는 각자 폰으로 · 가리기 / QR로 따로 보기') +
      '</div>' +
      '<div class="gt-setup-sub">👇 3인·4인 테이블 · 📱 QR 컨트롤러 · 🌐 온라인 대전</div>' +
      '<div class="gt-online-row">' +
        '<button class="gt-online-btn qr" data-gt-online="qr"><span class="gt-online-ico">📱</span><span><b>📱 폰으로 내 패 보기 (QR 컨트롤러)</b><small>2~4인 · 테이블에 방 코드·QR 표시 · 각자 폰으로 내 손패만 크게 보고 터치로 내기</small></span></button>' +
        '<button class="gt-online-btn online" data-gt-online="online"><span class="gt-online-ico">🌐</span><span><b>🌐 온라인 대전</b><small>방 만들기 · 방 번호로 참가 · 2~4인 · 실시간 동기화 · 🎤 음성/💬 대화</small></span></button>' +
      '</div>' +
      '<div class="gt-setup-grid">' +
      modeBtn(3, '📐', '3인 (3면 테이블)', '아래 · 왼쪽 · 위 3면 · 7장씩 · 바닥 6장 · 3점부터 고/스톱') +
      modeBtn(4, '🎴', '4인 (4면 테이블)', '상·하·좌·우 4면 · 7장씩 · 바닥 6장 · 3점부터 고/스톱') +
      '</div>' +
      '<div class="gt-setup-opts">' +
      '<label class="gt-opt"><input type="checkbox" data-gt-opt="openAll"' + (setupSel.openAll ? ' checked' : '') + '><span>👁 모두 공개 (연습용)</span></label>' +
      '<label class="gt-opt"><input type="checkbox" data-gt-opt="gwangpali"' + (setupSel.gwangpali ? ' checked' : '') + '><span>😴 4인에서 3인 플레이 + 1명 쉬기 (광팔기)</span></label>' +
      '</div>' +
      '<div class="gt-setup-rule">🔒 <b>가림막</b> — 친구랑 하는 2인 맞고(가리기)와 3~4인 테이블은 모든 손패가 뒷면으로 잠깁니다. 내 차례가 되면 내 좌석에 뜨는 <b>[👁 내 패 보기]</b>를 눌러(또는 손패를 길게 눌러) 내 패만 앞면으로 확인하세요. 패를 1장 내면 <b>즉시 다시 모든 손패가 뒷면으로 잠기고</b> 다음 차례가 안내됩니다.</div>' +
      '</div></div>';
    body.innerHTML = html;
    body.onchange = function (ev) {
      var t = ev.target;
      if (!t || !t.getAttribute) return;
      var k = t.getAttribute('data-gt-opt');
      if (!k) return;
      setupSel[k] = !!t.checked;
      ui.sfx('tap');
    };
    body.onclick = function (ev) {
      var mg = ev.target.closest ? ev.target.closest('[data-gt-matchgo]') : null;
      if (mg) {
        var mkind = mg.getAttribute('data-gt-matchgo');
        ui.sfx('pop');
        if (mkind === 'ai') startAIMode(body, ui, session);
        else if (mkind === 'friend') showFriendMatchGo(body, ui, session);
        return;
      }
      var onl = ev.target.closest ? ev.target.closest('[data-gt-online]') : null;
      if (onl) {
        var kind = onl.getAttribute('data-gt-online');
        ui.sfx('pop');
        if (kind === 'qr' && window.SPECIAL_GOSTOP_ONLINE) window.SPECIAL_GOSTOP_ONLINE.startQrChoose(body, ui, session);
        else if (kind === 'online' && window.SPECIAL_GOSTOP_ONLINE) window.SPECIAL_GOSTOP_ONLINE.startOnlineLobby(body, ui, session);
        return;
      }
      var el = ev.target.closest ? ev.target.closest('[data-gt-act="start"]') : null;
      if (!el) return;
      var count = Number(el.getAttribute('data-count'));
      ui.sfx('pop');
      if (count === 1) startAIMode(body, ui, session);
      else startTableMode(body, ui, session, count, { openAll: setupSel.openAll, gwangpali: setupSel.gwangpali });
    };
  }

  /* v4.2: 친구랑 하기 (2인 맞고) — 패 숨김 방식 2가지 선택 카드 */
  function showFriendMatchGo(body, ui, session) {
    var html = '<div class="gostop-wrap setup-wrap">' +
      '<div class="gt-setup-card">' +
      '<div class="gt-setup-title">👥 친구랑 하기 — 2인 맞고</div>' +
      '<div class="gt-setup-desc">패 숨김 방식을 골라 주세요. 둘 다 <b>10장씩 · 바닥 8장 · 7점부터 고/스톱</b>으로 똑같이 진행돼요.</div>' +
      '<div class="gt-matchgo-grid">' +
        '<button class="gt-matchgo-btn cover" data-gt-friend="cover"><span class="gt-matchgo-emoji">👁</span><span class="gt-matchgo-name">가리기 (터치 가림막)</span><span class="gt-matchgo-sub">한 화면에서 앞·뒤로 마주 앉아 내 차례에만 [👁 내 패 보기]로 내 손패 확인</span></button>' +
        '<button class="gt-matchgo-btn qr" data-gt-friend="qr"><span class="gt-matchgo-emoji">📱</span><span class="gt-matchgo-name">QR로 따로 보기</span><span class="gt-matchgo-sub">각자 스마트폰으로 QR을 찍어 내 손패만 폰에서 크게 보고 터치로 내기 · 간편 한마디 12종</span></button>' +
      '</div>' +
      '<div class="gt-setup-rule">📱 <b>QR로 따로 보기</b> — 테이블 화면에 방 코드와 QR이 뜹니다. 두 분이 각자 폰 카메라로 QR을 찍으면 <b>내 손패만 보이는 컨트롤러</b>가 열리고, 모두 접속하면 자동으로 시작됩니다.</div>' +
      '<div class="gt-friend-actions"><button class="gt-friend-back" data-gt-friend-back="1">← 맞고 선택으로 돌아가기</button></div>' +
      '</div></div>';
    body.innerHTML = html;
    body.onchange = null;
    body.onclick = function (ev) {
      var f = ev.target.closest ? ev.target.closest('[data-gt-friend]') : null;
      if (f) {
        var k = f.getAttribute('data-gt-friend');
        ui.sfx('pop');
        if (k === 'cover') {
          startTableMode(body, ui, session, 2, { openAll: setupSel.openAll, gwangpali: false });
        } else if (k === 'qr') {
          if (window.SPECIAL_GOSTOP_ONLINE && window.SPECIAL_GOSTOP_ONLINE.startQrHost) {
            window.SPECIAL_GOSTOP_ONLINE.startQrHost(body, ui, session, 2);
          } else if (window.SPECIAL_GOSTOP_ONLINE) {
            window.SPECIAL_GOSTOP_ONLINE.startQrChoose(body, ui, session);
          }
        }
        return;
      }
      var back = ev.target.closest ? ev.target.closest('[data-gt-friend-back]') : null;
      if (back) { ui.sfx('tap'); showSetup(body, ui, session); }
    };
  }

  window.SPECIAL_GOSTOP = {
    start: showSetup,
    showFriendMatchGo: showFriendMatchGo,
    _evalGostop: evalGostop,
    _settleScore: settleScore,
    _settleMultiScore: settleMultiScore,
    POINTS_PER_SCORE: POINTS_PER_SCORE
  };
})();
