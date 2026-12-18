/* ============================================================
   engines-quiz.js — 퀴즈·순서터치·색읽기·같은그림 등 인지 게임 엔진과 문제 생성기
   ============================================================ */
(function () {
  'use strict';
  var A = window.BRAIN_APP;
  var Engines = window.Engines = window.Engines || {};
  var el = A.el, esc = A.esc, randInt = A.randInt, pick = A.pick, shuffle = A.shuffle,
      sample = A.sample, uniqueNumbers = A.uniqueNumbers, sfx = A.sfx, stripTags = A.stripTags;

  /* ============================================================
     1. 공통 4지선다 퀴즈 엔진
     cfg: { rounds, gen(round), cols, points, lockMs, targetCorrect, prompt, finishTitle }
     ============================================================ */
  Engines.quiz = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var rounds = cfg.rounds || 8;
    var cols = cfg.cols || 4;
    var points = cfg.points || 10;
    var lockMs = cfg.lockMs || 0;
    var targetCorrect = cfg.targetCorrect || rounds;
    var round = 0, score = 0, correctCount = 0;
    var locked = false, wrongThisRound = false, cur = null, timer = null;

    var wrap = el('div', 'quiz-wrap');
    var promptEl = el('div', 'quiz-prompt', esc(cfg.prompt || '문제를 읽고 알맞은 답을 터치하세요'));
    var qEl = el('div', 'quiz-question');
    var chEl = el('div', 'quiz-choices cols-' + cols);
    wrap.appendChild(promptEl); wrap.appendChild(qEl); wrap.appendChild(chEl);
    body.appendChild(wrap);

    function updateHeader() {
      ui.setScore('⭐ ' + score + '점');
      if (cfg.showRound !== false) ui.setInfo('문제 ' + Math.min(round + 1, rounds) + ' / ' + (lockMs ? targetCorrect : rounds));
    }

    function nextRound() {
      if (round >= rounds || correctCount >= targetCorrect) {
        var maxScore = (lockMs ? targetCorrect : rounds) * points;
        ui.finish({
          icon: '🧠', title: cfg.finishTitle || '참 잘했어요!',
          scoreText: score + '점 <small style="font-size:.55em;font-weight:800;color:#64748b">/ ' + maxScore + '점</small>',
          score: score,
          msg: '정답 ' + correctCount + '개를 맞혔어요.'
        });
        return;
      }
      locked = false; wrongThisRound = false;
      try { cur = cfg.gen(round); } catch (err) { console.error(err); ui.finish({ score: score, title: '게임을 마쳤어요' }); return; }
      qEl.innerHTML = cur.question;
      chEl.innerHTML = '';
      chEl.className = 'quiz-choices cols-' + (cur.cols || cols);
      (cur.choices || []).forEach(function (c, i) {
        var b = el('button', 'choice-btn' + (cur.small ? ' small' : ''), '<span class="cno">' + (i + 1) + '</span>' + c);
        b.type = 'button';
        b.dataset.idx = i;
        b.addEventListener('click', function () { choose(i, b); });
        chEl.appendChild(b);
      });
      updateHeader();
      if (cfg.say !== false) {
        var t = cur.speak || stripTags(cur.question);
        ui.say(t + '. ' + (cur.choicesSpeak || ''));
      }
    }

    function choose(i, btn) {
      if (locked || !cur) return;
      if (i === cur.answer) {
        locked = true;
        btn.classList.add('correct');
        sfx('good');
        var gained = wrongThisRound ? Math.floor(points / 2) : points;
        score += gained; correctCount++;
        ui.flash(points > 0 ? '정답입니다! 👏 +' + gained + '점' : '정답입니다! 👏', true);
        if (cur.explain) {
          var ex = el('div', 'q-mid', cur.explain);
          ex.style.marginTop = '.3rem'; ex.style.color = '#15803d'; ex.style.fontSize = '1.3rem';
          qEl.appendChild(ex);
        }
        ui.setScore('⭐ ' + score + '점');
        round++;
        s.setTimeout(nextRound, 850);
      } else {
        wrongThisRound = true;
        btn.classList.add('wrong');
        sfx('bad');
        ui.flash(cfg.wrongMsg || '다시 한번 생각해 보세요', false);
        if (lockMs > 0) {
          locked = true;
          Array.prototype.forEach.call(chEl.children, function (b) { b.classList.add('locked'); });
          s.setTimeout(function () {
            locked = false;
            Array.prototype.forEach.call(chEl.children, function (b) { b.classList.remove('locked'); });
          }, lockMs);
        }
      }
    }

    nextRound();
  };

  /* ============================================================
     2. 순서대로 터치하는 엔진 (숫자 읽기 / 글자 순서 / 깃발)
     gen(round) → { promptHtml, speak, expected:[values], keys:[{value, html, cls}], slots, cols, previewMs, hideHtml }
     ============================================================ */
  Engines.orderTap = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var rounds = cfg.rounds || 6;
    var round = 0, score = 0, input = [], cur = null, locked = false;

    var wrap = el('div', 'order-wrap');
    var promptEl = el('div', 'order-prompt');
    var slotsEl = el('div', 'order-slots');
    var padEl = el('div', 'keypad keypad-5');
    wrap.appendChild(promptEl); wrap.appendChild(slotsEl); wrap.appendChild(padEl);
    body.appendChild(wrap);

    function renderSlots() {
      slotsEl.innerHTML = '';
      for (var i = 0; i < cur.expected.length; i++) {
        var val = input[i];
        var sl = el('div', 'slot' + (val != null ? ' filled' : ''), val != null ? esc(val) : '');
        slotsEl.appendChild(sl);
      }
    }

    function nextRound() {
      if (round >= rounds) {
        var max = rounds * 10;
        ui.finish({ icon: '👏', title: '참 잘했어요!', score: score, scoreText: score + '점 <small style="font-size:.55em;font-weight:800;color:#64748b">/ ' + max + '점</small>', msg: '순서대로 잘 맞혔어요!' });
        return;
      }
      input = []; locked = false;
      cur = cfg.gen(round);
      padEl.className = 'keypad keypad-' + (cur.cols || 5);
      promptEl.innerHTML = cur.promptHtml;
      renderSlots();
      padEl.innerHTML = '';
      (cur.keys || []).forEach(function (k) {
        var b = el('button', 'key-btn ' + (k.cls || ''), k.html);
        b.type = 'button';
        if (k.style) b.style.cssText = k.style;
        b.addEventListener('click', function () { press(k, b); });
        padEl.appendChild(b);
      });
      ui.setScore('⭐ ' + score + '점');
      ui.setInfo('문제 ' + (round + 1) + ' / ' + rounds);
      if (cfg.say !== false) ui.say(cur.speak || stripTags(cur.promptHtml));

      if (cur.previewMs) {
        locked = true;
        padEl.style.visibility = 'hidden';
        s.setTimeout(function () {
          if (locked === false) return;
          promptEl.innerHTML = cur.hideHtml || '<div class="q-mid">기억한 대로 순서대로 터치하세요!</div>';
          padEl.style.visibility = 'visible';
          locked = false;
          ui.say(cur.hideSpeak || '기억한 대로 순서대로 터치하세요');
        }, cur.previewMs);
      }
    }

    function press(k, btn) {
      if (locked || !cur) return;
      var expected = cur.expected[input.length];
      if (String(k.value) === String(expected)) {
        input.push(k.value);
        btn.classList.add('ok');
        s.setTimeout(function () { btn.classList.remove('ok'); }, 220);
        sfx('tap');
        renderSlots();
        if (input.length === cur.expected.length) {
          locked = true;
          score += cur.points || 10;
          ui.setScore('⭐ ' + score + '점');
          sfx('good');
          ui.flash('정답입니다! 👏', true);
          round++;
          s.setTimeout(nextRound, 800);
        }
      } else {
        sfx('bad');
        btn.classList.add('bad');
        s.setTimeout(function () { btn.classList.remove('bad'); }, 320);
        ui.flash('순서를 다시 확인해 보세요', false);
        input = [];
        renderSlots();
      }
    }

    nextRound();
  };

  /* ============================================================
     3. 잠깐 보여주고 고르기 (같은 그림 찾기)
     gen(round) → { showHtml, questionHtml, choices, answer, speak }
     ============================================================ */
  Engines.showChoose = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var rounds = cfg.rounds || 8;
    var showMs = cfg.showMs || 1500;
    var round = 0, score = 0, locked = false, cur = null;

    var wrap = el('div', 'quiz-wrap');
    var promptEl = el('div', 'quiz-prompt', esc(cfg.prompt || '그림을 잘 기억한 뒤, 똑같은 그림을 고르세요'));
    var qEl = el('div', 'quiz-question');
    var chEl = el('div', 'quiz-choices cols-4');
    wrap.appendChild(promptEl); wrap.appendChild(qEl); wrap.appendChild(chEl);
    body.appendChild(wrap);

    function nextRound() {
      if (round >= rounds) {
        ui.finish({ icon: '👁️', title: '참 잘했어요!', score: score, scoreText: score + '점 <small style="font-size:.55em;font-weight:800;color:#64748b">/ ' + (rounds * 10) + '점</small>', msg: '그림을 잘 기억했어요!' });
        return;
      }
      cur = cfg.gen(round);
      locked = true;
      chEl.innerHTML = '';
      chEl.style.visibility = 'hidden';
      qEl.innerHTML = cur.showHtml;
      promptEl.textContent = '👀 잘 기억하세요!';
      ui.setScore('⭐ ' + score + '점');
      ui.setInfo('문제 ' + (round + 1) + ' / ' + rounds);
      ui.say('이 그림을 잘 기억하세요.');
      s.setTimeout(function () {
        qEl.innerHTML = cur.questionHtml || '<div class="q-mid">어떤 그림이었나요?</div>';
        promptEl.textContent = '똑같은 그림을 터치하세요';
        chEl.style.visibility = 'visible';
        chEl.innerHTML = '';
        cur.choices.forEach(function (c, i) {
          var b = el('button', 'choice-btn' + (cur.small ? ' small' : ''), c);
          b.type = 'button';
          b.addEventListener('click', function () { choose(i, b); });
          chEl.appendChild(b);
        });
        locked = false;
        ui.say(cur.speak || '똑같은 그림을 찾아 터치하세요');
      }, showMs);
    }

    function choose(i, btn) {
      if (locked) return;
      if (i === cur.answer) {
        locked = true; btn.classList.add('correct'); sfx('good');
        score += 10; ui.setScore('⭐ ' + score + '점');
        ui.flash('정답입니다! 👏', true);
        round++; s.setTimeout(nextRound, 750);
      } else {
        btn.classList.add('wrong'); sfx('bad');
        ui.flash('다시 한번 생각해 보세요', false);
      }
    }
    nextRound();
  };

  /* ============================================================
     4. 색 읽기 (스트룹 검사)
     ============================================================ */
  Engines.stroop = function (body, ui, s, cfg) {
    cfg = cfg || {};
    var rounds = cfg.rounds || 10;
    var colors = [
      { name: '빨강', hex: '#dc2626', txt: '#ffffff' },
      { name: '파랑', hex: '#2563eb', txt: '#ffffff' },
      { name: '초록', hex: '#16a34a', txt: '#ffffff' },
      { name: '노랑', hex: '#eab308', txt: '#1c1917' }
    ];
    var round = 0, score = 0, cur = null, locked = false;

    var wrap = el('div', 'stroop-wrap');
    var card = el('div', 'stroop-card');
    var wordEl = el('div', 'stroop-word');
    var hintEl = el('div', 'stroop-hint', '글자의 <b>색깔</b>이 아니라, 글자가 <b>말하는 색</b>을 고르세요!');
    card.appendChild(wordEl); card.appendChild(hintEl);
    var btns = el('div', 'stroop-btns');
    wrap.appendChild(card); wrap.appendChild(btns);
    body.appendChild(wrap);

    colors.forEach(function (c) {
      var b = el('button', 'stroop-btn', c.name);
      b.type = 'button';
      b.style.background = c.hex; b.style.color = c.txt;
      b.dataset.color = c.name;
      b.addEventListener('click', function () { choose(c.name, b); });
      btns.appendChild(b);
    });

    function nextRound() {
      if (round >= rounds) {
        ui.finish({ icon: '🎨', title: '참 잘했어요!', score: score, scoreText: score + '점 <small style="font-size:.55em;font-weight:800;color:#64748b">/ ' + (rounds * 10) + '점</small>', msg: '색과 글자를 잘 구별했어요!' });
        return;
      }
      locked = false;
      var meaning = pick(colors);
      var ink = pick(colors.filter(function (c) { return c.name !== meaning.name; }));
      if (Math.random() < 0.2) ink = meaning; // 가끔은 같은 색도 나온다
      cur = { meaning: meaning.name, ink: ink };
      wordEl.textContent = meaning.name;
      wordEl.style.color = ink.hex;
      Array.prototype.forEach.call(btns.children, function (b) {
        b.classList.remove('dim', 'correct', 'wrong');
        b.style.opacity = ''; b.style.filter = '';
      });
      ui.setScore('🎨 ' + score + '점');
      ui.setInfo('문제 ' + (round + 1) + ' / ' + rounds);
      ui.say(meaning.name + '! 글자가 말하는 색을 고르세요.');
    }

    function choose(name, btn) {
      if (locked) return;
      if (name === cur.meaning) {
        locked = true;
        score += 10; ui.setScore('🎨 ' + score + '점');
        sfx('good'); ui.flash('정답입니다! 👏', true);
        btn.style.filter = 'brightness(1.3)';
        round++; s.setTimeout(nextRound, 650);
      } else {
        sfx('bad'); btn.classList.add('wrong');
        btn.style.opacity = '0.45'; btn.style.filter = 'grayscale(.8)';
        btn.style.pointerEvents = 'none';
        ui.flash('글자가 말하는 색을 다시 생각해 보세요', false);
      }
    }
    nextRound();
  };

  /* ============================================================
     5. 문제 생성기 모음 — window.QUIZ_GENS
     ============================================================ */
  var GENS = window.QUIZ_GENS = {};

  // ---- 숫자 추론 하기 ----
  GENS.numberInference = function (r) {
    var shapes = ['🔺', '🟦', '🟡', '⭐', '🟢', '🔶', '💜'];
    var sh = pick(shapes), sh2 = pick(shapes.filter(function (x) { return x !== sh; }));
    var mode = r % 4, a, b, c, eqHtml, speak, answer;
    var big = function (s) { return '<span class="q-box">' + s + '</span>'; };
    var op = function (s) { return '<span class="q-big" style="margin:0 .3rem">' + s + '</span>'; };
    if (mode === 0) { // 도형 + 도형 = 합
      a = randInt(2, 9); c = a * 2;
      eqHtml = big(sh) + op('+') + big(sh) + op('=') + big(c);
      answer = a;
      speak = '같은 도형 더하기 같은 도형은 ' + c + '입니다. 빈칸에 들어갈 수는 무엇일까요?';
    } else if (mode === 1) { // 숫자 + 도형 = 합
      a = randInt(2, 9); b = randInt(2, 9); c = a + b;
      eqHtml = big(a) + op('+') + big(sh) + op('=') + big(c);
      answer = b;
      speak = a + ' 더하기 도형은 ' + c + '입니다. 도형에 들어갈 수는 무엇일까요?';
    } else if (mode === 2) { // 숫자 - 도형 = 차
      c = randInt(2, 9); b = randInt(2, 9); a = c + b; if (a > 18) { a = 15; c = 8; b = 7; }
      eqHtml = big(a) + op('−') + big(sh) + op('=') + big(c);
      answer = b;
      speak = a + ' 빼기 도형은 ' + c + '입니다. 도형에 들어갈 수는 무엇일까요?';
    } else { // 숫자 × 도형 = 곱
      a = randInt(2, 5); b = randInt(2, 5); c = a * b;
      eqHtml = big(a) + op('×') + big(sh2) + op('=') + big(c);
      answer = b;
      speak = a + ' 곱하기 도형은 ' + c + '입니다. 도형에 들어갈 수는 무엇일까요?';
    }
    var nums = uniqueNumbers(answer, 4, Math.max(0, answer - 4), answer + 4);
    return {
      question: '<div class="q-row">' + eqHtml + '</div><div class="q-mid" style="margin-top:.5rem">' + (mode === 3 ? sh2 : sh) + '에 들어갈 수는?</div>',
      choices: nums.map(function (n) { return String(n); }),
      answer: nums.indexOf(answer),
      speak: speak
    };
  };

  // ---- 기차 시간표 읽기 ----
  GENS.timetable = function (r) {
    var depMinutes = sample([0, 10, 20, 30, 40, 50], 4).map(function (m) { return 8 * 60 + 30 + randInt(0, 2) * 60 + m; });
    depMinutes.sort(function (a, b) { return a - b; });
    // 같은 시각이 생기지 않도록 보정
    for (var i = 1; i < depMinutes.length; i++) if (depMinutes[i] <= depMinutes[i - 1]) depMinutes[i] = depMinutes[i - 1] + 10;
    var durations = sample([20, 30, 40, 50, 60], 4); // 서로 다른 소요시간
    var trains = depMinutes.map(function (d, i) {
      return { no: i + 1, dep: d, arr: d + durations[i], dur: durations[i] };
    });
    function fmt(mins) { var h = Math.floor(mins / 60), m = mins % 60; return '오전 ' + h + ':' + String(m).padStart(2, '0'); }
    var type = r % 4, qText, answerNo, speak;
    if (type === 0) {
      var t = pick(trains); answerNo = t.no;
      qText = fmt(t.dep).replace('오전 ', '') + '에 출발하는 기차는 몇 번인가요?';
      speak = '기차 시간표를 보고, ' + Math.floor(t.dep / 60) + '시 ' + (t.dep % 60) + '분에 출발하는 기차는 몇 번인지 고르세요.';
    } else if (type === 1) {
      var first = trains[0]; answerNo = first.no;
      qText = '가장 먼저 출발하는 기차는 몇 번인가요?';
      speak = '기차 시간표를 보고, 가장 먼저 출발하는 기차는 몇 번인지 고르세요.';
    } else if (type === 2) {
      var lastArr = trains.slice().sort(function (a, b) { return b.arr - a.arr; })[0]; answerNo = lastArr.no;
      qText = '가장 늦게 도착하는 기차는 몇 번인가요?';
      speak = '기차 시간표를 보고, 가장 늦게 도착하는 기차는 몇 번인지 고르세요.';
    } else {
      var longest = trains.slice().sort(function (a, b) { return b.dur - a.dur; })[0]; answerNo = longest.no;
      qText = '걸리는 시간이 가장 긴 기차는 몇 번인가요?';
      speak = '기차 시간표를 보고, 타는 시간이 가장 오래 걸리는 기차는 몇 번인지 고르세요.';
    }
    var rows = trains.map(function (t) {
      return '<tr><td>' + t.no + '번</td><td>' + fmt(t.dep) + '</td><td>' + fmt(t.arr) + '</td></tr>';
    }).join('');
    var table = '<table class="tt-table"><tr><th>기차</th><th>출발</th><th>도착</th></tr>' + rows + '</table>';
    var choices = ['1번', '2번', '3번', '4번'];
    return {
      question: table + '<div class="q-mid" style="margin-top:.45rem">🚆 ' + qText + '</div>',
      choices: choices, answer: answerNo - 1, speak: speak, small: true
    };
  };

  // ---- 패턴 규칙 찾기 ----
  GENS.pattern = function (r) {
    var fruits = ['🍎', '🍋', '🍇', '🍓', '🍊', '🍑', '🍐', '🍉'];
    var set = sample(fruits, 3);
    var a = set[0], b = set[1], c = set[2];
    var patterns = [
      [a, b], [a, b], [a, b], [a, b],
      [a, a, b], [a, a, b], [a, a, b],
      [a, b, b], [a, b, b], [a, b, b],
      [a, b, c], [a, b, c],
      [a, b, a, b, a],
      [a, a, b, a, a]
    ];
    var p = patterns[(r + Math.floor(Math.random() * patterns.length)) % patterns.length];
    var base = p.slice();
    var seq = [];
    var len = 8;
    for (var i = 0; i < len; i++) seq.push(base[i % base.length]);
    var answer = seq.pop();
    // 정답이 반복 규칙상 마지막에 오는지 확인: seq의 다음 항목 = base[len % base.length -1]? 직접 계산
    answer = base[(len - 1) % base.length];
    // seq는 물음표 위치까지 보여주기 (앞 len-1개)
    seq = [];
    for (var j = 0; j < len - 1; j++) seq.push(base[j % base.length]);
    var wrong = sample(fruits.filter(function (f) { return f !== answer; }), 3);
    var choices = shuffle([answer].concat(wrong));
    return {
      question: '<div class="q-emoji-row">' + seq.join(' ') + ' <span style="color:#c9471f">❓</span></div>' +
        '<div class="q-mid" style="margin-top:.35rem">규칙에 맞게 물음표에 들어갈 과일은?</div>',
      choices: choices, answer: choices.indexOf(answer), speak: '과일이 놓인 규칙을 보고, 물음표에 들어갈 과일을 고르세요.'
    };
  };

  // ---- 암호표 읽기 ----
  var CIPHER = [
    ['ㄱ', 1], ['ㄴ', 2], ['ㄷ', 3], ['ㄹ', 4], ['ㅁ', 5], ['ㅂ', 6], ['ㅅ', 7], ['ㅇ', 8],
    ['ㅏ', 1], ['ㅑ', 2], ['ㅓ', 3], ['ㅕ', 4], ['ㅗ', 5], ['ㅛ', 6], ['ㅜ', 7], ['ㅠ', 8]
  ];
  GENS.cipher = function (r) {
    var single = r % 2 === 0;
    var table = '<table class="tt-table" style="max-width:40rem"><tr>' + CIPHER.slice(0, 8).map(function (c) { return '<th>' + c[0] + '<br><span style="font-size:.9em">' + c[1] + '</span></th>'; }).join('') + '</tr>' +
      '<tr>' + CIPHER.slice(8, 16).map(function (c) { return '<td style="text-align:center">' + c[0] + ' = ' + c[1] + '</td>'; }).join('') + '</tr></table>';
    var question, answer, speak;
    if (single) {
      var item = pick(CIPHER);
      question = '<div class="q-mid">암호표에서 <b style="color:#c9471f">' + item[0] + '</b>에 해당하는 숫자는?</div>';
      answer = item[1];
      speak = '암호표를 보고, ' + item[0] + '에 해당하는 숫자를 고르세요.';
    } else {
      var pair = sample(CIPHER, 2);
      var sum = pair[0][1] + pair[1][1];
      question = '<div class="q-mid"><b style="color:#c9471f">' + pair[0][0] + '</b>와 <b style="color:#c9471f">' + pair[1][0] + '</b>의 숫자의 합은?</div>';
      answer = sum;
      speak = '암호표를 보고, ' + pair[0][0] + '와 ' + pair[1][0] + '의 숫자를 더한 값을 고르세요.';
    }
    var nums = uniqueNumbers(answer, 4, Math.max(1, answer - 5), answer + 5);
    return {
      question: table + question,
      choices: nums.map(String), answer: nums.indexOf(answer), speak: speak
    };
  };

  // ---- 도형 위치 찾기 ----
  function positionGenerator(emojiPool) {
    return function (r) {
      var items = sample(emojiPool, 4);
      var grid = '<div class="grid-n2">' + items.map(function (it, i) {
        return '<div class="cell-card"><span class="cell-no">' + (i + 1) + '번</span><span class="cell-val">' + it + '</span></div>';
      }).join('') + '</div>';
      var type = r % 3;
      var qText, choices, answer, speak;
      if (type === 0) {
        var idx = randInt(0, 3);
        qText = '<span style="font-size:2.2rem">' + items[idx] + '</span>은 몇 번 위치에 있나요?';
        choices = ['1번', '2번', '3번', '4번']; answer = idx;
        speak = '보기에서 ' + '그 그림' + '이 몇 번 위치에 있는지 고르세요.';
      } else if (type === 1) {
        var leftIdx = pick([0, 2]); // 왼쪽 위/아래 → 오른쪽 이웃
        var rightIdx = leftIdx + 1;
        qText = '<span style="font-size:2.2rem">' + items[leftIdx] + '</span>의 <b>오른쪽</b>에 있는 것은?';
        choices = shuffle(items.slice()); answer = choices.indexOf(items[rightIdx]);
        speak = '왼쪽 그림의 오른쪽에 있는 그림을 고르세요.';
      } else {
        var topIdx = pick([0, 1]);
        var bottomIdx = topIdx + 2;
        qText = '<span style="font-size:2.2rem">' + items[topIdx] + '</span>의 <b>아래</b>에 있는 것은?';
        choices = shuffle(items.slice()); answer = choices.indexOf(items[bottomIdx]);
        speak = '위쪽 그림의 아래에 있는 그림을 고르세요.';
      }
      return {
        question: grid + '<div class="q-mid" style="margin-top:.4rem">' + qText + '</div>',
        choices: choices, answer: answer, speak: speak, small: type === 0
      };
    };
  }
  GENS.shapePosition = positionGenerator(['🔺', '🟦', '🟠', '⭐', '💚', '💜', '❤️', '🟡', '🔶', '🔵', '🟣', '🟢']);
  GENS.letterPosition = positionGenerator(['가', '나', '다', '라', '마', '바', '사', '아', '자', '차', '카', '타']);

  // ---- 숫자 크기 비교 ----
  GENS.numberCompare = function (r) {
    var nums = [];
    var digits = Math.random() < 0.5 ? 2 : 3;
    while (nums.length < 4) {
      var base = digits === 2 ? randInt(12, 98) : randInt(101, 980);
      if (nums.indexOf(base) === -1 && nums.every(function (n) { return Math.abs(n - base) >= 3; })) nums.push(base);
    }
    var wantMax = r % 2 === 0;
    var sorted = nums.slice().sort(function (a, b) { return b - a; });
    var answer = wantMax ? sorted[0] : sorted[sorted.length - 1];
    var shown = shuffle(nums);
    return {
      question: '<div class="q-row">' + shown.map(function (n) { return '<span class="q-box" style="font-size:3rem;min-width:5.5rem">' + n + '</span>'; }).join('') + '</div>' +
        '<div class="q-mid" style="margin-top:.5rem">' + (wantMax ? '가장 <b style="color:#c9471f">큰 수</b>를 고르세요' : '가장 <b style="color:#2563eb">작은 수</b>를 고르세요') + '</div>',
      choices: shown.map(String), answer: shown.indexOf(answer),
      speak: (wantMax ? '가장 큰 수를 고르세요.' : '가장 작은 수를 고르세요.')
    };
  };

  // ---- 빠른 계산 ----
  GENS.quickCalc = function (r) {
    var a, b, op, ans, eq;
    var t = r % 3;
    if (t === 0) {
      a = randInt(11, 59); b = randInt(11, 39); ans = a + b; op = '+';
    } else if (t === 1) {
      a = randInt(25, 98); b = randInt(5, 24); if (b > a) { var tmp = a; a = b; b = tmp; } ans = a - b; op = '−';
    } else {
      a = randInt(2, 9); b = randInt(2, 9); ans = a * b; op = '×';
    }
    eq = a + ' ' + op + ' ' + b + ' = ?';
    var opts = uniqueNumbers(ans, 4, Math.max(0, ans - 9), ans + 9);
    return {
      question: '<div class="q-huge">' + eq + '</div><div class="q-mid" style="margin-top:.3rem">계산 결과를 고르세요</div>',
      choices: opts.map(String), answer: opts.indexOf(ans),
      speak: a + (op === '+' ? ' 더하기 ' : op === '−' ? ' 빼기 ' : ' 곱하기 ') + b + '는 무엇일까요?'
    };
  };

  // ---- 맞춤법 알아보기 ----
  var SPELLING = [
    ['오늘은 날씨가 [ ].', '맑아요', '맑어요', '맑다 + 아요 → 맑아요'],
    ['어제 저녁에 밥을 [ ].', '먹었어요', '먹엇어요', '먹다 + 었어요 → 먹었어요'],
    ['아침에 학교에 [ ].', '갔어요', '갓어요', '가다 + 았어요 → 갔어요'],
    ['이 꽃은 정말 [ ].', '예뻐요', '이뻐요', '예쁘다 → 예뻐요'],
    ['무릎이 조금 [ ].', '아파요', '아퍼요', '아프다 → 아파요'],
    ['시원한 물을 [ ].', '마셔요', '마시여요', '마시다 → 마셔요'],
    ['이것은 [ ]?', '뭐예요', '뭐에요', '뭐 + 예요 → 뭐예요'],
    ['지금 몇 [ ]?', '시예요', '시에요', '몇 시 + 예요 → 몇 시예요'],
    ['그렇게 하면 [ ].', '안 돼요', '안 되요', '되다 → 돼요'],
    ['여기에 [ ].', '앉으세요', '앉으새요', '앉다 + 으세요 → 앉으세요'],
    ['저녁에 설거지를 [ ].', '했어요', '헀어요', '하다 + 였어요 → 했어요'],
    ['내일 꼭 [ ].', '올게요', '올께요', '올게요가 바른 표기입니다'],
    ['이것 좀 [ ].', '도와주세요', '도와주새요', '도와 + 주세요 → 도와주세요'],
    ['그 책은 [ ].', '제 거예요', '제 꺼예요', '것 + 이에요 → 거예요']
  ];
  GENS.spelling = function (r) {
    var item = pick(SPELLING);
    var first = Math.random() < 0.5;
    var choices = first ? [item[1], item[2]] : [item[2], item[1]];
    var answer = choices.indexOf(item[1]);
    return {
      question: '<div class="q-huge" style="font-size:3rem;color:#1e293b">' + item[0] + '</div>' +
        '<div class="q-mid" style="margin-top:.4rem">빈칸에 들어갈 <b>바른 맞춤법</b>은?</div>',
      choices: choices, answer: answer, cols: 2, small: true, speak: '문장의 빈칸에 들어갈 바른 맞춤법을 고르세요.',
      explain: item[3]
    };
  };

  // ---- 사자성어 맞추기 ----
  var IDIOMS = [
    ['고진감래', '고생 끝에 낙이 온다'],
    ['새옹지마', '복이 될 수도 있고 화가 될 수도 있다'],
    ['전화위복', '위기를 오히려 기회로 바꾼다'],
    ['유비무환', '평소에 준비하면 근심이 없다'],
    ['적재적소', '알맞은 사람이 알맞은 자리에 있다'],
    ['일석이조', '하나를 얻으려다 둘을 얻는다'],
    ['동고동락', '괴로움도 즐거움도 함께한다'],
    ['백발백중', '쏘는 대로 모두 맞힌다'],
    ['온고지신', '옛것을 익혀 새것을 안다'],
    ['금상첨화', '좋은 일에 좋은 일이 더해진다'],
    ['설상가상', '나쁜 일에 나쁜 일이 겹친다'],
    ['우공이산', '꾸준히 하면 결국 이룬다'],
    ['다다익선', '많을수록 더 좋다'],
    ['거두절미', '앞뒤를 잘라 요점만 말한다'],
    ['이심전심', '말하지 않아도 서로 마음이 통한다'],
    ['십시일반', '여러 사람이 힘을 합쳐 돕는다'],
    ['인과응보', '좋은 일과 나쁜 일은 자신에게 돌아온다'],
    ['괄목상대', '눈을 비비고 다시 볼 만큼 크게 발전했다']
  ];
  GENS.idiom = function (r) {
    var item = pick(IDIOMS);
    var wrong = sample(IDIOMS.filter(function (x) { return x[0] !== item[0]; }), 3).map(function (x) { return x[0]; });
    var choices = shuffle([item[0]].concat(wrong));
    return {
      question: '<div class="q-mid" style="font-size:2.1rem">' + item[1] + '</div>' +
        '<div class="q-row" style="margin-top:.5rem"><span class="q-big" style="color:#c9471f">( ? ? ? ? )</span></div>' +
        '<div class="q-mid" style="margin-top:.4rem">빈칸에 들어갈 알맞은 사자성어는?</div>',
      choices: choices, answer: choices.indexOf(item[0]), small: true,
      speak: '다음 뜻에 알맞은 사자성어를 고르세요. ' + item[1]
    };
  };

  // ---- 빈칸 글자 맞추기 ----
  var COMMON_WORDS = [
    ['무지개', '개미', '개'], ['바다', '다리', '다'], ['무궁화', '화분', '화'], ['고구마', '마음', '마'],
    ['사자', '자동차', '자'], ['호랑이', '이불', '이'], ['해바라기', '기차', '기'], ['소나기', '기린', '기'],
    ['보름달', '달팽이', '달'], ['아침밥', '밥솥', '밥'], ['지하철', '철도', '철'], ['운동장', '장갑', '장'],
    ['냉장고', '고양이', '고'], ['나팔꽃', '꽃병', '꽃'], ['잔치집', '치약', '치'], ['수박', '박사', '박'],
    ['우산', '산책', '산'], ['감나무', '나비', '나']
  ];
  GENS.commonLetter = function (r) {
    var item = pick(COMMON_WORDS);
    var w1 = item[0], w2 = item[1], ch = item[2];
    var pos1 = w1.indexOf(ch), pos2 = w2.indexOf(ch);
    var blank = '<span class="q-blank">?</span>';
    var show1 = w1.slice(0, pos1) + blank + w1.slice(pos1 + 1);
    var show2 = w2.slice(0, pos2) + blank + w2.slice(pos2 + 1);
    var otherChars = sample(COMMON_WORDS.filter(function (x) { return x[2] !== ch; }).map(function (x) { return x[2]; }), 3);
    var choices = shuffle([ch].concat(otherChars));
    return {
      question: '<div class="q-row" style="gap:1.2rem">' +
        '<span class="q-box" style="font-size:2.7rem">' + show1 + '</span>' +
        '<span class="q-big" style="color:#94a3b8">/</span>' +
        '<span class="q-box" style="font-size:2.7rem">' + show2 + '</span></div>' +
        '<div class="q-mid" style="margin-top:.45rem">두 단어를 <b>모두</b> 완성할 수 있는 공통 글자는?</div>',
      choices: choices, answer: choices.indexOf(ch), speak: '두 단어의 빈칸에 모두 들어갈 수 있는 글자를 고르세요.'
    };
  };

  // ---- 글자 순서 맞추기 (3음절 단어) ----
  var THREE_WORDS = [
    ['무지개', '비 온 뒤 하늘에 뜨는 일곱 빛깔'], ['나팔꽃', '낮에 피는 나팔 모양의 꽃'],
    ['지하철', '땅속으로 다니는 전철'], ['한가위', '음력 팔월 보름의 큰 명절'],
    ['보름달', '음력 보름 밤에 둥글게 뜨는 달'], ['잔치집', '큰 잔치를 벌이는 집'],
    ['운동장', '아이들이 뛰어노는 넓은 마당'], ['소나기', '갑자기 쏟아졌다 금방 그치는 비'],
    ['아침밥', '아침에 먹는 밥'], ['고향집', '태어나서 자란 고장의 집'],
    ['신호등', '길에서 건너라고 알려 주는 등'], ['비둘기', '도시 공원에 많은 새'],
    ['사다리', '높은 곳에 오르는 기구'], ['미용실', '머리를 다듬는 가게'],
    ['세탁소', '옷을 빨아 주는 가게'], ['참외밭', '노란 참외가 열린 밭'],
    ['시장길', '장이 서는 거리']
  ];
  GENS.syllableOrder = function (r) {
    var item = pick(THREE_WORDS);
    var word = item[0];
    var syl = word.split('');
    var keys = shuffle(syl);
    return {
      promptHtml: '<div class="q-mid">💡 ' + item[1] + '</div><div style="font-size:1.15rem;font-weight:800;color:#64748b">흩어진 글자를 순서대로 눌러 3글자 단어를 만드세요</div>',
      speak: item[1] + '. 흩어진 글자를 순서대로 눌러 단어를 만드세요.',
      expected: syl, slots: 3, cols: 3,
      keys: keys.map(function (k) { return { value: k, html: k }; }),
      points: 10
    };
  };

  // ---- 숫자 읽기 (한글 숫자 → 숫자판 순서대로) ----
  function numToKorean(n) {
    var d = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
    var units = ['', '십', '백', '천'];
    var str = String(n), out = '', len = str.length;
    for (var i = 0; i < len; i++) {
      var digit = +str[i], pos = len - 1 - i;
      if (digit === 0) continue;
      if (digit === 1 && pos > 0) out += units[pos];
      else out += d[digit] + units[pos];
    }
    return out || '영';
  }
  GENS.numberReading = function (r) {
    var n = randInt(100, 3999);
    // 0이 너무 많으면 읽기 혼동이 크니 한 자리만 0 허용
    var str = String(n);
    if (str.indexOf('00') >= 0) n = randInt(100, 999) + (Math.random() < 0.4 ? 1000 : 0);
    str = String(n);
    var korean = numToKorean(n);
    var digits = str.split('');
    return {
      promptHtml: '<div class="q-huge" style="font-size:3.4rem">' + korean + '</div><div style="font-size:1.15rem;font-weight:800;color:#64748b">한글로 쓰인 숫자를 찾아 순서대로 누르세요</div>',
      speak: korean + '. 한글로 쓰인 숫자를 숫자판에서 순서대로 누르세요.',
      expected: digits, slots: digits.length, cols: 5,
      keys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map(function (d) { return { value: d, html: d }; }),
      points: 10
    };
  };

  // ---- 깃발 반응 게임 (보기와 같은 깃발 만들기) ----
  var FLAG_COLORS = [
    { name: '빨강', hex: '#dc2626', txt: '#fff' },
    { name: '노랑', hex: '#eab308', txt: '#1c1917' },
    { name: '파랑', hex: '#2563eb', txt: '#fff' },
    { name: '초록', hex: '#16a34a', txt: '#fff' }
  ];
  GENS.flagPattern = function (r) {
    var seq = [pick(FLAG_COLORS), pick(FLAG_COLORS), pick(FLAG_COLORS)];
    // 이웃한 색이 같지 않게
    if (seq[0].name === seq[1].name) seq[1] = FLAG_COLORS[(FLAG_COLORS.indexOf(seq[1]) + 1) % 4];
    if (seq[2].name === seq[1].name) seq[2] = FLAG_COLORS[(FLAG_COLORS.indexOf(seq[2]) + 2) % 4];
    var flagHtml = '<div style="display:flex;gap:.4rem;align-items:center"><div style="display:flex;flex-direction:column;width:6rem;border:3px solid #334155;border-radius:.5rem;overflow:hidden">' +
      seq.map(function (c) { return '<div style="height:2.1rem;background:' + c.hex + '"></div>'; }).join('') + '</div>' +
      '<div style="font-size:2rem;font-weight:900;color:#334155">← 이 깃발과 똑같이!</div></div>';
    return {
      promptHtml: flagHtml,
      hideHtml: '<div class="q-mid">위에서 본 깃발과 똑같이, <b>위쪽 색부터</b> 순서대로 터치하세요!</div>',
      previewMs: 2200, hideSpeak: '위에서 본 깃발과 똑같이 위쪽 색부터 순서대로 터치하세요.',
      speak: '이 깃발을 잘 기억하세요.',
      expected: seq.map(function (c) { return c.name; }), slots: 3, cols: 4, points: 10,
      keys: FLAG_COLORS.map(function (c) { return { value: c.name, html: c.name, cls: 'color-pad', style: 'background:' + c.hex + ';color:' + c.txt }; })
    };
  };

  // ---- 제시 단어 세기 ----
  var WORD_BANK = ['사과', '기차', '하늘', '나무', '바다', '구름', '가방', '무궁화', '지하철', '고양이', '감자', '가위',
    '개미', '강아지', '포도', '딸기', '수박', '복숭아', '배', '감', '귤', '산책', '운동장', '우산', '신문', '라디오', '텔레비전'];
  GENS.wordCountTarget = function (r) {
    var targets = ['사과', '기차', '하늘', '나무', '바다'];
    var target = pick(targets);
    var others = sample(WORD_BANK.filter(function (w) { return w !== target && w.length <= 2; }), 5);
    var n = randInt(4, 8);
    var cells = [];
    for (var i = 0; i < n; i++) cells.push(target);
    while (cells.length < 20) cells.push(pick(others));
    cells = shuffle(cells);
    var grid = '<div class="count-grid" style="grid-template-columns:repeat(5,1fr)">' + cells.map(function (c) {
      return '<div class="count-cell">' + c + '</div>';
    }).join('') + '</div>';
    var opts = uniqueNumbers(n, 4, Math.max(1, n - 3), n + 3);
    return {
      question: grid + '<div class="q-mid" style="margin-top:.4rem">‘<b style="color:#c9471f">' + target + '</b>’은 모두 몇 개일까요?</div>',
      choices: opts.map(String), answer: opts.indexOf(n),
      speak: '표에서 ' + target + '이 모두 몇 개인지 세어 보세요.'
    };
  };

  GENS.wordCountCondition = function (r) {
    var mode = r % 3;
    var items;
    if (mode === 0) {
      var fruits = ['사과', '포도', '딸기', '수박', '복숭아', '배', '감', '귤'];
      var nonFruits = ['기차', '하늘', '나무', '가방', '신문', '라디오', '우산', '운동장'];
      var nF = randInt(4, 7);
      items = sample(fruits, nF).concat(sample(nonFruits, 20 - nF));
      items = items.map(function (w) { return { w: w, ok: fruits.indexOf(w) >= 0 }; });
      var q0 = '과일 이름은 모두 몇 개일까요?';
      var ans0 = nF; var speak0 = '표에서 과일 이름이 모두 몇 개인지 세어 보세요.';
      return finishCondition(items, q0, ans0, speak0);
    } else if (mode === 1) {
      var three = ['무궁화', '지하철', '고양이', '강아지', '복숭아', '운동장', '라디오', '텔레비전'];
      var notThree = ['사과', '기차', '하늘', '나무', '바다', '구름', '가방', '감자', '가위', '개미', '포도', '딸기', '수박', '산책', '우산', '신문'];
      var n3 = randInt(4, 7);
      items = sample(three, n3).concat(sample(notThree, 20 - n3));
      items = items.map(function (w) { return { w: w, ok: w.length === 3 }; });
      return finishCondition(items, '글자가 <b>3개</b>인 단어는 모두 몇 개일까요?', n3, '표에서 글자가 세 개인 단어가 모두 몇 개인지 세어 보세요.');
    } else {
      var gWords = ['가방', '구름', '고양이', '기차', '감자', '가위', '개미', '강아지'];
      var otherWords = ['사과', '하늘', '나무', '바다', '포도', '딸기', '수박', '우산', '신문', '운동장', '라디오', '지하철'];
      var nG = randInt(4, 7);
      items = sample(gWords, nG).concat(sample(otherWords, 20 - nG));
      items = items.map(function (w) { return { w: w, ok: w[0] === '가' || w[0] === '구' || w[0] === '고' || w[0] === '기' || w[0] === '감' || w[0] === '개' || w[0] === '강' }; });
      return finishCondition(items, '‘<b>ㄱ</b>’으로 시작하는 단어는 모두 몇 개일까요?', nG, '표에서 기역으로 시작하는 단어가 모두 몇 개인지 세어 보세요.');
    }

    function finishCondition(list, qText, ans, speakText) {
      var sh = shuffle(list);
      var grid = '<div class="count-grid" style="grid-template-columns:repeat(5,1fr)">' + sh.map(function (it) {
        return '<div class="count-cell">' + it.w + '</div>';
      }).join('') + '</div>';
      var opts = uniqueNumbers(ans, 4, Math.max(1, ans - 3), ans + 3);
      return {
        question: grid + '<div class="q-mid" style="margin-top:.4rem">' + qText + '</div>',
        choices: opts.map(String), answer: opts.indexOf(ans), speak: speakText
      };
    }
  };

  // ---- 숫자 세기 (몽이 원숭이) ----
  GENS.numberCount = function (r) {
    var monkeys = '🐵';
    var others = ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼'];
    var n = randInt(4, 9);
    var cells = [];
    for (var i = 0; i < n; i++) cells.push(monkeys);
    while (cells.length < 20) cells.push(pick(others));
    cells = shuffle(cells);
    var grid = '<div class="count-grid" style="grid-template-columns:repeat(5,1fr)">' + cells.map(function (c) {
      return '<div class="count-cell" style="font-size:2rem">' + c + '</div>';
    }).join('') + '</div>';
    var opts = uniqueNumbers(n, 4, Math.max(1, n - 3), n + 3);
    return {
      question: grid + '<div class="q-mid" style="margin-top:.4rem">🐵 몽이는 모두 몇 마리일까요?</div>',
      choices: opts.map(String), answer: opts.indexOf(n),
      speak: '보기 속에 있는 원숭이 몽이가 모두 몇 마리인지 세어 보세요.'
    };
  };

  // ---- 같은 그림 찾기 ----
  var SAME_EMOJI = ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🦉', '🐟', '🐠', '🦋', '🌻', '🌹', '🍎', '🍌', '🍇', '🚗', '✈️', '⚽', '🎸', '🎈', '🍉'];
  GENS.samePicture = function (r) {
    var set = sample(SAME_EMOJI, 4);
    var answer = set[0];
    var choices = shuffle(set);
    return {
      showHtml: '<div style="font-size:8.5rem;line-height:1.1">' + answer + '</div>',
      questionHtml: '<div class="q-mid">어떤 그림이었나요?</div>',
      choices: choices, answer: choices.indexOf(answer),
      speak: '똑같은 그림을 찾아 터치하세요'
    };
  };

  window.__brainQuizHelpers = { numToKorean: numToKorean, FLAG_COLORS: FLAG_COLORS };
})();
