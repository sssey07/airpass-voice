/* ============================================================
   engines-arcade.js — 아케이드·기억·신체활동 게임 엔진 (파트 1)
   ============================================================ */
(function () {
  'use strict';
  var A = window.BRAIN_APP;
  var Engines = window.Engines = window.Engines || {};
  var el = A.el, esc = A.esc, randInt = A.randInt, pick = A.pick, shuffle = A.shuffle,
      sample = A.sample, sfx = A.sfx;

  function floatPts(container, x, y, text, minus) {
    var f = el('div', 'float-pts' + (minus ? ' minus' : ''), text);
    f.style.left = x + 'px'; f.style.top = y + 'px';
    container.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.remove(); }, 800);
  }
  function rectOf(e) { return e.getBoundingClientRect(); }

  function makeLayout(body, hintHtml, bg) {
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', hintHtml);
    var area = el('div', 'play-area');
    if (bg) area.style.background = bg;
    wrap.appendChild(hint); wrap.appendChild(area); body.appendChild(wrap);
    return { wrap: wrap, hint: hint, area: area };
  }

  function makePadBar(wrap, count, buttons) {
    var bar = el('div', 'pad-bar c' + count);
    buttons.forEach(function (b) {
      var btn = el('button', 'big-pad ' + (b.cls || ''), b.html);
      btn.type = 'button';
      if (b.onClick) btn.addEventListener('click', function (ev) { b.onClick(ev, btn); });
      b.el = btn;
      bar.appendChild(btn);
    });
    wrap.appendChild(bar);
    return bar;
  }

  /* ============================================================
     1. 나타나는 그림 터치 (별자리·직업·태양계·해저동물·풍선·캔디 등)
     cfg: { label, emojis[], bonusEmoji, score, bonusScore, duration, teams, hint, bg, spawnMs, ttl }
     ============================================================ */
  Engines.tapTargets = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var emojis = cfg.emojis || ['⭐'];
    var spawnMs = cfg.spawnMs || 620;
    var ttl = cfg.ttl || 2100;
    var hintText = cfg.hint || '제한 시간 안에 나타나는 그림을 빠르게 터치하세요!';
    var L = makeLayout(body, esc(hintText), cfg.bg);
    var area = L.area, hint = L.hint;
    var teams = cfg.teams ? ['A', 'B'] : [null];
    var turnIdx = 0, scores = { A: 0, B: 0 }, score = 0;
    var spawnIv = null, timer = null, targets = [];

    function updateScore() {
      var team = teams[turnIdx];
      ui.setScore((team ? team + '팀 ' : '') + '⭐ ' + score + '점');
    }

    function clearTargets() {
      targets.forEach(function (t) { if (t.parentNode) t.remove(); });
      targets = [];
    }

    function spawn() {
      if (!s.alive) return;
      var r = rectOf(area);
      if (r.width < 20 || r.height < 20) return;
      var size = Math.max(42, Math.min(Math.min(r.width, r.height) * 0.17, 165));
      var golden = !!cfg.bonusEmoji && Math.random() < 0.13;
      var emoji = golden ? cfg.bonusEmoji : pick(emojis);
      var b = el('button', 'target' + (golden ? ' golden' : ''), emoji);
      b.type = 'button';
      b.style.left = (6 + Math.random() * 86) + '%';
      b.style.top = (12 + Math.random() * 76) + '%';
      b.style.width = size + 'px'; b.style.height = size + 'px';
      b.style.fontSize = Math.round(size * 0.78) + 'px';
      b.style.marginLeft = (-size / 2) + 'px'; b.style.marginTop = (-size / 2) + 'px';
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var rr = rectOf(area);
        var gained = golden ? (cfg.bonusScore || 30) : (cfg.score || 10);
        score += gained;
        updateScore();
        sfx('pop');
        floatPts(area, ev.clientX - rr.left, ev.clientY - rr.top, '+' + gained);
        b.remove();
        targets = targets.filter(function (t) { return t !== b; });
      });
      area.appendChild(b);
      targets.push(b);
      s.setTimeout(function () {
        if (b.parentNode) b.remove();
        targets = targets.filter(function (t) { return t !== b; });
      }, ttl);
    }

    function startTurn() {
      clearTargets();
      score = 0;
      var team = teams[turnIdx];
      if (team) hint.innerHTML = '<b>' + team + '팀 차례!</b> 나타나는 ' + esc(cfg.label || '그림') + '을 빠르게 터치하세요!';
      else hint.innerHTML = esc(hintText);
      updateScore();
      ui.setInfo(team ? (turnIdx === 0 ? 'A팀 차례' : 'B팀 차례') : (cfg.info || ''));
      ui.setTime('');
      spawnTime = 0;
      spawnIv = s.setInterval(spawn, spawnMs);
      timer = ui.startTimer(cfg.turnTime || cfg.duration || 30, endTurn, { warnAt: 8 });
      spawn();
    }
    var spawnTime = 0;

    function endTurn() {
      if (spawnIv) { s.clearInterval(spawnIv); spawnIv = null; }
      clearTargets();
      var team = teams[turnIdx];
      if (team) scores[team] = score;
      if (turnIdx < teams.length - 1) {
        turnIdx++;
        var lab = el('div', 'floating-label', '🔁 ' + teams[turnIdx] + '팀 차례! 준비하세요');
        area.appendChild(lab);
        s.setTimeout(function () { if (lab.parentNode) lab.remove(); startTurn(); }, 1300);
        return;
      }
      if (teams.length > 1) {
        var a = scores.A, b = scores.B;
        var title = a === b ? '무승부예요!' : (a > b ? '🎉 A팀 승리!' : '🎉 B팀 승리!');
        ui.finish({
          icon: a === b ? '🤝' : '🏆', title: title,
          scoreText: 'A팀 ' + a + '점 · B팀 ' + b + '점',
          score: Math.max(a, b),
          msg: '두 팀 모두 멋지게 터치했어요!'
        });
      } else {
        ui.finish({
          icon: '🎉', title: '참 잘했어요!',
          scoreText: score + '점', score: score,
          msg: (cfg.label || '그림') + '을(를) ' + '모두 잘 찾았어요!'
        });
      }
    }

    startTurn();
  };

  /* ============================================================
     2. 두더지/무당벌레/크랩 잡기 (3×3 구멍)
     cfg: { main, bonus, label, score, bonusScore, duration, hint, bg }
     ============================================================ */
  Engines.whackMole = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 40;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', esc(cfg.hint || ('나타나는 ' + (cfg.label || '벌레') + '를 빠르게 터치하세요!')));
    var grid = el('div', 'whack-grid');
    grid.style.background = cfg.bg || 'linear-gradient(180deg,#7dd3fc 0%,#86efac 55%,#4ade80 100%)';
    grid.style.borderRadius = '1.2rem';
    grid.style.border = '3px solid #cbd5e1';
    wrap.appendChild(hint); wrap.appendChild(grid);
    body.appendChild(wrap);

    var holes = [];
    for (var i = 0; i < 9; i++) {
      var h = el('button', 'hole');
      h.type = 'button';
      holes.push(h); grid.appendChild(h);
      h.addEventListener('click', onHole);
    }

    var score = 0, timer = null, spawnIv = null;
    ui.setScore('⭐ 0점');

    function onHole(ev) {
      var hole = ev.currentTarget;
      var m = hole.querySelector('.mole');
      if (!m) return;
      var golden = m.classList.contains('golden');
      var gained = golden ? (cfg.bonusScore || 30) : (cfg.score || 10);
      score += gained;
      ui.setScore('⭐ ' + score + '점');
      sfx('pop');
      var r = rectOf(hole);
      floatPts(hole, r.width / 2, r.height / 2, '+' + gained);
      m.remove();
      hole.dataset.busy = '';
    }

    function spawn() {
      if (!s.alive) return;
      var free = holes.filter(function (h) { return !h.dataset.busy; });
      if (!free.length) return;
      var count = Math.random() < 0.35 ? 2 : 1;
      for (var k = 0; k < count && free.length; k++) {
        var idx = Math.floor(Math.random() * free.length);
        var hole = free.splice(idx, 1)[0];
        hole.dataset.busy = '1';
        var golden = !!cfg.bonus && Math.random() < 0.14;
        var m = el('span', 'mole' + (golden ? ' golden' : ''), golden ? cfg.bonus : cfg.main);
        hole.appendChild(m);
        (function (hh, mm) {
          s.setTimeout(function () {
            if (mm.parentNode) mm.remove();
            hh.dataset.busy = '';
          }, 1300 + Math.random() * 900);
        })(hole, m);
      }
    }

    spawnIv = s.setInterval(spawn, cfg.spawnMs || 650);
    spawn();
    timer = ui.startTimer(duration, function () {
      if (spawnIv) s.clearInterval(spawnIv);
      holes.forEach(function (h) { h.innerHTML = ''; h.dataset.busy = ''; });
      ui.finish({
        icon: '🎉', title: '참 잘했어요!',
        scoreText: score + '점', score: score,
        msg: (cfg.label || '벌레') + '을(를) ' + Math.floor(score / (cfg.score || 10)) + '번 잡았어요!'
      });
    }, { warnAt: 8 });
  };

  /* ============================================================
     3. 본진 방어 (우주물체·동물·미사일·공 터치로 막기)
     cfg: { objs[], base, baseName, hint, bg, duration, hearts, score }
     ============================================================ */
  Engines.baseDefense = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 45;
    var objs = cfg.objs || ['🛸', '☄️'];
    var baseEmoji = cfg.base || '🏰';
    var L = makeLayout(body, esc(cfg.hint || '본진으로 다가오는 것을 터치해서 막으세요!'), cfg.bg || 'linear-gradient(180deg,#0f172a 0%,#1e293b 55%,#334155 100%)');
    var area = L.area, hint = L.hint;
    area.style.color = '#fff';

    var base = el('div', '', '<span style="font-size:2.3rem">' + baseEmoji + '</span><span id="bdHearts" style="font-size:1.6rem">❤️❤️❤️</span>');
    base.style.cssText = 'position:absolute;left:0;right:0;bottom:0;height:15%;display:flex;align-items:center;justify-content:center;gap:1rem;background:linear-gradient(transparent,rgba(0,0,0,.55));z-index:2;pointer-events:none;';
    area.appendChild(base);

    var score = 0, hearts = cfg.hearts || 3, objsList = [], spawnIv = null, timer = null, invuln = 0;
    ui.setScore('⭐ 0점');
    ui.setInfo('❤️'.repeat(hearts));

    function spawn() {
      if (!s.alive) return;
      var r = rectOf(area);
      if (r.width < 20) return;
      var size = Math.max(38, Math.min(Math.min(r.width, r.height) * 0.15, 130));
      var b = el('button', 'target', pick(objs));
      b.type = 'button';
      var x = 8 + Math.random() * 84;
      var y = -8;
      var speed = (cfg.speed || 6) + Math.random() * 3 + Math.min(4, elapsed / 12);
      b.style.width = size + 'px'; b.style.height = size + 'px';
      b.style.fontSize = Math.round(size * 0.78) + 'px';
      b.style.marginLeft = (-size / 2) + 'px'; b.style.marginTop = (-size / 2) + 'px';
      b.style.left = x + '%'; b.style.top = y + '%';
      var o = { el: b, x: x, y: y, speed: speed };
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var rr = rectOf(area);
        score += cfg.score || 10;
        ui.setScore('⭐ ' + score + '점');
        sfx('pop');
        floatPts(area, ev.clientX - rr.left, ev.clientY - rr.top, '+' + (cfg.score || 10));
        b.remove();
        objsList = objsList.filter(function (q) { return q !== o; });
      });
      area.appendChild(b);
      objsList.push(o);
    }

    var elapsed = 0;
    var tickIv = s.setInterval(function () {
      if (!s.alive) return;
      elapsed += 0.06;
      for (var i = objsList.length - 1; i >= 0; i--) {
        var o = objsList[i];
        o.y += o.speed * 0.06 * 1.6;
        o.el.style.top = o.y + '%';
        if (o.y >= 86) {
          o.el.remove();
          objsList.splice(i, 1);
          hearts--;
          ui.setInfo('❤️'.repeat(Math.max(0, hearts)));
          sfx('bad');
          area.style.filter = 'brightness(1.35)';
          s.setTimeout(function () { area.style.filter = ''; }, 160);
          if (hearts <= 0) endGame(true);
        }
      }
    }, 60);

    spawnIv = s.setInterval(spawn, cfg.spawnMs || 720);
    spawn();

    function endGame(early) {
      if (!s.alive) return;
      if (spawnIv) s.clearInterval(spawnIv);
      if (tickIv) s.clearInterval(tickIv);
      if (timer) timer.stop();
      objsList.forEach(function (o) { o.el.remove(); });
      objsList = [];
      ui.finish({
        icon: early ? '🛡️' : '🎉',
        title: early ? '본진이 뚫렸어요!' : '본진을 잘 지켰어요!',
        scoreText: score + '점', score: score,
        msg: early ? '다음에는 더 빠르게 막아 보아요!' : '본진을 든든하게 지켰어요!'
      });
    }

    timer = ui.startTimer(duration, function () { endGame(false); }, { warnAt: 10 });
  };

  /* ============================================================
     4. 카드매칭 (같은 그림 6쌍)
     ============================================================ */
  Engines.cardMemory = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var emojiPool = cfg.emojis || ['🍎', '🍌', '🍇', '🍓', '🍊', '🍑', '🍉', '🍒'];
    var pairs = sample(emojiPool, 6);
    var cards = shuffle(pairs.concat(pairs));
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '카드를 뒤집어 <b>같은 그림</b>을 찾아 터치하세요!');
    var grid = el('div', 'mem-grid');
    grid.style.gridTemplateColumns = 'repeat(4, 1fr)';
    grid.style.gridTemplateRows = 'repeat(3, 1fr)';
    wrap.appendChild(hint); wrap.appendChild(grid);
    body.appendChild(wrap);

    var open = [], matched = 0, flips = 0, lock = false, score = 0;
    ui.setScore('⭐ 0점');

    cards.forEach(function (emo, i) {
      var b = el('button', 'mem-card', '❓');
      b.type = 'button';
      b.dataset.emo = emo;
      b.addEventListener('click', function () {
        if (lock || b.classList.contains('open') || b.classList.contains('done')) return;
        b.classList.add('open'); b.textContent = emo;
        sfx('tap'); flips++;
        open.push(b);
        if (open.length === 2) {
          ui.setInfo('뒤집은 횟수 ' + flips + '회');
          var a = open[0], c = open[1];
          if (a.dataset.emo === c.dataset.emo) {
            a.classList.add('done'); c.classList.add('done');
            open = []; matched++;
            score += 10; ui.setScore('⭐ ' + score + '점');
            sfx('good');
            if (matched === 6) {
              s.setTimeout(function () {
                ui.finish({
                  icon: '🎉', title: '모두 찾았어요!',
                  scoreText: score + '점', score: score,
                  msg: '카드를 ' + flips + '번 뒤집어 6쌍을 모두 찾았어요!'
                });
              }, 450);
            }
          } else {
            lock = true; sfx('bad');
            s.setTimeout(function () {
              a.classList.remove('open'); a.textContent = '❓';
              c.classList.remove('open'); c.textContent = '❓';
              open = []; lock = false;
            }, 750);
          }
        }
      });
      grid.appendChild(b);
    });
  };

  /* ============================================================
     5. 카드 뒤집기 (O/X 판 뒤집기 대결 — 30초)
     ============================================================ */
  Engines.flipCards = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 30;
    var cols = 4, rows = 3, total = cols * rows;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '내 카드 <b style="color:#2563eb">O</b>가 많이 보이도록 카드를 빠르게 뒤집으세요!');
    var grid = el('div', 'mem-grid');
    grid.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)';
    grid.style.gridTemplateRows = 'repeat(' + rows + ', 1fr)';
    wrap.appendChild(hint); wrap.appendChild(grid);
    body.appendChild(wrap);

    var cards = [];
    for (var i = 0; i < total; i++) {
      var b = el('button', 'mem-card', '?');
      b.type = 'button';
      (function (btn) {
        btn.dataset.side = Math.random() < 0.5 ? 'O' : 'X';
        paint(btn);
        btn.addEventListener('click', function () {
          if (btn.dataset.side === 'O') return;
          btn.dataset.side = 'O'; paint(btn); sfx('tap');
          updateCount();
        });
        cards.push(btn);
        grid.appendChild(btn);
      })(b);
    }
    function paint(btn) {
      if (btn.dataset.side === 'O') { btn.textContent = 'O'; btn.className = 'mem-card blue'; }
      else { btn.textContent = 'X'; btn.className = 'mem-card red'; }
    }
    function countO() { return cards.filter(function (c) { return c.dataset.side === 'O'; }).length; }
    function updateCount() {
      var o = countO(), x = total - o;
      ui.setScore('파랑 O ' + o + ' · 빨강 X ' + x);
    }
    updateCount();
    ui.setInfo('🟦 내 카드 = O');

    // 상대(컴퓨터)가 O 카드를 X로 뒤집는다
    var aiIv = s.setInterval(function () {
      var os = cards.filter(function (c) { return c.dataset.side === 'O'; });
      if (os.length <= total / 2) return;
      var t = pick(os);
      t.dataset.side = 'X'; paint(t); sfx('tick');
      updateCount();
    }, 1100);

    ui.startTimer(duration, function () {
      s.clearInterval(aiIv);
      var o = countO();
      ui.finish({
        icon: o >= total / 2 ? '🎉' : '👏',
        title: o > total / 2 ? '내 카드가 더 많아요!' : '아쉽지만 잘했어요!',
        scoreText: '내 O 카드 ' + o + '개', score: o,
        msg: 'O 카드를 ' + o + '개 만들었어요!'
      });
    }, { warnAt: 8 });
  };

  /* ============================================================
     6. 떨어지는 것 받기 (크리스마스 선물 · 과일받기)
     cfg: { drops[], catcher, label, score, duration, bg, hint }
     ============================================================ */
  Engines.catchFalling = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 45;
    var drops = cfg.drops || ['🎁'];
    var L = makeLayout(body, esc(cfg.hint || '떨어지는 것을 바구니로 받으세요!'), cfg.bg || 'linear-gradient(180deg,#bfdbfe 0%,#e0f2fe 65%,#fef3c7 100%)');
    var area = L.area;
    var catcher = el('div', '', cfg.catcher || '🧺');
    catcher.style.cssText = 'position:absolute;bottom:2%;font-size:3.4rem;line-height:1;transform:translateX(-50%);transition:left .08s linear;z-index:3;pointer-events:none;';
    var catcherX = 50;
    catcher.style.left = catcherX + '%';
    area.appendChild(catcher);

    var items = [], score = 0, catches = 0;
    ui.setScore('⭐ 0점');

    makePadBar(L.wrap, 2, [
      { html: '◀ 왼쪽', cls: 'blue', onClick: function () { catcherX = Math.max(8, catcherX - 9); catcher.style.left = catcherX + '%'; } },
      { html: '오른쪽 ▶', cls: 'blue', onClick: function () { catcherX = Math.min(92, catcherX + 9); catcher.style.left = catcherX + '%'; } }
    ]);

    var spawnIv = s.setInterval(function () {
      if (!s.alive) return;
      if (Math.random() < 0.72) {
        var b = el('div', '', pick(drops));
        var x = 10 + Math.random() * 80;
        b.style.cssText = 'position:absolute;font-size:2.6rem;line-height:1;transform:translateX(-50%);z-index:2;pointer-events:none;transition:top .05s linear;';
        b.style.left = x + '%'; b.style.top = '-12%';
        area.appendChild(b);
        items.push({ el: b, x: x, y: -12, speed: 26 + Math.random() * 16, checked: false });
      }
    }, 780);

    var tickIv = s.setInterval(function () {
      if (!s.alive) return;
      var r = rectOf(area);
      for (var i = items.length - 1; i >= 0; i--) {
        var it = items[i];
        it.y += it.speed * 0.05;
        it.el.style.top = it.y + '%';
        if (!it.checked && it.y >= 80) {
          it.checked = true;
          if (Math.abs(it.x - catcherX) <= 11) {
            score += cfg.score || 10; catches++;
            ui.setScore('⭐ ' + score + '점');
            sfx('pop');
            floatPts(area, it.x / 100 * r.width, 0.86 * r.height, '+' + (cfg.score || 10));
            it.el.remove(); items.splice(i, 1);
            continue;
          }
        }
        if (it.y > 104) { it.el.remove(); items.splice(i, 1); }
      }
    }, 50);

    ui.startTimer(duration, function () {
      s.clearInterval(spawnIv); s.clearInterval(tickIv);
      items.forEach(function (it) { it.el.remove(); });
      items = [];
      ui.finish({
        icon: '🎉', title: '참 잘했어요!',
        scoreText: score + '점', score: score,
        msg: (cfg.label || '선물') + '을(를) ' + catches + '개 받았어요!'
      });
    }, { warnAt: 8 });
  };

  /* ============================================================
     7. 레인 피하기 (레이저·장애물·바이러스·멍멍이 도시 여행)
     cfg: { hero, obstacles[], label, duration, bg, hint, lanes }
     ============================================================ */
  Engines.laneDodge = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 40;
    var obstacles = cfg.obstacles || ['🪨'];
    var L = makeLayout(body, esc(cfg.hint || '◀ ▶ 버튼으로 장애물을 피해 달려요!'), cfg.bg || 'linear-gradient(180deg,#93c5fd 0%,#fde68a 70%,#86efac 100%)');
    var area = L.area;
    var laneCenters = [17, 50, 83];
    var lane = 1, hearts = 3, invuln = 0, dist = 0, elapsed = 0;

    // 도로
    var road = el('div', '');
    road.style.cssText = 'position:absolute;left:8%;right:8%;top:0;bottom:0;background:rgba(71,85,105,.35);z-index:1;';
    area.appendChild(road);

    var hero = el('div', '', cfg.hero || '🚶');
    hero.style.cssText = 'position:absolute;bottom:3%;font-size:3.4rem;line-height:1;transform:translateX(-50%);transition:left .1s ease;z-index:4;';
    hero.style.left = laneCenters[lane] + '%';
    area.appendChild(hero);

    var obs = [];
    ui.setScore('🏃 0m');
    ui.setInfo('❤️❤️❤️');

    makePadBar(L.wrap, 2, [
      { html: '◀ 왼쪽', cls: 'blue', onClick: function () { if (lane > 0) { lane--; hero.style.left = laneCenters[lane] + '%'; sfx('tap'); } } },
      { html: '오른쪽 ▶', cls: 'blue', onClick: function () { if (lane < 2) { lane++; hero.style.left = laneCenters[lane] + '%'; sfx('tap'); } } }
    ]);

    var spawnIv = s.setInterval(function () {
      if (!s.alive) return;
      if (Math.random() < 0.78) {
        var b = el('div', '', pick(obstacles));
        var ln = randInt(0, 2);
        b.style.cssText = 'position:absolute;font-size:2.8rem;line-height:1;transform:translateX(-50%);z-index:3;';
        b.style.left = laneCenters[ln] + '%'; b.style.top = '-12%';
        area.appendChild(b);
        obs.push({ el: b, lane: ln, y: -12, speed: 42 + Math.random() * 14 + Math.min(18, elapsed * 0.35), hit: false });
      }
    }, 800);

    var tickIv = s.setInterval(function () {
      if (!s.alive) return;
      elapsed += 0.05;
      dist = Math.floor(elapsed * 2.6);
      ui.setScore('🏃 ' + dist + 'm');
      if (invuln > 0) { invuln -= 0.05; hero.style.opacity = (Math.floor(elapsed * 10) % 2) ? '0.4' : '1'; }
      else hero.style.opacity = '1';
      for (var i = obs.length - 1; i >= 0; i--) {
        var o = obs[i];
        o.y += o.speed * 0.05;
        o.el.style.top = o.y + '%';
        if (!o.hit && o.y >= 78 && o.lane === lane && invuln <= 0) {
          o.hit = true; hearts--; invuln = 1.2;
          ui.setInfo('❤️'.repeat(Math.max(0, hearts)));
          sfx('bad');
          if (hearts <= 0) { endGame(true); return; }
        }
        if (o.y > 108) { o.el.remove(); obs.splice(i, 1); }
      }
    }, 50);

    function endGame(early) {
      if (!s.alive) return;
      s.clearInterval(spawnIv); s.clearInterval(tickIv);
      obs.forEach(function (o) { o.el.remove(); }); obs = [];
      ui.finish({
        icon: early ? '💪' : '🏃',
        title: early ? '부딪혔어요! 다시 도전해요' : '멀리 달렸어요!',
        scoreText: dist + 'm', score: dist,
        msg: '장애물을 피해 ' + dist + 'm를 달렸어요!'
      });
    }

    ui.startTimer(duration, function () { endGame(false); }, { warnAt: 8 });
  };

  /* ============================================================
     8. 색 순서 기억하기 (사이먼 게임)
     cfg: { colors[], rounds, startLen }
     ============================================================ */
  Engines.simonColors = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var colors = cfg.colors || [
      { name: '빨강', hex: '#dc2626', txt: '#fff' },
      { name: '노랑', hex: '#eab308', txt: '#1c1917' },
      { name: '파랑', hex: '#2563eb', txt: '#fff' },
      { name: '초록', hex: '#16a34a', txt: '#fff' }
    ];
    var rounds = cfg.rounds || 5;
    var wrap = el('div', 'simon-wrap');
    var hint = el('div', 'arcade-hint', '색이 켜지는 <b>순서</b>를 잘 기억하세요!');
    var padsEl = el('div', 'simon-pads');
    wrap.appendChild(hint); wrap.appendChild(padsEl);
    body.appendChild(wrap);

    var round = 0, score = 0, seq = [], inputIdx = 0, playing = false, canInput = false;
    var pads = colors.map(function (c) {
      var b = el('button', 'simon-pad', c.name);
      b.type = 'button';
      b.style.background = c.hex; b.style.color = c.txt;
      b.addEventListener('click', function () {
        if (!canInput) return;
        trimPad(b);
        if (c.name === seq[inputIdx]) {
          inputIdx++; sfx('tap');
          if (inputIdx >= seq.length) {
            canInput = false;
            score += 10; ui.setScore('⭐ ' + score + '점'); sfx('good');
            ui.flash('정답입니다! 👏', true);
            round++;
            s.setTimeout(playRound, 800);
          }
        } else {
          sfx('bad');
          ui.flash('순서를 다시 기억해 보세요', false);
          canInput = false;
          s.setTimeout(function () { inputIdx = 0; playSequence(); }, 700);
        }
      });
      padsEl.appendChild(b);
      return b;
    });
    function litPad(b) { b.classList.add('lit'); }
    function trimPad(b) { b.classList.remove('lit'); }

    function playRound() {
      if (round >= rounds) {
        ui.finish({ icon: '🧠', title: '색 순서를 모두 기억했어요!', scoreText: score + '점', score: score, msg: '집중력이 아주 좋아요!' });
        return;
      }
      var len = (cfg.startLen || 2) + round;
      seq = [];
      for (var i = 0; i < len; i++) seq.push(colors[randInt(0, colors.length - 1)].name);
      inputIdx = 0;
      ui.setScore('⭐ ' + score + '점');
      ui.setInfo('단계 ' + (round + 1) + ' / ' + rounds);
      hint.innerHTML = '<b>잘 보세요!</b> 색이 켜지는 순서를 기억하세요';
      playSequence();
    }

    function playSequence() {
      canInput = false;
      padsEl.classList.add('dim');
      hint.innerHTML = '<b>잘 보세요!</b> 색이 켜지는 순서를 기억하세요';
      var i = 0;
      function step() {
        if (!s.alive) return;
        if (i >= seq.length) {
          padsEl.classList.remove('dim');
          canInput = true;
          hint.innerHTML = '기억한 대로 <b>순서대로 터치</b>하세요!';
          ui.say('기억한 대로 순서대로 터치하세요');
          return;
        }
        var pad = pads[colors.findIndex(function (c) { return c.name === seq[i]; })];
        litPad(pad); sfx('tick');
        s.setTimeout(function () { trimPad(pad); }, 330);
        i++;
        s.setTimeout(step, 620);
      }
      s.setTimeout(step, 500);
    }

    playRound();
  };

  /* ============================================================
     9. 길 기억하기 (4×3 격자, 노란 길 따라가기)
     ============================================================ */
  Engines.pathMemory = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var paths = [
      [8, 4, 5, 6, 2, 3], [8, 9, 10, 6, 2, 3], [8, 9, 5, 6, 7, 3], [8, 4, 0, 1, 2, 3], [8, 9, 5, 2, 3]
    ];
    var rounds = cfg.rounds || 4;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '🚩 시작점에서 🏁 도착점까지 <b>노란 길</b>을 기억하세요!');
    var grid = el('div', 'mem-grid');
    grid.style.gridTemplateColumns = 'repeat(4, 1fr)';
    grid.style.gridTemplateRows = 'repeat(3, 1fr)';
    wrap.appendChild(hint); wrap.appendChild(grid);
    body.appendChild(wrap);

    var cells = [];
    for (var i = 0; i < 12; i++) {
      var c = el('button', 'mem-card', '');
      c.type = 'button';
      c.style.background = '#f8fafc'; c.style.color = '#334155'; c.style.borderColor = '#cbd5e1';
      cells.push(c); grid.appendChild(c);
      (function (cell, idx) {
        cell.addEventListener('click', function () { tapCell(idx, cell); });
      })(c, i);
    }
    cells[8].textContent = '🚩';
    cells[3].textContent = '🏁';

    var round = 0, score = 0, path = [], inputIdx = 0, canInput = false;

    function resetColors() {
      cells.forEach(function (c, i) {
        c.style.background = '#f8fafc'; c.style.boxShadow = ''; c.style.transform = '';
        if (i === 8) c.textContent = '🚩'; else if (i === 3) c.textContent = '🏁'; else c.textContent = '';
      });
    }

    function playRound() {
      if (round >= rounds) {
        ui.finish({ icon: '🗺️', title: '길을 모두 기억했어요!', scoreText: score + '점', score: score, msg: '길 찾기를 아주 잘했어요!' });
        return;
      }
      resetColors();
      path = paths[(round + randInt(0, paths.length - 1)) % paths.length].slice();
      inputIdx = 0; canInput = false;
      ui.setScore('⭐ ' + score + '점');
      ui.setInfo('단계 ' + (round + 1) + ' / ' + rounds);
      hint.innerHTML = '<b>잘 보세요!</b> 🚩에서 🏁까지 노란 길을 기억하세요';
      var k = 0;
      function showStep() {
        if (!s.alive) return;
        if (k >= path.length) {
          canInput = true;
          hint.innerHTML = '기억한 대로 <b>같은 순서</b>로 터치하세요!';
          ui.say('기억한 대로 같은 순서로 터치하세요');
          return;
        }
        var cell = cells[path[k]];
        cell.style.background = '#fde047'; cell.style.boxShadow = '0 0 0 4px #f59e0b';
        sfx('tick');
        s.setTimeout(function () {
          cell.style.background = '#f8fafc'; cell.style.boxShadow = '';
        }, 420);
        k++;
        s.setTimeout(showStep, 620);
      }
      s.setTimeout(showStep, 450);
    }

    function tapCell(idx, cell) {
      if (!canInput) return;
      if (idx === path[inputIdx]) {
        inputIdx++; sfx('tap');
        cell.style.background = '#bbf7d0';
        if (inputIdx >= path.length) {
          canInput = false;
          score += 10; ui.setScore('⭐ ' + score + '점'); sfx('good');
          ui.flash('길을 잘 찾았어요! 👏', true);
          round++;
          s.setTimeout(playRound, 850);
        }
      } else {
        sfx('bad');
        ui.flash('어디로 가야 할까요? 다시 기억해 보세요', false);
        inputIdx = 0; canInput = false;
        s.setTimeout(function () { resetColors(); inputIdx = 0; playRoundSame(); }, 800);
      }
    }
    function playRoundSame() {
      inputIdx = 0; canInput = false;
      hint.innerHTML = '<b>다시 잘 보세요!</b> 노란 길을 기억하세요';
      var k = 0;
      function showStep() {
        if (!s.alive) return;
        if (k >= path.length) { canInput = true; hint.innerHTML = '기억한 대로 <b>같은 순서</b>로 터치하세요!'; return; }
        var cell = cells[path[k]];
        cell.style.background = '#fde047'; cell.style.boxShadow = '0 0 0 4px #f59e0b'; sfx('tick');
        s.setTimeout(function () { cell.style.background = '#f8fafc'; cell.style.boxShadow = ''; }, 420);
        k++; s.setTimeout(showStep, 620);
      }
      s.setTimeout(showStep, 500);
    }

    playRound();
  };

  /* ============================================================
     10. 징검다리 건너 장보기 (돌 순서 기억 → 따라 밟기)
     ============================================================ */
  Engines.steppingStones = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var rounds = cfg.rounds || 3;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '반짝이는 <b>징검다리 순서</b>를 기억했다가 그대로 밟으세요!');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#bae6fd 0%,#7dd3fc 40%,#38bdf8 100%)';
    wrap.appendChild(hint); wrap.appendChild(area); body.appendChild(wrap);

    var stonesEl = el('div', '');
    stonesEl.style.cssText = 'position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);display:flex;justify-content:center;gap:1rem;padding:0 1rem;flex-wrap:wrap;';
    area.appendChild(stonesEl);

    var stoneCount = 6;
    var stones = [];
    for (var i = 0; i < stoneCount; i++) {
      var b = el('button', 'simon-pad', '🪨');
      b.type = 'button';
      b.style.cssText = 'width:4.6rem;height:4.6rem;border-radius:50%;background:#64748b;border:4px solid #334155;font-size:2.2rem;opacity:1;';
      stones.push(b); stonesEl.appendChild(b);
      (function (btn, idx) {
        btn.addEventListener('click', function () { tapStone(idx, btn); });
      })(b, i);
    }
    var round = 0, score = 0, seq = [], inputIdx = 0, canInput = false;

    function playRound() {
      if (round >= rounds) {
        ui.finish({ icon: '🛒', title: '징검다리를 건넜어요!', scoreText: score + '점', score: score, msg: '장보러 무사히 건너갔어요!' });
        return;
      }
      canInput = false;
      var len = 3 + round;
      seq = [];
      while (seq.length < len) {
        var v = randInt(0, stoneCount - 1);
        if (!seq.length || seq[seq.length - 1] !== v) seq.push(v);
      }
      inputIdx = 0;
      ui.setScore('⭐ ' + score + '점');
      ui.setInfo('단계 ' + (round + 1) + ' / ' + rounds);
      hint.innerHTML = '<b>잘 보세요!</b> 반짝이는 징검다리 순서를 기억하세요';
      var k = 0;
      function flash() {
        if (!s.alive) return;
        if (k >= seq.length) {
          canInput = true;
          hint.innerHTML = '기억한 대로 <b>순서대로</b> 징검다리를 밟으세요!';
          ui.say('기억한 대로 순서대로 징검다리를 밟으세요');
          return;
        }
        var btn = stones[seq[k]];
        btn.style.background = '#fde047'; btn.style.boxShadow = '0 0 18px #f59e0b'; btn.style.color = '#1c1917';
        sfx('tick');
        s.setTimeout(function () { btn.style.background = '#64748b'; btn.style.boxShadow = ''; }, 420);
        k++; s.setTimeout(flash, 640);
      }
      s.setTimeout(flash, 500);
    }

    function tapStone(idx, btn) {
      if (!canInput) return;
      if (idx === seq[inputIdx]) {
        inputIdx++; sfx('tap');
        btn.style.background = '#22c55e';
        s.setTimeout(function () { btn.style.background = '#64748b'; }, 300);
        if (inputIdx >= seq.length) {
          canInput = false;
          score += 10; ui.setScore('⭐ ' + score + '점'); sfx('good');
          ui.flash('건너갔어요! +10점', true);
          round++; s.setTimeout(playRound, 800);
        }
      } else {
        sfx('bad');
        ui.flash('순서를 다시 기억해 보세요', false);
        inputIdx = 0; canInput = false;
        s.setTimeout(playRound, 900);
      }
    }
    playRound();
  };

  /* ============================================================
     11. 과녁 맞히기 (5회 던지기)
     ============================================================ */
  Engines.targetThrow = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var maxThrows = cfg.throws || 5;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '과녁 <b>가운데</b>에 가깝게 터치해서 던지세요! (총 ' + maxThrows + '회)');
    var box = el('div', 'play-area');
    box.style.background = 'linear-gradient(180deg,#dbeafe 0%,#fef3c7 100%)';
    box.style.display = 'flex'; box.style.alignItems = 'center'; box.style.justifyContent = 'center';
    box.style.padding = '0.6rem';
    var board = el('div', 'target-board');
    box.appendChild(board);
    wrap.appendChild(hint); wrap.appendChild(box); body.appendChild(wrap);

    var throws = 0, score = 0, marks = [];
    ui.setScore('🎯 0점');

    s.on(board, 'click', function (ev) {
      if (throws >= maxThrows) return;
      var r = rectOf(board);
      var dx = (ev.clientX - (r.left + r.width / 2)) / (r.width / 2);
      var dy = (ev.clientY - (r.top + r.height / 2)) / (r.height / 2);
      var dist = Math.sqrt(dx * dx + dy * dy);
      var pts = dist <= 0.16 ? 10 : dist <= 0.34 ? 7 : dist <= 0.55 ? 5 : dist <= 0.8 ? 3 : 1;
      score += pts; throws++;
      ui.setScore('🎯 ' + score + '점');
      ui.setInfo('던진 횟수 ' + throws + ' / ' + maxThrows);
      var mark = el('div', 'hit-mark');
      mark.style.left = ((ev.clientX - r.left) / r.width * 100) + '%';
      mark.style.top = ((ev.clientY - r.top) / r.height * 100) + '%';
      board.appendChild(mark); marks.push(mark);
      sfx(pts >= 7 ? 'good' : 'tap');
      floatPts(box, ev.clientX - rectOf(box).left - 10, ev.clientY - rectOf(box).top, '+' + pts + '점');
      if (throws >= maxThrows) {
        s.setTimeout(function () {
          ui.finish({ icon: '🎯', title: '과녁 맞히기 완료!', scoreText: score + '점 / ' + (maxThrows * 10) + '점', score: score, msg: '총 ' + maxThrows + '번 던져 ' + score + '점을 얻었어요!' });
        }, 650);
      }
    });
  };

  /* ============================================================
     12. 공으로 목표 맞추기 (목표 선택 후 굴리기 5회)
     ============================================================ */
  Engines.rollAtTarget = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var targets = cfg.targets || [
      { name: '풍선', emoji: '🎈' }, { name: '접시', emoji: '🍽️' }, { name: '수박', emoji: '🍉' }, { name: '항아리', emoji: '🏺' }
    ];
    var throwsMax = cfg.throws || 5;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '먼저 <b>맞힐 목표</b>를 고르세요!');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#dcfce7 0%,#bbf7d0 60%,#86efac 100%)';
    wrap.appendChild(hint); wrap.appendChild(area); body.appendChild(wrap);

    var chosen = null, targetEl = null, ballEl = null, targetX = 50, dir = 1, throws = 0, score = 0, running = false, moveIv = null;

    var chooseRow = el('div', '');
    chooseRow.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem;z-index:5;background:rgba(255,255,255,.75);';
    var crTitle = el('div', 'q-mid', '어떤 목표를 맞힐까요?');
    var crBtns = el('div', 'row wrap gap-m center-all');
    targets.forEach(function (t) {
      var b = el('button', 'big-pad', '<span style="font-size:2.4rem">' + t.emoji + '</span> ' + t.name);
      b.type = 'button';
      b.addEventListener('click', function () { chooseTarget(t); });
      crBtns.appendChild(b);
    });
    chooseRow.appendChild(crTitle); chooseRow.appendChild(crBtns);
    area.appendChild(chooseRow);

    function chooseTarget(t) {
      chosen = t;
      chooseRow.remove();
      hint.innerHTML = '<b>' + esc(t.name) + '</b>이(가) 움직여요! 공을 굴려 맞히세요! (총 ' + throwsMax + '회)';
      targetEl = el('div', '', t.emoji);
      targetEl.style.cssText = 'position:absolute;top:18%;font-size:4rem;line-height:1;transform:translate(-50%,-50%);transition:left .05s linear;z-index:2;';
      targetEl.style.left = targetX + '%';
      area.appendChild(targetEl);

      ballEl = el('div', '', '⚽');
      ballEl.style.cssText = 'position:absolute;bottom:24%;font-size:3rem;line-height:1;transform:translate(-50%,0);transition:left .18s ease;z-index:3;';
      ballEl.style.left = '50%';
      area.appendChild(ballEl);

      makePadBar(wrap, 1, [{ html: '⚽ 공 굴리기!', cls: 'primary', onClick: roll }]);

      moveIv = s.setInterval(function () {
        if (!running) return;
        targetX += dir * 1.5;
        if (targetX > 86) { targetX = 86; dir = -1; }
        if (targetX < 14) { targetX = 14; dir = 1; }
        targetEl.style.left = targetX + '%';
      }, 40);

      running = true;
      ui.setScore('⚽ 0점');
    }

    function roll() {
      if (!running) return;
      throws++;
      var hit = Math.abs(targetX - 50) <= 13;
      ballEl.style.left = targetX + '%';
      s.setTimeout(function () {
        if (hit) {
          score += 10; sfx('good');
          ui.flash(chosen.name + ' 명중! 👏', true);
          floatPts(area, targetX / 100 * rectOf(area).width, rectOf(area).height * 0.25, '+10');
        } else {
          sfx('bad'); ui.flash('아깝다! 조금만 더 가까이', false);
        }
        ui.setScore('⚽ ' + score + '점');
        ui.setInfo('던진 횟수 ' + throws + ' / ' + throwsMax);
        s.setTimeout(function () { if (ballEl) ballEl.style.left = '50%'; }, 350);
        if (throws >= throwsMax) {
          running = false;
          if (moveIv) s.clearInterval(moveIv);
          s.setTimeout(function () {
            ui.finish({ icon: '⚽', title: '목표 맞추기 완료!', scoreText: score + '점 / ' + (throwsMax * 10) + '점', score: score, msg: chosen.name + '에게 ' + (score / 10) + '번 맞혔어요!' });
          }, 600);
        }
      }, 220);
    }
  };

  /* ============================================================
     13. 구령 리듬 따라 하기 (육상 걷기 · 사이드스텝 · 9988 타타타 음악체조)
     cfg: { commands:[{key, label, btn, move}], duration, intervalMs, mode:'walk'|'step'|'rhythm', hint }
     ============================================================ */
  Engines.commandRhythm = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var commands = cfg.commands || [];
    var duration = cfg.duration || 30;
    var intervalMs = cfg.intervalMs || 1200;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', esc(cfg.hint || '화면에 나오는 구령에 맞춰 버튼을 누르세요!'));
    var area = el('div', 'play-area');
    area.style.background = cfg.bg || 'linear-gradient(180deg,#bae6fd 0%,#86efac 100%)';
    area.style.display = 'flex'; area.style.flexDirection = 'column'; area.style.alignItems = 'center'; area.style.justifyContent = 'center'; area.style.gap = '.5rem';
    var moveEl = el('div', '', '');
    moveEl.style.cssText = 'font-size:4.2rem;line-height:1;';
    var cmdEl = el('div', 'q-huge', '준비...');
    cmdEl.style.fontSize = '3.6rem';
    area.appendChild(moveEl); area.appendChild(cmdEl);
    wrap.appendChild(hint); wrap.appendChild(area);
    body.appendChild(wrap);

    var score = 0, correct = 0, total = 0, curCmd = null, cmdTime = 0, running = false;
    var bar = makePadBar(wrap, commands.length, commands.map(function (c) {
      return {
        html: c.btn || c.label, cls: c.cls || 'primary',
        onClick: function () {
          if (!running || !curCmd) return;
          if (c.key === curCmd.key) {
            score += 10; correct++;
            ui.setScore(cfg.scorePrefix ? (cfg.scorePrefix + score) : ('⭐ ' + score + '점'));
            sfx('good');
            if (cfg.mode === 'walk') ui.setInfo('거리 ' + Math.round(score * 0.2) + 'm');
            curCmd = null;
            cmdEl.textContent = '👍 좋아요!';
            cmdEl.style.color = '#16a34a';
          } else {
            sfx('bad');
            cmdEl.style.color = '#dc2626';
          }
        }
      };
    }));

    function nextCommand() {
      if (!running) return;
      curCmd = pick(commands);
      total++;
      moveEl.textContent = curCmd.move || '';
      cmdEl.textContent = curCmd.label;
      cmdEl.style.color = '#1e3a8a';
      ui.say(curCmd.say || curCmd.label);
      s.setTimeout(function () {
        if (!running) return;
        if (curCmd) { curCmd = null; cmdEl.textContent = '다음!'; cmdEl.style.color = '#64748b'; }
      }, intervalMs - 150);
    }

    ui.setScore(cfg.scorePrefix ? (cfg.scorePrefix + '0') : '⭐ 0점');
    // 3-2-1 준비
    var cd = 3;
    cmdEl.textContent = cd + '...';
    var cdIv = s.setInterval(function () {
      cd--;
      if (cd > 0) { cmdEl.textContent = cd + '...'; sfx('tick'); }
      else if (cd === 0) { cmdEl.textContent = '시작!'; sfx('whistle'); }
      else {
        s.clearInterval(cdIv);
        running = true;
        nextCommand();
        var cmdIv = s.setInterval(nextCommand, intervalMs);
      }
    }, 800);

    ui.startTimer(duration, function () {
      running = false;
      ui.finish({
        icon: cfg.mode === 'rhythm' ? '🎵' : '🏃',
        title: '참 잘했어요!',
        scoreText: cfg.mode === 'walk' ? (Math.round(score * 0.2) + 'm') : (score + '점'),
        score: score,
        msg: '구령에 맞춰 ' + correct + '번 맞췄어요!'
      });
    }, { warnAt: 8 });
  };

  /* ============================================================
     14. 체조 따라 하기 (m13)
     cfg: { poses:[{emoji, name, desc, sec}] }
     ============================================================ */
  Engines.followExercise = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var poses = cfg.poses || [];
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '화면에 나오는 <b>시범 동작</b>을 천천히 따라 해 보세요. 무리하지 마세요!');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#fef9c3 0%,#dcfce7 100%)';
    area.style.display = 'flex'; area.style.flexDirection = 'column'; area.style.alignItems = 'center'; area.style.justifyContent = 'center'; area.style.gap = '.4rem';
    var emojiEl = el('div', '', '🙆');
    emojiEl.style.cssText = 'font-size:6.5rem;line-height:1;animation:floaty 2.4s ease-in-out infinite;';
    var nameEl = el('div', 'q-big', '');
    var descEl = el('div', 'q-mid', '');
    descEl.style.fontSize = '1.35rem'; descEl.style.color = '#475569';
    var poseTimerEl = el('div', 'q-huge', '');
    poseTimerEl.style.fontSize = '2.2rem'; poseTimerEl.style.color = '#15803d';
    area.appendChild(emojiEl); area.appendChild(nameEl); area.appendChild(descEl); area.appendChild(poseTimerEl);
    wrap.appendChild(hint); wrap.appendChild(area);
    body.appendChild(wrap);

    var idx = 0, remain = 0, paused = false, iv = null;
    var pad = makePadBar(wrap, 3, [
      { html: '◀ 이전', onClick: function () { go(idx - 1); } },
      { html: '⏸ 일시정지', cls: 'gold', onClick: function (ev, btn) { paused = !paused; btn.innerHTML = paused ? '▶ 계속' : '⏸ 일시정지'; } },
      { html: '다음 ▶', cls: 'primary', onClick: function () { go(idx + 1); } }
    ]);

    function go(i) {
      if (i < 0) i = 0;
      if (i >= poses.length) { finishAll(); return; }
      idx = i;
      var p = poses[idx];
      remain = p.sec || 12;
      emojiEl.textContent = p.emoji;
      nameEl.textContent = p.name;
      descEl.textContent = p.desc || '';
      ui.setInfo('동작 ' + (idx + 1) + ' / ' + poses.length);
      ui.say(p.name + '. ' + (p.desc || ''));
      renderPose();
    }
    function renderPose() { poseTimerEl.textContent = Math.ceil(remain) + '초'; }

    iv = s.setInterval(function () {
      if (paused) return;
      remain -= 0.1;
      if (remain <= 0) { go(idx + 1); } else renderPose();
    }, 100);

    function finishAll() {
      if (iv) s.clearInterval(iv);
      ui.finish({
        icon: '🧘', title: '체조를 모두 마쳤어요!',
        scoreText: '🕊️ 몸과 마음이 시원해졌어요', score: null,
        msg: '무리하지 않고 천천히 몸을 늘여 주셨습니다.'
      });
    }
    go(0);
  };

  /* ============================================================
     15. 앉았다 일어서기 (30초)
     ============================================================ */
  Engines.sitStand30 = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 30;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '호각 소리에 맞춰 <b>일어섰다가 앉기</b>를 반복하세요! (' + duration + '초)');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#e0f2fe 0%,#fef3c7 100%)';
    area.style.display = 'flex'; area.style.flexDirection = 'column'; area.style.alignItems = 'center'; area.style.justifyContent = 'center'; area.style.gap = '.4rem';
    var emojiEl = el('div', '', '🪑');
    emojiEl.style.cssText = 'font-size:6rem;line-height:1;';
    var countEl = el('div', 'arcade-hint', '준비 되셨나요? 아래 <b>시작</b> 버튼을 누르세요!');
    area.appendChild(emojiEl); area.appendChild(countEl);
    wrap.appendChild(hint); wrap.appendChild(area);
    body.appendChild(wrap);

    var started = false, standing = false, count = 0;
    var bar = makePadBar(wrap, 1, [{
      html: '🔔 시작하기 — 일어서기', cls: 'primary',
      onClick: function (ev, btn) {
        if (!started) {
          started = true;
          sfx('whistle');
          ui.say('시작! 일어섰다가 앉기를 반복하세요');
          countEl.innerHTML = '🙋 일어서면 버튼을 누르세요!';
          btn.innerHTML = '🙋 일어섰어요!';
          emojiEl.textContent = '🪑';
          ui.setScore('🪑 0회');
          ui.startTimer(duration, endGame, { warnAt: 8 });
          return;
        }
        if (!standing) {
          standing = true; count++;
          emojiEl.textContent = '🙋';
          countEl.innerHTML = '잘했어요! 이제 <b>앉으세요</b> 버튼을 누르세요';
          btn.innerHTML = '🪑 앉았어요!';
          btn.className = 'big-pad gold';
          sfx('pop');
          ui.setScore('🪑 ' + count + '회');
        } else {
          standing = false;
          emojiEl.textContent = '🪑';
          countEl.innerHTML = '다시 <b>일어서세요!</b>';
          btn.innerHTML = '🙋 일어섰어요!';
          btn.className = 'big-pad primary';
          sfx('tap');
        }
      }
    }]);

    function endGame() {
      sfx('whistle');
      ui.finish({
        icon: '💪', title: '30초 동안 잘하셨어요!',
        scoreText: count + '회', score: count,
        msg: '일어섰다 앉기를 ' + count + '번 하셨어요!'
      });
    }
  };

  /* ============================================================
     16. 8자 보행 (2회 측정, 더 좋은 기록)
     ============================================================ */
  Engines.figure8Walk = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '의자에서 일어나 <b>오른쪽 → 왼쪽 고깔</b>을 돌아 의자에 앉으세요! (총 2회)');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#dcfce7 0%,#fef9c3 100%)';
    area.style.display = 'flex'; area.style.flexDirection = 'column'; area.style.alignItems = 'center'; area.style.justifyContent = 'center'; area.style.gap = '.4rem'; area.style.padding = '0.6rem'; area.style.textAlign = 'center';
    var big8 = el('div', '', '8');
    big8.style.cssText = 'font-size:5rem;font-weight:900;line-height:1;color:#15803d;font-family:Arial Black,sans-serif;';
    var stepEl = el('div', 'q-mid', '준비되면 <b>시작</b> 버튼을 누르세요');
    stepEl.style.fontSize = '1.35rem';
    area.appendChild(big8); area.appendChild(stepEl);
    wrap.appendChild(hint); wrap.appendChild(area);
    body.appendChild(wrap);

    var attempt = 0, stage = 0, startAt = 0, elapsed = 0, times = [], tickIv = null, running = false;
    function fmt(sec) { return sec.toFixed(1) + '초'; }

    var bar = makePadBar(wrap, 1, [{
      html: '🔔 시작하기', cls: 'primary',
      onClick: function (ev, btn) {
        if (!running && stage === 0) {
          attempt++;
          stage = 1; running = true; startAt = Date.now(); elapsed = 0;
          sfx('whistle');
          ui.say('시작! 의자에서 일어나 오른쪽 고깔을 돌고 오세요');
          stepEl.innerHTML = '① 의자에서 일어나 <b>오른쪽 고깔</b>을 안쪽에서 바깥쪽으로 돌아 의자에 앉으세요';
          big8.textContent = '↻';
          btn.innerHTML = '✅ 오른쪽 고깔 돌고 의자에 앉았어요';
          btn.className = 'big-pad gold';
          ui.setScore('🚶 ' + attempt + '회차');
          tickIv = s.setInterval(function () { elapsed = (Date.now() - startAt) / 1000; ui.setTime(fmt(elapsed)); }, 100);
          return;
        }
        if (running && stage === 1) {
          stage = 2;
          sfx('tap');
          stepEl.innerHTML = '② 다시 일어나 <b>왼쪽 고깔</b>을 안쪽에서 바깥쪽으로 돌아 의자에 앉으세요';
          big8.textContent = '↺';
          btn.innerHTML = '✅ 왼쪽 고깔 돌고 의자에 앉았어요 (완료!)';
          return;
        }
        if (running && stage === 2) {
          running = false; stage = 0;
          if (tickIv) s.clearInterval(tickIv);
          var t = elapsed;
          times.push(t);
          sfx('good');
          ui.setTime(fmt(t));
          if (attempt < 2) {
            stepEl.innerHTML = '1회차 기록: <b>' + fmt(t) + '</b> · 준비되면 다시 시작하세요!';
            big8.textContent = '8';
            btn.innerHTML = '🔔 2회차 시작하기';
            btn.className = 'big-pad primary';
            ui.flash('1회차 ' + fmt(t), true);
          } else {
            var best = Math.min(times[0], times[1]);
            ui.finish({
              icon: '🏃', title: '8자 보행 완료!',
              scoreText: '최고 기록 ' + fmt(best), score: null,
              msg: '1회차 ' + fmt(times[0]) + ' · 2회차 ' + fmt(times[1]) + ' · 더 좋은 기록이 적용됩니다.'
            });
          }
        }
      }
    }]);
  };

  /* ============================================================
     17. 6분 걷기 (타이머 · 바퀴 기록)
     cfg: { duration:360, lapMeters:50 }
     ============================================================ */
  Engines.walkTimer = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 360;
    var lapMeters = cfg.lapMeters || 50;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '바닥 경로를 따라 <b>' + Math.round(duration / 60) + '분</b> 동안 걷고, 한 바퀴마다 버튼을 누르세요!');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#bae6fd 0%,#bbf7d0 100%)';
    area.style.display = 'flex'; area.style.flexDirection = 'column'; area.style.alignItems = 'center'; area.style.justifyContent = 'center'; area.style.gap = '.5rem';
    var emojiEl = el('div', '', '🚶');
    emojiEl.style.cssText = 'font-size:5.5rem;line-height:1;animation:floaty 1.6s ease-in-out infinite;';
    var msgEl = el('div', 'q-mid', '준비되면 <b>시작</b> 버튼을 누르세요. 무리하지 말고 중간에 쉬어도 괜찮아요!');
    msgEl.style.fontSize = '1.3rem';
    area.appendChild(emojiEl); area.appendChild(msgEl);
    wrap.appendChild(hint); wrap.appendChild(area);
    body.appendChild(wrap);

    var laps = 0, running = false, timer = null;
    var bar = makePadBar(wrap, 2, [
      { html: '🔔 시작하기', cls: 'primary', onClick: function (ev, btn) {
          if (running) return;
          running = true; laps = 0;
          sfx('whistle');
          btn.classList.add('dim');
          ui.setScore('🚶 0m');
          msgEl.innerHTML = '한 바퀴를 돌 때마다 아래 <b>한 바퀴 완료</b> 버튼을 눌러 주세요!';
          timer = ui.startTimer(duration, endGame, { warnAt: 30 });
          ui.say('시작! 무리하지 말고 걸어 주세요');
        } },
      { html: '🔄 한 바퀴 완료 (+' + lapMeters + 'm)', cls: 'gold', onClick: function (ev, btn) {
          if (!running) return;
          laps++;
          sfx('pop');
          ui.setScore('🚶 ' + (laps * lapMeters) + 'm');
          msgEl.innerHTML = '잘 걷고 있어요! <b>' + laps + '바퀴 · ' + (laps * lapMeters) + 'm</b>';
        } }
    ]);

    function endGame() {
      running = false; sfx('whistle');
      ui.finish({
        icon: '🚶', title: Math.round(duration / 60) + '분 걷기 완료!',
        scoreText: (laps * lapMeters) + 'm', score: laps * lapMeters,
        msg: laps + '바퀴를 걸어 ' + (laps * lapMeters) + 'm를 기록했어요!'
      });
    }
  };

  /* ============================================================
     18. 3m 표적 돌아오기 (2회 측정)
     ============================================================ */
  Engines.coneReturnTimer = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '호각 소리와 함께 일어나 <b>고깔을 돌고 의자에 앉으세요!</b> (총 2회)');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#fef9c3 0%,#dcfce7 100%)';
    area.style.display = 'flex'; area.style.flexDirection = 'column'; area.style.alignItems = 'center'; area.style.justifyContent = 'center'; area.style.gap = '.45rem';
    var emojiEl = el('div', '', '🪑');
    emojiEl.style.cssText = 'font-size:5rem;line-height:1;';
    var stepEl = el('div', 'q-mid', '준비되면 <b>시작</b> 버튼을 누르세요');
    stepEl.style.fontSize = '1.35rem';
    area.appendChild(emojiEl); area.appendChild(stepEl);
    wrap.appendChild(hint); wrap.appendChild(area);
    body.appendChild(wrap);

    var attempt = 0, stage = 0, startAt = 0, elapsed = 0, times = [], tickIv = null;

    var bar = makePadBar(wrap, 1, [{
      html: '🔔 시작하기', cls: 'primary',
      onClick: function (ev, btn) {
        if (stage === 0) {
          attempt++; stage = 1; startAt = Date.now(); elapsed = 0;
          sfx('whistle');
          ui.say('시작! 일어나서 빨리 걸어 고깔을 돌고 오세요');
          stepEl.innerHTML = '① 일어나서 힘차게 걸어 <b>고깔</b>에 도착하세요';
          emojiEl.textContent = '🚶';
          btn.innerHTML = '🚩 고깔 도착!';
          btn.className = 'big-pad gold';
          ui.setScore('🚶 ' + attempt + '회차');
          tickIv = s.setInterval(function () { elapsed = (Date.now() - startAt) / 1000; ui.setTime(elapsed.toFixed(1) + '초'); }, 100);
          return;
        }
        if (stage === 1) {
          stage = 2; sfx('tap');
          stepEl.innerHTML = '② 고깔을 돌아 <b>의자에 앉으세요!</b>';
          emojiEl.textContent = '🏃';
          btn.innerHTML = '🪑 의자에 앉았어요! (완료)';
          return;
        }
        if (stage === 2) {
          stage = 0;
          if (tickIv) s.clearInterval(tickIv);
          var t = elapsed;
          times.push(t);
          sfx('good');
          ui.setTime(t.toFixed(1) + '초');
          if (attempt < 2) {
            stepEl.innerHTML = '1회차 기록: <b>' + t.toFixed(1) + '초</b> · 준비되면 다시 시작하세요!';
            emojiEl.textContent = '🪑';
            btn.innerHTML = '🔔 2회차 시작하기';
            btn.className = 'big-pad primary';
            ui.flash('1회차 ' + t.toFixed(1) + '초', true);
          } else {
            var best = Math.min(times[0], times[1]);
            ui.finish({
              icon: '🚩', title: '3m 표적 돌아오기 완료!',
              scoreText: '최고 기록 ' + best.toFixed(1) + '초', score: null,
              msg: '1회차 ' + times[0].toFixed(1) + '초 · 2회차 ' + times[1].toFixed(1) + '초 · 더 좋은 기록이 적용됩니다.'
            });
          }
        }
      }
    }]);
  };

  /* ============================================================
     19. 2분 제자리 걷기 (걸음 수 세기)
     ============================================================ */
  Engines.marchCounter = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var duration = cfg.duration || 120;
    var wrap = el('div', 'arcade-wrap');
    var hint = el('div', 'arcade-hint', '호각 소리와 함께 <b>제자리 걷기</b>를 하며, 한 걸음마다 버튼을 누르세요! (' + Math.round(duration / 60) + '분)');
    var area = el('div', 'play-area');
    area.style.background = 'linear-gradient(180deg,#dcfce7 0%,#fef9c3 100%)';
    area.style.display = 'flex'; area.style.flexDirection = 'column'; area.style.alignItems = 'center'; area.style.justifyContent = 'center'; area.style.gap = '.3rem';
    var emojiEl = el('div', '', '🚶');
    emojiEl.style.cssText = 'font-size:5rem;line-height:1;';
    var countEl = el('div', 'arcade-huge', '0걸음');
    countEl.style.cssText = 'font-size:3.2rem;font-weight:900;color:#15803d;';
    var msgEl = el('div', 'arcade-hint', '무릎이 직각이 될 때까지 올려 걸으세요!');
    msgEl.style.background = 'transparent'; msgEl.style.border = 'none';
    area.appendChild(emojiEl); area.appendChild(countEl); area.appendChild(msgEl);
    wrap.appendChild(hint); wrap.appendChild(area);
    body.appendChild(wrap);

    var steps = 0, running = false, side = 0;
    var bar = makePadBar(wrap, 2, [
      { html: '🔔 시작하기', cls: 'primary', onClick: function (ev, btn) {
          if (running) return;
          running = true; steps = 0; sfx('whistle');
          btn.classList.add('dim');
          ui.setScore('🚶 0걸음');
          ui.say('시작! 제자리에서 걸어 주세요');
          ui.startTimer(duration, endGame, { warnAt: 15 });
        } },
      { html: '🦵 한 걸음!', cls: 'gold', onClick: function (ev, btn) {
          if (!running) return;
          steps++; sfx('tap');
          countEl.textContent = steps + '걸음';
          ui.setScore('🚶 ' + steps + '걸음');
          emojiEl.textContent = (side++ % 2 === 0) ? '🚶‍♂️' : '🚶‍♀️';
        } }
    ]);

    function endGame() {
      running = false; sfx('whistle');
      ui.finish({
        icon: '🚶', title: Math.round(duration / 60) + '분 제자리 걷기 완료!',
        scoreText: steps + '걸음', score: steps,
        msg: '무릎을 높이 들어 ' + steps + '걸음을 걸었어요!'
      });
    }
  };
})();
