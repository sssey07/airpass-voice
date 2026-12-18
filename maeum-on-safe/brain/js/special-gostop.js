/* ============================================================
   special-gostop.js — 진짜 룰 고스톱(맞고) 1:1 AI 대전
   - 화투 48장 + 보너스 쌍피(49장), 10장씩 + 바닥 8장 + 덱
   - 쪽 / 뻑 / 따닥(폭탄) / 뻑 먹기 / 흔들기 / 보너스패
   - 7점 이상 시 고 / 스톱, 고·피박·광박·멍따·고박 배수
   - 정식 족보: 오광15·사광4·삼광3·비삼광2·고도리5·홍단/청단/초단 각3
             · 열끗 5장~ · 띠 5장~ · 피 10장~(쌍피=2장)
   - 승리 시 점당 1,000 포인트 적립 (게임 코인 전용 · 상품 할인 불가)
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

  /* 스톱 시 최종 점수 계산 (순수 함수 — 테스트 가능) */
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

  /* ---------------- 게임 엔진 ---------------- */
  function start(body, ui, session) {
    var st = null;
    var POINTS = null;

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
          '<button class="gt-modal-btn stop" data-hw-act="stop">🛑 스톱 (이기기)<small>+' + fmt(sc.total * POINTS_PER_SCORE) + ' 코인</small></button>' +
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
          big = '0 코인';
        } else if (s.chongtong) {
          title = s.winner === 'me' ? '🀄 총통! 같은 달 4장!' : '🤖 상대가 총통!';
          sub = '같은 달 4장을 손에 받으면 바로 승리합니다. (10점)';
          big = s.winner === 'me' ? '+' + fmt(s.pts) + ' 코인 적립' : '0 코인';
        } else if (s.winner === 'me') {
          title = '🏆 승리! ' + s.finalScore + '점';
          sub = '스톱! 내가 이겼습니다.';
          big = '+' + fmt(s.pts) + ' 게임 코인 적립';
        } else {
          title = '🤖 상대 승리 (' + s.finalScore + '점)';
          sub = '상대가 먼저 스톱했어요. 다음 판에 도전!';
          big = '0 코인';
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
      if (s.draw) { title = '나가리 (무승부)'; scoreText = '0 코인'; msg = s.notes.join(' '); }
      else if (s.chongtong) { title = s.winner === 'me' ? '🀄 총통 승리!' : '상대 총통'; scoreText = s.winner === 'me' ? '+' + fmt(s.pts) + ' 코인' : '0 코인'; msg = '총통 10점'; }
      else if (s.winner === 'me') { title = '🏆 고스톱 승리!'; scoreText = s.finalScore + '점 · +' + fmt(s.pts) + ' 코인 적립'; msg = (s.notes || []).join(' / '); }
      else { title = '🤖 상대 승리'; scoreText = s.finalScore + '점'; msg = '아쉽지만 다음 판에 다시 도전해 보세요!'; }
      ui.finish({ title: title, icon: s.winner === 'me' ? '🏆' : (s.draw ? '😮' : '🤖'), scoreText: scoreText, msg: msg, speak: false });
    }

    newGame();
  }

  window.SPECIAL_GOSTOP = { start: start, _evalGostop: evalGostop, _settleScore: settleScore, POINTS_PER_SCORE: POINTS_PER_SCORE };
})();
