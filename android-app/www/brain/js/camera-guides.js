/* ============================================================
   camera-guides.js — 마음On v3.3 🎮 카메라 AR 게임 가이드 레이어
   ------------------------------------------------------------
   카메라 영상 위에 겹쳐서 "무슨 게임인지 0.5초 만에" 알 수 있게
   종목별 SVG 애니메이션 가이드 · 인터랙티브 과녁 · 성공 파티클을 그린다.
   camera-pose.js 가 매 프레임 guide.update(now, view) 를 호출하고,
   동작이 세어질 때 guide.onCount(now, ev) 를 호출한다.

   종목별 가이드 (mode)
     sitstand (m08) : 높이 프로그레스 바 + ↑일어서세요/↓앉으세요 화살표 + 의자·사람 아이콘
     march    (m12) : 좌/우 발자국 아이콘 교대 반짝임 + "왼발!/오른발!" 큐 + 스파크
     track    (m05) : 발자국 + 육상 트랙·결승 깃발까지 달리는 진행 아이콘
     stretch  (m13) : 동작별 움직이는 SVG 스틱맨 + 원형 진행 게이지 + 8동작 점 + 칭찬 팝업
     rhythm   (m07) : 손바닥(박수)·양팔 올리기 과녁이 박자에 맞춰 펄스 + 팡!/콤보/별 파티클
     side     (p01) : 좌/우 타깃 존(← 왼쪽 / 오른쪽 →) 번갈아 켜짐 + 내 위치 마커 + 히트 파티클
     jump     (p06) : 출발선 + 점프 ↑ 화살표 + 실시간 높이 눈금자 + 최고 기록 깃발 🚩
   ============================================================ */
