/* ============================================================
   engines-arcade2.js — 힐링·놀이·리듬·방어 게임 엔진 (파트 2)
   ============================================================ */
(function () {
  'use strict';
  var A = window.BRAIN_APP;
  var Engines = window.Engines = window.Engines || {};
  var el = A.el, esc = A.esc, randInt = A.randInt, pick = A.pick, shuffle = A.shuffle,
      sample = A.sample, sfx = A.sfx, stripTags = A.stripTags;

  function floatPts(container, x, y, text, minus) {
    var f = el('div', 'float-pts' + (minus ? ' minus' : ''), text);
    f.style.left = x + 'px'; f.style.top = y + 'px';
    container.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.remove(); }, 800);
  }
  function rectOf(e) { return e.getBoundingClientRect(); }
  function fmtT(t) { return t.toFixed(1) + '초'; }

  /* ============================================================
     20. 고스톱 맞히기 (서서 치는 고! · 다함께 쓰리고)
     cfg: { turns, target, coop }
     ============================================================ */
  var HWATU = [
    { m: 1, emoji: '🌲', name: '송학' }, { m: 2, emoji: '🌸', name: '매화' }, { m: 3, emoji: '🌞', name: '벚꽃' },
    { m: 4, emoji: '🌿', name: '등나무' }, { m: 5, emoji: '🪻', name: '난초' }, { m: 6, emoji: '🌷', name: '모란' },
    { m: 7, emoji: '🌹', name: '홍단' }, { m: 8, emoji: '⛰️', name: '공산' }, { m: 9, emoji: '🌼', name: '국화' },
    { m: 10, emoji: '🍁', name: '단풍' }, { m: 11, emoji: '🍂', name: '오동' }, { m: 12, emoji: '🌧️', name: '비' }
  ];
  function hwatuCard(h, center) {
    return '<span class="fc-emoji">' + h.emoji + '</span><span>' + h.m + '월 ' + h.name + '</span>';
  }
  Engines.gostopMatch = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var turnsMax = cfg.turns || 10;
    var target = cfg.target || null;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '가운데에 뒤집힌 패와 <b>같은 월(같은 그림)</b>의 패를 손에서 골라 터치하세요!');
    var board = el('div', 'board-area');
    board.style.background = 'linear-gradient(180deg,#fef9c3 0%,#dcfce7 100%)';
    var centerLabel = el('div', 'arcade-hint', '🃏 뒤집힌 패');
    centerLabel.style.background = 'transparent'; centerLabel.style.border = 'none';
    var centerRow = el('div', 'fruit-row');
    var handLabel = el('div', 'arcade-hint', '✋ 내 패 — 같은 월을 골라 터치!');
    handLabel.style.background = 'transparent'; handLabel.style.border = 'none';
    var handRow = el('div', 'fruit-row');
    board.appendChild(centerLabel); board.appendChild(centerRow); board.appendChild(handLabel); board.appendChild(handRow);
    wrap.appendChild(hint); wrap.appendChild(board);
    body.appendChild(wrap);

    var hand = [], center = null, turn = 0, score = 0, locked = false;
    ui.setScore('⭐ 0점');

    function randomMonth() { return HWATU[randInt(0, HWATU.length - 1)]; }
    function deal() {
      hand = [];
      for (var i = 0; i < 5; i++) hand.push(randomMonth());
    }
    function nextTurn() {
      if (turn >= turnsMax) { finish(); return; }
      locked = false;
      center = pick(hand);
      render();
      ui.setScore((target ? '🤝 ' + score + ' / ' + target + '점' : '⭐ ' + score + '점'));
      ui.setInfo('차례 ' + (turn + 1) + ' / ' + turnsMax);
      ui.say('가운데 패와 같은 월의 패를 골라 주세요');
    }
    function render() {
      centerRow.innerHTML = '<div class="fruit-card center">' + hwatuCard(center, true) + '</div>';
      handRow.innerHTML = '';
      hand.forEach(function (h, i) {
        var b = el('button', 'fruit-card', hwatuCard(h, false));
        b.type = 'button';
        b.addEventListener('click', function () { pickHand(i, b); });
        handRow.appendChild(b);
      });
    }
    function pickHand(i, btn) {
      if (locked || !center) return;
      var h = hand[i];
      if (h.m === center.m) {
        locked = true;
        score += 20;
        ui.setScore((target ? '🤝 ' + score + ' / ' + target + '점' : '⭐ ' + score + '점'));
        sfx('good');
        ui.flash('맞는 패입니다! 👏 +20점', true);
        btn.style.background = '#bbf7d0';
        hand.splice(i, 1);
        hand.push(randomMonth());
        turn++;
        s.setTimeout(nextTurn, 750);
      } else {
        sfx('bad');
        btn.classList.add('bad');
        ui.flash('같은 월(그림)의 패를 골라 주세요', false);
        s.setTimeout(function () { btn.classList.remove('bad'); }, 350);
      }
    }
    function finish() {
      if (target) {
        var ok = score >= target;
        ui.finish({
          icon: ok ? '🎉' : '🤝',
          title: ok ? '쓰리고 성공! 다 함께 해냈어요!' : '아쉬워요! 조금만 더 모으면 돼요',
          scoreText: score + '점 / 목표 ' + target + '점', score: score,
          msg: ok ? '모두가 한 팀이 되어 목표 점수를 달성했어요!' : '다음에는 꼭 달성해 보아요!'
        });
      } else {
        var matched = score / 20;
        ui.finish({
          icon: '🀄', title: '고! 참 잘했어요!',
          scoreText: score + '점', score: score,
          msg: '맞는 패 ' + matched + '쌍을 찾았습니다!'
        });
      }
    }
    deal();
    nextTurn();
  };

  /* ============================================================
     21. 윷놀이 (컴퓨터와 1:1)
     ============================================================ */
  Engines.yutNori = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var FINISH = 9; // 0..9 (9 = 결승선)
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '<b>윷을 던져</b> 말을 옮기고, 모든 말을 결승선에 먼저 들여보내면 이겨요!');
    var board = el('div', 'board-area');
    var yutResult = el('div', 'yut-result', '🪵 윷을 던져 보세요!');
    var track = el('div', 'yut-track');
    var playerRow = el('div', 'fruit-row');
    var aiRow = el('div', 'fruit-row');
    board.appendChild(yutResult); board.appendChild(track); board.appendChild(playerRow); board.appendChild(aiRow);
    wrap.appendChild(hint); wrap.appendChild(board);
    body.appendChild(wrap);

    var YUT = [
      { name: '도', steps: 1, icon: '🔵', prob: 0.30 },
      { name: '개', steps: 2, icon: '🔵🔵', prob: 0.30 },
      { name: '걸', steps: 3, icon: '🔵🔵🔵', prob: 0.20 },
      { name: '윷', steps: 4, icon: '🔴🔴🔴🔵', prob: 0.10 },
      { name: '모', steps: 5, icon: '🔴🔴🔴🔴', prob: 0.10 }
    ];
    var player = [0, 0, 0, 0], ai = [0, 0, 0, 0];
    var playerDone = function () { return player.filter(function (p) { return p >= FINISH; }).length; };
    var aiDone = function () { return ai.filter(function (p) { return p >= FINISH; }).length; };
    var phase = 'throw', currentSteps = 0, currentYut = null, over = false;

    function rollYut() {
      var r = Math.random(), acc = 0;
      for (var i = 0; i < YUT.length; i++) { acc += YUT[i].prob; if (r <= acc) return YUT[i]; }
      return YUT[0];
    }
    function renderTrack() {
      track.innerHTML = '';
      for (var i = 0; i <= FINISH; i++) {
        var cell = el('div', 'yut-cell' + (i === FINISH ? ' finish' : ''), i === FINISH ? '🏁' : String(i + 1));
        var pCount = player.filter(function (p) { return Math.min(p, FINISH) === i; }).length;
        var aCount = ai.filter(function (p) { return Math.min(p, FINISH) === i; }).length;
        var pieces = '';
        for (var a = 0; a < aCount; a++) pieces += '<span class="piece" style="left:' + (a * 12) + 'px;top:-2px">🔴</span>';
        for (var b = 0; b < pCount; b++) pieces += '<span class="piece" style="left:' + (b * 12) + 'px;bottom:-2px">🔵</span>';
        cell.innerHTML = (i === FINISH ? '🏁' : i + 1) + pieces;
        track.appendChild(cell);
      }
    }
    function renderPieces() {
      playerRow.innerHTML = '';
      player.forEach(function (p, i) {
        var done = p >= FINISH;
        var b = el('button', 'fruit-card' + (phase === 'move' && !done && !over ? '' : ' center'), '<span class="fc-emoji">🐎</span><span>내 ' + (i + 1) + '번 말 · ' + (done ? '완주!' : (Math.min(p, FINISH) + '칸')) + '</span>');
        b.type = 'button';
        if (phase === 'move' && !done && !over) b.addEventListener('click', function () { movePlayerPiece(i); });
        else b.style.opacity = '0.75';
        playerRow.appendChild(b);
      });
      aiRow.innerHTML = ai.map(function (p, i) {
        return '<span class="arc-stat">🤖 컴퓨터 ' + (i + 1) + '번 · ' + (p >= FINISH ? '완주!' : (p + '칸')) + '</span>';
      }).join('');
      ui.setScore('🔵 내 말 ' + playerDone() + '/4 · 🔴 컴퓨터 ' + aiDone() + '/4');
    }
    function updateAll() { renderTrack(); renderPieces(); }

    var throwBtn = el('button', 'big-pad primary', '🪵 윷 던지기');
    throwBtn.type = 'button';
    var bar = el('div', 'pad-bar c1');
    bar.appendChild(throwBtn);
    wrap.appendChild(bar);

    function randomPlayerPiece() {
      var best = -1, bestPos = -1;
      player.forEach(function (p, i) { if (p < FINISH && p > bestPos) { bestPos = p; best = i; } });
      return best;
    }

    throwBtn.addEventListener('click', function () {
      if (over || phase !== 'throw') return;
      var y = rollYut();
      currentYut = y; currentSteps = y.steps;
      yutResult.innerHTML = y.icon + ' <b>' + y.name + '</b>! ' + y.steps + '칸 이동';
      sfx(y.steps >= 4 ? 'good' : 'tap');
      ui.say(y.name + '! ' + y.steps + '칸 이동합니다');
      phase = 'move';
      renderPieces();
    });

    function movePlayerPiece(i) {
      if (over || phase !== 'move') return;
      player[i] = Math.min(FINISH, player[i] + currentSteps);
      sfx('pop');
      if (player[i] >= FINISH) ui.flash('말 ' + (i + 1) + '번 완주! 🎉', true);
      else ui.flash('말 ' + (i + 1) + '번이 ' + player[i] + '칸으로!', true);
      updateAll();
      if (playerDone() === 4) { endGame('player'); return; }
      phase = 'ai';
      s.setTimeout(aiTurn, 900);
    }

    function aiTurn() {
      if (over) return;
      var y = rollYut();
      yutResult.innerHTML = '🤖 컴퓨터: ' + y.icon + ' <b>' + y.name + '</b>! (' + y.steps + '칸)';
      sfx('tick');
      // 컴퓨터는 가장 앞선 말을 옮긴다
      var best = -1, bestPos = -1;
      ai.forEach(function (p, i) { if (p < FINISH && p > bestPos) { bestPos = p; best = i; } });
      if (best >= 0) ai[best] = Math.min(FINISH, ai[best] + y.steps);
      updateAll();
      if (aiDone() === 4) { endGame('ai'); return; }
      s.setTimeout(function () {
        if (over) return;
        phase = 'throw';
        yutResult.innerHTML = '🪵 내 차례! 윷을 던져 보세요!';
        renderPieces();
      }, 850);
    }

    function endGame(winner) {
      over = true;
      ui.finish({
        icon: winner === 'player' ? '🏆' : '🤖',
        title: winner === 'player' ? '내가 이겼어요!' : '컴퓨터가 이겼어요!',
        scoreText: winner === 'player' ? '내 말 4개 완주!' : '내 말 ' + playerDone() + '/4 완주',
        score: playerDone(),
        msg: winner === 'player' ? '모든 말이 먼저 결승선에 도착했어요!' : '다시 한 번 도전해 보세요!'
      });
    }

    updateAll();
  };

  /* ============================================================
     22. 우리 동네 풋살 (내려오는 공 막기)
     ============================================================ */
  Engines.soccerBlock = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 40;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '골대 앞에서 <b>내려오는 공을 터치</b>해 막으세요! ⭐황금공·색깔공은 시간이 늘어나요!');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#86efac 0%,#4ade80 45%,#bbf7d0 100%)';
    wrap.appendChild(hint); wrap.appendChild(area); body.appendChild(wrap);

    var goal = el('div', '', '🥅');
    goal.style.cssText = 'position:absolute;left:0;right:0;bottom:1%;text-align:center;font-size:4rem;line-height:1;z-index:2;pointer-events:none;';
    area.appendChild(goal);

    var balls = [], score = 0, blocked = 0, timer = null;
    ui.setScore('🥅 0점');

    function spawn() {
      if (!s.alive) return;
      var r = rectOf(area);
      if (r.width < 20) return;
      var size = Math.max(36, Math.min(Math.min(r.width, r.height) * 0.14, 120));
      var kind = Math.random() < 0.12 ? 'golden' : (Math.random() < 0.16 ? 'color' : 'normal');
      var emoji = kind === 'golden' ? '⭐' : kind === 'color' ? pick(['🔴', '🔵', '🟣']) : '⚽';
      var b = el('button', 'target' + (kind === 'golden' ? ' golden' : ''), emoji);
      b.type = 'button';
      var x = 8 + Math.random() * 84, y = -10;
      var speed = 24 + Math.random() * 12 + Math.min(12, (duration - (timer ? timer.remain : duration)) * 0.25);
      b.style.width = size + 'px'; b.style.height = size + 'px'; b.style.fontSize = Math.round(size * 0.78) + 'px';
      b.style.marginLeft = (-size / 2) + 'px'; b.style.marginTop = (-size / 2) + 'px';
      b.style.left = x + '%'; b.style.top = y + '%';
      var o = { el: b, x: x, y: y, speed: speed, kind: kind };
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var rr = rectOf(area);
        blocked++;
        var pts = kind === 'golden' ? 30 : (kind === 'color' ? 20 : 10);
        score += pts;
        if (kind !== 'normal') {
          if (timer) timer.add(kind === 'golden' ? 3 : 2);
          ui.flash(kind === 'golden' ? '⭐ 황금공! 시간 +3초' : '색깔공! 시간 +2초', true);
        }
        ui.setScore('🥅 ' + score + '점');
        sfx('pop');
        floatPts(area, ev.clientX - rr.left, ev.clientY - rr.top, '+' + pts);
        b.remove();
        balls = balls.filter(function (q) { return q !== o; });
      });
      area.appendChild(b);
      balls.push(o);
    }

    var spawnIv = s.setInterval(spawn, 600);
    var tickIv = s.setInterval(function () {
      if (!s.alive) return;
      for (var i = balls.length - 1; i >= 0; i--) {
        var o = balls[i];
        o.y += o.speed * 0.05 * 1.5;
        o.el.style.top = o.y + '%';
        if (o.y >= 90) {
          o.el.remove(); balls.splice(i, 1);
          sfx('bad');
          ui.flash('골… 다음 공은 꼭 막아요!', false);
        }
      }
    }, 50);

    timer = ui.startTimer(duration, function () {
      s.clearInterval(spawnIv); s.clearInterval(tickIv);
      balls.forEach(function (o) { o.el.remove(); }); balls = [];
      ui.finish({
        icon: '⚽', title: '우리 동네 풋살 완료!',
        scoreText: score + '점', score: score,
        msg: '공 ' + blocked + '개를 막아 ' + score + '점을 얻었어요!'
      });
    }, { warnAt: 8 });
  };

  /* ============================================================
     23. 봄여름 가을겨울 (자유 놀이)
     ============================================================ */
  Engines.seasonsPlay = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var SEASONS = {
      spring: { name: '봄', bg: 'linear-gradient(180deg,#dbeafe 0%,#fce7f3 60%,#dcfce7 100%)', emojis: ['🌸', '🌷', '🌼', '🦋', '🐝'], float: 'floaty' },
      summer: { name: '여름', bg: 'linear-gradient(180deg,#7dd3fc 0%,#bae6fd 55%,#fde68a 100%)', emojis: ['🌊', '🐚', '⛱️', '🍉', '🐬'], float: 'floaty' },
      autumn: { name: '가을', bg: 'linear-gradient(180deg,#fde68a 0%,#fdba74 60%,#fef3c7 100%)', emojis: ['🍁', '🍂', '🌰', '🍎', '🌾'], float: 'drift' },
      winter: { name: '겨울', bg: 'linear-gradient(180deg,#bfdbfe 0%,#e0f2fe 60%,#f8fafc 100%)', emojis: ['❄️', '⛄', '🎄', '🧣', '☃️'], float: 'floaty' },
      all: { name: '사계절', bg: 'linear-gradient(120deg,#dbeafe 0%,#dcfce7 35%,#fde68a 65%,#fce7f3 100%)', emojis: ['🌸', '🌊', '🍁', '❄️', '🍉', '🌰'], float: 'floaty' }
    };
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '계절을 고르고, <b>화면을 마음껏 터치</b>하며 즐겨 보세요!');
    var area = el('div', 'play-area');
    area.style.background = SEASONS.spring.bg;
    wrap.appendChild(hint); wrap.appendChild(area);
    body.appendChild(wrap);

    var cur = null, taps = 0, spawnIv = null;

    function select(key) {
      cur = SEASONS[key];
      area.style.background = cur.bg;
      area.querySelectorAll('.season-item').forEach(function (n) { n.remove(); });
      hint.innerHTML = '<b>' + cur.name + '</b> 풍경이에요. 화면을 마음껏 터치해 보세요!';
      if (spawnIv) s.clearInterval(spawnIv);
      spawnIv = s.setInterval(function () {
        if (!s.alive || !cur) return;
        var r = rectOf(area);
        var it = el('div', 'season-item', pick(cur.emojis));
        it.style.cssText = 'position:absolute;font-size:' + (2.2 + Math.random() * 1.6) + 'rem;line-height:1;pointer-events:none;z-index:1;';
        it.style.left = (5 + Math.random() * 88) + '%';
        it.style.top = (8 + Math.random() * 76) + '%';
        if (cur.float === 'drift') { it.style.animation = 'floaty 2.6s ease-in-out infinite'; }
        else { it.style.animation = 'floaty ' + (1.8 + Math.random() * 1.5) + 's ease-in-out infinite'; }
        it.style.opacity = '0.9';
        area.appendChild(it);
        s.setTimeout(function () { if (it.parentNode && area.children.length > 45) it.remove(); }, 12000);
      }, 600);
      renderPads(key);
    }

    function renderPads(key) {
      padBar.innerHTML = '';
      var keys = [['spring', '🌸 봄'], ['summer', '🌊 여름'], ['autumn', '🍁 가을'], ['winter', '❄️ 겨울'], ['all', '🌈 사계절']];
      keys.forEach(function (k) {
        var b = el('button', 'big-pad' + (k[0] === key ? ' primary' : ''), k[1]);
        b.type = 'button';
        b.style.fontSize = '1.45rem';
        b.addEventListener('click', function () { select(k[0]); });
        padBar.appendChild(b);
      });
      var stop = el('button', 'big-pad gold', '✨ 그만하기');
      stop.type = 'button'; stop.style.fontSize = '1.45rem';
      stop.addEventListener('click', function () { finish(); });
      padBar.appendChild(stop);
    }

    var padBar = el('div', 'pad-bar c3');
    padBar.style.gridTemplateColumns = 'repeat(3, 1fr)';
    wrap.appendChild(padBar);

    s.on(area, 'pointerdown', function (ev) {
      if (!cur) return;
      var r = rectOf(area);
      taps++;
      ui.setScore('🌸 ' + taps + '번 터치');
      var it = el('div', '', pick(cur.emojis));
      it.style.cssText = 'position:absolute;font-size:2.8rem;line-height:1;pointer-events:none;transform:translate(-50%,-50%);animation:pop .35s;z-index:4;';
      it.style.left = (ev.clientX - r.left) + 'px'; it.style.top = (ev.clientY - r.top) + 'px';
      area.appendChild(it);
      sfx('pop');
      s.setTimeout(function () { it.style.transition = 'opacity .8s, transform .8s'; it.style.opacity = '0'; it.style.transform = 'translate(-50%,-120%) scale(1.2)'; }, 250);
      s.setTimeout(function () { if (it.parentNode) it.remove(); }, 1200);
    });

    function finish() {
      if (spawnIv) s.clearInterval(spawnIv);
      ui.finish({
        icon: '🌿', title: '계절 풍경을 즐겼어요!',
        scoreText: '🕊️ 마음이 편안해졌어요', score: null,
        msg: '화면을 ' + taps + '번 터치하며 계절을 만끽했어요.'
      });
    }
    select('spring');
  };

  /* ============================================================
     24. 연못 속의 잉어 (힐링)
     ============================================================ */
  Engines.koiPond = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '달빛 아래 연못이에요. <b>잉어를 터치</b>하면 헤엄쳐 달아나요!');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#0f172a 0%,#1e3a8a 55%,#0c4a6e 100%)';
    wrap.appendChild(hint); wrap.appendChild(area);
    body.appendChild(wrap);

    var moon = el('div', '', '🌕');
    moon.style.cssText = 'position:absolute;right:8%;top:6%;font-size:3.4rem;line-height:1;opacity:.95;pointer-events:none;';
    area.appendChild(moon);
    var koiEmojis = ['🐟', '🐠', '🐡'];
    var fish = [];
    for (var i = 0; i < 7; i++) {
      var b = el('div', '', koiEmojis[i % 3]);
      b.style.cssText = 'position:absolute;font-size:2.6rem;line-height:1;transform:translate(-50%,-50%) scaleX(' + (Math.random() < 0.5 ? 1 : -1) + ');z-index:2;pointer-events:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4));';
      b.style.left = (10 + Math.random() * 80) + '%';
      b.style.top = (18 + Math.random() * 70) + '%';
      area.appendChild(b);
      fish.push({ el: b, x: 10 + Math.random() * 80, y: 18 + Math.random() * 70, vx: (Math.random() - 0.5) * 12, vy: (Math.random() - 0.5) * 8 });
    }
    var taps = 0, t = 0;
    ui.setScore('🐟 잉어 7마리');

    s.on(area, 'pointerdown', function (ev) {
      var r = rectOf(area);
      taps++;
      var px = (ev.clientX - r.left) / r.width * 100, py = (ev.clientY - r.top) / r.height * 100;
      // 물결
      var ripple = el('div', '', '💧');
      ripple.style.cssText = 'position:absolute;font-size:2.4rem;transform:translate(-50%,-50%);pointer-events:none;animation:pop .4s;z-index:4;';
      ripple.style.left = px + '%'; ripple.style.top = py + '%';
      area.appendChild(ripple);
      s.setTimeout(function () { ripple.style.transition = 'opacity .8s'; ripple.style.opacity = '0'; }, 200);
      s.setTimeout(function () { if (ripple.parentNode) ripple.remove(); }, 1100);
      // 근처의 잉어가 놀라 반대 방향으로 헤엄친다
      fish.forEach(function (f) {
        var dx = f.x - px, dy = f.y - py;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < 30) {
          var power = 38 / Math.max(6, d);
          f.vx += (dx / (d || 1)) * power;
          f.vy += (dy / (d || 1)) * power;
        }
      });
      sfx('tick');
      ui.setScore('💧 ' + taps + '번 터치');
      ui.setInfo('잉어 ' + fish.length + '마리');
    });

    var iv = s.setInterval(function () {
      if (!s.alive) return;
      t += 0.06;
      fish.forEach(function (f) {
        f.x += f.vx * 0.06; f.y += f.vy * 0.06;
        f.vx *= 0.985; f.vy *= 0.985;
        // 아주 천천히 다시 헤엄치도록 최소 속도
        if (Math.abs(f.vx) < 2) f.vx += (Math.random() - 0.5) * 0.6;
        if (Math.abs(f.vy) < 1.2) f.vy += (Math.random() - 0.5) * 0.5;
        if (f.x < 5) { f.x = 5; f.vx = Math.abs(f.vx); }
        if (f.x > 95) { f.x = 95; f.vx = -Math.abs(f.vx); }
        if (f.y < 12) { f.y = 12; f.vy = Math.abs(f.vy); }
        if (f.y > 94) { f.y = 94; f.vy = -Math.abs(f.vy); }
        f.el.style.left = f.x + '%'; f.el.style.top = f.y + '%';
        f.el.style.transform = 'translate(-50%,-50%) scaleX(' + (f.vx >= 0 ? 1 : -1) + ') rotate(' + (Math.sin(t * 2 + f.x) * 6) + 'deg)';
      });
    }, 60);

    var bar = el('div', 'pad-bar c1');
    var stop = el('button', 'big-pad gold', '✨ 그만 보기');
    stop.type = 'button';
    stop.addEventListener('click', function () {
      s.clearInterval(iv);
      ui.finish({ icon: '🌙', title: '연못을 바라보며 쉬었어요', scoreText: '🕊️ 마음이 평온해졌어요', score: null, msg: '잉어를 ' + taps + '번 터치했어요. 편안한 시간이었길 바랍니다.' });
    });
    bar.appendChild(stop);
    wrap.appendChild(bar);
  };

  /* ============================================================
     25. 힐링 걷기 (봄 / 가을)
     cfg: { theme, emojis[], bg, hint, label }
     ============================================================ */
  Engines.healingWalk = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var emojis = cfg.emojis || ['🌸', '🌷', '🌼'];
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', esc(cfg.hint || '화면을 터치하며 천천히 걸어 보세요.'));
    var area = el('div', 'play-area');
    area.style.background = cfg.bg || 'linear-gradient(180deg,#bae6fd 0%,#dcfce7 60%,#86efac 100%)';
    wrap.appendChild(hint); wrap.appendChild(area);
    body.appendChild(wrap);

    var steps = 0;
    var walker = el('div', '', '🚶‍♀️');
    walker.style.cssText = 'position:absolute;bottom:4%;left:8%;font-size:3.4rem;line-height:1;z-index:3;pointer-events:none;animation:floaty 1.1s ease-in-out infinite;';
    area.appendChild(walker);
    ui.setScore('👣 0걸음');

    var spawnIv = s.setInterval(function () {
      if (!s.alive) return;
      var r = rectOf(area);
      if (r.width < 20) return;
      var it = el('div', '', pick(emojis));
      var dur = 6 + Math.random() * 5;
      it.style.cssText = 'position:absolute;top:' + (8 + Math.random() * 68) + '%;font-size:' + (2 + Math.random() * 1.6) + 'rem;line-height:1;pointer-events:none;z-index:1;opacity:.92;animation:drift ' + dur + 's linear forwards;';
      it.style.left = '0';
      area.appendChild(it);
      s.setTimeout(function () { if (it.parentNode) it.remove(); }, dur * 1000 + 200);
    }, 650);

    s.on(area, 'pointerdown', function (ev) {
      var r = rectOf(area);
      steps++;
      ui.setScore('👣 ' + steps + '걸음');
      sfx('tap');
      var it = el('div', '', pick(emojis));
      it.style.cssText = 'position:absolute;font-size:2.4rem;line-height:1;pointer-events:none;transform:translate(-50%,-50%);animation:pop .35s;z-index:4;';
      it.style.left = (ev.clientX - r.left) + 'px'; it.style.top = (ev.clientY - r.top) + 'px';
      area.appendChild(it);
      s.setTimeout(function () { it.style.transition = 'opacity .9s, transform .9s'; it.style.opacity = '0'; it.style.transform = 'translate(-50%,-150%)'; }, 200);
      s.setTimeout(function () { if (it.parentNode) it.remove(); }, 1200);
      // 걸음에 맞춰 걷는 사람 위치가 조금씩 이동
      walker.style.left = (8 + (steps % 10) * 8) + '%';
      hint.innerHTML = '<b>' + esc(cfg.label || '힐링 걷기') + '</b> — ' + steps + '걸음 걸었어요. 천천히 계속 걸어 보세요!';
    });

    var bar = el('div', 'pad-bar c1');
    var stop = el('button', 'big-pad gold', '🧺 그만 걷기');
    stop.type = 'button';
    stop.addEventListener('click', function () {
      s.clearInterval(spawnIv);
      ui.finish({
        icon: '🌿', title: (cfg.label || '힐링 걷기') + '를 마쳤어요!',
        scoreText: steps + '걸음', score: steps,
        msg: '천천히 ' + steps + '걸음을 걸으며 마음을 쉬었어요.'
      });
    });
    bar.appendChild(stop);
    wrap.appendChild(bar);
  };

  /* ============================================================
     26. 볼링 (2인 · 10프레임)
     ============================================================ */
  Engines.bowling = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var TOTAL_FRAMES = cfg.frames || 10;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '힘 막대가 <b>가운데</b>에 올 때 공을 굴려 보세요! 2명이 번갈아 10프레임을 칩니다.');
    var board = el('div', 'board-area');
    board.style.background = 'linear-gradient(180deg,#e0f2fe 0%,#fef3c7 100%)';
    board.style.alignItems = 'center';
    board.style.justifyContent = 'center';
    board.style.textAlign = 'center';
    board.style.gap = '0.9rem';
    var scoreRow = el('div', 'arc-row');
    var msgEl = el('div', 'q-huge', '🎳 준비!');
    msgEl.style.fontSize = '3rem';
    var barWrap = el('div', 'progress-bar');
    barWrap.style.height = '1.8rem'; barWrap.style.position = 'relative'; barWrap.style.width = 'min(80%, 60rem)'; barWrap.style.flexShrink = '0';
    var barFill = el('i'); barFill.style.width = '0%';
    barWrap.appendChild(barFill);
    var pinsEl = el('div', '', '🎳🎳🎳🎳🎳');
    pinsEl.style.cssText = 'font-size:3.6rem;text-align:center;letter-spacing:.12em;line-height:1.1;';
    board.appendChild(scoreRow); board.appendChild(msgEl); board.appendChild(barWrap); board.appendChild(pinsEl);
    wrap.appendChild(hint); wrap.appendChild(board);
    body.appendChild(wrap);

    var scores = { A: 0, B: 0 }, frame = 1, curPlayer = 'A', rolling = false, power = 0, dir = 1, iv = null;

    function render() {
      scoreRow.innerHTML = '<span class="arc-stat" style="border-color:' + (curPlayer === 'A' ? '#2563eb' : '#e2e8f0') + '">🔵 A ' + scores.A + '점</span>' +
        '<span class="arc-stat" style="border-color:' + (curPlayer === 'B' ? '#dc2626' : '#e2e8f0') + '">🔴 B ' + scores.B + '점</span>' +
        '<span class="arc-stat">프레임 ' + frame + ' / ' + TOTAL_FRAMES + '</span>' +
        '<span class="arc-stat">차례: <b>' + curPlayer + '</b></span>';
      ui.setScore('🎳 A ' + scores.A + ' · B ' + scores.B);
    }

    var bar = el('div', 'pad-bar c1');
    var rollBtn = el('button', 'big-pad primary', '🎳 공 굴리기');
    rollBtn.type = 'button';
    bar.appendChild(rollBtn);
    wrap.appendChild(bar);

    rollBtn.addEventListener('click', function () {
      if (!rolling) {
        rolling = true; power = 0; dir = 1;
        msgEl.textContent = '힘을 조절하세요... 다시 누르면 굴려요!';
        pinsEl.textContent = '🎳🎳🎳🎳🎳';
        iv = s.setInterval(function () {
          power += dir * 2.2;
          if (power >= 100) { power = 100; dir = -1; }
          if (power <= 0) { power = 0; dir = 1; }
          barFill.style.width = power + '%';
          barFill.style.background = power > 85 ? '#16a34a' : (power > 60 ? '#eab308' : '#94a3b8');
        }, 20);
        return;
      }
      rolling = false;
      if (iv) { s.clearInterval(iv); iv = null; }
      var pins;
      if (power >= 80) pins = 10; else if (power >= 65) pins = 8; else if (power >= 50) pins = 6; else if (power >= 30) pins = 4; else pins = 2;
      if (pins === 10) { msgEl.innerHTML = '🎉 스트라이크! 10핀!'; sfx('good'); }
      else { msgEl.innerHTML = '🎳 ' + pins + '핀 쓰러짐!'; sfx('pop'); }
      pinsEl.textContent = '🎳'.repeat(pins) + '⬜'.repeat(10 - pins);
      scores[curPlayer] += pins;
      render();
      s.setTimeout(function () {
        if (curPlayer === 'A') { curPlayer = 'B'; }
        else { curPlayer = 'A'; frame++; }
        if (frame > TOTAL_FRAMES) {
          finish();
          return;
        }
        power = 0; barFill.style.width = '0%';
        msgEl.textContent = curPlayer + ' 차례! 공을 굴려 보세요';
        render();
      }, 1000);
    });

    function finish() {
      var a = scores.A, b = scores.B;
      ui.finish({
        icon: a === b ? '🤝' : '🏆',
        title: a === b ? '무승부예요!' : (a > b ? '🎉 A 승리!' : '🎉 B 승리!'),
        scoreText: 'A ' + a + '점 · B ' + b + '점', score: Math.max(a, b),
        msg: '10프레임을 모두 마쳤어요!'
      });
    }
    render();
  };

  /* ============================================================
     27. 숫자반응게임 (1~5 순서 터치)
     ============================================================ */
  Engines.numberReaction = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 30;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '<b>1 → 2 → 3 → 4 → 5</b> 순서대로 빠르게 터치하세요!');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#1e293b 0%,#334155 100%)';
    wrap.appendChild(hint); wrap.appendChild(area); body.appendChild(wrap);

    var next = 1, score = 0, rounds = 0;
    var slots = [[18, 32], [50, 28], [82, 34], [20, 72], [50, 76], [82, 70]];
    var pads = [];
    ui.setScore('⭐ 0점');

    function layoutPads() {
      area.innerHTML = '';
      pads = [];
      var chosen = shuffle(slots).slice(0, 5);
      var nums = shuffle([1, 2, 3, 4, 5]);
      chosen.forEach(function (pos, i) {
        var b = el('button', 'target', String(nums[i]));
        b.type = 'button';
        b.style.left = pos[0] + '%'; b.style.top = pos[1] + '%';
        b.style.width = 'clamp(46px, 14vh, 150px)'; b.style.height = 'clamp(46px, 14vh, 150px)';
        b.style.fontSize = 'clamp(24px, 7vh, 76px)';
        b.style.fontWeight = '900'; b.style.color = '#fff';
        b.style.background = 'radial-gradient(circle at 35% 30%, #60a5fa, #1d4ed8)';
        b.style.borderRadius = '50%';
        b.style.border = '4px solid #93c5fd';
        b.style.marginLeft = 'calc(clamp(46px, 14vh, 150px) / -2)';
        b.style.marginTop = 'calc(clamp(46px, 14vh, 150px) / -2)';
        b.style.zIndex = '3';
        b.addEventListener('click', function () { tapNum(nums[i], b); });
        area.appendChild(b);
        pads.push(b);
      });
    }

    function tapNum(n, btn) {
      if (n !== next) {
        sfx('bad');
        btn.style.animation = 'shake .3s';
        s.setTimeout(function () { btn.style.animation = ''; }, 320);
        ui.flash(next + '을(를) 터치하세요!', false);
        return;
      }
      sfx('tap');
      btn.style.opacity = '0';
      btn.style.pointerEvents = 'none';
      next++;
      if (next > 5) {
        rounds++; score += 10;
        ui.setScore('⭐ ' + score + '점');
        ui.setInfo('완료 ' + rounds + '번');
        sfx('good');
        ui.flash('좋아요! +10점', true);
        next = 1;
        s.setTimeout(layoutPads, 260);
      } else {
        ui.setInfo('다음: ' + next);
      }
    }

    ui.setInfo('다음: 1');
    layoutPads();
    ui.startTimer(duration, function () {
      ui.finish({
        icon: '⚡', title: '숫자 반응 게임 완료!',
        scoreText: score + '점', score: score,
        msg: '1부터 5까지 ' + rounds + '번 완료했어요!'
      });
    }, { warnAt: 8 });
  };

  /* ============================================================
     28. 숫자농장 (오름차순/내림차순 숫자 터치)
     ============================================================ */
  Engines.numberFarm = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 45;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '표시된 순서대로 숫자를 터치하세요!');
    var grid = el('div', 'keypad keypad-3');
    grid.style.flex = '1'; grid.style.padding = '0.3rem 0.8rem';
    wrap.appendChild(hint); wrap.appendChild(grid); body.appendChild(wrap);

    var score = 0, expected = [], idx = 0, asc = true;
    ui.setScore('⭐ 0점');

    function newSet() {
      asc = Math.random() < 0.5;
      var nums = sample([12, 18, 23, 27, 31, 36, 42, 47, 53, 58, 64, 69, 75, 81, 86, 92, 96], 9);
      expected = nums.slice().sort(function (a, b) { return asc ? a - b : b - a; });
      idx = 0;
      hint.innerHTML = asc ? '⬆️ <b>작은 수부터 큰 수로</b> 터치하세요!' : '⬇️ <b>큰 수부터 작은 수로</b> 터치하세요!';
      grid.innerHTML = '';
      shuffle(nums).forEach(function (n) {
        var b = el('button', 'key-btn', String(n));
        b.type = 'button';
        b.style.fontSize = 'clamp(1.7rem, 4.5vh, 3rem)';
        b.addEventListener('click', function () {
          if (n !== expected[idx]) {
            sfx('bad'); b.classList.add('bad');
            s.setTimeout(function () { b.classList.remove('bad'); }, 320);
            return;
          }
          sfx('tap'); b.classList.add('ok'); b.style.pointerEvents = 'none';
          idx++; score += 10;
          ui.setScore('⭐ ' + score + '점');
          if (idx >= expected.length) {
            sfx('good'); ui.flash('한 판 완료! +10점', true);
            s.setTimeout(newSet, 550);
          }
        });
        grid.appendChild(b);
      });
    }
    newSet();
    ui.startTimer(duration, function () {
      ui.finish({ icon: '🌾', title: '숫자농장 수확 완료!', scoreText: score + '점', score: score, msg: '순서대로 숫자를 잘 터치했어요!' });
    }, { warnAt: 10 });
  };

  /* ============================================================
     29. 스피드스텝 (빨간 발판 피해 순서대로 밟기)
     ============================================================ */
  Engines.padOrderAvoid = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 45;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '<b>1번부터 순서대로</b> 발판을 밟고, <b style="color:#dc2626">빨간 발판</b>은 피하세요!');
    var grid = el('div', 'whack-grid');
    grid.style.gridTemplateColumns = 'repeat(3, 1fr)';
    grid.style.gridTemplateRows = 'repeat(3, 1fr)';
    wrap.appendChild(hint); wrap.appendChild(grid); body.appendChild(wrap);

    var level = 1, score = 0, nextNum = 1, maxNum = 4, locked = false;
    ui.setScore('⭐ 0점');

    function buildLevel() {
      grid.innerHTML = '';
      locked = false;
      nextNum = 1;
      maxNum = Math.min(6, 3 + level);
      var cells = [];
      for (var n = 1; n <= maxNum; n++) cells.push({ type: 'num', num: n });
      var redCount = Math.min(4, 8 - maxNum + 1);
      for (var r = 0; r < redCount; r++) cells.push({ type: 'red' });
      while (cells.length < 9) cells.push({ type: 'empty' });
      cells = shuffle(cells);
      cells.forEach(function (c) {
        var b = el('button', 'hole');
        b.style.background = 'radial-gradient(ellipse at 50% 60%, #e2e8f0, #94a3b8)';
        b.style.border = '4px solid #64748b';
        b.style.fontSize = 'clamp(1.8rem, 5.5vh, 4rem)';
        b.style.fontWeight = '900';
        b.style.color = '#1e293b';
        if (c.type === 'num') {
          b.textContent = String(c.num);
          b.addEventListener('click', function () { tapPad(c.num, b); });
        } else if (c.type === 'red') {
          b.textContent = '🚫';
          b.style.background = 'radial-gradient(ellipse at 50% 60%, #f87171, #b91c1c)';
          b.style.borderColor = '#7f1d1d';
          b.addEventListener('click', function () {
            if (locked) return;
            sfx('bad');
            ui.flash('빨간 발판은 밟지 마세요! 처음부터 다시!', false);
            nextNum = 1;
            grid.querySelectorAll('.hole').forEach(function (h) { h.style.boxShadow = ''; });
          });
        } else {
          b.textContent = '';
          b.style.opacity = '0.55';
        }
        grid.appendChild(b);
      });
      ui.setInfo('단계 ' + level + ' · 다음: ' + nextNum + '번');
    }

    function tapPad(n, btn) {
      if (locked) return;
      if (n !== nextNum) {
        sfx('bad'); btn.classList.add('bad');
        s.setTimeout(function () { btn.classList.remove('bad'); }, 320);
        return;
      }
      sfx('tap');
      btn.style.boxShadow = '0 0 0 5px #16a34a';
      btn.style.background = 'radial-gradient(ellipse at 50% 60%, #86efac, #16a34a)';
      btn.style.color = '#fff';
      nextNum++;
      if (nextNum > maxNum) {
        locked = true;
        score += 20;
        ui.setScore('⭐ ' + score + '점');
        sfx('good');
        ui.flash('골인! +20점', true);
        level++;
        if (level > 3) {
          s.setTimeout(function () {
            ui.finish({ icon: '👟', title: '스피드스텝 완주!', scoreText: score + '점', score: score, msg: '빨간 발판을 피해 3단계를 모두 통과했어요!' });
          }, 600);
          return;
        }
        s.setTimeout(buildLevel, 800);
      } else {
        ui.setInfo('단계 ' + level + ' · 다음: ' + nextNum + '번');
      }
    }

    buildLevel();
    ui.startTimer(duration, function () {
      ui.finish({ icon: '👟', title: '스피드스텝 완료!', scoreText: score + '점', score: score, msg: '빨간 발판을 피해 ' + (level - 1) + '단계를 통과했어요!' });
    }, { warnAt: 10 });
  };

  /* ============================================================
     30. 스텝스텝 (발바닥 순서대로 밟아 FINAL까지)
     ============================================================ */
  Engines.footprintSequence = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 60;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '발바닥 모양과 <b>같은 발</b>로 스텝에 맞춰 밟아 FINAL까지 가세요!');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#e0f2fe 0%,#fef9c3 100%)';
    area.style.padding = '0.8rem'; area.style.display = 'flex'; area.style.flexDirection = 'column'; area.style.alignItems = 'center'; area.style.justifyContent = 'center'; area.style.gap = '0.7rem';
    var stageEl = el('div', 'q-big', '1단계');
    var seqEl = el('div', ''); seqEl.style.cssText = 'display:flex;flex-wrap:wrap;gap:.4rem;justify-content:center;';
    var nextEl = el('div', 'q-huge', ''); nextEl.style.fontSize = '2.6rem';
    area.appendChild(stageEl); area.appendChild(seqEl); area.appendChild(nextEl);
    wrap.appendChild(hint); wrap.appendChild(area);
    body.appendChild(wrap);

    var stage = 1, seq = [], idx = 0, score = 0, locked = false;
    var padBar = el('div', 'pad-bar c2');
    var leftBtn = el('button', 'big-pad blue', '🦶 왼발');
    var rightBtn = el('button', 'big-pad orange', '🦶 오른발');
    leftBtn.type = 'button'; rightBtn.type = 'button';
    leftBtn.addEventListener('click', function () { step('L'); });
    rightBtn.addEventListener('click', function () { step('R'); });
    padBar.appendChild(leftBtn); padBar.appendChild(rightBtn);
    wrap.appendChild(padBar);

    function newStage() {
      var len = 5 + stage;
      seq = [];
      for (var i = 0; i < len; i++) seq.push(Math.random() < 0.5 ? 'L' : 'R');
      idx = 0; locked = false;
      render();
    }
    function render() {
      stageEl.textContent = stage + '단계 · FINAL까지 ' + (seq.length - idx) + '걸음 남음';
      seqEl.innerHTML = '';
      seq.forEach(function (sdir, i) {
        var c = el('span', '', sdir === 'L' ? '👣' : '👣');
        c.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;min-width:2.4rem;height:2.4rem;border-radius:.6rem;font-size:1.4rem;font-weight:900;border:2px solid #94a3b8;background:#fff;padding:0 .25rem;' + (sdir === 'L' ? 'color:#1d4ed8;' : 'color:#c2410c;transform:scaleX(-1);');
        c.textContent = '🦶';
        if (i < idx) c.style.opacity = '0.25';
        if (i === idx) { c.style.boxShadow = '0 0 0 4px #f59e0b'; c.style.background = '#fde047'; }
        seqEl.appendChild(c);
      });
      if (idx < seq.length) nextEl.innerHTML = '다음: <b style="color:' + (seq[idx] === 'L' ? '#1d4ed8' : '#c2410c') + '">' + (seq[idx] === 'L' ? '왼발' : '오른발') + '</b>';
      else nextEl.textContent = '🎉 FINAL!';
    }
    function step(side) {
      if (locked || idx >= seq.length) return;
      if (seq[idx] === side) {
        idx++; sfx('tap');
        if (idx >= seq.length) {
          locked = true;
          score += 20; ui.setScore('⭐ ' + score + '점');
          sfx('good'); ui.flash(stage + '단계 FINAL 도착! 👏', true);
          if (stage >= 3) {
            s.setTimeout(function () {
              ui.finish({ icon: '👣', title: '스텝스텝 완주!', scoreText: score + '점', score: score, msg: '3단계 FINAL 지점까지 모두 도착했어요!' });
            }, 700);
          } else {
            stage++;
            s.setTimeout(newStage, 900);
          }
        } else render();
      } else {
        sfx('bad');
        ui.flash('발을 다시 확인해 보세요', false);
        idx = 0; render();
      }
    }
    ui.setScore('⭐ 0점');
    newStage();
    ui.startTimer(duration, function () {
      ui.finish({ icon: '👣', title: '스텝스텝 완료!', scoreText: score + '점', score: score, msg: stage + '단계까지 도착했어요!' });
    }, { warnAt: 10 });
  };

  /* ============================================================
     31. 멀리뛰기 (3회 점프, 최고 기록)
     ============================================================ */
  Engines.longJump = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var attemptsMax = cfg.attempts || 3;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '힘 막대가 <b>높을 때</b> 점프 버튼을 눌러 최대한 멀리 뛰세요! (총 ' + attemptsMax + '회)');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#bae6fd 0%,#fef3c7 100%)';
    area.style.display = 'flex'; area.style.flexDirection = 'column'; area.style.alignItems = 'center'; area.style.justifyContent = 'center'; area.style.gap = '0.5rem';
    var emojiEl = el('div', '', '🦘');
    emojiEl.style.cssText = 'font-size:5.5rem;line-height:1;';
    var resultEl = el('div', 'q-huge', '0.00m'); resultEl.style.fontSize = '2.6rem';
    var barWrap = el('div', 'progress-bar'); barWrap.style.width = '80%'; barWrap.style.height = '1.4rem';
    var barFill = el('i'); barFill.style.width = '0%'; barWrap.appendChild(barFill);
    area.appendChild(emojiEl); area.appendChild(barWrap); area.appendChild(resultEl);
    wrap.appendChild(hint); wrap.appendChild(area); body.appendChild(wrap);

    var attempts = 0, best = 0, jumping = false, power = 0, dir = 1, iv = null, results = [];

    var bar = el('div', 'pad-bar c1');
    var jumpBtn = el('button', 'big-pad primary', '🦘 점프!');
    jumpBtn.type = 'button';
    bar.appendChild(jumpBtn);
    wrap.appendChild(bar);

    jumpBtn.addEventListener('click', function () {
      if (!jumping) {
        if (attempts >= attemptsMax) return;
        jumping = true; power = 0; dir = 1;
        jumpBtn.textContent = '지금! 🦘';
        emojiEl.textContent = '🏃';
        iv = s.setInterval(function () {
          power += dir * 2.5;
          if (power >= 100) { power = 100; dir = -1; }
          if (power <= 0) { power = 0; dir = 1; }
          barFill.style.width = power + '%';
          barFill.style.background = power > 85 ? '#16a34a' : (power > 60 ? '#eab308' : '#94a3b8');
        }, 20);
        return;
      }
      jumping = false;
      if (iv) { s.clearInterval(iv); iv = null; }
      attempts++;
      var dist = 0.8 + power / 100 * 2.2;
      results.push(dist);
      var isBest = dist > best;
      if (isBest) best = dist;
      resultEl.textContent = dist.toFixed(2) + 'm' + (isBest ? ' 🏅' : '');
      emojiEl.textContent = '🦘';
      sfx(isBest ? 'good' : 'pop');
      ui.flash(dist.toFixed(2) + 'm!', isBest);
      ui.setScore('🦘 최고 ' + best.toFixed(2) + 'm');
      ui.setInfo('시도 ' + attempts + ' / ' + attemptsMax);
      barFill.style.width = '0%';
      jumpBtn.textContent = attempts >= attemptsMax ? '완료!' : '🦘 다시 점프!';
      if (attempts >= attemptsMax) {
        s.setTimeout(function () {
          ui.finish({
            icon: '🦘', title: '멀리뛰기 완료!',
            scoreText: '최고 기록 ' + best.toFixed(2) + 'm', score: Math.round(best * 100),
            msg: results.map(function (d, i) { return (i + 1) + '회 ' + d.toFixed(2) + 'm'; }).join(' · ')
          });
        }, 750);
      }
    });

    ui.setScore('🦘 최고 0.00m');
    ui.setInfo('시도 0 / ' + attemptsMax);
  };

  /* ============================================================
     32. 벽돌깨기 (캔버스 · 패들 터치/드래그)
     ============================================================ */
  Engines.brickBreaker = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 45;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '화면을 <b>좌우로 움직여</b> 패들로 공을 받아 벽돌을 깨트리세요!');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#0f172a 0%,#1e293b 100%)';
    var canvas = el('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
    area.appendChild(canvas);
    wrap.appendChild(hint); wrap.appendChild(area); body.appendChild(wrap);

    var ctx = canvas.getContext('2d');
    var W = 0, H = 0;
    var paddle = { w: 120, h: 14, x: 0, y: 0 };
    var ball = { x: 0, y: 0, vx: 0, vy: 0, r: 8, stuck: true };
    var bricks = [], colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6'];
    var score = 0, hearts = 3, over = false, lastTs = 0;
    var timer = null;

    function setup() {
      var r = rectOf(area);
      W = canvas.width = Math.max(200, Math.floor(r.width));
      H = canvas.height = Math.max(140, Math.floor(r.height));
      paddle.w = Math.max(70, W * 0.2);
      paddle.h = Math.max(10, H * 0.035);
      paddle.y = H - paddle.h - H * 0.03;
      paddle.x = (W - paddle.w) / 2;
      ball.r = Math.max(6, Math.min(W, H) * 0.022);
      ball.x = W / 2; ball.y = paddle.y - ball.r - 2;
      ball.vx = W * 0.22 * (Math.random() < 0.5 ? 1 : -1);
      ball.vy = -H * 0.42;
      ball.stuck = true;
      // 벽돌
      bricks = [];
      var rows = 4, cols = 6, pad = 6;
      var bw = (W - pad * (cols + 1)) / cols;
      var bh = Math.max(14, H * 0.055);
      var top = H * 0.08;
      for (var r0 = 0; r0 < rows; r0++) {
        for (var c = 0; c < cols; c++) {
          bricks.push({ x: pad + c * (bw + pad), y: top + r0 * (bh + pad), w: bw, h: bh, alive: true, color: colors[r0 % colors.length] });
        }
      }
    }

    function setPaddleFromEvent(ev) {
      var r = rectOf(canvas);
      var px = ev.clientX - r.left;
      paddle.x = Math.max(0, Math.min(W - paddle.w, px - paddle.w / 2));
      if (ball.stuck) { ball.x = paddle.x + paddle.w / 2; ball.y = paddle.y - ball.r - 2; }
    }
    s.on(canvas, 'pointerdown', setPaddleFromEvent);
    s.on(canvas, 'pointermove', function (ev) { setPaddleFromEvent(ev); });

    function resetBall() {
      ball.x = paddle.x + paddle.w / 2; ball.y = paddle.y - ball.r - 2;
      ball.vx = W * 0.22 * (Math.random() < 0.5 ? 1 : -1);
      ball.vy = -H * 0.42;
      ball.stuck = true;
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      // 벽돌
      for (var i = 0; i < bricks.length; i++) {
        var b = bricks[i];
        if (!b.alive) continue;
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = 'rgba(255,255,255,.25)';
        ctx.fillRect(b.x, b.y, b.w, Math.max(2, b.h * 0.2));
      }
      // 패들
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 6) : ctx.rect(paddle.x, paddle.y, paddle.w, paddle.h);
      ctx.fill();
      // 공
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
      // 하트
      ctx.font = Math.round(H * 0.055) + 'px sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText('❤️'.repeat(Math.max(0, hearts)), 10, H * 0.07);
    }

    function step(ts) {
      if (!s.alive || over) return;
      if (!lastTs) lastTs = ts;
      var dt = Math.min(0.035, (ts - lastTs) / 1000);
      lastTs = ts;
      if (ball.stuck) {
        ball.x = paddle.x + paddle.w / 2; ball.y = paddle.y - ball.r - 2;
        // 가만히 있어도 1.2초 뒤 자동 출발
        if (ts > startTs + 1200) { ball.stuck = false; ball.vy = -H * 0.42; }
      } else {
        ball.x += ball.vx * dt; ball.y += ball.vy * dt;
        if (ball.x - ball.r < 0) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); }
        if (ball.x + ball.r > W) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); }
        if (ball.y - ball.r < 0) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); }
        // 패들
        if (ball.vy > 0 && ball.y + ball.r >= paddle.y && ball.y - ball.r <= paddle.y + paddle.h &&
            ball.x >= paddle.x - ball.r && ball.x <= paddle.x + paddle.w + ball.r) {
          var hit = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
          ball.vy = -Math.abs(ball.vy);
          ball.vx = hit * W * 0.32;
          ball.y = paddle.y - ball.r - 1;
          sfx('tap');
        }
        // 바닥
        if (ball.y - ball.r > H) {
          hearts--;
          sfx('bad');
          ui.flash('공을 놓쳤어요! ❤️ ' + Math.max(0, hearts), false);
          if (hearts <= 0) { endGame(); return; }
          resetBall();
        }
        // 벽돌 충돌
        for (var i = 0; i < bricks.length; i++) {
          var b = bricks[i];
          if (!b.alive) continue;
          if (ball.x + ball.r > b.x && ball.x - ball.r < b.x + b.w && ball.y + ball.r > b.y && ball.y - ball.r < b.y + b.h) {
            b.alive = false;
            score += 10;
            ui.setScore('⭐ ' + score + '점');
            sfx('pop');
            // 튕김 방향: 위/아래 또는 좌/우
            var overlapX = Math.min(ball.x + ball.r - b.x, b.x + b.w - (ball.x - ball.r));
            var overlapY = Math.min(ball.y + ball.r - b.y, b.y + b.h - (ball.y - ball.r));
            if (overlapX < overlapY) ball.vx *= -1; else ball.vy *= -1;
            break;
          }
        }
        if (bricks.every(function (b) { return !b.alive; })) { endGame(true); return; }
      }
      draw();
      requestAnimationFrame(step);
    }

    var startTs = 0;
    function endGame(cleared) {
      if (over) return;
      over = true;
      if (timer) timer.stop();
      ui.finish({
        icon: cleared ? '🏆' : '🧱',
        title: cleared ? '벽돌을 모두 깼어요!' : (hearts <= 0 ? '아쉽지만 잘했어요!' : '벽돌깨기 완료!'),
        scoreText: score + '점', score: score,
        msg: cleared ? '모든 벽돌을 깨트렸어요!' : '벽돌을 ' + (score / 10) + '개 깨트렸어요!'
      });
    }

    ui.setScore('⭐ 0점');
    ui.setInfo('❤️❤️❤️');
    s.setTimeout(function () {
      setup();
      startTs = performance.now();
      draw();
      s.raf(step);
    }, 80);

    timer = ui.startTimer(duration, function () { endGame(false); }, { warnAt: 10 });
  };

  /* ============================================================
     33. 서클격파 (같은 색 버튼 터치 · 2.5초 쿨타임)
     ============================================================ */
  Engines.circleSmash = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 30;
    var COLORS = [
      { key: 'red', name: '빨강', hex: '#dc2626', txt: '#fff' },
      { key: 'blue', name: '파랑', hex: '#2563eb', txt: '#fff' },
      { key: 'yellow', name: '노랑', hex: '#eab308', txt: '#1c1917' },
      { key: 'green', name: '초록', hex: '#16a34a', txt: '#fff' }
    ];
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '가운데 원과 <b>같은 색</b> 버튼을 터치하세요! 한 번 누른 색은 2.5초 뒤 다시 터치!');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#f1f5f9 0%,#e2e8f0 100%)';
    area.style.display = 'flex'; area.style.alignItems = 'center'; area.style.justifyContent = 'center';
    var circle = el('div', '');
    circle.style.cssText = 'width:clamp(90px, 26vh, 260px);height:clamp(90px, 26vh, 260px);border-radius:50%;border:8px solid rgba(0,0,0,.25);box-shadow:0 12px 25px rgba(0,0,0,.25);transition:background .15s;';
    area.appendChild(circle);
    wrap.appendChild(hint); wrap.appendChild(area); body.appendChild(wrap);

    var bar = el('div', 'pad-bar c4');
    var btns = {};
    var score = 0, cur = null, cooldownUntil = {};
    COLORS.forEach(function (c) {
      var b = el('button', 'big-pad', c.name);
      b.type = 'button';
      b.style.background = c.hex; b.style.color = c.txt; b.style.borderColor = 'rgba(0,0,0,.25)';
      b.style.boxShadow = '0 4px 0 rgba(0,0,0,.3)';
      b.style.fontSize = '1.7rem';
      b.addEventListener('click', function () {
        var now = Date.now();
        if (now < (cooldownUntil[c.key] || 0)) { sfx('bad'); ui.flash('아직 기다려 주세요!', false); return; }
        if (c.key === cur.key) {
          score += 10; ui.setScore('⭐ ' + score + '점'); sfx('good');
          cooldownUntil[c.key] = now + 2500;
          b.classList.add('dim');
          b.innerHTML = c.name + '<small style="font-size:.5em">2.5초</small>';
          s.setTimeout(function () { b.classList.remove('dim'); b.textContent = c.name; }, 2500);
          nextCircle();
        } else {
          sfx('bad'); ui.flash('원의 색과 같은 버튼을 눌러 주세요', false);
        }
      });
      btns[c.key] = b;
      bar.appendChild(b);
    });
    wrap.appendChild(bar);

    function nextCircle() {
      cur = pick(COLORS);
      circle.style.background = cur.hex;
      ui.setInfo('원 색깔: ' + cur.name);
    }
    ui.setScore('⭐ 0점');
    nextCircle();

    ui.startTimer(duration, function () {
      ui.finish({ icon: '⭕', title: '서클격파 완료!', scoreText: score + '점', score: score, msg: '같은 색 원을 ' + (score / 10) + '번 격파했어요!' });
    }, { warnAt: 8 });
  };

  /* ============================================================
     34. DDR 댄스 (화살표 타이밍 터치)
     ============================================================ */
  Engines.ddrDance = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 35;
    var ARROWS = [
      { key: 'L', emoji: '⬅️' }, { key: 'U', emoji: '⬆️' }, { key: 'D', emoji: '⬇️' }, { key: 'R', emoji: '➡️' }
    ];
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '위에 나타난 <b>화살표와 같은 화살표</b>를 타이밍에 맞춰 터치해 콤보를 쌓으세요!');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#1e1b4b 0%,#312e81 60%,#4c1d95 100%)';
    area.style.display = 'flex'; area.style.flexDirection = 'column'; area.style.alignItems = 'center'; area.style.justifyContent = 'center'; area.style.gap = '.4rem';
    var arrowEl = el('div', '', '⬅️');
    arrowEl.style.cssText = 'font-size:6rem;line-height:1;';
    var comboEl = el('div', '', '콤보 0');
    comboEl.style.cssText = 'font-size:1.6rem;font-weight:900;color:#fde047;';
    var timeBar = el('div', 'progress-bar'); timeBar.style.width = '60%'; timeBar.style.height = '.7rem';
    var tbFill = el('i'); tbFill.style.width = '100%'; tbFill.style.background = '#fde047'; timeBar.appendChild(tbFill);
    area.appendChild(arrowEl); area.appendChild(comboEl); area.appendChild(timeBar);
    wrap.appendChild(hint); wrap.appendChild(area); body.appendChild(wrap);

    var bar = el('div', 'pad-bar c4');
    var btnMap = {};
    ARROWS.forEach(function (a) {
      var b = el('button', 'big-pad blue', a.emoji);
      b.type = 'button'; b.style.fontSize = '2rem';
      b.addEventListener('click', function () { press(a.key); });
      btnMap[a.key] = b; bar.appendChild(b);
    });
    wrap.appendChild(bar);

    var score = 0, combo = 0, bestCombo = 0, active = null, activeTimer = null, running = true;
    ui.setScore('⭐ 0점');

    function press(key) {
      if (!running) return;
      if (!active) { sfx('bad'); return; }
      if (key === active.key) {
        score += 10; combo++; bestCombo = Math.max(bestCombo, combo);
        ui.setScore('⭐ ' + score + '점');
        ui.setInfo('콤보 ' + combo);
        comboEl.textContent = '콤보 ' + combo + ' 🔥';
        sfx('good');
        arrowEl.textContent = '✨';
        active = null;
        if (activeTimer) s.clearTimeout(activeTimer);
        tbFill.style.width = '0%';
      } else {
        sfx('bad'); combo = 0; comboEl.textContent = '콤보 0';
      }
    }

    function nextArrow() {
      if (!running) return;
      var a = pick(ARROWS);
      active = a;
      arrowEl.textContent = a.emoji;
      tbFill.style.transition = 'none';
      tbFill.style.width = '100%';
      requestAnimationFrame(function () {
        tbFill.style.transition = 'width .8s linear';
        tbFill.style.width = '0%';
      });
      activeTimer = s.setTimeout(function () {
        if (active === a) {
          active = null; combo = 0; comboEl.textContent = '콤보 0';
          arrowEl.textContent = '⏰';
          sfx('tick');
        }
      }, 800);
      s.setTimeout(nextArrow, 950);
    }
    s.setTimeout(nextArrow, 600);

    ui.startTimer(duration, function () {
      running = false; active = null;
      ui.finish({ icon: '🕺', title: 'DDR 댄스 완료!', scoreText: score + '점', score: score, msg: '최고 콤보 ' + bestCombo + '를 기록했어요!' });
    }, { warnAt: 8 });
  };

  /* ============================================================
     35. 무지개 리듬 (떨어지는 색 블록과 같은 색 버튼 터치)
     ============================================================ */
  Engines.fallingColorRhythm = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 40;
    var COLORS = [
      { key: 'red', name: '빨강', hex: '#dc2626', txt: '#fff' },
      { key: 'yellow', name: '노랑', hex: '#eab308', txt: '#1c1917' },
      { key: 'green', name: '초록', hex: '#16a34a', txt: '#fff' },
      { key: 'blue', name: '파랑', hex: '#2563eb', txt: '#fff' }
    ];
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '위에서 내려오는 <b>색 블록</b>이 아래 칸에 닿으면 같은 색 버튼을 터치하세요!');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#e0f2fe 0%,#f8fafc 70%,#fef3c7 100%)';
    var zone = el('div', '');
    zone.style.cssText = 'position:absolute;left:0;right:0;bottom:0;height:22%;background:rgba(250,204,21,.3);border-top:3px dashed #eab308;z-index:1;pointer-events:none;';
    area.appendChild(zone);
    var zoneLabel = el('div', '', '⬇ 여기서 터치!');
    zoneLabel.style.cssText = 'position:absolute;left:50%;bottom:4%;transform:translateX(-50%);font-size:1rem;font-weight:900;color:#a16207;z-index:2;pointer-events:none;';
    area.appendChild(zoneLabel);
    wrap.appendChild(hint); wrap.appendChild(area); body.appendChild(wrap);

    var bar = el('div', 'pad-bar c4');
    COLORS.forEach(function (c) {
      var b = el('button', 'big-pad', c.name);
      b.type = 'button';
      b.style.background = c.hex; b.style.color = c.txt; b.style.borderColor = 'rgba(0,0,0,.25)';
      b.style.boxShadow = '0 4px 0 rgba(0,0,0,.3)';
      b.style.fontSize = '1.6rem';
      b.addEventListener('click', function () { tapColor(c.key); });
      bar.appendChild(b);
    });
    wrap.appendChild(bar);

    var blocks = [], score = 0, hits = 0;
    ui.setScore('⭐ 0점');

    var spawnIv = s.setInterval(function () {
      if (!s.alive) return;
      var c = pick(COLORS);
      var elb = el('div', '');
      elb.style.cssText = 'position:absolute;width:18%;height:10%;border-radius:.7rem;border:3px solid rgba(0,0,0,.3);background:' + c.hex + ';z-index:3;box-shadow:0 3px 6px rgba(0,0,0,.25);';
      var x = 5 + Math.random() * 72;
      elb.style.left = x + '%'; elb.style.top = '-12%';
      area.appendChild(elb);
      blocks.push({ el: elb, key: c.key, y: -12, speed: 46 + Math.random() * 16 });
    }, 620);

    var tickIv = s.setInterval(function () {
      if (!s.alive) return;
      for (var i = blocks.length - 1; i >= 0; i--) {
        var b = blocks[i];
        b.y += b.speed * 0.05;
        b.el.style.top = b.y + '%';
        if (b.y >= 64 && b.y <= 84) b.el.style.filter = 'brightness(1.25) drop-shadow(0 0 8px gold)';
        else b.el.style.filter = '';
        if (b.y > 92) { b.el.remove(); blocks.splice(i, 1); sfx('tick'); }
      }
    }, 50);

    function tapColor(key) {
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        if (b.key === key && b.y >= 56 && b.y <= 88) {
          score += 10; hits++;
          ui.setScore('⭐ ' + score + '점');
          sfx('good');
          var r = rectOf(area);
          floatPts(area, b.el.offsetLeft + b.el.offsetWidth / 2, b.el.offsetTop + b.el.offsetHeight / 2, '+10');
          b.el.remove(); blocks.splice(i, 1);
          return;
        }
      }
      sfx('bad');
    }

    ui.startTimer(duration, function () {
      s.clearInterval(spawnIv); s.clearInterval(tickIv);
      blocks.forEach(function (b) { b.el.remove(); }); blocks = [];
      ui.finish({ icon: '🌈', title: '무지개 리듬 완료!', scoreText: score + '점', score: score, msg: '색 블록 ' + hits + '개를 리듬에 맞춰 터치했어요!' });
    }, { warnAt: 8 });
  };

  /* ============================================================
     36. 열기구 (아이템 터치로 높이 오르기)
     ============================================================ */
  Engines.balloonRise = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 30;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '🔥 연료·🌟 별을 터치해 <b>열기구를 더 높이</b> 올려 보세요! (🐦 새는 피하세요)');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#38bdf8 0%,#bae6fd 55%,#dcfce7 100%)';
    wrap.appendChild(hint); wrap.appendChild(area); body.appendChild(wrap);

    var balloon = el('div', '', '🎈');
    balloon.style.cssText = 'position:absolute;left:16%;top:50%;font-size:4.2rem;line-height:1;transform:translate(-50%,-50%);z-index:2;transition:top .25s ease;pointer-events:none;';
    area.appendChild(balloon);
    var heightEl = el('div', '', '0m');
    heightEl.style.cssText = 'position:absolute;left:2%;top:4%;font-size:1.4rem;font-weight:900;color:#0c4a6e;z-index:3;pointer-events:none;';
    area.appendChild(heightEl);

    var height = 0, score = 0, items = [];
    ui.setScore('🎈 0m');

    var KINDS = [
      { emoji: '🔥', dh: 15, pts: 10, label: '+15m' },
      { emoji: '🔥', dh: 15, pts: 10, label: '+15m' },
      { emoji: '⛽', dh: 18, pts: 10, label: '+18m' },
      { emoji: '🌟', dh: 25, pts: 20, label: '+25m' },
      { emoji: '🐦', dh: -8, pts: 0, label: '-8m', bad: true }
    ];

    var spawnIv = s.setInterval(function () {
      if (!s.alive) return;
      var r = rectOf(area);
      if (r.width < 20) return;
      var k = pick(KINDS);
      var b = el('button', 'target', k.emoji);
      b.type = 'button';
      var size = Math.max(36, Math.min(Math.min(r.width, r.height) * 0.13, 110));
      b.style.width = size + 'px'; b.style.height = size + 'px'; b.style.fontSize = Math.round(size * 0.78) + 'px';
      b.style.marginLeft = (-size / 2) + 'px'; b.style.marginTop = (-size / 2) + 'px';
      var x = 28 + Math.random() * 65, y = 8 + Math.random() * 76;
      b.style.left = x + '%'; b.style.top = y + '%';
      b.addEventListener('click', function (ev) {
        var rr = rectOf(area);
        height = Math.max(0, height + k.dh);
        score += k.pts;
        heightEl.textContent = Math.round(height) + 'm';
        ui.setScore('🎈 ' + Math.round(height) + 'm');
        updateBalloon();
        sfx(k.bad ? 'bad' : 'pop');
        floatPts(area, ev.clientX - rr.left, ev.clientY - rr.top, k.label, k.bad);
        b.remove();
      });
      area.appendChild(b);
      items.push(b);
      s.setTimeout(function () { if (b.parentNode) b.remove(); }, 1700);
    }, 480);

    var riseIv = s.setInterval(function () {
      if (!s.alive) return;
      height += 1.2;
      heightEl.textContent = Math.round(height) + 'm';
      updateBalloon();
    }, 1000);

    function updateBalloon() {
      var pct = Math.min(88, 50 + height * 0.6);
      balloon.style.top = (100 - pct) + '%';
      ui.setScore('🎈 ' + Math.round(height) + 'm');
    }

    ui.startTimer(duration, function () {
      s.clearInterval(spawnIv); s.clearInterval(riseIv);
      items.forEach(function (b) { if (b.parentNode) b.remove(); });
      ui.finish({ icon: '🎈', title: '열기구가 높이 올랐어요!', scoreText: Math.round(height) + 'm', score: Math.round(height), msg: '하늘 높이 ' + Math.round(height) + 'm까지 올라갔어요!' });
    }, { warnAt: 8 });
  };

  /* ============================================================
     37. 폭죽놀이 (캔버스 불꽃 터치)
     ============================================================ */
  Engines.fireworks = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '밤하늘을 <b>터치</b>해 폭죽을 터뜨리며 감상하세요!');
    var area = el('div', 'play-area');
    area.style.background = 'radial-gradient(circle at 50% 30%, #1e1b4b 0%, #0f172a 70%, #020617 100%)';
    var canvas = el('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
    area.appendChild(canvas);
    wrap.appendChild(hint); wrap.appendChild(area);
    body.appendChild(wrap);

    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, parts = [], count = 0;
    var palette = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#c084fc', '#f472b6', '#fde047', '#ffffff'];

    s.setTimeout(function () {
      var r = rectOf(area);
      W = canvas.width = Math.max(200, Math.floor(r.width));
      H = canvas.height = Math.max(140, Math.floor(r.height));
    }, 60);

    function burst(x, y) {
      count++;
      ui.setScore('🎆 ' + count + '발');
      sfx('pop');
      var color = pick(palette), color2 = pick(palette);
      var n = 46;
      for (var i = 0; i < n; i++) {
        var ang = Math.PI * 2 * i / n + Math.random() * 0.2;
        var spd = (0.5 + Math.random() * 1.1) * Math.min(W, H) * 0.38;
        parts.push({
          x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          life: 1.1 + Math.random() * 0.6, age: 0,
          color: Math.random() < 0.5 ? color : color2,
          size: 1.5 + Math.random() * 2.5
        });
      }
      var flash = el('div', '', '✨');
      flash.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;transform:translate(-50%,-50%);font-size:2.4rem;pointer-events:none;animation:pop .4s;z-index:4;';
      area.appendChild(flash);
      s.setTimeout(function () { flash.style.transition = 'opacity .6s'; flash.style.opacity = '0'; }, 200);
      s.setTimeout(function () { if (flash.parentNode) flash.remove(); }, 900);
    }

    s.on(area, 'pointerdown', function (ev) {
      if (!W) { var rr = rectOf(area); W = canvas.width = Math.floor(rr.width); H = canvas.height = Math.floor(rr.height); }
      var r = rectOf(canvas);
      burst(ev.clientX - r.left, ev.clientY - r.top);
    });

    var last = 0;
    function loop(ts) {
      if (!s.alive) return;
      if (!W) { var rr = rectOf(area); W = canvas.width = Math.max(200, Math.floor(rr.width)); H = canvas.height = Math.max(140, Math.floor(rr.height)); }
      if (!last) last = ts;
      var dt = Math.min(0.04, (ts - last) / 1000);
      last = ts;
      // 흔적 남기기
      ctx.fillStyle = 'rgba(2, 6, 23, 0.22)';
      ctx.fillRect(0, 0, W, H);
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.age += dt;
        if (p.age >= p.life) { parts.splice(i, 1); continue; }
        p.vy += H * 0.32 * dt;
        p.vx *= 0.985; p.vy *= 0.985;
        p.x += p.vx * dt; p.y += p.vy * dt;
        var alpha = Math.max(0, 1 - p.age / p.life);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(loop);
    }
    s.raf(loop);
    ui.setScore('🎆 0발');

    var bar = el('div', 'pad-bar c1');
    var stop = el('button', 'big-pad gold', '✨ 그만 보기');
    stop.type = 'button';
    stop.addEventListener('click', function () {
      ui.finish({ icon: '🎆', title: '폭죽놀이를 즐겼어요!', scoreText: count + '발', score: count, msg: '폭죽 ' + count + '발을 터뜨리며 감상했어요!' });
    });
    bar.appendChild(stop);
    wrap.appendChild(bar);
  };

  /* ============================================================
     38. 양몰이 (터치로 양을 울타리 안으로)
     ============================================================ */
  Engines.herdSheep = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 60;
    var total = cfg.sheep || 8;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '양을 <b>터치</b>해서 가운데 울타리 안으로 몰아넣으세요! (' + Math.round(duration / 60 * 10) / 10 + '분)');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#86efac 0%,#4ade80 60%,#22c55e 100%)';
    wrap.appendChild(hint); wrap.appendChild(area); body.appendChild(wrap);

    var pen = el('div', '', '<div style="font-size:2rem;line-height:1">🏠</div><div style="font-size:.95rem;font-weight:900">울타리</div>');
    pen.style.cssText = 'position:absolute;left:50%;top:50%;width:26%;height:36%;transform:translate(-50%,-50%);border:4px dashed #fff;border-radius:1rem;background:rgba(255,255,255,.3);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#14532d;z-index:1;pointer-events:none;';
    area.appendChild(pen);

    var sheep = [];
    for (var i = 0; i < total; i++) {
      var b = el('button', 'target', '🐑');
      b.type = 'button';
      b.style.fontSize = 'clamp(28px, 5.5vh, 70px)';
      b.style.width = 'clamp(40px, 9vh, 110px)'; b.style.height = 'clamp(40px, 9vh, 110px)';
      b.style.marginLeft = 'calc(clamp(40px, 9vh, 110px) / -2)'; b.style.marginTop = 'calc(clamp(40px, 9vh, 110px) / -2)';
      var sx = Math.random() < 0.5 ? 8 + Math.random() * 25 : 67 + Math.random() * 25;
      var sy = 10 + Math.random() * 78;
      b.style.left = sx + '%'; b.style.top = sy + '%'; b.style.zIndex = '3';
      area.appendChild(b);
      var sh = { el: b, x: sx, y: sy, vx: (Math.random() - 0.5) * 14, vy: (Math.random() - 0.5) * 14, target: false, inside: false };
      (function (obj) {
        b.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (obj.inside) return;
          obj.target = true; sfx('tap');
        });
      })(sh);
      sheep.push(sh);
    }
    var insideCount = 0;
    ui.setScore('🐑 0 / ' + total + '마리');

    var iv = s.setInterval(function () {
      if (!s.alive) return;
      sheep.forEach(function (sh) {
        if (sh.inside) return;
        if (sh.target) {
          var dx = 50 - sh.x, dy = 50 - sh.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < 5) {
            sh.inside = true; sh.x = 50 + (Math.random() - 0.5) * 12; sh.y = 50 + (Math.random() - 0.5) * 14;
            insideCount++;
            ui.setScore('🐑 ' + insideCount + ' / ' + total + '마리');
            sfx('good'); ui.flash('한 마리 들어왔어요! 👏', true);
            if (insideCount >= total) finish();
            return;
          }
          sh.x += dx / d * 26 * 0.06; sh.y += dy / d * 26 * 0.06;
        } else {
          sh.x += sh.vx * 0.06; sh.y += sh.vy * 0.06;
          if (sh.x < 6 || sh.x > 94) { sh.vx *= -1; sh.x = Math.max(6, Math.min(94, sh.x)); }
          if (sh.y < 8 || sh.y > 92) { sh.vy *= -1; sh.y = Math.max(8, Math.min(92, sh.y)); }
          if (Math.random() < 0.02) { sh.vx = (Math.random() - 0.5) * 18; sh.vy = (Math.random() - 0.5) * 18; }
        }
        sh.el.style.left = sh.x + '%'; sh.el.style.top = sh.y + '%';
        sh.el.style.transform = 'scaleX(' + (sh.vx >= 0 ? 1 : -1) + ')';
        if (sh.target) sh.el.style.filter = 'drop-shadow(0 0 8px gold)';
      });
    }, 60);

    function finish() {
      s.clearInterval(iv);
      ui.finish({
        icon: '🐑', title: insideCount >= total ? '모든 양을 울타리 안에 모았어요!' : '양몰이 완료!',
        scoreText: insideCount + ' / ' + total + '마리', score: insideCount,
        msg: '울타리 안에 양 ' + insideCount + '마리를 모았어요!'
      });
    }

    ui.startTimer(duration, function () { finish(); }, { warnAt: 10 });
  };
})();