(function () {
  'use strict';
  var doc = document;

  function el(tag, cls, html) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function retrigger(node, cls, ms) {
    if (!node) return;
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
    setTimeout(function () { node.classList.remove(cls); }, ms || 600);
  }

  /* ------------------------------------------------------------
     SVG 아이콘 (모두 currentColor 실루엣 → CSS 색·글로우로 게임풍)
     ------------------------------------------------------------ */
  var PALM_SVG = '<svg class="cg-svg" viewBox="0 0 100 124" aria-hidden="true"><g fill="currentColor">' +
    '<rect x="17" y="22" width="15" height="48" rx="7.5"/>' +
    '<rect x="33" y="8" width="15" height="62" rx="7.5"/>' +
    '<rect x="49" y="3" width="15" height="67" rx="7.5"/>' +
    '<rect x="65" y="14" width="15" height="56" rx="7.5"/>' +
    '<rect x="0" y="50" width="15" height="42" rx="7.5" transform="rotate(-36 8 71)"/>' +
    '<rect x="14" y="48" width="70" height="68" rx="24"/>' +
    '</g></svg>';

  var FOOT_SVG = '<svg class="cg-svg" viewBox="0 0 100 140" aria-hidden="true"><g fill="currentColor">' +
    '<path d="M50 20 C 30 20 24 42 27 64 C 30 84 20 98 26 114 C 34 134 66 134 74 114 C 80 98 70 84 73 64 C 76 42 70 20 50 20 Z"/>' +
    '<circle cx="22" cy="24" r="8"/><circle cx="37" cy="13" r="8"/><circle cx="53" cy="9" r="8"/><circle cx="69" cy="13" r="8"/><circle cx="83" cy="26" r="7"/>' +
    '</g></svg>';

  var CHAIR_SVG = '<svg class="cg-svg" viewBox="0 0 140 140" aria-hidden="true">' +
    '<g stroke="#78350f" stroke-width="11" stroke-linecap="round" fill="none">' +
    '<path d="M32 16 V90"/><path d="M40 92 V128"/><path d="M108 92 V128"/>' +
    '</g>' +
    '<rect x="28" y="80" width="96" height="18" rx="9" fill="#b45309"/>' +
    '<rect x="26" y="12" width="15" height="78" rx="7.5" fill="#b45309"/>' +
    '</svg>';

  /* 의자에 앉은 사람 / 일어선 사람 (의자와 같은 viewBox 140) */
  var FIG_SIT = '<svg class="cg-svg" viewBox="0 0 140 140" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">' +
    '<circle cx="72" cy="39" r="12" fill="currentColor" stroke="none"/>' +
    '<path d="M72 52 V84"/><path d="M72 84 L108 88"/><path d="M108 88 V120"/>' +
    '<path d="M72 60 L92 74"/>' +
    '</g></svg>';
  var FIG_STAND = '<svg class="cg-svg" viewBox="0 0 140 140" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">' +
    '<circle cx="74" cy="20" r="12" fill="currentColor" stroke="none"/>' +
    '<path d="M74 33 V76"/><path d="M74 42 L54 62"/><path d="M74 42 L94 60"/>' +
    '<path d="M74 76 L64 120"/><path d="M74 76 L84 120"/>' +
    '</g></svg>';

  /* 체조 8동작 스틱맨 (viewBox 120×140) */
  var POSE = {
    armsUp: {
      head: [60, 26],
      lines: ['M60 40 V86', 'M60 48 L24 10', 'M60 48 L96 10', 'M60 86 L44 128', 'M60 86 L76 128']
    },
    armsSide: {
      head: [60, 26],
      lines: ['M60 40 V86', 'M60 48 L14 46', 'M60 48 L106 46', 'M60 86 L44 128', 'M60 86 L76 128']
    },
    headTurn: {
      head: [76, 26],
      lines: ['M60 40 V86', 'M60 48 L44 74', 'M60 48 L80 70', 'M60 86 L44 128', 'M60 86 L76 128'],
      mo: 'M98 12 C 112 20 112 38 98 42 M93 36 L98 43 L105 39'
    },
    shoulderRoll: {
      head: [60, 26],
      lines: ['M60 40 V86', 'M60 48 L48 72', 'M60 48 L72 72', 'M60 86 L44 128', 'M60 86 L76 128'],
      mo: 'M92 54 A 24 24 0 1 1 86 22 M79 25 L86 21 L89 29 M28 54 A 24 24 0 1 0 34 22 M41 25 L34 21 L31 29'
    },
    bend: {
      head: [104, 58],
      lines: ['M60 90 L94 68', 'M94 68 L86 102', 'M94 68 L102 100', 'M60 90 L56 130', 'M60 90 L70 130']
    },
    legRaise: {
      head: [60, 26],
      lines: ['M60 40 V86', 'M60 48 L32 42', 'M60 48 L88 42', 'M60 86 L56 128', 'M60 86 L94 78 L98 110']
    },
    ankleRoll: {
      head: [60, 26],
      lines: ['M60 40 V86', 'M60 48 L40 78', 'M60 48 L80 78', 'M60 86 L46 124', 'M60 86 L74 124'],
      mo: 'M16 124 A 26 14 0 1 0 68 124 M62 117 L69 125 L76 118'
    },
    breathe: {
      head: [60, 26],
      lines: ['M60 40 V86', 'M60 48 L42 80', 'M60 48 L78 80', 'M60 86 L44 128', 'M60 86 L76 128']
    }
  };
  function poseArt(key) {
    var p = POSE[key] || POSE.armsUp;
    var paths = p.lines.map(function (d) { return '<path d="' + d + '"/>'; }).join('');
    var back = '<circle cx="' + p.head[0] + '" cy="' + p.head[1] + '" r="13" fill="#fff" stroke="none"/>' + paths;
    var front = '<circle cx="' + p.head[0] + '" cy="' + p.head[1] + '" r="10" fill="currentColor" stroke="none"/>' + paths +
      (p.mo ? '<path class="cg-pose-mo" d="' + p.mo + '"/>' : '');
    return '<svg class="cg-svg cg-pose-svg" viewBox="0 0 120 140">' +
      '<g class="cg-pose-back" fill="none" stroke-linecap="round" stroke-linejoin="round">' + back + '</g>' +
      '<g class="cg-pose-front" fill="none" stroke-linecap="round" stroke-linejoin="round">' + front + '</g>' +
      '</svg>';
  }

  /* ------------------------------------------------------------
     v4.1: 카메라 세로 화면 위 목표 위치 아이콘 타깃
     — 얼굴(😀) · 양어깨(💪) · 양손바닥(✋) 위치에 움직이는 목표 아이콘을 띄워
       “어디로 올리고 / 벌리고 / 모아야 하는지”를 직관적으로 유도한다.
     ------------------------------------------------------------ */
  function targetLayerHtml() {
    return '<div class="cg-targets" data-key="">' +
      '<div class="cg-tg t-face"><span class="cg-tg-ico">😀</span><span class="cg-tg-lab">얼굴</span><span class="cg-tg-arrow"></span></div>' +
      '<div class="cg-tg t-shL"><span class="cg-tg-ico">💪</span><span class="cg-tg-lab">어깨</span><span class="cg-tg-arrow"></span></div>' +
      '<div class="cg-tg t-shR"><span class="cg-tg-ico">💪</span><span class="cg-tg-lab">어깨</span><span class="cg-tg-arrow"></span></div>' +
      '<div class="cg-tg t-palmL"><span class="cg-tg-ico">' + PALM_SVG + '</span><span class="cg-tg-lab">손바닥</span><span class="cg-tg-arrow"></span></div>' +
      '<div class="cg-tg t-palmR"><span class="cg-tg-ico">' + PALM_SVG + '</span><span class="cg-tg-lab">손바닥</span><span class="cg-tg-arrow"></span></div>' +
      '<div class="cg-tg t-leg"><span class="cg-tg-ico">🦵</span><span class="cg-tg-lab">무릅 위로</span><span class="cg-tg-arrow"></span></div>' +
      '<div class="cg-tg t-foot"><span class="cg-tg-ico">🦶</span><span class="cg-tg-lab">발목 돌리기</span><span class="cg-tg-arrow"></span></div>' +
      '</div>';
  }
  function updateTargets(root, key, matchPct, targetPct, poseOk) {
    var tg = root.querySelector('.cg-targets');
    if (!tg) return;
    var k = key || '';
    if (tg.getAttribute('data-key') !== k) tg.setAttribute('data-key', k);
    var hit = !!poseOk || (typeof matchPct === 'number' && typeof targetPct === 'number' && matchPct >= targetPct);
    tg.classList.toggle('is-hit', hit);
  }

  /* ------------------------------------------------------------
     공통 효과: 플로팅 팝업 + 별 파티클
     ------------------------------------------------------------ */
  function makeFx(root) {
    function center() {
      return { w: root.clientWidth || 900, h: root.clientHeight || 500 };
    }
    return {
      pop: function (xPct, yPct, text, cls) {
        var p = el('div', 'cg-pop ' + (cls || ''), text);
        p.style.left = xPct + '%';
        p.style.top = yPct + '%';
        root.appendChild(p);
        setTimeout(function () { if (p.parentNode) p.parentNode.removeChild(p); }, 1150);
      },
      burst: function (xPct, yPct, n, glyphs) {
        var c = center();
        var gs = glyphs || ['✦', '★', '✨'];
        for (var i = 0; i < n; i++) {
          var s = el('span', 'cg-spark', gs[i % gs.length]);
          var ang = (Math.PI * 2 * i) / n + Math.random() * 0.6;
          var dist = 0.05 + Math.random() * 0.16;
          s.style.left = xPct + '%';
          s.style.top = yPct + '%';
          s.style.setProperty('--dx', (Math.cos(ang) * dist * c.w).toFixed(0) + 'px');
          s.style.setProperty('--dy', (Math.sin(ang) * dist * c.h).toFixed(0) + 'px');
          s.style.fontSize = (0.6 + Math.random() * 0.7).toFixed(2) + 'em';
          s.style.animationDelay = (Math.random() * 0.06).toFixed(2) + 's';
          root.appendChild(s);
          (function (node) { setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 1000); })(s);
        }
      }
    };
  }

  /* ============================================================
     앉았다 일어서기 (sitstand · m08)
     ============================================================ */
  function buildSitStand(root, fx) {
    root.innerHTML = [
      '<div class="cg-sit-railwrap">',
      '  <div class="cg-sit-bar">',
      '    <i class="cg-sit-zone up"></i><i class="cg-sit-zone down"></i>',
      '    <i class="cg-sit-marker"></i>',
      '  </div>',
      '  <div class="cg-sit-labels"><span class="cg-sit-lab up">일어서면 여기!</span><span class="cg-sit-lab down">앉으면 여기</span></div>',
      '</div>',
      '<div class="cg-sit-cmd is-state-down">',
      '  <div class="cg-sit-arrow">↑</div>',
      '  <div class="cg-sit-word">일어서세요!</div>',
      '</div>',
      '<div class="cg-sit-chair">',
      '  <div class="cg-sit-chairart">' + CHAIR_SVG + '</div>',
      '  <div class="cg-sit-fig">' + FIG_SIT + '</div>',
      '</div>'
    ].join('');
    var cmd = root.querySelector('.cg-sit-cmd');
    var arrow = cmd.querySelector('.cg-sit-arrow');
    var word = cmd.querySelector('.cg-sit-word');
    var marker = root.querySelector('.cg-sit-marker');
    var fig = root.querySelector('.cg-sit-fig');
    var prevState = '', prevFig = '';

    return {
      update: function (now, view) {
        var h = view.height;
        if (h == null) marker.style.opacity = '0.25';
        else {
          marker.style.opacity = '1';
          marker.style.bottom = (8 + clamp(h, 0, 1) * 84).toFixed(1) + '%';
        }
        var st = view.state || 'unknown';
        if (st !== prevState) {
          prevState = st;
          var up = (st === 'up');
          cmd.classList.toggle('is-state-up', up);
          cmd.classList.toggle('is-state-down', !up);
          arrow.textContent = up ? '↓' : '↑';
          word.textContent = up ? '앉으세요!' : '일어서세요!';
          var figKey = up ? 'stand' : 'sit';
          if (figKey !== prevFig) { prevFig = figKey; fig.innerHTML = up ? FIG_STAND : FIG_SIT; }
        }
      },
      onCount: function (now) {
        fx.pop(50, 34, '👍 <b>일어섰어요!</b>', 'good');
        fx.burst(50, 30, 14);
      }
    };
  }

  /* ============================================================
     2분 제자리 걷기 (march · m12) / 육상 걷기 (track · m05)
     ============================================================ */
  function buildMarch(root, fx, opts) {
    opts = opts || {};
    var track = !!opts.track;
    var goal = opts.goal || 40;
    root.innerHTML = [
      '<div class="cg-march-cue"><div class="cg-march-side L">왼발!</div><div class="cg-march-sub">무릎을 높이 들어요!</div></div>',
      '<div class="cg-foot cg-foot-l"><div class="cg-foot-ico">' + FOOT_SVG + '</div><b>왼발</b></div>',
      '<div class="cg-foot cg-foot-r"><div class="cg-foot-ico">' + FOOT_SVG + '</div><b>오른발</b></div>',
      track ? '<div class="cg-track">' +
        '<div class="cg-track-label"><b>0</b> / ' + goal + ' 걸음</div>' +
        '<div class="cg-track-lane"></div>' +
        '<div class="cg-track-start">🏁</div>' +
        '<div class="cg-track-runner">🚶</div>' +
        '</div>' : ''
    ].join('');
    var footL = root.querySelector('.cg-foot-l');
    var footR = root.querySelector('.cg-foot-r');
    var cue = root.querySelector('.cg-march-side');
    var sub = root.querySelector('.cg-march-sub');
    var runner = root.querySelector('.cg-track-runner');
    var label = root.querySelector('.cg-track-label');

    var prevOn = '';
    var lastSide = '';
    var lastAt = 0;
    var hitTimers = {};
    var finished = false;

    function setOn(side) {
      if (side === prevOn) return;
      prevOn = side;
      footL.classList.toggle('is-on', side === 'L');
      footR.classList.toggle('is-on', side === 'R');
      cue.textContent = side === 'L' ? '왼발!' : '오른발!';
      cue.className = 'cg-march-side ' + side;
    }

    return {
      update: function (now, view) {
        // 최근에 실제로 걸은 발 → 반대쪽 발을 다음 순서로 안내. 오래 멈춰 있으면 좌/우 번갈아 리듬 안내
        if (view.lastSide && view.lastAt && view.lastAt !== lastAt) {
          lastSide = view.lastSide; lastAt = view.lastAt;
        }
        var side;
        var since = lastAt ? now - lastAt : 1e9;
        if (lastSide && since < 900) {
          side = lastSide === 'L' ? 'R' : 'L';
        } else {
          var ph = Math.floor(now / 560) % 2;
          if (lastSide) side = (ph === 0) ? (lastSide === 'L' ? 'R' : 'L') : lastSide;
          else side = ph === 0 ? 'L' : 'R';
        }
        setOn(side);
        if (track) {
          var done = Math.min(goal, view.count || 0);
          var pct = clamp(done / goal, 0, 1);
          if (runner) runner.style.left = (3 + pct * 88).toFixed(1) + '%';
          if (label) label.innerHTML = '<b>' + done + '</b> / ' + goal + ' 걸음' + (done >= goal && !finished ? ' · 완주! 🎉' : '');
          if (done >= goal) finished = true;
          if (sub) sub.textContent = done >= goal ? '완주했어요! 참 잘했어요!' : '박자에 맞춰 왼발·오른발!';
        }
      },
      onCount: function (now, ev) {
        var side = ev && ev.side === 'L' ? 'L' : (ev && ev.side === 'R' ? 'R' : '');
        if (!side) return;
        var node = side === 'L' ? footL : footR;
        retrigger(node, 'is-hit', 480);
        fx.burst(side === 'L' ? 12 : 88, 74, 10, side === 'L' ? ['✦', '✨', '💧'] : ['★', '✨', '⚡']);
        fx.pop(side === 'L' ? 14 : 86, 62, side === 'L' ? '왼발! +1' : '오른발! +1', side === 'L' ? 'cyan' : 'gold');
      }
    };
  }

  /* ============================================================
     체조 (stretch · m13)
     ============================================================ */
  function buildStretch(root, fx) {
    root.innerHTML = [
      targetLayerHtml(),
      '<div class="cg-pose-ring">',
      '  <svg class="cg-ring" viewBox="0 0 120 120" aria-hidden="true">',
      '    <circle class="cg-ring-bg" cx="60" cy="60" r="52"></circle>',
      '    <circle class="cg-ring-fg" cx="60" cy="60" r="52"></circle>',
      '  </svg>',
      '  <div class="cg-pose-art"></div>',
      '  <div class="cg-pose-sec">12</div>',
      '</div>',
      '<div class="cg-pose-head">',
      '  <div class="cg-pose-now"><span class="emoji">🙆</span><b>양팔 위로 쭉 펴기</b></div>',
      '  <div class="cg-pose-desc">의자에 앉아 양팔을 하늘로 길게 뻗어요</div>',
      '  <div class="cg-pose-dots"></div>',
      '</div>'
    ].join('');
    var ring = root.querySelector('.cg-pose-ring');
    var ringFg = root.querySelector('.cg-ring-fg');
    var art = root.querySelector('.cg-pose-art');
    var secEl = root.querySelector('.cg-pose-sec');
    var nowEl = root.querySelector('.cg-pose-now');
    var descEl = root.querySelector('.cg-pose-desc');
    var dotsEl = root.querySelector('.cg-pose-dots');
    var C = 2 * Math.PI * 52;
    ringFg.style.strokeDasharray = C.toFixed(1);
    var prevIdx = -2, prevOk = null, prevOkFlag = null;
    var total = 8;

    function drawDots(cur, ok, totalN) {
      var h = '';
      for (var i = 0; i < totalN; i++) {
        var cls = i < ok ? 'done' : (i === cur ? 'now' : '');
        h += '<i class="' + cls + '"></i>';
      }
      dotsEl.innerHTML = h;
    }

    return {
      update: function (now, view) {
        if (view.total) total = view.total;
        if (view.idx != null && view.idx >= 0 && view.idx !== prevIdx) {
          prevIdx = view.idx;
          art.innerHTML = poseArt(view.key || 'armsUp');
          art.setAttribute('data-pose', view.key || 'armsUp');
          retrigger(art, 'is-new', 500);
          nowEl.innerHTML = '<span class="emoji">' + esc(view.emoji || '🙆') + '</span><b>' + esc(view.name || '') + '</b>';
          descEl.textContent = view.desc || '';
          drawDots(view.idx, view.ok || 0, total);
          ring.classList.remove('is-ok');
        }
        if (view.poseOk != null && view.poseOk !== prevOk) {
          prevOk = view.poseOk;
          if (view.poseOk) {
            ring.classList.add('is-ok');
            drawDots(view.idx, (view.ok || 0), total);
            fx.pop(50, 30, '좋아요! ✨ ' + esc(view.name || ''), 'good');
            fx.burst(18, 48, 16);
          } else {
            ring.classList.remove('is-ok');
          }
        }
        var p = clamp(view.progress == null ? 0 : view.progress, 0, 1);
        ringFg.style.strokeDashoffset = (C * (1 - p)).toFixed(1);
        if (view.secLeft != null) secEl.textContent = Math.max(0, Math.ceil(view.secLeft)) + '초';
        if (view.ok != null && view.idx != null) drawDots(view.idx, view.ok, total);
        updateTargets(root, view.key || '', view.matchPct, view.targetPct, view.poseOk);
      },
      onCount: function (now) {
        fx.burst(50, 46, 18, ['✨', '★', '🌟']);
      }
    };
  }

  /* ============================================================
     9988 타타타 음악체조 (rhythm · m07)
     ============================================================ */
  function buildRhythm(root, fx) {
    root.innerHTML = [
      targetLayerHtml(),
      '<div class="cg-rhy-head">',
      '  <div class="cg-rhy-cmd"><span class="ico">👏</span><b>손뼉 치기!</b></div>',
      '  <div class="cg-rhy-bar"><i></i></div>',
      '</div>',
      '<div class="cg-rhy-targets"></div>',
      '<div class="cg-rhy-combo"></div>'
    ].join('');
    var head = root.querySelector('.cg-rhy-head');
    var ico = root.querySelector('.cg-rhy-cmd .ico');
    var cmdText = root.querySelector('.cg-rhy-cmd b');
    var bar = root.querySelector('.cg-rhy-bar i');
    var targets = root.querySelector('.cg-rhy-targets');
    var comboEl = root.querySelector('.cg-rhy-combo');

    var PRAISE = ['짝!', '짝짝!', '좋아요!', '멋져요!', '최고!'];
    var prevIdx = -2, prevHit = null, prevCombo = 0;

    function targetHtml(cmd) {
      if (cmd === 'clap') {
        return '<div class="cg-rhy-t cg-rhy-clap-l"><span class="cg-t-hand">' + PALM_SVG + '</span><span class="cg-t-arrow">→</span></div>' +
          '<div class="cg-rhy-t cg-rhy-clap-r"><span class="cg-t-arrow">←</span><span class="cg-t-hand">' + PALM_SVG + '</span></div>' +
          '<div class="cg-rhy-center-check">✓</div>';
      }
      if (cmd === 'armsUp') {
        return '<div class="cg-rhy-t cg-rhy-up-l"><div class="cg-t-up">↑</div><div class="cg-t-hand">' + PALM_SVG + '</div></div>' +
          '<div class="cg-rhy-t cg-rhy-up-r"><div class="cg-t-up">↑</div><div class="cg-t-hand">' + PALM_SVG + '</div></div>' +
          '<div class="cg-rhy-center-check">✓</div>';
      }
      if (cmd === 'bend') {
        return '<div class="cg-rhy-t cg-rhy-bend"><div class="cg-t-bendart">' + poseArt('bend') + '</div><div class="cg-t-bigarrow">⬇</div></div>' +
          '<div class="cg-rhy-center-check">✓</div>';
      }
      return '<div class="cg-rhy-t cg-rhy-notes"><span class="cg-note n1">🎵</span><span class="cg-note n2">🎶</span><span class="cg-note n3">🎵</span></div>' +
        '<div class="cg-rhy-ring l"></div><div class="cg-rhy-ring r"></div>' +
        '<div class="cg-rhy-center-check">✓</div>';
    }

    return {
      update: function (now, view) {
        if (view.idx != null && view.idx >= 0 && view.idx !== prevIdx) {
          var first = prevIdx === -2;
          prevIdx = view.idx;
          prevHit = false;
          ico.textContent = view.emoji || '🎵';
          cmdText.textContent = (view.label || '') + '!';
          targets.innerHTML = targetHtml(view.key || 'rhythm');
          targets.classList.remove('is-hit');
          if (!first) retrigger(targets, 'is-new', 420);
          retrigger(head, 'is-new', 420);
        }
        // 남은 시간 게이지
        var frac = 0;
        if (view.cmdStart && view.windowMs) frac = clamp(1 - (now - view.cmdStart) / view.windowMs, 0, 1);
        bar.style.width = Math.round(frac * 100) + '%';
        // 성공 순간
        if (view.hit && !prevHit) {
          prevHit = true;
          targets.classList.add('is-hit');
          fx.pop(50, 34, '짝! <b>+10점!</b>', 'good');
          fx.burst(50, 44, 18, ['★', '✨', '🌟', '✦']);
          fx.burst(28, 50, 8);
          fx.burst(72, 50, 8);
        } else if (!view.hit) {
          prevHit = false;
          targets.classList.remove('is-hit');
        }
        // 콤보
        var combo = view.combo || 0;
        if (combo !== prevCombo) {
          prevCombo = combo;
          if (combo >= 2) {
            comboEl.innerHTML = '🔥 ' + combo + ' 콤보!';
            retrigger(comboEl, 'is-pop', 500);
          } else comboEl.innerHTML = '';
        }
        updateTargets(root, view.key || '', view.matchPct, view.targetPct, view.hit);
      },
      onCount: function (now) {}
    };
  }

  /* ============================================================
     사이드스텝 (side · p01)
     ============================================================ */
  function buildSide(root, fx) {
    root.innerHTML = [
      '<div class="cg-side-cue"><b>⬅ 왼쪽 · 오른쪽으로! ➡</b></div>',
      '<div class="cg-side-zone cg-side-l"><span class="cg-side-arrow">⬅</span><b>왼쪽!</b><span class="cg-side-here">여기!</span></div>',
      '<div class="cg-side-zone cg-side-r"><span class="cg-side-arrow">➡</span><b>오른쪽!</b><span class="cg-side-here">여기!</span></div>',
      '<div class="cg-side-me"></div>'
    ].join('');
    var zL = root.querySelector('.cg-side-l');
    var zR = root.querySelector('.cg-side-r');
    var cue = root.querySelector('.cg-side-cue b');
    var me = root.querySelector('.cg-side-me');

    var nextSide = 'L';
    var lastToggle = 0;
    var prevEst = null;
    var prevSide = '';

    function setNext(side) {
      if (side === nextSide && root.dataset.next) return;
      nextSide = side;
      root.dataset.next = side;
      zL.classList.toggle('is-next', side === 'L');
      zR.classList.toggle('is-next', side === 'R');
      cue.textContent = side === 'L' ? '⬅ 왼쪽으로 스텝!' : '오른쪽으로 스텝! ➡';
    }

    return {
      update: function (now, view) {
        // 몸 위치 마커 (미러 표시 좌표 0..1)
        if (view.estX != null) {
          me.style.left = (clamp(view.estX, 0.02, 0.98) * 100).toFixed(1) + '%';
          me.style.opacity = '1';
          var inL = view.estX < 0.24, inR = view.estX > 0.76;
          zL.classList.toggle('is-here', inL);
          zR.classList.toggle('is-here', inR);
          prevEst = view.estX;
        } else {
          me.style.opacity = '0.35';
        }
        if (view.lastSide && view.lastSide !== prevSide) {
          prevSide = view.lastSide;
          setNext(view.lastSide === 'L' ? 'R' : 'L');
          lastToggle = now;
        } else if (now - lastToggle > 1600) {
          // 가만히 있으면 다음 방향을 번갈아 깜빡여 유도
          lastToggle = now;
          setNext(nextSide === 'L' ? 'R' : 'L');
        }
      },
      onCount: function (now, ev) {
        var side = ev && ev.side === 'R' ? 'R' : 'L';
        var node = side === 'L' ? zL : zR;
        retrigger(node, 'is-hit', 520);
        fx.burst(side === 'L' ? 12 : 88, 52, 14, ['✨', '★', '💫']);
        fx.pop(side === 'L' ? 14 : 86, 34, side === 'L' ? '⬅ 왼쪽! +1' : '오른쪽! +1 ➡', side === 'L' ? 'cyan' : 'gold');
        setNext(side === 'L' ? 'R' : 'L');
        lastToggle = now;
      }
    };
  }

  /* ============================================================
     멀리뛰기 (jump · p06)
     ============================================================ */
  function buildJump(root, fx) {
    var MAXCM = 60;
    var ticks = '';
    [0, 15, 30, 45, 60].forEach(function (cm) {
      ticks += '<div class="cg-jump-tick" style="bottom:' + (cm / MAXCM * 100) + '%"><span>' + cm + 'cm</span></div>';
    });
    root.innerHTML = [
      '<div class="cg-jump-head">',
      '  <div class="cg-jump-arrow">↑</div>',
      '  <div class="cg-jump-word">힘차게 점프!</div>',
      '  <div class="cg-jump-attempts"></div>',
      '</div>',
      '<div class="cg-jump-start"><span>출발선</span></div>',
      '<div class="cg-jump-ruler">',
      '  <div class="cg-jump-ruler-bar"></div>',
      ticks,
      '  <div class="cg-jump-live"></div>',
      '  <div class="cg-jump-flag">🚩<span>최고 0cm</span></div>',
      '</div>'
    ].join('');
    var arrow = root.querySelector('.cg-jump-arrow');
    var word = root.querySelector('.cg-jump-word');
    var att = root.querySelector('.cg-jump-attempts');
    var live = root.querySelector('.cg-jump-live');
    var flag = root.querySelector('.cg-jump-flag');
    var flagLab = flag.querySelector('span');
    var row = root.querySelector('.cg-jump-start');

    var prevAir = null, prevCount = -1, prevBest = -1;

    return {
      update: function (now, view) {
        var attempts = view.attempts || 3;
        var count = view.count || 0;
        if (count !== prevCount) {
          prevCount = count;
          var h = '';
          for (var i = 0; i < attempts; i++) h += '<i class="' + (i < count ? 'done' : (i === count ? 'now' : '')) + '"></i>';
          att.innerHTML = '<span>' + Math.min(count, attempts) + ' / ' + attempts + '회</span>' + h;
        }
        if (view.bestCm != null && view.bestCm !== prevBest) {
          prevBest = view.bestCm;
          flag.style.bottom = clamp(view.bestCm / MAXCM, 0, 1) * 100 + '%';
          flagLab.textContent = '최고 ' + view.bestCm + 'cm';
        }
        var cm = view.liveCm == null ? 0 : clamp(view.liveCm, 0, MAXCM);
        live.style.bottom = (cm / MAXCM * 100) + '%';
        live.style.opacity = view.baseY == null ? '0.25' : '1';
        if (view.air != null && view.air !== prevAir) {
          prevAir = view.air;
          root.classList.toggle('is-air', !!view.air);
          arrow.textContent = view.air ? '🦘' : '↑';
          word.textContent = view.air ? '공중! 착지하면 기록!' : '힘차게 점프!';
        }
        row.classList.toggle('is-air', !!view.air);
      },
      onCount: function (now, ev) {
        fx.burst(84, 44, 16, ['✨', '★', '🎉']);
        fx.pop(50, 36, '🦘 <b>' + ((ev && ev.cm != null) ? ev.cm + 'cm!' : '기록!') + '</b>', 'lime');
      }
    };
  }

  /* ============================================================
     v4.3 다리건강 (knee · m12) — 좌/우 무릎 교대 들기 가이드
     ============================================================ */
  function buildKnee(root, fx) {
    root.innerHTML = [
      '<div class="cg-knee-cue"><div class="cg-knee-side L">왼무릎!</div><div class="cg-knee-sub">무릎을 번갈아 위로!</div></div>',
      '<div class="cg-knee-tg cg-knee-l"><span class="cg-knee-arrow">⬆</span><span class="cg-knee-ico">🦵</span><b>왼무릎</b></div>',
      '<div class="cg-knee-tg cg-knee-r"><span class="cg-knee-arrow">⬆</span><span class="cg-knee-ico">🦵</span><b>오른무릎</b></div>'
    ].join('');
    var cue = root.querySelector('.cg-knee-side');
    var sub = root.querySelector('.cg-knee-sub');
    var tgL = root.querySelector('.cg-knee-l');
    var tgR = root.querySelector('.cg-knee-r');
    var prevSide = '', prevPending = '';
    function setNext(side) {
      if (side === prevSide) return;
      prevSide = side;
      cue.textContent = side === 'L' ? '왼무릎!' : '오른무릎!';
      cue.className = 'cg-knee-side ' + side;
      tgL.classList.toggle('is-next', side === 'L');
      tgR.classList.toggle('is-next', side === 'R');
    }
    return {
      update: function (now, view) {
        var side = view.targetSide === 'R' ? 'R' : 'L';
        setNext(side);
        if (view.pendingSide && view.pendingSide !== prevPending) {
          sub.textContent = '👍 ' + (view.pendingSide === 'L' ? '왼무릎' : '오른무릎') + ' 완료! 이제 ' + (view.pendingSide === 'L' ? '오른무릎' : '왼무릎') + '!';
        } else if (!view.pendingSide) {
          sub.textContent = '무릎을 번갈아 위로!';
        }
        prevPending = view.pendingSide || '';
        root.style.setProperty('--lift', (Math.max(0, Math.min(100, view.matchPct || 0)) / 100).toFixed(2));
      },
      onCount: function (now, ev) {
        var side = ev && ev.side === 'R' ? 'R' : 'L';
        var node = side === 'L' ? tgL : tgR;
        retrigger(node, 'is-hit', 500);
        fx.burst(side === 'L' ? 16 : 84, 70, 14, ['✦', '★', '✨']);
        fx.pop(side === 'L' ? 20 : 80, 56, (ev && ev.half) ? (side === 'L' ? '왼무릎 ⬆' : '오른무릎 ⬆') : ((side === 'L' ? '왼무릎' : '오른무릎') + ' +1!'), 'good');
      }
    };
  }

  /* ============================================================
     v4.3 목건강 (neck · cam_neck) — 얼굴·목 좌/우 왕복 가이드
     ============================================================ */
  function buildNeck(root, fx) {
    root.innerHTML = [
      '<div class="cg-neck-head">',
      '  <span class="cg-neck-arrow l">⬅</span>',
      '  <span class="cg-neck-face">🙂</span>',
      '  <span class="cg-neck-arrow r">➡</span>',
      '</div>',
      '<div class="cg-neck-cue">고개를 <b>왼쪽 · 오른쪽</b>으로</div>',
      '<div class="cg-neck-sil"><svg viewBox="0 0 200 160" aria-hidden="true">',
      '  <path class="cg-neck-body" d="M40 158 C 40 110 70 96 100 96 C 130 96 160 110 160 158 Z"/>',
      '  <rect class="cg-neck-stem" x="88" y="58" width="24" height="44" rx="12"/>',
      '  <circle class="cg-neck-skull" cx="100" cy="42" r="34"/>',
      '</svg></div>'
    ].join('');
    var arrowL = root.querySelector('.cg-neck-arrow.l');
    var arrowR = root.querySelector('.cg-neck-arrow.r');
    var cue = root.querySelector('.cg-neck-cue');
    var head = root.querySelector('.cg-neck-head');
    var prevTarget = '';
    function setTarget(side) {
      if (side === prevTarget) return;
      prevTarget = side;
      arrowL.classList.toggle('is-next', side === 'L');
      arrowR.classList.toggle('is-next', side === 'R');
      cue.innerHTML = side === 'L' ? '<b>⬅ 왼쪽으로</b> 고개를 크게!' : '<b>오른쪽으로 ➡</b> 고개를 크게!';
    }
    return {
      update: function (now, view) {
        var side = view.targetSide === 'R' ? 'R' : 'L';
        setTarget(side);
        head.classList.toggle('is-left', view.side === 'L');
        head.classList.toggle('is-right', view.side === 'R');
        head.style.setProperty('--tilt', ((view.faceOff || 0) * 70).toFixed(1) + 'px');
      },
      onCount: function (now, ev) {
        var side = ev && ev.side === 'R' ? 'R' : 'L';
        retrigger(side === 'L' ? arrowL : arrowR, 'is-hit', 480);
        fx.burst(side === 'L' ? 16 : 84, 34, 14, ['✦', '★', '✨']);
        fx.pop(side === 'L' ? 18 : 82, 24, (side === 'L' ? '⬅ 왼쪽!' : '오른쪽! ➡') + ((ev && ev.half) ? '' : ' +1'), side === 'L' ? 'cyan' : 'gold');
      }
    };
  }

  /* ============================================================
     v4.3 덩실덩실 체조 (dance · cam_dance) — 뽕짝 드럼 박자 링/비트
     ============================================================ */
  function buildDance(root, fx) {
    root.innerHTML = [
      '<div class="cg-dance-head">',
      '  <div class="cg-dance-badge">🥁 뽕짝 드럼 <span class="cg-dance-bpm"></span></div>',
      '  <div class="cg-dance-beats"><i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i></div>',
      '</div>',
      '<div class="cg-dance-ring"><i></i></div>',
      '<div class="cg-dance-cue">박자에 맞춰 덩실덩실!</div>',
      '<div class="cg-dance-combo"></div>',
      '<div class="cg-dance-result"></div>'
    ].join('');
    var bpmEl = root.querySelector('.cg-dance-bpm');
    var beats = root.querySelectorAll('.cg-dance-beats i');
    var ring = root.querySelector('.cg-dance-ring');
    var cue = root.querySelector('.cg-dance-cue');
    var comboEl = root.querySelector('.cg-dance-combo');
    var resEl = root.querySelector('.cg-dance-result');
    var prevBeat = -1, prevCombo = 0, prevResAt = 0, playedRes = false;
    var WORDS = ['쿵!', '짝!', '쿵!', '짝!'];
    return {
      update: function (now, view) {
        if (bpmEl) bpmEl.textContent = (view.bpm || 108) + ' BPM';
        var bi = view.beatIndex != null ? ((view.beatIndex % 4) + 4) % 4 : 0;
        var ph = view.beatPhase == null ? 0 : view.beatPhase;
        if (bi !== prevBeat || true) {
          prevBeat = bi;
          for (var i = 0; i < beats.length; i++) {
            beats[i].classList.toggle('is-on', i === bi && ph < 0.45);
            beats[i].classList.toggle('is-kick', i === bi && (bi === 0 || bi === 2) && ph < 0.45);
            beats[i].classList.toggle('is-clap', i === bi && (bi === 1 || bi === 3) && ph < 0.45);
          }
        }
        ring.style.setProperty('--bp', (1 - ph).toFixed(3));
        ring.classList.toggle('is-pulse', ph < 0.35);
        var r = view.lastResult;
        if (r && r.at && r.at !== prevResAt) {
          prevResAt = r.at;
          resEl.textContent = r.txt;
          resEl.className = 'cg-dance-result ' + (r.ok ? 'ok' : 'bad') + ' is-show';
          retrigger(resEl, 'is-pop', 500);
          if (r.ok) { fx.burst(50, 46, 18, ['★', '✨', '🎶', '🎵']); fx.pop(50, 34, '🎶 <b>박자 맞음! +1</b>', 'good'); }
          else { fx.pop(50, 34, '❌ <b>' + (r.txt || '박자 엇나감').replace(/^❌\s*/, '') + '</b>', 'bad'); }
        } else if (resEl.classList.contains('is-show') && now - prevResAt > 900) {
          resEl.classList.remove('is-show');
        }
        cue.textContent = WORDS[bi];
        cue.className = 'cg-dance-cue ' + (bi === 0 || bi === 2 ? 'kick' : 'clap') + (ph < 0.35 ? ' is-beat' : '');
        var combo = view.combo || 0;
        if (combo !== prevCombo) {
          prevCombo = combo;
          comboEl.textContent = combo >= 2 ? ('🔥 ' + combo + ' 콤보!') : '';
          if (combo >= 2) retrigger(comboEl, 'is-pop', 450);
        }
      },
      onCount: function (now) { /* 성공 이펙트는 lastResult 로 처리 */ }
    };
  }

  /* ============================================================
     v4.3 어깨튼튼 (shoulder · p01) — 좌/우 어깨 기준점 실루엣 존
     ============================================================ */
  function buildShoulder(root, fx) {
    root.innerHTML = [
      '<div class="cg-sh-zone l"><span class="cg-sh-arrow">⬅</span><span class="cg-sh-sil"></span><b>왼쪽 기준점</b></div>',
      '<div class="cg-sh-zone r"><span class="cg-sh-arrow">➡</span><span class="cg-sh-sil"></span><b>오른쪽 기준점</b></div>',
      '<div class="cg-sh-cue">어깨를 <b>기준점 실루엣</b>까지!</div>',
      '<div class="cg-sh-me"></div>'
    ].join('');
    var zL = root.querySelector('.cg-sh-zone.l');
    var zR = root.querySelector('.cg-sh-zone.r');
    var cue = root.querySelector('.cg-sh-cue');
    var me = root.querySelector('.cg-sh-me');
    var prevTarget = '';
    function setTarget(side) {
      if (side === prevTarget) return;
      prevTarget = side;
      zL.classList.toggle('is-next', side === 'L');
      zR.classList.toggle('is-next', side === 'R');
      cue.innerHTML = side === 'L' ? '<b>⬅ 왼쪽</b> 기준점 실루엣으로!' : '<b>오른쪽 ➡</b> 기준점 실루엣으로!';
    }
    return {
      update: function (now, view) {
        setTarget(view.targetSide === 'R' ? 'R' : 'L');
        if (view.estX != null) {
          me.style.left = (clamp(view.estX, 0.02, 0.98) * 100).toFixed(1) + '%';
          me.style.opacity = '1';
          zL.classList.toggle('is-here', view.side === 'L');
          zR.classList.toggle('is-here', view.side === 'R');
        } else { me.style.opacity = '0.35'; }
      },
      onCount: function (now, ev) {
        var side = ev && ev.side === 'R' ? 'R' : 'L';
        var node = side === 'L' ? zL : zR;
        retrigger(node, 'is-hit', 520);
        fx.burst(side === 'L' ? 12 : 88, 46, 14, ['✨', '★', '💫']);
        fx.pop(side === 'L' ? 14 : 86, 30, (side === 'L' ? '⬅ 왼쪽!' : '오른쪽! ➡') + ' +1', side === 'L' ? 'cyan' : 'gold');
      }
    };
  }

  /* ============================================================
     create
     ============================================================ */
  function create(opts) {
    opts = opts || {};
    var mode = opts.mode || 'sitstand';
    var meta = opts.meta || {};
    var root = el('div', 'cg cg-' + mode);
    root.style.setProperty('--cg-accent', meta.accent || '#f59e0b');
    var fx = makeFx(root);
    var impl;
    if (mode === 'sitstand') impl = buildSitStand(root, fx);
    else if (mode === 'knee') impl = buildKnee(root, fx);
    else if (mode === 'neck') impl = buildNeck(root, fx);
    else if (mode === 'dance') impl = buildDance(root, fx);
    else if (mode === 'shoulder') impl = buildShoulder(root, fx);
    else if (mode === 'march') impl = buildMarch(root, fx, { track: !!meta.track, goal: meta.goal || 40 });
    else if (mode === 'stretch') impl = buildStretch(root, fx);
    else if (mode === 'rhythm') impl = buildRhythm(root, fx);
    else if (mode === 'side') impl = buildSide(root, fx);
    else if (mode === 'jump') impl = buildJump(root, fx);
    else impl = { update: function () {}, onCount: function () {} };

    return {
      el: root,
      mode: mode,
      update: function (now, view) { try { impl.update(now, view || {}); } catch (e) {} },
      onCount: function (now, ev) { try { impl.onCount(now, ev || {}); } catch (e) {} },
      start: function () { root.classList.add('is-run'); },
      reset: function () { root.classList.remove('is-run'); },
      api: impl
    };
  }

  window.CameraGuides = {
    create: create,
    poseArt: poseArt,
    palmSvg: function () { return PALM_SVG; },
    targetLayerHtml: targetLayerHtml,
    _version: '4.3.1'
  };
})();
