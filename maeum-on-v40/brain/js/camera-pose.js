/* ============================================================
   camera-pose.js — 마음On v4.0 프로 🎮 카메라 AR 게임 가이드 + 측정 엔진 (오프라인 MediaPipe 내장 · 상반신 집중 · 엄격 판정 · 정확도 0~100%)
   ------------------------------------------------------------
   · v3.3 확정 카메라 게임 7종 (애매한 B등급 보조 측정 18종은 카메라 대상에서 제외)
       m08 앉았다 일어서기 · m12 2분 제자리 걷기 · m13 체조 · m07 9988 타타타 음악체조
       m05 육상 걷기 · p01 사이드스텝 · p06 멀리뛰기
   · 화면: 카메라 영상 위에 반투명·고대비 게임 HUD + 종목별 SVG 애니메이션 가이드를
     직접 겹친다(camera-guides.js + camera-guides.css) —
       상단 타이틀 배너(게임 이름 + 한 줄 지시) · 손바닥/발자국/의자·화살표/타깃 존/
       높이 눈금자/원형 게이지 같은 유도 아이콘 + 성공 팝업·별 파티클·초록 테두리 반짝임
   · 이중 엔진
     1순위: MediaPipe Tasks Vision PoseLandmarker (CDN, 33개 관절 랜드마크)
             → 골반-무릎 비율(앉았다 일어서기), 무릎 각도(제자리 걷기),
               손목-어깨 위치(팔 들기·손뼉), 몸 중심 이동(사이드스텝),
               골반 높이(점프) 기반 카운트 + 골격 오버레이
     2순위(오프라인 폴백): Canvas 프레임 차분 + 상/하/좌/우 영역 모션 중심
             (Centroid Y/X) 추적기 — 카메라 픽셀 변화만으로 오프라인에서도
             앉았다 일어서기·제자리 걷기·사이드스텝·점프·팔 동작 측정
   · 카메라를 여는 즉시 2순위 모션 감지로 시작(화면이 절대 멈추지 않음).
     MediaPipe 가 6초 안에 준비되면 1순위로 자동 승격, 실패·타임아웃 또는
     6초 이상 자세 미인식 시 자동으로 2순위 모션 감지로 폴백.
   · USB 웹캠 우선 자동 연결: v3.1 media-devices.js(getUserMedia 패치) 재사용
     + 카메라 화면 장치 전환 드롭다운.
   ============================================================ */
(function () {
  'use strict';

  var A = window.BRAIN_APP || {};
  var el = A.el || function (tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  var esc = A.esc || function (s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };

  /* ============================================================
     1. 콘텐츠 등급 · 측정 설정 (documents/airpass_camera_analysis.md)
     ============================================================ */
  var META = {
    /* ---------- v3.3 확정: 확실히 시각적 재미 + 정확한 판정 + 운동 효과가 느껴지는 카메라 게임 7종 ---------- */
    m08: {
      grade: 'A', mode: 'sitstand', duration: 30, unit: '회', accent: '#f59e0b', icon: '🪑',
      instruction: '일어서면 1회! 앉았다 다시 일어서요',
      hint: '의자에 앉았다가 <b>완전히 일어서면</b> 1회! 30초 동안 최대한 많이 일어서세요.',
      idle: '의자에 앉아 준비하세요. 시작을 누르면 셉니다.',
      startMsg: '일어서면 <b>1회</b>! 앉았다 다시 일어서세요.'
    },
    m12: {
      grade: 'A', mode: 'march', duration: 120, unit: '걸음', accent: '#06b6d4', icon: '🦵',
      instruction: '무릎을 높이! 왼발·오른발 번갈아 걸어요',
      hint: '<b>무릎을 높이 들어</b> 2분 동안 제자리 걷기! 한 걸음마다 셉니다.',
      idle: '편하게 서서 준비하세요. 시작을 누르면 셉니다.',
      startMsg: '<b>무릎을 높이</b> 들어 제자리에서 걸어 주세요!'
    },
    m13: {
      grade: 'A', mode: 'stretch', unit: '동작', accent: '#8b5cf6', icon: '🧘',
      instruction: '화면 속 스틱맨 동작을 천천히 따라 해요',
      hint: '화면에 나오는 <b>시범 동작</b>을 천천히 따라 해 보세요. 자세를 잡으면 성공!',
      idle: '편하게 서서 준비하세요. 시작을 누르면 동작을 안내합니다.',
      startMsg: '첫 번째 동작을 시작합니다!'
    },
    m07: {
      grade: 'A', mode: 'rhythm', duration: 40, unit: '회', accent: '#ec4899', icon: '👏',
      instruction: '박자에 맞춰 손뼉! 손바닥 과녁을 따라 해요',
      hint: '음악에 맞춰 화면에 나오는 <b>동작</b>을 따라 해 보세요!',
      idle: '편하게 서서 준비하세요. 시작을 누르면 동작을 알려 드립니다.',
      startMsg: '화면에 나오는 동작을 따라 해 보세요!'
    },
    m05: {
      grade: 'A', mode: 'march', duration: 30, unit: '스텝', accent: '#22c55e', icon: '🏃', track: true, goal: 40,
      instruction: '박자에 맞춰 왼발·오른발! 결승선까지 걸어요',
      hint: '화면에 나오는 <b>왼발·오른발</b> 박자에 맞춰 제자리에서 걸어 보세요!',
      idle: '편하게 서서 준비하세요. 시작을 누르면 셉니다.',
      startMsg: '<b>왼발·오른발</b> 교대로 제자리 걷기!'
    },
    p01: {
      grade: 'A', mode: 'side', duration: 30, unit: '스텝', accent: '#f59e0b', icon: '↔️',
      instruction: '불 켜진 존으로 몸을 옮겨요! 왼쪽·오른쪽',
      hint: '<b>왼쪽·오른쪽으로 사이드스텝!</b> 몸을 옆으로 옮기면 1회!',
      idle: '가운데 서서 준비하세요. 시작을 누르면 셉니다.',
      startMsg: '<b>왼쪽·오른쪽으로</b> 사이드스텝!'
    },
    p06: {
      grade: 'A', mode: 'jump', attempts: 3, maxDuration: 180, unit: '회', accent: '#84cc16', icon: '🦘',
      instruction: '힘차게 점프! 3번 뛰어 기록에 도전!',
      hint: '<b>제자리에서 힘차게 점프!</b> 3회 점프하면 완료!',
      idle: '제자리에 서서 준비하세요. 시작을 누르면 점프를 셉니다.',
      startMsg: '힘차게 <b>점프!</b> 착지하면 기록됩니다!'
    }
  };

  var STRETCH_POSES = [
    { key: 'armsUp', emoji: '🙆', name: '양팔 위로 쭉 펴기', desc: '의자에 앉아 양팔을 하늘로 길게 뻗어요', sec: 12 },
    { key: 'armsSide', emoji: '🙌', name: '양옆으로 팔 벌리기', desc: '어깨 높이로 양팔을 넓게 벌려요', sec: 12 },
    { key: 'headTurn', emoji: '🧘', name: '목 천천히 돌리기', desc: '고개를 천천히 오른쪽, 왼쪽으로 돌려요', sec: 12 },
    { key: 'shoulderRoll', emoji: '💪', name: '어깨 돌리기', desc: '어깨를 뒤로 크게 천천히 돌려요', sec: 12 },
    { key: 'bend', emoji: '🤸', name: '허리 숙여 손끝 닿기', desc: '무릎을 조금 굽히고 천천히 상체를 숙여요', sec: 12 },
    { key: 'legRaise', emoji: '🦵', name: '한쪽 다리 들어 올리기', desc: '의자를 잡고 한쪽 다리를 천천히 들어요', sec: 12 },
    { key: 'ankleRoll', emoji: '🦶', name: '발목 돌리기', desc: '양쪽 발목을 천천히 돌려요', sec: 10 },
    { key: 'breathe', emoji: '😮‍💨', name: '천천히 심호흡', desc: '코로 들이쉬고 입으로 길게 내쉬어요', sec: 12 }
  ];

  var RHYTHM_COMMANDS = [
    { key: 'armsUp', emoji: '🙌', label: '양팔 올리기', say: '양팔 올리기' },
    { key: 'clap', emoji: '👏', label: '손뼉 치기', say: '손뼉 치기' },
    { key: 'bend', emoji: '🤸', label: '허리 숙이기', say: '허리 숙이기' },
    { key: 'rhythm', emoji: '🎵', label: '리듬 타기', say: '리듬 타기' }
  ];

  /* ============================================================
     v4.0 판정 정확도 설정 (maeumon_cam_accuracy_pct: 0~100%, 5% 단위, 기본 80%)
     — 모든 카메라 게임의 hitThreshold 가 이 값과 실시간 연동된다.
     ============================================================ */
  var ACC_KEY = 'maeumon_cam_accuracy_pct';
  var ACC_DEFAULT = 80;
  var ACC_CACHE = null;
  var SCOPE = { m08: 'full', m12: 'full', m13: 'upper', m07: 'upper', m05: 'full', p01: 'full', p06: 'full' };
  function snapAcc(v) {
    v = Number(v); if (!isFinite(v)) v = ACC_DEFAULT;
    v = Math.round(v / 5) * 5;
    return Math.min(100, Math.max(0, v));
  }
  function readAccPct() {
    try {
      var raw = localStorage.getItem(ACC_KEY);
      if (raw == null || raw === '') return ACC_DEFAULT;
      return snapAcc(raw);
    } catch (e) { return ACC_DEFAULT; }
  }
  function accuracyPct() { if (ACC_CACHE == null) ACC_CACHE = readAccPct(); return ACC_CACHE; }
  function setAccuracyPct(v) {
    var p = snapAcc(v);
    try { localStorage.setItem(ACC_KEY, String(p)); } catch (e) {}
    ACC_CACHE = p;
    try { window.dispatchEvent(new CustomEvent('maeumon-cam-accuracy-change', { detail: { pct: p } })); } catch (e) {}
    return p;
  }
  function accA() { return accuracyPct() / 100; }
  /* easy(0%) ~ hard(100%) 사이를 현재 정확도(%)로 보간한 임계값 */
  function thr(easy, hard) { var a = accA(); return easy + (hard - easy) * a; }
  try {
    window.addEventListener('maeumon-cam-accuracy-change', function () { ACC_CACHE = readAccPct(); });
    window.addEventListener('storage', function (e) { if (e && e.key === ACC_KEY) ACC_CACHE = readAccPct(); });
  } catch (e) {}

  /* ============================================================
     2. 공용 유틸
     ============================================================ */
  function nowMs() { return Date.now(); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function fmtTime(sec) {
    sec = Math.max(0, sec);
    var s = Math.ceil(sec);
    var m = Math.floor(s / 60), r = s % 60;
    return m > 0 ? (m + ':' + String(r).padStart(2, '0')) : (s + '초');
  }
  var KO_NUM = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열',
    '열하나', '열둘', '열셋', '열넷', '열다섯', '열여섯', '열일곱', '열여덟', '열아홉', '스물'];
  var KO_TENS = { 2: '스물', 3: '서른', 4: '마흔', 5: '쉰', 6: '예순', 7: '일흔', 8: '여든', 9: '아흔' };
  function koCount(n) {
    n = Math.floor(n);
    if (n < 0) return '';
    if (n < KO_NUM.length) return KO_NUM[n];
    if (n < 100) {
      var t = Math.floor(n / 10), o = n % 10;
      return (KO_TENS[t] || String(t)) + (o ? KO_NUM[o] : '');
    }
    return String(n);
  }
  function angleDeg(a, b, c) {
    // angle at b between a-b and c-b
    var v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y;
    var n1 = Math.sqrt(v1x * v1x + v1y * v1y), n2 = Math.sqrt(v2x * v2x + v2y * v2y);
    if (!n1 || !n2) return 180;
    var cos = (v1x * v2x + v1y * v2y) / (n1 * n2);
    cos = clamp(cos, -1, 1);
    return Math.acos(cos) * 180 / Math.PI;
  }

  /* 측정 기록 저장 (localStorage) */
  function recKey() {
    var safe = (window.MAEUM_SAFE === true || window.MAEUM_EDITION === 'safe');
    return 'maeumon_camera_records' + (safe ? '_safe' : '') + '_v1';
  }
  function getRecords() {
    try {
      var raw = localStorage.getItem(recKey());
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveRecord(rec) {
    try {
      var arr = getRecords();
      arr.push(rec);
      if (arr.length > 200) arr = arr.slice(arr.length - 200);
      localStorage.setItem(recKey(), JSON.stringify(arr));
    } catch (e) {}
  }

  /* ============================================================
     3. 오프라인 폴백: Canvas 프레임 차분 + 모션 중심 추적기
     ============================================================ */
  var MW = 80, MH = 60;
  var DIFF_T = 20;

  function MotionAnalyzer() {
    this.cv = document.createElement('canvas');
    this.cv.width = MW; this.cv.height = MH;
    this.ctx = this.cv.getContext('2d', { willReadFrequently: true });
    this.prev = new Float32Array(MW * MH);
    this.gray = new Float32Array(MW * MH);
    this.hasPrev = false;
    this.floor = 0.0015;
    this.rowCount = new Int32Array(MH);
    // 최신 결과
    this.energy = 0; this.count = 0;
    this.cx = 0.5; this.cy = 0.5;
    this.topY = 0; this.botY = 1;
    this.quad = { UL: 0, UR: 0, LL: 0, LR: 0 };
    this.leftE = 0; this.rightE = 0; this.upperE = 0; this.lowerE = 0;
    this.centerE = 0; this.centerUpperE = 0;
    this.stamp = 0;
  }

  MotionAnalyzer.prototype.reset = function () { this.hasPrev = false; this.floor = 0.0015; };

  MotionAnalyzer.prototype.analyze = function (video, stamp) {
    if (!video || video.readyState < 2 || !video.videoWidth) return null;
    var ctx = this.ctx;
    try { ctx.drawImage(video, 0, 0, MW, MH); } catch (e) { return null; }
    var img;
    try { img = ctx.getImageData(0, 0, MW, MH).data; } catch (e) { return null; }
    var N = MW * MH, g = this.gray, p = this.prev;
    for (var i = 0, j = 0; i < N; i++, j += 4) {
      g[i] = img[j] * 0.299 + img[j + 1] * 0.587 + img[j + 2] * 0.114;
    }
    if (!this.hasPrev) {
      p.set(g);
      this.hasPrev = true;
      this.count = 0; this.energy = 0;
      this.stamp = stamp;
      return this;
    }
    var halfW = MW >> 1, halfH = MH >> 1;
    var centerMin = Math.floor(MW * 0.34), centerMax = Math.ceil(MW * 0.66);
    var rows = this.rowCount; for (var r = 0; r < MH; r++) rows[r] = 0;
    var cnt = 0, sumX = 0, sumY = 0;
    var qUL = 0, qUR = 0, qLL = 0, qLR = 0, lE = 0, rE = 0, uE = 0, loE = 0, cE = 0, cUE = 0;
    for (var y = 0; y < MH; y++) {
      var rowOff = y * MW;
      for (var x = 0; x < MW; x++) {
        var idx = rowOff + x;
        var d = g[idx] - p[idx];
        if (d < 0) d = -d;
        if (d > DIFF_T) {
          cnt++; sumX += x; sumY += y;
          rows[y]++;
          var dx = MW - 1 - x; // 미러 표시 좌표
          if (x < halfW) lE++; else rE++;
          if (y < halfH) {
            uE++;
            if (x < halfW) qUL++; else qUR++;
            if (dx >= centerMin && dx <= centerMax) { cE++; cUE++; }
          } else {
            loE++;
            if (x < halfW) qLL++; else qLR++;
            if (dx >= centerMin && dx <= centerMax) cE++;
          }
        }
      }
    }
    p.set(g);
    this.count = cnt;
    this.energy = cnt / N;
    // 노이즈 바닥 추정(저에너지 구간에서만 완만히 상승)
    this.floor = this.floor * 0.985 + Math.min(this.energy, 0.008) * 0.015;
    if (this.floor < 0.0004) this.floor = 0.0004;
    if (cnt > 0) {
      this.cx = 1 - ((sumX / cnt) / (MW - 1)); // 미러 표시 기준
      this.cy = (sumY / cnt) / (MH - 1);
      // 상위/하위 1% 분위로 머리 끝·발 끝 추정(노이즈 1픽셀 영향 제거)
      var need = Math.max(1, Math.round(cnt * 0.01));
      var acc = 0, top = 0, bot = MH - 1;
      for (var ry = 0; ry < MH; ry++) { acc += rows[ry]; if (acc >= need) { top = ry; break; } }
      acc = 0;
      for (var ry2 = MH - 1; ry2 >= 0; ry2--) { acc += rows[ry2]; if (acc >= need) { bot = ry2; break; } }
      this.topY = top / (MH - 1);
      this.botY = bot / (MH - 1);
    }
    this.quad.UL = qUL / N; this.quad.UR = qUR / N; this.quad.LL = qLL / N; this.quad.LR = qLR / N;
    this.leftE = lE / N; this.rightE = rE / N;
    this.upperE = uE / N; this.lowerE = loE / N;
    this.centerE = cE / N; this.centerUpperE = cUE / N;
    this.stamp = stamp;
    return this;
  };

  /* ============================================================
     4. 1순위: MediaPipe Tasks Vision PoseLandmarker
        v4.0: 오프라인 로컬 내장(brain/js/vendor/mediapipe) 1순위 → 실패 시에만 CDN
     ============================================================ */
  var MP_LOCAL_BUNDLE = 'js/vendor/mediapipe/vision_bundle.mjs';
  var MP_LOCAL_WASM = 'js/vendor/mediapipe/wasm';
  var MP_LOCAL_MODEL = 'js/vendor/mediapipe/pose_landmarker_lite.task';
  var MP_BUNDLE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
  var MP_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
  var MP_MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
  var MP_TIMEOUT_MS = 9000;
  var MP_LOST_MS = 6000;
  var MP_SOURCE = null;   // 'local' | 'cdn'  (검증용)

  function mpAbs(u) { try { return new URL(u, location.href).href; } catch (e) { return u; } }
  function mpDir(u) { u = mpAbs(u); return /\/$/.test(u) ? u : (u + '/'); }

  function mpCreate(vision, wasmDir, modelPath) {
    return vision.FilesetResolver.forVisionTasks(wasmDir).then(function (fileset) {
      return vision.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: modelPath, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45
      });
    });
  }

  function loadPoseLandmarker(timeoutMs) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (!done) { done = true; reject(new Error('mediapipe timeout')); }
      }, timeoutMs);
      function finish(res) {
        if (done) { try { res.landmarker.close(); } catch (e) {} return; }
        done = true; clearTimeout(timer);
        resolve(res);
      }
      function fail(err) {
        if (!done) { done = true; clearTimeout(timer); reject(err || new Error('mediapipe load failed')); }
      }
      /* 1순위: 오프라인 로컬 내장 — 인터넷 없이도 항상 33관절 AI 자세 인식 */
      import(/* webpackIgnore: true */ mpAbs(MP_LOCAL_BUNDLE)).then(function (vision) {
        if (done) return null;
        return mpCreate(vision, mpDir(MP_LOCAL_WASM), mpAbs(MP_LOCAL_MODEL)).then(function (lm) {
          MP_SOURCE = 'local';
          finish({ landmarker: lm, vision: true, source: 'local' });
        });
      }).catch(function () {
        if (done) return;
        /* 2순위: CDN (로컬 내장을 불러오지 못한 경우에만) */
        import(/* webpackIgnore: true */ MP_BUNDLE).then(function (vision) {
          if (done) return null;
          return mpCreate(vision, MP_WASM, MP_MODEL).then(function (lm) {
            MP_SOURCE = 'cdn';
            finish({ landmarker: lm, vision: true, source: 'cdn' });
          });
        }).catch(function (err) { fail(err); });
      });
    });
  }

  /* 33개 랜드마크 → 자세 특징값 (v4.0: 상반신만 보이는 좌식 환경에서도 판정 가능) */
  function poseFeatures(L) {
    if (!L || L.length < 25) return null;
    function vis(i, th) {
      var p = L[i];
      return !!p && (p.visibility == null || p.visibility > (th == null ? 0.35 : th));
    }
    if (!vis(11) || !vis(12)) return null;
    var hasArmsL = vis(13) && vis(15), hasArmsR = vis(14) && vis(16);
    if (!hasArmsL && !hasArmsR) return null;
    var bothWrists = vis(15) && vis(16);
    var hasLower = vis(23) && vis(24) && vis(25) && vis(26) && vis(27) && vis(28);
    function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
    var sL = L[11], sR = L[12];
    var wL = L[15], wR = L[16], nose = L[0] || null;
    var sMid = mid(sL, sR);
    var shoulderW = Math.max(0.05, Math.abs(sR.x - sL.x));
    var hL = hasLower ? L[23] : null, hR = hasLower ? L[24] : null;
    var kL = hasLower ? L[25] : null, kR = hasLower ? L[26] : null;
    var aL = hasLower ? L[27] : null, aR = hasLower ? L[28] : null;
    var hMid = hasLower ? mid(hL, hR) : { x: sMid.x, y: sMid.y + shoulderW * 1.25 };
    var kMid = hasLower ? mid(kL, kR) : null, aMid = hasLower ? mid(aL, aR) : null;
    var torso = Math.max(0.05, hMid.y - sMid.y);
    var legLen = hasLower ? Math.max(0.12, aMid.y - hMid.y) : 0;
    var seatRatio = hasLower ? (kMid.y - hMid.y) / legLen : null;
    var kneeL = hasLower ? angleDeg(hL, kL, aL) : 180, kneeR = hasLower ? angleDeg(hR, kR, aR) : 180;
    /* --- 상반신 계측값 (v4.0 엄격 판정용) --- */
    var wristUpL = vis(15) ? (sL.y - wL.y) : -1;
    var wristUpR = vis(16) ? (sR.y - wR.y) : -1;
    var bodyCX = (sMid.x + hMid.x) / 2;
    var outL = vis(15) ? (Math.abs(wL.x - bodyCX) - Math.abs(sL.x - bodyCX)) : -1;
    var outR = vis(16) ? (Math.abs(wR.x - bodyCX) - Math.abs(sR.x - bodyCX)) : -1;
    var wristMidY = bothWrists ? (wL.y + wR.y) / 2 : 1;
    var sideBandL = vis(15) && wL.y > sMid.y - 0.16 && wL.y < hMid.y + 0.10;
    var sideBandR = vis(16) && wR.y > sMid.y - 0.16 && wR.y < hMid.y + 0.10;
    var armsSide = (outL > 0.05 && sideBandL && outR > 0.05 && sideBandR);
    var wristDist = bothWrists ? Math.sqrt(Math.pow(wL.x - wR.x, 2) + Math.pow(wL.y - wR.y, 2)) : 1;
    var wristDistN = bothWrists ? (wristDist / shoulderW) : null;
    var clapBand = bothWrists && (wristMidY > sMid.y - 0.15) && (wristMidY < hMid.y + 0.06);
    var clap = bothWrists && wristDist < 0.11 && clapBand;
    var armsUp = bothWrists && wristUpL > 0.05 && wristUpR > 0.05;
    var headDx = nose ? (nose.x - sMid.x) : 0;
    var headTurn = Math.abs(headDx) / shoulderW;
    var shoulderTilt = Math.abs(sL.y - sR.y) / shoulderW;
    /* 전신이 보일 때만 의미 있는 무릎 들기 후보 */
    var raiseL = hasLower && kneeL < 125 && (hMid.y - kL.y) > -0.02;
    var raiseR = hasLower && kneeR < 125 && (hMid.y - kR.y) > -0.02;
    var bodyX = 1 - bodyCX;
    var hipY = hasLower ? hMid.y : sMid.y + torso;
    return {
      valid: true, hasLower: hasLower, upperOnly: !hasLower, bothWrists: bothWrists,
      seatRatio: seatRatio, torso: torso, legLen: legLen,
      kneeL: kneeL, kneeR: kneeR, raiseL: raiseL, raiseR: raiseR,
      armsUp: armsUp, armsSide: armsSide, clap: clap, wristDist: wristDist, wristDistN: wristDistN, clapBand: clapBand,
      wristUpL: wristUpL, wristUpR: wristUpR, outL: outL, outR: outR, sideBandL: sideBandL, sideBandR: sideBandR,
      headDx: headDx, headTurn: headTurn, shoulderTilt: shoulderTilt, shoulderW: shoulderW,
      bodyX: bodyX, hipY: hipY, noseY: nose ? nose.y : sMid.y,
      sMid: sMid, hMid: hMid, aMid: aMid, sL: sL, sR: sR, kL: kL, kR: kR, L: L
    };
  }

  /* ============================================================
     5. 측정 모드들 (v4.0 엄격 판정: 3단계 히스테리시스 + 최소 동작 시간(debounce)
        + 방향 벡터 검증) — 정확도 설정(maeumon_cam_accuracy_pct, 0~100%) 과 실시간 연동
     ============================================================ */
  function stableSwitch(holder, key, next) {
    // 2프레임 연속으로 같을 때만 상태 전환
    if (holder[key + 'Cand'] === next) {
      holder[key + 'N'] = (holder[key + 'N'] || 0) + 1;
    } else {
      holder[key + 'Cand'] = next; holder[key + 'N'] = 1;
    }
    if (holder[key + 'N'] >= 2 && holder[key] !== next) {
      var prev = holder[key]; holder[key] = next;
      return prev;
    }
    return null;
  }

  /* 3단계 히스테리시스 게이트
     재장전(armed) → 목표 구역에 minOn 이상 유지 → 1회 성공 → 구역 이탈 후 minOff 이상 지나야 재장전
     + 쿨다운(cooldown): 아무리 빠르게 반복해도 최소 간격 유지 */
  function holdGate(minOn, minOff, cooldown) {
    return {
      on: false, onAt: 0, offAt: 0, lastAt: -1e9, armed: true,
      step: function (now, inZone) {
        if (inZone) {
          if (!this.on) { this.on = true; this.onAt = now; }
          if (this.armed && now - this.onAt >= minOn && now - this.lastAt >= cooldown) {
            this.armed = false; this.lastAt = now; this.on = true; this.onAt = now;
            return true;
          }
        } else {
          if (this.on) { this.on = false; this.offAt = now; }
          if (!this.armed && !this.on && now - this.offAt >= minOff) this.armed = true;
        }
        return false;
      },
      reset: function () { this.on = false; this.onAt = 0; this.offAt = 0; this.lastAt = -1e9; this.armed = true; }
    };
  }

  function createMode(mode, meta, ctx, content) {
    /* ---------------- 앉았다 일어서기 (A · 전신) ---------------- */
    if (mode === 'sitstand') {
      var s = { count: 0, lastAt: 0 };
      var estTop = null, refMin = 1, refMax = 0, upY = 0.4, downY = 0.6;
      var seatState = 'unknown', cur = { state: 'unknown' };
      var poseBase = null, lastSeat = null, lastSeatAt = 0, hintAt = 0;
      var poseGate = holdGate(thr(150, 420), thr(130, 330), thr(600, 1400));
      var motionGate = holdGate(thr(150, 420), thr(130, 330), thr(600, 1400));
      function countUp(now, src) {
        s.count++; s.lastAt = now;
        ctx.setCount(s.count);
        ctx.say(koCount(s.count) + '!' + (s.count % 5 === 0 ? ' 잘하셨어요!' : ''));
        ctx.sfx('pop'); ctx.flash('👍');
        ctx.setMsg('잘했어요! 이제 <b>앉아 주세요</b>');
        ctx.setState('🙋 서 있음');
        ctx.hit({ side: 'up', count: s.count, src: src });
      }
      return {
        unit: meta.unit,
        start: function () { ctx.setMsg(meta.startMsg); ctx.setState('🪑 준비'); },
        update: function (now, a, f) {
          if (f && f.valid && f.hasLower) {
            var r = f.seatRatio;
            var upTh = thr(0.22, 0.36), downTh = thr(0.14, 0.08);
            var hy = f.hMid ? f.hMid.y : f.hipY;
            lastSeat = r; lastSeatAt = now;
            if (r < downTh) {
              // 앉아 있을 때의 골반 높이 기준(방향 벡터 검증용)
              if (poseBase == null) poseBase = hy; else poseBase = poseBase * 0.9 + hy * 0.1;
              poseGate.step(now, false);
              if (seatState !== 'down') {
                seatState = 'down';
                ctx.setState('🪑 앉음'); ctx.setMsg('다시 <b>일어서세요!</b>');
              }
              return;
            }
            /* 목표 상태: 골반-무릎 비율 + 골반이 실제로 위로 올라갔는가(방향) + 유지(debounce) */
            var rose = poseBase != null && (poseBase - hy) >= thr(0.030, 0.085);
            var inZone = (r > upTh) && rose;
            if (poseGate.step(now, inZone)) {
              seatState = 'up';
              countUp(now, 'pose');
            }
            return;
          }
          if (f && f.valid && f.upperOnly) {
            if (now - hintAt > 2500) { hintAt = now; ctx.setMsg('상체만 보여요 — <b>전신</b>이 보이도록 카메라를 조금 뒤로 옮겨 주세요.'); }
            return;
          }
          if (!a || a.count < 6) return;
          if (estTop == null) estTop = a.topY; else estTop = estTop * 0.65 + a.topY * 0.35;
          if (estTop < refMin) refMin = estTop;
          if (estTop > refMax) refMax = estTop;
          var span = refMax - refMin;
          if (span < thr(0.06, 0.14)) return;
          upY = refMin + thr(0.20, 0.42) * span; downY = refMin + thr(0.55, 0.66) * span;
          if (motionGate.step(now, estTop < upY)) {
            cur.state = 'up'; seatState = 'up';
            countUp(now, 'motion');
          } else if (estTop > downY) {
            if (cur.state !== 'down') {
              cur.state = 'down'; seatState = 'down';
              ctx.setState('🪑 앉음'); ctx.setMsg('다시 <b>일어서세요!</b>');
            }
          }
        },
        overlayInfo: function () { return { upY: upY, downY: downY, estTop: estTop, spanOk: (refMax - refMin) >= thr(0.06, 0.14) }; },
        guideView: function (now) {
          var h = null;
          if (lastSeat != null && now - lastSeatAt < 1500) {
            h = clamp((lastSeat - 0.10) / 0.26, 0, 1);
          } else if (estTop != null && (refMax - refMin) >= thr(0.06, 0.14)) {
            h = clamp((downY - estTop) / Math.max(0.0001, downY - upY), 0, 1);
          }
          return { height: h, state: seatState };
        },
        debug: function () { return { count: s.count, state: seatState, seatRatio: lastSeat, poseBase: poseBase, estTop: estTop, refMin: refMin, refMax: refMax, gate: poseGate.armed ? 'armed' : 'lock' }; },
        result: function () {
          return {
            icon: '💪', title: '30초 동안 잘하셨어요!',
            scoreText: s.count + '회', score: s.count,
            msg: '카메라로 측정: 일어섰다 앉기를 ' + s.count + '번 하셨어요!'
          };
        },
        recordValue: function () { return { value: s.count, unit: meta.unit, score: s.count }; }
      };
    }

    /* ---------------- 제자리 걷기 · 육상 걷기 (A · 전신) ---------------- */
    if (mode === 'march') {
      var m = { count: 0, lastSide: '', lastAt: 0, dipped: true };
      var legBase = { L: null, R: null };
      var gateL = holdGate(thr(60, 200), thr(60, 180), thr(210, 520));
      var gateR = holdGate(thr(60, 200), thr(60, 180), thr(210, 520));
      var hintAtM = 0;
      function countStep(side, now, src) {
        m.count++; m.lastAt = now; m.lastSide = side; m.dipped = false;
        ctx.setCount(m.count);
        ctx.say(koCount(m.count) + '!' + (m.count % 5 === 0 ? ' 잘하셨어요!' : ''));
        ctx.sfx('pop');
        ctx.setState(side === 'L' ? '⬅️ 왼발' : '➡️ 오른발');
        ctx.setMsg('잘하고 있어요! <b>무릎을 높이</b> 계속 걸어 주세요!');
        ctx.hit({ side: side, count: m.count, src: src });
      }
      /* 무릎 들기: 무릎 각도(엄격) + 기준 높이에서 실제로 위로 들림(방향 벡터) + 허벅지가 골반 높이까지 */
      function legUp(f, side) {
        var k = side === 'L' ? f.L[25] : f.L[26];
        if (!k) return false;
        var knee = side === 'L' ? f.kneeL : f.kneeR;
        if (legBase[side] == null) { legBase[side] = k.y; return false; }
        var lift = legBase[side] - k.y;
        var up = knee < thr(148, 108) && lift >= thr(0.030, 0.075) && (f.hMid.y - k.y) >= thr(-0.06, 0.025);
        if (!up) legBase[side] = legBase[side] * 0.92 + k.y * 0.08;
        return up;
      }
      return {
        unit: meta.unit,
        start: function () { ctx.setMsg(meta.startMsg); },
        update: function (now, a, f) {
          if (f && f.valid && f.hasLower) {
            var ul = legUp(f, 'L');
            var ur = legUp(f, 'R');
            if (ul && ur) { gateL.step(now, false); gateR.step(now, false); return; } // 양발 동시 = 점프 → 세지 않음
            var hitL = gateL.step(now, ul);
            var hitR = gateR.step(now, ur);
            if (hitL && !ur) countStep('L', now, 'pose');
            else if (hitR && !ul) countStep('R', now, 'pose');
            return;
          }
          if (f && f.valid && f.upperOnly) {
            if (now - hintAtM > 2500) { hintAtM = now; ctx.setMsg('상체만 보여요 — <b>전신</b>이 보이도록 카메라를 조금 뒤로 옮겨 주세요.'); }
            return;
          }
          if (!a) return;
          var enter = Math.max(0.0025, a.floor * 2.5) * thr(1.0, 2.2);
          if (a.energy < enter * 0.4) { m.dipped = true; return; }
          var L = a.leftE, R = a.rightE;
          if (Math.max(L, R) < enter) return;
          var ratio = thr(1.25, 1.9);
          var sd = L > R * ratio ? 'L' : (R > L * ratio ? 'R' : '');
          if (!sd) return;
          var gap = now - m.lastAt;
          var minGap = thr(180, 440);
          if (sd !== m.lastSide) { if (gap > minGap) countStep(sd, now, 'motion'); }
          else if (m.dipped && gap > minGap * 1.6) countStep(sd, now, 'motion');
        },
        overlayInfo: function () { return { lastSide: m.lastSide }; },
        guideView: function () { return { lastSide: m.lastSide, lastAt: m.lastAt, count: m.count }; },
        debug: function () { return { count: m.count, lastSide: m.lastSide }; },
        result: function () {
          var dur = meta.duration || 30;
          var title = dur >= 120 ? '2분 제자리 걷기 완료!' : ((content && content.name ? content.name : '걷기') + ' 완료!');
          return {
            icon: '🚶', title: title,
            scoreText: m.count + meta.unit, score: m.count,
            msg: '카메라로 ' + meta.unit + ' ' + m.count + '개를 측정했어요!'
          };
        },
        recordValue: function () { return { value: m.count, unit: meta.unit, score: m.count }; }
      };
    }

    /* ---------------- 사이드스텝 (A · 전신) ---------------- */
    if (mode === 'side') {
      var sd0 = { count: 0, lastAt: 0, estX: null, centerX: null, lastSide: '', hist: [] };
      var sideSt = { phase: 'center', candAt: 0, backAt: 0 };
      function sideCount(side, now, src) {
        sd0.count++; sd0.lastAt = now; sd0.lastSide = side;
        ctx.setCount(sd0.count);
        var word = side === 'L' ? '왼쪽!' : '오른쪽!';
        ctx.say(word + ' ' + koCount(sd0.count) + '!');
        ctx.sfx('pop');
        ctx.setState(side === 'L' ? '⬅️ 왼쪽 스텝' : '➡️ 오른쪽 스텝');
        ctx.setMsg('좋아요! 가운데로 돌아왔다가 <b>반대쪽</b>으로 옮겨 보세요!');
        ctx.hit({ side: side, count: sd0.count, src: src });
      }
      function feedSide(x, now, energOk, src) {
        if (x == null) return;
        if (sd0.estX == null) { sd0.estX = x; sd0.centerX = x; return; }
        sd0.estX = sd0.estX * 0.65 + x * 0.35;
        sd0.hist.push({ t: now, x: sd0.estX });
        while (sd0.hist.length && now - sd0.hist[0].t > 700) sd0.hist.shift();
        var d = sd0.estX - sd0.centerX;
        var absd = Math.abs(d);
        var centerBand = thr(0.045, 0.028);
        var sideTh = thr(0.055, 0.115);
        if (absd <= centerBand) sd0.centerX = sd0.centerX * 0.98 + sd0.estX * 0.02;
        /* 방향 벡터 검증: 180ms 전보다 같은 방향으로 실제 이동했는가 */
        var prev = null;
        for (var i = sd0.hist.length - 1; i >= 0; i--) { if (now - sd0.hist[i].t >= 180) { prev = sd0.hist[i].x; break; } }
        var moved = prev != null ? (sd0.estX - prev) : d;
        /* 방향 벡터 검증: 몸이 옮겨 간 '방향'이 실제와 같은가 (반대 방향·제자리 떨림은 불인정) */
        var dirOk = (d < 0) ? (moved <= -sideTh * 0.15) : (moved >= sideTh * 0.15);
        if (sideSt.phase === 'center') {
          if (energOk && absd >= sideTh && dirOk && now - sd0.lastAt >= thr(280, 720)) {
            if (!sideSt.candAt) sideSt.candAt = now;
            if (now - sideSt.candAt >= thr(120, 340)) {
              sideCount(d < 0 ? 'L' : 'R', now, src);
              sideSt.phase = 'side'; sideSt.candAt = 0; sideSt.backAt = 0;
              sd0.hist.length = 0;
            }
          } else sideSt.candAt = 0;
        } else {
          /* 성공 후에는 가운데로 돌아와 minCenter 이상 있어야 다시 셀 수 있다 */
          if (!energOk || absd <= centerBand) {
            if (!sideSt.backAt) sideSt.backAt = now;
            if (now - sideSt.backAt >= thr(120, 340)) { sideSt.phase = 'center'; sideSt.backAt = 0; }
          } else sideSt.backAt = 0;
        }
      }
      return {
        unit: meta.unit,
        start: function () { ctx.setMsg(meta.startMsg); },
        update: function (now, a, f) {
          if (f && f.valid) {
            feedSide(f.bodyX, now, f.hasLower || f.upperOnly, 'pose');
            return;
          }
          if (!a) return;
          var enter = Math.max(0.0025, a.floor * 2.5) * thr(1.0, 2.2);
          if (a.energy > enter) feedSide(a.cx, now, true, 'motion');
        },
        overlayInfo: function () { return { baseX: sd0.centerX, estX: sd0.estX }; },
        guideView: function () { return { baseX: sd0.centerX, estX: sd0.estX, lastSide: sd0.lastSide, phase: sideSt.phase }; },
        debug: function () { return { count: sd0.count, centerX: sd0.centerX, estX: sd0.estX, phase: sideSt.phase }; },
        result: function () {
          return {
            icon: '↔️', title: '사이드스텝 완료!',
            scoreText: sd0.count + '스텝', score: sd0.count,
            msg: '카메라로 좌우 스텝 ' + sd0.count + '회를 측정했어요!'
          };
        },
        recordValue: function () { return { value: sd0.count, unit: meta.unit, score: sd0.count }; }
      };
    }

    /* ---------------- 멀리뛰기 (점프 · A · 전신) ---------------- */
    if (mode === 'jump') {
      var jp = { count: 0, attempts: meta.attempts || 3, lastAt: 0, air: false, baseY: null, estY: null, minY: 1, bestCm: 0, airStart: 0, hist: [], hintAt: 0 };
      function finishJump() {
        ctx.done({
          icon: '🦘', title: '멀리뛰기 ' + jp.attempts + '회 완료!',
          scoreText: '최고 도약 높이 참고 ' + jp.bestCm + 'cm', score: null,
          msg: '카메라로 점프 ' + jp.count + '회를 측정했어요! (도약 높이는 화면 기준 참고값)'
        }, { value: jp.count, unit: '회', score: jp.bestCm });
      }
      function feedJumpY(y, now, src) {
        if (y == null) return;
        if (jp.baseY == null) { jp.baseY = y; jp.estY = y; jp.hist.push({ t: now, y: y }); return; }
        jp.estY = jp.estY * 0.55 + y * 0.45;
        jp.hist.push({ t: now, y: jp.estY });
        while (jp.hist.length && now - jp.hist[0].t > 800) jp.hist.shift();
        var takeTh = thr(0.045, 0.10);
        var landTh = thr(0.018, 0.008);
        if (!jp.air) {
          jp.baseY = jp.baseY * 0.97 + jp.estY * 0.03;
          if (jp.estY < jp.baseY - takeTh && now - jp.lastAt >= thr(420, 1000)) {
            /* 방향 벡터 검증: 150ms 전보다 실제로 위로(작은 y) 움직였는가 */
            var prevY = null;
            for (var i = jp.hist.length - 1; i >= 0; i--) { if (now - jp.hist[i].t >= 150) { prevY = jp.hist[i].y; break; } }
            var upMove = prevY == null || (prevY - jp.estY) >= takeTh * 0.35;
            if (upMove) {
              jp.air = true; jp.minY = jp.estY; jp.airStart = now;
              ctx.setMsg('🦘 좋아요! 착지하면 기록됩니다!');
              ctx.say('점프!'); ctx.sfx('whistle');
            }
          }
        } else {
          if (jp.estY < jp.minY) jp.minY = jp.estY;
          var airMs = now - jp.airStart;
          if (jp.estY >= jp.baseY - landTh && airMs >= thr(90, 220)) {
            jp.air = false;
            if (airMs <= 1800) {
              jp.count++; jp.lastAt = now;
              var hgt = Math.max(0, jp.baseY - jp.minY);
              var cm = Math.round(hgt * 280);
              if (cm > jp.bestCm) jp.bestCm = cm;
              ctx.setCount(jp.count);
              ctx.say(koCount(jp.count) + '!');
              ctx.sfx('pop');
              ctx.setState('🦘 ' + jp.count + ' / ' + jp.attempts + '회');
              ctx.hit({ cm: cm, count: jp.count, src: src });
              if (jp.count >= jp.attempts) finishJump();
              else ctx.setMsg('좋아요! <b>' + jp.count + ' / ' + jp.attempts + '회</b> — 다시 점프하세요!');
            } else {
              ctx.setMsg('점프가 아주 길었어요. 다시 <b>제자리 점프</b>해 주세요!');
            }
          } else if (airMs > 1800) {
            jp.air = false; jp.baseY = jp.estY;
          }
        }
      }
      return {
        unit: meta.unit,
        start: function () { ctx.setMsg(meta.startMsg); ctx.setState('🦘 0 / ' + jp.attempts + '회'); },
        update: function (now, a, f) {
          if (f && f.valid && f.hasLower) { feedJumpY(f.hipY, now, 'pose'); return; }
          if (f && f.valid && f.upperOnly) {
            if (now - jp.hintAt > 2500) { jp.hintAt = now; ctx.setMsg('상체만 보여요 — <b>전신</b>이 보이도록 카메라를 조금 뒤로 옮겨 주세요.'); }
            return;
          }
          if (!a) return;
          var enter = Math.max(0.0025, a.floor * 2.5) * thr(1.0, 2.2);
          if (a.energy > enter * 0.5) feedJumpY(a.cy, now, 'motion');
        },
        overlayInfo: function () { return { baseY: jp.baseY, estY: jp.estY }; },
        guideView: function () {
          var live = (jp.baseY != null && jp.estY != null) ? Math.max(0, Math.round((jp.baseY - jp.estY) * 280)) : null;
          return { air: jp.air, baseY: jp.baseY, estY: jp.estY, bestCm: jp.bestCm, count: jp.count, attempts: jp.attempts, liveCm: live };
        },
        getClock: function () { return { text: jp.count + ' / ' + jp.attempts + '회', gauge: jp.count / jp.attempts }; },
        debug: function () { return { count: jp.count, air: jp.air, bestCm: jp.bestCm, baseY: jp.baseY, estY: jp.estY }; },
        result: function () {
          return {
            icon: '🦘', title: '멀리뛰기 완료!',
            scoreText: jp.count + '회 · 최고 도약 높이 참고 ' + jp.bestCm + 'cm', score: null,
            msg: '카메라로 점프 ' + jp.count + '회를 측정했어요! (도약 높이는 화면 기준 참고값)'
          };
        },
        recordValue: function () { return { value: jp.count, unit: '회', score: jp.bestCm }; }
      };
    }

    /* ---------------- 체조 (8동작 자세 인식 · A · 상반신 좌식 지원) ---------------- */
    if (mode === 'stretch') {
      var st = { idx: 0, startedAt: null, ok: 0, poseOk: false, quietMs: 0, burstE: 0, lowerBurst: 0, upperBurst: 0, lastTick: 0, condSince: null, torsoRef: 0, upperSkipMsg: false };
      function pose() { return STRETCH_POSES[st.idx]; }
      function showPose() { ctx.setState('동작 ' + (st.idx + 1) + ' / ' + STRETCH_POSES.length); }
      function beginPose(i, now) {
        st.idx = i; st.startedAt = now; st.poseOk = false; st.quietMs = 0; st.burstE = 0; st.lowerBurst = 0; st.upperBurst = 0; st.condSince = null;
        if (i >= STRETCH_POSES.length) { finishStretch(); return; }
        var p = pose();
        showPose();
        ctx.say(p.name + '. ' + p.desc);
      }
      function poseSuccess(now) {
        if (st.poseOk) return;
        st.poseOk = true; st.ok++;
        ctx.setCount(st.ok);
        ctx.say('좋아요! ' + pose().name + ' 성공!');
        ctx.sfx('good');
        ctx.setMsg('✅ <b>성공!</b> 잠시 유지하다 다음 동작으로 넘어갑니다.');
        ctx.hit({ ok: st.ok });
      }
      function finishStretch() {
        ctx.done({
          icon: '🧘', title: '체조를 모두 마쳤어요!',
          scoreText: '성공 ' + st.ok + ' / ' + STRETCH_POSES.length + ' 동작', score: null,
          msg: '카메라로 자세를 확인해 ' + st.ok + '개 동작을 성공했어요!'
        }, { value: st.ok, unit: '동작', score: st.ok });
      }
      /* 자세 엔진: 정확도(%)에 따라 각도·거리·기울기 기준이 엄격해진다 */
      function poseCond(p, f) {
        switch (p.key) {
          case 'armsUp': return f.wristUpL >= thr(0.025, 0.11) && f.wristUpR >= thr(0.025, 0.11);
          case 'armsSide': return f.outL >= thr(0.04, 0.12) && f.outR >= thr(0.04, 0.12) && f.sideBandL && f.sideBandR;
          case 'headTurn': return f.headTurn >= thr(0.12, 0.30);
          case 'shoulderRoll': return f.shoulderTilt >= thr(0.10, 0.30);
          case 'bend': return (st.torsoRef > 0 && f.torso <= st.torsoRef * thr(0.86, 0.58)) || (st.torsoRef > 0 && f.noseY >= f.sMid.y + st.torsoRef * thr(0.55, 0.80));
          case 'legRaise': return f.hasLower && ((f.kneeL < thr(148, 108) && (f.hMid.y - f.kL.y) >= thr(-0.05, 0.03)) || (f.kneeR < thr(148, 108) && (f.hMid.y - f.kR.y) >= thr(-0.05, 0.03)));
          case 'breathe': return st.quietMs >= thr(1500, 3200);
        }
        return false;
      }
      function motionCond(p, a) {
        if (p.key === 'breathe') return st.quietMs >= thr(1500, 3200);
        if (!a) return false;
        function need(base, k) { return Math.max(base, a.floor * (k || 3)) * thr(0.7, 2.2); }
        if (p.key === 'armsUp' || p.key === 'armsSide') return st.upperBurst > need(0.006, 3);
        if (p.key === 'legRaise' || p.key === 'ankleRoll') return st.lowerBurst > need(0.005, 2.5);
        if (p.key === 'bend') return st.burstE > need(0.007, 3.5);
        if (p.key === 'headTurn' || p.key === 'shoulderRoll') return st.upperBurst > need(0.005, 2.5);
        return st.burstE > need(0.006, 3);
      }
      return {
        unit: meta.unit,
        start: function (now) { st.startedAt = now; st.idx = -1; st.nextAt = now + 500; },
        skip: function (now) { if (st.idx >= 0) beginPose(st.idx + 1, now); },
        resize: function () {},
        update: function (now, a, f) {
          if (st.startedAt == null) return;
          if (st.idx < 0) { if (now >= st.nextAt) beginPose(0, now); return; }
          var p = pose();
          if (!p) return;
          var dt = st.lastTick ? Math.min(200, now - st.lastTick) : 16;
          st.lastTick = now;
          if (a) {
            st.burstE = Math.max(st.burstE, a.energy);
            if (a.energy > Math.max(0.003, a.floor * 2.5)) {
              st.upperBurst = Math.max(st.upperBurst, a.upperE);
              st.lowerBurst = Math.max(st.lowerBurst, a.lowerE);
            }
            if (a.energy < Math.max(0.003, a.floor * 2.2)) st.quietMs += dt; else st.quietMs = 0;
          }
          var poseEng = !!(f && f.valid);
          if (poseEng && f.torso) st.torsoRef = Math.max(f.torso, (st.torsoRef || 0) * 0.999);
          /* 좌식(상반신) 환경 보강: 하체가 안 보이면 하체 동작은 건너뛰고 팔 동작으로 이어 간다 */
          if (poseEng && f.upperOnly && (p.key === 'legRaise' || p.key === 'ankleRoll')) {
            if (!st.upperSkipMsg) { st.upperSkipMsg = true; ctx.setMsg('상반신만 보여 하체 동작은 건너뛰고 <b>팔 동작</b>으로 이어 갑니다.'); }
            beginPose(st.idx + 1, now);
            return;
          }
          var el = (now - st.startedAt) / 1000;
          var sec = p.sec || 12;
          ctx.setTimeText(Math.max(0, Math.ceil(sec - el)) + '초');
          ctx.setGauge(clamp(1 - el / sec, 0, 1));
          if (!st.poseOk) {
            var okCond;
            if (poseEng) okCond = poseCond(p, f) || (p.key === 'ankleRoll' && motionCond(p, a));
            else okCond = motionCond(p, a);
            var holdMs = thr(280, 800);
            if (okCond) {
              if (!st.condSince) st.condSince = now;
              if (now - st.condSince >= holdMs) poseSuccess(now);
            } else st.condSince = null;
          }
          if (el >= sec) beginPose(st.idx + 1, now);
        },
        getClock: function () { return null; }, // update()에서 직접 표시
        guideView: function (now) {
          var p = (st.idx >= 0 && st.idx < STRETCH_POSES.length) ? STRETCH_POSES[st.idx] : null;
          var el = (st.idx >= 0 && st.startedAt) ? (now - st.startedAt) / 1000 : 0;
          var sec = p ? (p.sec || 12) : 12;
          return {
            idx: st.idx, key: p ? p.key : null, emoji: p ? p.emoji : '', name: p ? p.name : '', desc: p ? p.desc : '',
            elapsed: el, secLeft: p ? Math.max(0, sec - el) : null,
            progress: p ? clamp(1 - el / sec, 0, 1) : 0,
            poseOk: st.poseOk, ok: st.ok, total: STRETCH_POSES.length
          };
        },
        debug: function () { return { idx: st.idx, ok: st.ok, poseOk: st.poseOk, burstE: st.burstE, condSince: st.condSince }; },
        overlayInfo: function () { return {}; },
        result: function () {
          return { icon: '🧘', title: '체조 완료!', scoreText: '성공 ' + st.ok + ' / ' + STRETCH_POSES.length + ' 동작', score: null, msg: '' };
        },
        recordValue: function () { return { value: st.ok, unit: '동작', score: st.ok }; }
      };
    }

    /* ---------------- 9988 타타타 음악체조 (구령 따라 하기 · A · 상반신 좌식 특화) ---------------- */
    if (mode === 'rhythm') {
      var rh = { ok: 0, idx: -1, cmdStart: 0, windowMs: 2800, hit: false, combo: 0, condSince: null, latched: false, firstEval: true, initialTrue: false, apartSeen: false, torsoRef: 0, burstE: 0, upperBurst: 0, centerBurst: 0 };
      function nextCmd(now) {
        var prevIdx = rh.idx;
        var i = Math.floor(Math.random() * RHYTHM_COMMANDS.length);
        if (i === prevIdx) i = (i + 1) % RHYTHM_COMMANDS.length;
        rh.idx = i; rh.cmdStart = now; rh.hit = false;
        rh.condSince = null; rh.latched = false; rh.firstEval = true; rh.initialTrue = false; rh.apartSeen = false;
        rh.burstE = 0; rh.upperBurst = 0; rh.centerBurst = 0;
        var c = RHYTHM_COMMANDS[i];
        ctx.say(c.say);
      }
      function hitCmd(now) {
        if (rh.hit) return;
        rh.hit = true; rh.ok++; rh.combo = (rh.combo || 0) + 1;
        ctx.setCount(rh.ok);
        ctx.say('좋아요! ' + koCount(rh.ok) + '!');
        ctx.sfx('good');
        ctx.setMsg('✅ <b>성공!</b> 다음 동작을 준비하세요.');
        ctx.hit({ combo: rh.combo, ok: rh.ok });
      }
      function cond(rhythmCmd, a, f) {
        if (f && f.valid) {
          if (rhythmCmd.key === 'armsUp') return f.wristUpL >= thr(0.025, 0.11) && f.wristUpR >= thr(0.025, 0.11);
          if (rhythmCmd.key === 'clap') return rh.apartSeen && f.bothWrists && f.wristDistN != null && f.wristDistN <= thr(0.36, 0.20) && f.clapBand;
          if (rhythmCmd.key === 'bend') return rh.torsoRef > 0 && ((f.torso <= rh.torsoRef * thr(0.86, 0.58)) || (f.noseY >= f.sMid.y + rh.torsoRef * thr(0.55, 0.80)));
          if (rhythmCmd.key === 'rhythm') return rh.burstE > Math.max(0.004, (a ? a.floor : 0.002) * 2.2) * thr(0.7, 2.2);
        }
        function need(base, k) { return Math.max(base, (a ? a.floor : 0.002) * (k || 3)) * thr(0.7, 2.2); }
        if (rhythmCmd.key === 'armsUp') return rh.upperBurst > need(0.006, 3);
        if (rhythmCmd.key === 'clap') return rh.apartSeen && rh.centerBurst > need(0.003, 2);
        if (rhythmCmd.key === 'bend') return rh.burstE > need(0.007, 3.5);
        return rh.burstE > need(0.004, 2.2);
      }
      return {
        unit: meta.unit,
        start: function (now) { rh.cmdStart = now + 700; ctx.setMsg('화면에 나오는 <b>동작</b>을 따라 해 보세요!'); },
        update: function (now, a, f) {
          if (rh.idx < 0) { if (now >= rh.cmdStart) nextCmd(now); return; }
          if (a) {
            rh.burstE = Math.max(rh.burstE, a.energy);
            rh.upperBurst = Math.max(rh.upperBurst, a.upperE);
            rh.centerBurst = Math.max(rh.centerBurst, a.centerUpperE);
          }
          if (f && f.valid) {
            if (f.torso) rh.torsoRef = Math.max(f.torso, (rh.torsoRef || 0) * 0.999);
            /* 손뼉: 손을 먼저 넓게 벌렸다가(apart) 가까워져야 인정 — 방향/전이 검증 */
            if (f.bothWrists && f.wristDistN != null && f.wristDistN >= thr(0.36, 0.46)) rh.apartSeen = true;
          }
          var c = RHYTHM_COMMANDS[rh.idx];
          if (!rh.hit && now - rh.cmdStart > 350) {
            var isTrue = cond(c, a, f);
            /* 히스테리시스: 명령이 뜬 순간 이미 그 자세였으면 내렸다가 다시 해야 인정 */
            if (rh.firstEval) {
              rh.firstEval = false;
              rh.initialTrue = isTrue;
              if (isTrue) { rh.condSince = null; return; }
            }
            if (rh.initialTrue) { if (!isTrue) rh.initialTrue = false; return; }
            if (isTrue) {
              if (!rh.latched) { rh.latched = true; rh.condSince = now; }
              if (now - rh.condSince >= thr(120, 360)) hitCmd(now);
            } else { rh.latched = false; rh.condSince = null; }
          }
          if (now - rh.cmdStart > rh.windowMs) {
            if (!rh.hit) rh.combo = 0;
            nextCmd(now);
          }
        },
        guideView: function (now) {
          var c = (rh.idx >= 0) ? RHYTHM_COMMANDS[rh.idx] : null;
          return {
            idx: rh.idx, key: c ? c.key : null, emoji: c ? c.emoji : '', label: c ? c.label : '',
            cmdStart: rh.cmdStart, windowMs: rh.windowMs, hit: rh.hit, ok: rh.ok, combo: rh.combo || 0
          };
        },
        debug: function () { return { ok: rh.ok, idx: rh.idx, hit: rh.hit, combo: rh.combo || 0, latched: rh.latched, initialTrue: rh.initialTrue }; },
        overlayInfo: function () { return {}; },
        result: function () {
          return {
            icon: '🎵', title: '9988 타타타 음악체조 완료!',
            scoreText: rh.ok + '회 성공', score: rh.ok,
            msg: '카메라로 음악체조 동작을 ' + rh.ok + '번 성공했어요!'
          };
        },
        recordValue: function () { return { value: rh.ok, unit: '회', score: rh.ok }; }
      };
    }

    return null;
  }

  /* ============================================================
     6. 카메라 화면 그리기 (골격 · 모션 가이드 오버레이)
     ============================================================ */
  var POSE_CONN = [[0, 1], [1, 2], [2, 3], [3, 7], [0, 4], [4, 5], [5, 6], [6, 8], [9, 10],
    [11, 12], [11, 13], [13, 15], [15, 17], [15, 19], [17, 19],
    [12, 14], [14, 16], [16, 18], [16, 20], [18, 20],
    [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [27, 29], [29, 31], [27, 31],
    [24, 26], [26, 28], [28, 30], [30, 32], [28, 32]];

  function videoCoverMap(vw, vh, w, h) {
    if (!vw || !vh) { vw = 640; vh = 480; }
    var scale = Math.max(w / vw, h / vh);
    var dw = vw * scale, dh = vh * scale;
    return { ox: (w - dw) / 2, oy: (h - dh) / 2, dw: dw, dh: dh };
  }
  function mapPt(m, nx, ny) {
    // 영상 정규화 좌표(원본) → 미러 표시 + object-fit:cover 화면 좌표
    return { x: m.ox + (1 - nx) * m.dw, y: m.oy + ny * m.dh };
  }

  /* v4.0: 굵고 선명한 사람 실루엣 + 상반신(얼굴·목·어깨·팔꿈치·손목·손바닥/손등) 집중 트래킹 */
  var UPPER_BONE = (function () {
    var s = {};
    // 얼굴(0~10) + 목·어깨(9~12) + 양팔·손(11~22) 관절끼리 잇는 뼈 = 상반신 강조 대상
    POSE_CONN.forEach(function (c) { if (c[0] <= 22 && c[1] <= 22) s[c[0] + '-' + c[1]] = 1; });
    // 손가락(손바닥/손등) 뼈 보강: 손목-엄지-검지-새끼
    [[15, 21], [21, 17], [15, 17], [15, 19], [19, 17], [15, 19], [16, 22], [22, 18], [16, 18], [16, 20], [20, 18], [16, 20]].forEach(function (c) { s[c[0] + '-' + c[1]] = 1; });
    return s;
  })();
  var UPPER_JOINT = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1, 11: 1, 12: 1, 13: 1, 16: 1, 14: 1, 15: 1, 17: 1, 18: 1, 19: 1, 20: 1, 21: 1, 22: 1 };
  var BIG_JOINT = { 11: 1, 12: 1, 13: 1, 14: 1, 15: 1, 16: 1 };
  var FACE_JOINT = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1 };
  var HAND_JOINT = { 17: 1, 18: 1, 19: 1, 20: 1, 21: 1, 22: 1 };

  function drawSkeleton(c2, L, m) {
    c2.lineCap = 'round'; c2.lineJoin = 'round';
    function ok(p) { return p && (p.visibility == null || p.visibility > 0.3); }

    /* 1) 전신 실루엣 — 부드럽게 (흰/하늘색 반투명) */
    for (var pass = 0; pass < 2; pass++) {
      c2.strokeStyle = pass === 0 ? 'rgba(255,255,255,0.30)' : 'rgba(34,211,238,0.62)';
      c2.lineWidth = pass === 0 ? 15 : 7.5;
      c2.beginPath();
      for (var i = 0; i < POSE_CONN.length; i++) {
        var ia = POSE_CONN[i][0], ib = POSE_CONN[i][1];
        var a = L[ia], b = L[ib];
        if (!ok(a) || !ok(b)) continue;
        var p1 = mapPt(m, a.x, a.y), p2 = mapPt(m, b.x, b.y);
        c2.moveTo(p1.x, p1.y); c2.lineTo(p2.x, p2.y);
      }
      c2.stroke();
    }

    /* 2) 상반신 집중 — 더 굵고 밝은 시안/네온 라인 + 코어 하이라이트 */
    var upperPairs = POSE_CONN.concat([[15, 21], [21, 17], [16, 22], [22, 18]]);
    var layers = [
      { w: 20, c: 'rgba(34,211,238,0.32)' },
      { w: 11, c: '#22d3ee' },
      { w: 4, c: '#e0ffff' }
    ];
    for (var li = 0; li < layers.length; li++) {
      c2.strokeStyle = layers[li].c;
      c2.lineWidth = layers[li].w;
      c2.beginPath();
      for (var k = 0; k < upperPairs.length; k++) {
        var ua = upperPairs[k][0], ub = upperPairs[k][1];
        if (!UPPER_BONE[ua + '-' + ub]) continue;
        var qa = L[ua], qb = L[ub];
        if (!ok(qa) || !ok(qb)) continue;
        var s1 = mapPt(m, qa.x, qa.y), s2 = mapPt(m, qb.x, qb.y);
        c2.moveTo(s1.x, s1.y); c2.lineTo(s2.x, s2.y);
      }
      c2.stroke();
    }

    /* 3) 전신 관절 점(하체) — 작고 부드러운 호박색 */
    var lowerKeys = [23, 24, 25, 26, 27, 28, 29, 30, 31, 32];
    for (var lk = 0; lk < lowerKeys.length; lk++) {
      var lp = L[lowerKeys[lk]]; if (!ok(lp)) continue;
      var lpt = mapPt(m, lp.x, lp.y);
      c2.beginPath(); c2.arc(lpt.x, lpt.y, 6.5, 0, Math.PI * 2);
      c2.fillStyle = 'rgba(250,204,21,0.72)'; c2.fill();
      c2.lineWidth = 2; c2.strokeStyle = 'rgba(15,23,42,0.55)'; c2.stroke();
    }

    /* 4) 상반신 관절 점 — 큰 네온 시안 점 + 흰 테두리 (손바닥/손등 포함) */
    for (var j = 0; j <= 22; j++) {
      var q = L[j]; if (!ok(q)) continue;
      var pp = mapPt(m, q.x, q.y);
      var r = BIG_JOINT[j] ? 15 : (HAND_JOINT[j] ? 11 : (FACE_JOINT[j] ? 10 : 9));
      // 글로우
      c2.beginPath(); c2.arc(pp.x, pp.y, r + 6, 0, Math.PI * 2);
      c2.fillStyle = 'rgba(34,211,238,0.25)'; c2.fill();
      // 본체
      c2.beginPath(); c2.arc(pp.x, pp.y, r, 0, Math.PI * 2);
      c2.fillStyle = BIG_JOINT[j] ? '#67e8f9' : '#22d3ee'; c2.fill();
      c2.lineWidth = 3.5; c2.strokeStyle = '#ffffff'; c2.stroke();
      c2.lineWidth = 1.5; c2.strokeStyle = 'rgba(8,47,73,0.9)'; c2.stroke();
    }
  }

  function drawLabel(c2, text, x, y, size, align, color) {
    c2.font = 'bold ' + Math.round(size) + 'px sans-serif';
    c2.textAlign = align || 'left';
    c2.lineWidth = 5; c2.strokeStyle = 'rgba(15,23,42,0.9)'; c2.strokeText(text, x, y);
    c2.fillStyle = color || '#ffffff'; c2.fillText(text, x, y);
  }

  function drawMotionGuide(c2, a, m, w, h, mode, info) {
    // 모션 중심 점 + 십자선
    if (a && a.count > 0) {
      var cp = mapPt(m, 1 - a.cx, a.cy);
      c2.beginPath(); c2.arc(cp.x, cp.y, 14, 0, Math.PI * 2);
      c2.fillStyle = 'rgba(34,211,238,0.9)'; c2.fill();
      c2.lineWidth = 3; c2.strokeStyle = '#fff'; c2.stroke();
    }
    // 머리 끝(topY) 표시
    if (a && a.count > 6 && a.topY > 0) {
      var tp = mapPt(m, 0.5, a.topY);
      c2.strokeStyle = '#fde047'; c2.lineWidth = 4; c2.setLineDash([12, 8]);
      c2.beginPath(); c2.moveTo(w * 0.28, tp.y); c2.lineTo(w * 0.72, tp.y); c2.stroke();
      c2.setLineDash([]);
    }
    // 모드별 가이드 영역
    if (mode === 'sitstand' && info && info.spanOk) {
      var up = mapPt(m, 0.5, info.upY).y, dn = mapPt(m, 0.5, info.downY).y;
      c2.lineWidth = 3; c2.setLineDash([10, 8]);
      c2.strokeStyle = 'rgba(74,222,128,0.9)';
      c2.beginPath(); c2.moveTo(w * 0.06, up); c2.lineTo(w * 0.94, up); c2.stroke();
      c2.strokeStyle = 'rgba(251,146,60,0.9)';
      c2.beginPath(); c2.moveTo(w * 0.06, dn); c2.lineTo(w * 0.94, dn); c2.stroke();
      c2.setLineDash([]);
      drawLabel(c2, '일어나면 이 높이 이상', w * 0.07, up - 6, h * 0.028, 'left', '#bbf7d0');
      drawLabel(c2, '앉으면 이 높이', w * 0.07, dn + h * 0.03, h * 0.028, 'left', '#fed7aa');
    } else if (mode === 'march' && a) {
      // 좌/우 발 영역 박스
      var enter = Math.max(0.0025, a.floor * 2.5);
      var boxL = { x: w * 0.08, y: h * 0.58, w: w * 0.34, h: h * 0.34 };
      var boxR = { x: w * 0.58, y: h * 0.58, w: w * 0.34, h: h * 0.34 };
      c2.lineWidth = 4;
      c2.strokeStyle = (a.leftE > enter ? 'rgba(34,211,238,0.95)' : 'rgba(255,255,255,0.35)');
      c2.strokeRect(boxL.x, boxL.y, boxL.w, boxL.h);
      c2.strokeStyle = (a.rightE > enter ? 'rgba(250,204,21,0.95)' : 'rgba(255,255,255,0.35)');
      c2.strokeRect(boxR.x, boxR.y, boxR.w, boxR.h);
      drawLabel(c2, '왼발', boxL.x + boxL.w / 2, boxL.y + boxL.h - 10, h * 0.04, 'center', a.leftE > enter ? '#22d3ee' : 'rgba(255,255,255,0.8)');
      drawLabel(c2, '오른발', boxR.x + boxR.w / 2, boxR.y + boxR.h - 10, h * 0.04, 'center', a.rightE > enter ? '#facc15' : 'rgba(255,255,255,0.8)');
    } else if (mode === 'side' && info && info.baseX != null) {
      var bx = mapPt(m, 1 - info.baseX, 0.5).x;
      c2.lineWidth = 4; c2.strokeStyle = 'rgba(255,255,255,0.7)'; c2.setLineDash([10, 8]);
      c2.beginPath(); c2.moveTo(bx, h * 0.15); c2.lineTo(bx, h * 0.9); c2.stroke(); c2.setLineDash([]);
      var ex = info.estX != null ? mapPt(m, 1 - info.estX, 0.5).x : bx;
      c2.beginPath(); c2.arc(ex, h * 0.5, 18, 0, Math.PI * 2); c2.fillStyle = '#facc15'; c2.fill();
      c2.lineWidth = 4; c2.strokeStyle = '#0f172a'; c2.stroke();
      drawLabel(c2, '⬅ 왼쪽', w * 0.1, h * 0.5, h * 0.06, 'center');
      drawLabel(c2, '오른쪽 ➡', w * 0.9, h * 0.5, h * 0.06, 'center');
    } else if (mode === 'jump' && info && info.baseY != null) {
      var by = mapPt(m, 0.5, info.baseY).y;
      c2.lineWidth = 4; c2.strokeStyle = 'rgba(255,255,255,0.7)'; c2.setLineDash([10, 8]);
      c2.beginPath(); c2.moveTo(w * 0.1, by); c2.lineTo(w * 0.9, by); c2.stroke(); c2.setLineDash([]);
      if (info.estY != null) {
        var ey = mapPt(m, 0.5, info.estY).y;
        c2.beginPath(); c2.arc(w * 0.5, ey, 18, 0, Math.PI * 2); c2.fillStyle = '#facc15'; c2.fill();
        c2.lineWidth = 4; c2.strokeStyle = '#0f172a'; c2.stroke();
      }
    } else if (mode === 'stretch' || mode === 'rhythm' || mode === 'activity') {
      // 상체 좌/우 · 중앙 영역 표시(모션 감지 중)
      if (a) {
        var e2 = Math.max(0.003, a.floor * 2.5);
        c2.lineWidth = 4;
        c2.strokeStyle = (a.quad.UL > e2 * 0.5 ? 'rgba(34,211,238,0.9)' : 'rgba(255,255,255,0.25)');
        c2.strokeRect(w * 0.08, h * 0.1, w * 0.34, h * 0.36);
        c2.strokeStyle = (a.quad.UR > e2 * 0.5 ? 'rgba(250,204,21,0.9)' : 'rgba(255,255,255,0.25)');
        c2.strokeRect(w * 0.58, h * 0.1, w * 0.34, h * 0.36);
        c2.strokeStyle = (a.centerUpperE > e2 * 0.5 ? 'rgba(74,222,128,0.95)' : 'rgba(255,255,255,0.25)');
        c2.strokeRect(w * 0.34, h * 0.12, w * 0.32, h * 0.46);
      }
    }
  }

  /* ============================================================
     7. 측정 화면 시작 (CameraPose.start)
     ============================================================ */
  function start(content, body, ui, s, opts) {
    opts = opts || {};
    var id = content && content.id;
    var meta = META[id];
    if (!meta) return false;
    var grade = meta.grade;

    /* ---------- UI ---------- */
    var wrap = el('div', 'cam-wrap cam-grade-' + grade.toLowerCase());
    wrap.innerHTML = [
      '<div class="cam-hint">' + meta.hint + '<span class="cam-grade-tag ' + grade.toLowerCase() + '">🎮 카메라 AR 게임</span></div>',
      '<div class="cam-display-bar">',
      '  <button type="button" id="camHdmiBtn" class="cam-disp-btn" data-dg="hdmi" title="TV에 HDMI 케이블로 크게 보기">📺 HDMI 연결 안내</button>',
      '  <button type="button" id="camWirelessBtn" class="cam-disp-btn" data-dg="wireless" title="TV로 무선 화면 미러링">📡 무선 미러링</button>',
      '  <button type="button" id="camQrBtn" class="cam-disp-btn qr" data-dg="qr" title="스마트폰을 보조 모니터로 보기">📱 폰으로 보기(QR)</button>',
      '</div>',
      '<div class="cam-stage" id="camStage">',
      '  <video id="camVideo" class="cam-video" autoplay playsinline muted></video>',
      '  <canvas id="camCanvas" class="cam-overlay"></canvas>',
      '  <div id="camBanner" class="cam-banner">',
      '    <span class="cam-banner-ico">' + (meta.icon || '🎮') + '</span>',
      '    <span class="cam-banner-txt"><b>' + esc(content.name) + '</b><em>' + (meta.instruction || '') + '</em></span>',
      '  </div>',
      '  <div id="camAccBadge" class="cam-acc-badge">🎯 판정 기준: ' + accuracyPct() + '%</div>',
      '  <div id="camTvHint" class="cam-tv-hint hidden">📺 집의 TV에 HDMI나 무선 미러링으로 연결하면 더 크게 보실 수 있어요 <label class="cam-tv-skip"><input type="checkbox" id="camTvHintSkip" /> 오늘 다시 듣지 않기</label><button type="button" id="camTvHintClose" class="cam-tv-x" aria-label="닫기">✕</button></div>',
      '  <div id="camGuide" class="cg-layer"></div>',
      '  <div class="cam-top">',
      '    <div class="cam-countbox"><span id="camCount" class="cam-count">0</span><span id="camUnit" class="cam-unit">' + esc(meta.unit) + '</span></div>',
      '    <div class="cam-rightbox">',
      '      <div id="camEngineBadge" class="cam-engine-badge">📷 카메라 준비 중...</div>',
      '      <div class="cam-timebox"><span id="camTime" class="cam-time">' + (meta.duration ? fmtTime(meta.duration) : '') + '</span><div class="cam-gauge"><i id="camGauge"></i></div></div>',
      '      <div id="camStateBadge" class="cam-state-badge"></div>',
      '    </div>',
      '  </div>',
      '  <div id="camPoseCard" class="cam-pose-card hidden"></div>',
      '  <div id="camCountdown" class="cam-countdown hidden"></div>',
      '  <div id="camMsg" class="cam-msg">' + (meta.idle || '준비되면 [시작하기]를 눌러 주세요.') + '</div>',
      '  <div id="camQuad" class="cam-quad hidden">',
      '    <div class="cq"><i id="cqUL"></i><span>좌상</span></div><div class="cq"><i id="cqUR"></i><span>우상</span></div>',
      '    <div class="cq"><i id="cqLL"></i><span>좌하</span></div><div class="cq"><i id="cqLR"></i><span>우하</span></div>',
      '  </div>',
      '</div>',
      '<div class="cam-bar">',
      '  <button type="button" id="camStartBtn" class="big-pad primary cam-start-btn">🔔 시작하기</button>',
      '  <button type="button" id="camNextBtn" class="big-pad gold hidden">다음 동작 ▶</button>',
      '  <button type="button" id="camTouchBtn" class="big-pad blue cam-touch-btn">👆 화면 터치로 하기</button>',
      '  <select id="camDeviceSel" class="cam-device-sel" title="카메라 장치 전환"><option value="">📷 카메라: 자동 (USB 웹캠 우선)</option></select>',
      '</div>'
    ].join('');
    body.appendChild(wrap);

    var refs = {
      stage: wrap.querySelector('#camStage'),
      video: wrap.querySelector('#camVideo'),
      canvas: wrap.querySelector('#camCanvas'),
      count: wrap.querySelector('#camCount'),
      unit: wrap.querySelector('#camUnit'),
      engine: wrap.querySelector('#camEngineBadge'),
      time: wrap.querySelector('#camTime'),
      gauge: wrap.querySelector('#camGauge'),
      state: wrap.querySelector('#camStateBadge'),
      poseCard: wrap.querySelector('#camPoseCard'),
      countdown: wrap.querySelector('#camCountdown'),
      msg: wrap.querySelector('#camMsg'),
      quad: wrap.querySelector('#camQuad'),
      banner: wrap.querySelector('#camBanner'),
      guideLayer: wrap.querySelector('#camGuide'),
      startBtn: wrap.querySelector('#camStartBtn'),
      nextBtn: wrap.querySelector('#camNextBtn'),
      touchBtn: wrap.querySelector('#camTouchBtn'),
      devSel: wrap.querySelector('#camDeviceSel'),
      accBadge: wrap.querySelector('#camAccBadge'),
      tvHint: wrap.querySelector('#camTvHint')
    };
    var c2d = refs.canvas.getContext('2d');

    /* ---------- v4.0 판정 기준 배지 · 외부출력/미러링/QR 안내 · TV 안내 배너 ---------- */
    function refreshAccBadge() {
      if (refs.accBadge) refs.accBadge.textContent = '🎯 판정 기준: ' + accuracyPct() + '%';
    }
    refreshAccBadge();
    window.addEventListener('maeumon-cam-accuracy-change', refreshAccBadge);

    var mirrorRoom = String(Math.floor(1000 + Math.random() * 9000));
    function liveSnapshot() {
      var lm = null;
      if (lastPoseLm) {
        lm = [];
        for (var i = 0; i < lastPoseLm.length; i++) {
          var pp = lastPoseLm[i];
          lm.push({ x: Math.round(pp.x * 1000) / 1000, y: Math.round(pp.y * 1000) / 1000, v: pp.visibility == null ? 1 : Math.round(pp.visibility * 100) / 100 });
        }
      }
      var gv = {};
      try { gv = (modeObj && modeObj.guideView) ? modeObj.guideView(nowMs()) : {}; } catch (e) {}
      return {
        game: id, name: content.name, mode: meta.mode, unit: meta.unit,
        count: Number(refs.count.textContent) || 0,
        state: refs.state.textContent || '',
        msg: (refs.msg.textContent || '').slice(0, 140),
        engine: engine, running: running, counting: counting,
        upperOnly: !!(lastPoseFeat && lastPoseFeat.upperOnly),
        lm: lm, guide: gv, at: Date.now()
      };
    }
    if (window.DisplayGuide) {
      if (DisplayGuide.setLiveProvider) DisplayGuide.setLiveProvider(liveSnapshot);
      if (DisplayGuide.setStreamProvider) DisplayGuide.setStreamProvider(function () { return stream; });
    }
    Array.prototype.forEach.call(wrap.querySelectorAll('.cam-disp-btn'), function (b) {
      b.addEventListener('click', function () {
        if (!window.DisplayGuide) { try { if (ui && ui.toast) ui.toast('연결 안내를 불러오지 못했어요.'); } catch (e) {} return; }
        DisplayGuide.open(b.getAttribute('data-dg'), { game: id, name: content.name, room: mirrorRoom });
      });
    });
    function maybeShowTvHint() {
      if (!window.DisplayGuide || !refs.tvHint) return;
      try { if (DisplayGuide.tvHintSkippedToday()) return; } catch (e) {}
      refs.tvHint.classList.remove('hidden');
      try {
        if (window.TTSQueue && window.TTSQueue.speak) window.TTSQueue.speak(DisplayGuide.TV_TEXT, { rate: 0.94, dedupeMs: 5000 });
        else if (ui && ui.say) ui.say(DisplayGuide.TV_TEXT);
      } catch (e) {}
    }
    var tvHintSkip = wrap.querySelector('#camTvHintSkip');
    if (tvHintSkip) tvHintSkip.addEventListener('change', function () {
      if (tvHintSkip.checked) { try { DisplayGuide.skipTvHintToday(); } catch (e) {} refs.tvHint.classList.add('hidden'); }
    });
    var tvHintClose = wrap.querySelector('#camTvHintClose');
    if (tvHintClose) tvHintClose.addEventListener('click', function () { refs.tvHint.classList.add('hidden'); });

    /* ---------- 상태 ---------- */
    var alive = true, stream = null, running = false, finished = false, counting = false;
    var startedAt = 0, countdownTimer = null;
    var engine = 'motion';                       // 'motion' | 'pose'
    var analyzer = new MotionAnalyzer();
    var poseObj = null, poseState = 'idle';       // idle | loading | ready | failed
    var lastPoseFeat = null, lastPoseAt = 0, lastPoseLm = null;
    var lastMotion = null;
    var lastAnalyzeAt = 0;
    var detectedOnceAt = 0, poseReadyAt = 0;
    var modeObj = null;
    var lastFrameStamp = -1;
    var usingForcedMotion = false;
    var lastMirrorPush = 0;

    function forceMotionEngine() {
      try {
        var q = new URLSearchParams(location.search).get('cam_engine');
        if (q === 'motion') return true;
        return localStorage.getItem('maeumon_cam_engine') === 'motion';
      } catch (e) { return false; }
    }

    /* ---------- v3.3 AR 게임 가이드 레이어 ---------- */
    var guide = null;
    if (window.CameraGuides && window.CameraGuides.create && content) {
      guide = window.CameraGuides.create({ mode: meta.mode, id: id, meta: meta, content: content });
      if (refs.guideLayer) refs.guideLayer.appendChild(guide.el);
    }
    refs.stage.style.setProperty('--cg-accent', meta.accent || '#f59e0b');
    var successTimer = null;
    function pulseSuccess() {
      if (!refs.stage) return;
      refs.stage.classList.remove('is-success'); void refs.stage.offsetWidth; refs.stage.classList.add('is-success');
      clearTimeout(successTimer);
      successTimer = setTimeout(function () { if (refs.stage) refs.stage.classList.remove('is-success'); }, 650);
    }

    /* ---------- ctx (모드 → 화면) ---------- */
    var ctx = {
      setCount: function (n, unit) {
        refs.count.textContent = String(n);
        if (unit) refs.unit.textContent = unit;
        if (ui && ui.setScore) ui.setScore('📷 ' + n + ' ' + (unit || meta.unit));
      },
      say: function (t) { try { if (ui && ui.say) ui.say(t); } catch (e) {} },
      sfx: function (k) { try { if (ui && ui.sfx) ui.sfx(k); } catch (e) {} },
      setMsg: function (html) { refs.msg.innerHTML = html; },
      setState: function (t) { refs.state.textContent = t || ''; },
      setPoseCard: function (html) { if (!html) { refs.poseCard.classList.add('hidden'); refs.poseCard.innerHTML = ''; } else { refs.poseCard.innerHTML = html; refs.poseCard.classList.remove('hidden'); } },
      flash: function (txt) {
        var f = el('div', 'cam-flash', esc(txt || '👍'));
        refs.stage.appendChild(f);
        setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 750);
      },
      /* v3.3: 동작이 세어질 때마다 화면 테두리 초록 반짝임 + AR 가이드 성공 이펙트 */
      hit: function (ev) { pulseSuccess(); if (guide && guide.onCount) guide.onCount(nowMs(), ev || {}); },
      setTimeText: function (t) { refs.time.textContent = t; },
      setGauge: function (frac) { refs.gauge.style.width = Math.round(clamp(frac, 0, 1) * 100) + '%'; },
      done: function (res, rec) { doFinish(res, rec); }
    };

    modeObj = createMode(meta.mode, meta, ctx, content);
    if (meta.mode === 'stretch') refs.nextBtn.classList.remove('hidden');

    /* ---------- 카메라 스트림 ---------- */
    function stopStream() {
      try {
        if (stream) stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      } catch (e) {}
      stream = null;
      try { refs.video.srcObject = null; } catch (e) {}
    }

    async function openStream() {
      refs.engine.textContent = '📷 카메라 연결 중...';
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showCamError('이 환경에서는 카메라를 열 수 없습니다. [👆 화면 터치로 하기]로 이용해 주세요.');
        return false;
      }
      var camId = '';
      try {
        if (window.MaeumMedia && window.MaeumMedia.autoPickCamera) camId = await window.MaeumMedia.autoPickCamera() || '';
        else if (window.MaeumMedia && window.MaeumMedia.getCamera) camId = window.MaeumMedia.getCamera() || '';
      } catch (e) {}
      var tries = [];
      if (camId) tries.push({ video: { deviceId: { ideal: camId }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      tries.push({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      tries.push({ video: true, audio: false });
      var lastErr = null;
      for (var i = 0; i < tries.length; i++) {
        try {
          var st = await navigator.mediaDevices.getUserMedia(tries[i]);
          if (!alive) { st.getTracks().forEach(function (t) { t.stop(); }); return false; }
          stream = st; break;
        } catch (e) { lastErr = e; }
      }
      if (!stream) {
        showCamError('카메라를 열 수 없습니다 (' + ((lastErr && lastErr.name) || '오류') + '). USB 웹캠 연결·권한을 확인하거나 [👆 화면 터치로 하기]로 이용해 주세요.');
        return false;
      }
      try { refs.video.srcObject = stream; await refs.video.play(); } catch (e) {}
      analyzer.reset();
      refs.engine.textContent = '📐 모션 감지 (오프라인 모드)';
      maybeShowTvHint();
      return true;
    }

    function showCamError(msg) {
      refs.engine.textContent = '❌ 카메라 없음';
      refs.msg.innerHTML = '<span class="cam-err">' + esc(msg) + '</span>';
      refs.startBtn.innerHTML = '🔄 다시 시도';
      refs.startBtn.classList.remove('dim');
      refs.quad.classList.add('hidden');
    }

    async function retryStream() {
      stopStream();
      var ok = await openStream();
      if (ok) {
        refs.startBtn.innerHTML = '🔔 시작하기';
        refs.msg.innerHTML = meta.idle || '준비되면 [시작하기]를 눌러 주세요.';
        if (engine === 'motion' && !forceMotionEngine()) tryLoadPose();
      }
    }

    /* ---------- 장치 목록 ---------- */
    function fillDevices() {
      if (!window.MaeumMedia || !window.MaeumMedia.listDevices) return;
      window.MaeumMedia.listDevices().then(function (list) {
        if (!alive) return;
        var cur = window.MaeumMedia.getCamera ? (window.MaeumMedia.getCamera() || '') : '';
        var html = '<option value="">📷 카메라: 자동 (USB 웹캠 우선)</option>';
        (list.video || []).forEach(function (d, i) {
          html += '<option value="' + esc(d.id) + '">📷 ' + esc(d.label || ('카메라 ' + (i + 1))) + (d.external ? ' · USB' : '') + '</option>';
        });
        refs.devSel.innerHTML = html;
        refs.devSel.value = cur;
      }).catch(function () {});
    }
    refs.devSel.addEventListener('change', function () {
      if (window.MaeumMedia && window.MaeumMedia.saveCamera) window.MaeumMedia.saveCamera(refs.devSel.value);
      if (!running) { retryStream(); }
      else { try { if (ui && ui.toast) ui.toast('장치를 바꾸면 측정을 다시 시작합니다.'); } catch (e) {} }
    });

    /* ---------- MediaPipe 로드 (백그라운드 승격) ---------- */
    var origConsoleError = null;
    function installInfoFilter() {
      // MediaPipe WASM이 'INFO: Created TensorFlow Lite XNNPACK delegate for CPU.' 를 console.error로 찍는 것을 정리
      if (origConsoleError) return;
      origConsoleError = console.error;
      console.error = function () {
        try {
          var s = Array.prototype.join.call(arguments, ' ');
          if (/XNNPACK delegate|INFO: Created TensorFlow Lite/i.test(s)) return;
        } catch (e) {}
        return origConsoleError.apply(console, arguments);
      };
    }
    function removeInfoFilter() {
      if (!origConsoleError) return;
      try { console.error = origConsoleError; } catch (e) {}
      origConsoleError = null;
    }
    function tryLoadPose() {
      if (poseState === 'loading' || poseState === 'ready' || poseState === 'failed') return;
      poseState = 'loading';
      installInfoFilter();
      loadPoseLandmarker(MP_TIMEOUT_MS).then(function (res) {
        if (!alive) { try { res.landmarker.close(); } catch (e) {} return; }
        poseObj = res.landmarker;
        poseState = 'ready';
        poseReadyAt = nowMs();
        refs.engine.textContent = '🤖 AI 자세 인식 준비 중...';
      }).catch(function () {
        if (!alive) return;
        poseState = 'failed';
        if (engine === 'motion') refs.engine.textContent = '📐 모션 감지 (오프라인 모드)';
      });
    }

    var lastPoseTs = 0;
    function detectPose(now) {
      if (poseState !== 'ready' || !poseObj) return null;
      var v = refs.video;
      if (!v.videoWidth || v.readyState < 2) return null;
      if (v.currentTime === lastFrameStamp) return null;
      lastFrameStamp = v.currentTime;
      // MediaPipe VIDEO 모드: 타임스탬프는 반드시 단조 증가(ms)여야 함
      var ts = Math.round((window.performance && performance.now) ? performance.now() : now);
      if (ts <= lastPoseTs) ts = lastPoseTs + 1;
      lastPoseTs = ts;
      var res = null;
      try { res = poseObj.detectForVideo(v, ts); } catch (e) { return null; }
      if (res && res.landmarks && res.landmarks.length) {
        var f = poseFeatures(res.landmarks[0]);
        if (f) {
          lastPoseFeat = f; lastPoseAt = now; lastPoseLm = res.landmarks[0];
          if (!detectedOnceAt) detectedOnceAt = now;
          if (engine !== 'pose') {
            engine = 'pose';
            refs.engine.textContent = '🤖 AI 자세 인식 (MediaPipe 33관절)';
            refs.quad.classList.add('hidden');
          }
          return f;
        }
      }
      return null;
    }

    /* ---------- 오버레이 ---------- */
    function resizeCanvas() {
      var r = refs.stage.getBoundingClientRect();
      var w = Math.max(2, Math.round(r.width)), h = Math.max(2, Math.round(r.height));
      if (refs.canvas.width !== w || refs.canvas.height !== h) {
        refs.canvas.width = w; refs.canvas.height = h;
      }
      // v3.3 AR 가이드 레이어 크기 기준 (CSS calc(var(--sh) * ...))
      if (refs.stage.dataset.sh !== String(h)) {
        refs.stage.dataset.sh = String(h);
        refs.stage.style.setProperty('--sw', w + 'px');
        refs.stage.style.setProperty('--sh', h + 'px');
      }
    }

    function draw() {
      resizeCanvas();
      var w = refs.canvas.width, h = refs.canvas.height;
      c2d.clearRect(0, 0, w, h);
      var v = refs.video;
      var m = videoCoverMap(v.videoWidth, v.videoHeight, w, h);
      var now = nowMs();
      var freshPose = (engine === 'pose' && lastPoseFeat && now - lastPoseAt < 900);
      if (freshPose && lastPoseLm) {
        // v3.3: 카메라 위 애니메이션·유도 아이콘은 AR 가이드 레이어(camera-guides.js)가 담당 —
        // 캔버스에는 MediaPipe 골격만 그린다(모션 엔진은 가이드 레이어만 표시).
        drawSkeleton(c2d, lastPoseLm, m);
      }
      // 모션 감지 중에는 4분면 에너지 바 표시
      if (engine === 'motion' && lastMotion) {
        var maxE = Math.max(0.02, lastMotion.energy * 1.5);
        var qmap = { cqUL: lastMotion.quad.UL, cqUR: lastMotion.quad.UR, cqLL: lastMotion.quad.LL, cqLR: lastMotion.quad.LR };
        Object.keys(qmap).forEach(function (k) {
          var e = document.getElementById(k);
          if (e) e.style.height = Math.round(clamp(qmap[k] / maxE, 0, 1) * 100) + '%';
        });
      }
    }

    /* ---------- 시간 표시 ---------- */
    function updateClock(now) {
      if (meta.mode === 'stretch') {
        // 모드 update에서 동작별 남은 시간/게이지를 직접 그림
        return;
      }
      if (modeObj && modeObj.getClock) {
        var ck = modeObj.getClock(now);
        if (ck) {
          refs.time.textContent = ck.text;
          refs.gauge.style.width = Math.round(clamp(ck.gauge, 0, 1) * 100) + '%';
          if (ui && ui.setTime && meta.duration) ui.setTime(fmtTime(Math.max(0, meta.duration - (now - startedAt) / 1000)));
          return;
        }
      }
      if (meta.duration) {
        var remain = meta.duration - (now - startedAt) / 1000;
        refs.time.textContent = fmtTime(remain);
        refs.gauge.style.width = Math.round(clamp(remain / meta.duration, 0, 1) * 100) + '%';
        if (ui && ui.setTime) ui.setTime(fmtTime(remain));
      }
    }

    /* ---------- 프레임 루프 ---------- */
    function frame() {
      if (!alive) return;
      try {
        var now = nowMs();
        if (now - lastAnalyzeAt >= 60) {   // 약 15fps 분석
          lastAnalyzeAt = now;
          var v = refs.video;
          var a = null;
          if (stream && v.readyState >= 2 && v.videoWidth) {
            a = analyzer.analyze(v, now);
            if (a) lastMotion = a;
          }
          var f = null;
          if (poseState === 'ready') f = detectPose(now);
          // 자세 인식이 오래 안 되면 자동 폴백
          if (engine === 'pose' && now - lastPoseAt > MP_LOST_MS) {
            engine = 'motion';
            refs.engine.textContent = '📐 모션 감지 (오프라인 모드)';
            ctx.setMsg('자세 인식이 어려워 <b>모션 감지</b>로 자동 전환했어요. 몸을 크게 움직여 주세요!');
          } else if (poseState === 'ready' && engine === 'motion' && poseReadyAt && now - poseReadyAt > MP_LOST_MS) {
            // MediaPipe는 준비됐지만 6초째 사람(관절)을 못 찾음 → 모션 감지 유지
            poseState = 'failed';
            refs.engine.textContent = '📐 모션 감지 (오프라인 모드)';
          }
          if (running && counting) {
            modeObj.update(now, a, (engine === 'pose' && f) ? f : null);
            if (meta.duration && now - startedAt >= meta.duration * 1000) {
              doFinish(modeObj.result(), modeObj.recordValue());
              return;
            }
            if (meta.maxDuration && now - startedAt >= meta.maxDuration * 1000) {
              doFinish(modeObj.result(), modeObj.recordValue());
              return;
            }
            updateClock(now);
          }
          draw();
          // v3.3 AR 게임 가이드 갱신 (매 프레임)
          if (guide) {
            var gv = (modeObj && modeObj.guideView) ? modeObj.guideView(now) : {};
            gv.running = running; gv.counting = counting;
            guide.update(now, gv);
          }
          // 디버그 스냅샷(검증용)
          LIVE.mode = meta.mode; LIVE.grade = grade; LIVE.engine = engine;
          LIVE.poseState = poseState; LIVE.running = running; LIVE.counting = counting;
          LIVE.energy = a ? a.energy : 0; LIVE.cx = a ? a.cx : null; LIVE.cy = a ? a.cy : null;
          LIVE.topY = a ? a.topY : null;
          LIVE.count = refs.count ? Number(refs.count.textContent) || 0 : 0;
          LIVE.debug = modeObj.debug ? modeObj.debug() : null;
          LIVE.hasPose = !!(engine === 'pose' && f);
          LIVE.guide = guide ? meta.mode : null;
          LIVE.upperOnly = !!(lastPoseFeat && lastPoseFeat.upperOnly);
          LIVE.accuracyPct = accuracyPct();
          LIVE.poseSource = MP_SOURCE;
          if (window.DisplayGuide && window.DisplayGuide.hostState && now - lastMirrorPush > 200) {
            var hs = window.DisplayGuide.hostState();
            if (hs && hs.connections > 0) { lastMirrorPush = now; window.DisplayGuide.pushState(liveSnapshot()); }
          }
        }
      } catch (e) {
        try { console.warn('[CameraPose] frame error', e); } catch (e2) {}
      }
    }

    /* ---------- 시작 / 카운트다운 ---------- */
    function beginCountdown() {
      if (running) return;
      if (!stream) { retryStream(); return; }
      refs.startBtn.classList.add('dim');
      refs.countdown.classList.remove('hidden');
      var seq = ['3', '2', '1', '시작!'];
      var i = 0;
      function step() {
        if (!alive) return;
        if (i >= seq.length) {
          refs.countdown.classList.add('hidden');
          startMeasuring();
          return;
        }
        refs.countdown.textContent = seq[i];
        refs.countdown.classList.remove('pop'); void refs.countdown.offsetWidth; refs.countdown.classList.add('pop');
        ctx.say(i < 3 ? ['삼', '이', '일'][i] : '시작!');
        ctx.sfx('tick');
        i++;
        countdownTimer = s.setTimeout(step, 780);
      }
      step();
    }

    function startMeasuring() {
      running = true; counting = true;
      startedAt = nowMs();
      ctx.setCount(0);
      ctx.say('시작!');
      ctx.sfx('whistle');
      if (guide && guide.start) guide.start();
      if (modeObj.start) modeObj.start(startedAt);
      refs.startBtn.innerHTML = '⏱ 측정 중...';
      refs.startBtn.classList.add('dim');
      // 시작 전 분석값 초기화
      analyzer.reset();
    }

    function doFinish(res, rec) {
      if (finished) return;
      finished = true; counting = false; running = false;
      try {
        if (rec && content) {
          saveRecord({
            id: content.id, name: content.name, grade: grade, mode: meta.mode,
            value: rec.value, unit: rec.unit, score: rec.score,
            engine: engine, at: new Date().toISOString()
          });
        }
      } catch (e) {}
      cleanup();
      try { if (ui && ui.finish) ui.finish(res || {}); } catch (e) {}
    }

    function cleanup() {
      alive = false;
      try { if (countdownTimer) clearTimeout(countdownTimer); } catch (e) {}
      clearTimeout(successTimer);
      try { if (guide && guide.el && guide.el.parentNode) guide.el.parentNode.removeChild(guide.el); } catch (e) {}
      stopStream();
      try { if (poseObj && poseObj.close) poseObj.close(); } catch (e) {}
      poseObj = null; poseState = 'failed';
      try { if (navigator.mediaDevices && navigator.mediaDevices.removeEventListener) navigator.mediaDevices.removeEventListener('devicechange', onDeviceChange); } catch (e) {}
      removeInfoFilter();
      try { window.removeEventListener('maeumon-cam-accuracy-change', refreshAccBadge); } catch (e) {}
      window.removeEventListener('pagehide', cleanup);
    }

    /* ---------- 버튼 ---------- */
    refs.startBtn.addEventListener('click', function () {
      if (finished) return;
      if (running) return;
      if (!stream) { retryStream(); return; }
      beginCountdown();
    });
    refs.nextBtn.addEventListener('click', function () {
      if (!running || !modeObj || !modeObj.skip) return;
      modeObj.skip(nowMs());
    });
    refs.touchBtn.addEventListener('click', function () {
      // 같은 콘텐츠를 터치 모드로 (core.js 전역)
      if (typeof window.switchCameraToTouch === 'function') window.switchCameraToTouch();
      else if (typeof window.startCurrentGame === 'function') window.startCurrentGame('touch');
    });

    /* ---------- 세션 정리 연결 ---------- */
    if (s && s.onDestroy) s.onDestroy(cleanup);
    window.addEventListener('pagehide', cleanup);

    /* ---------- 부팅 ---------- */
    usingForcedMotion = forceMotionEngine();
    fillDevices();
    function onDeviceChange() { if (!running && alive) fillDevices(); }
    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', onDeviceChange);
    }
    openStream().then(function (ok) {
      if (!alive) return;
      if (ok) {
        fillDevices();
        if (!usingForcedMotion) tryLoadPose();
      }
    });
    refs.msg.innerHTML = meta.idle || '카메라를 준비하고 있습니다...';
    s.raf(frame);
    return true;
  }

  var LIVE = { mode: null, grade: null, engine: 'motion', poseState: 'idle', running: false, counting: false, energy: 0, cx: null, cy: null, topY: null, count: 0, debug: null, hasPose: false, guide: null };

  /* ============================================================
     8. 공개 API
     ============================================================ */
  function gradeOf(id) {
    var m = META[id];
    return m ? { grade: m.grade, mode: m.mode, unit: m.unit, duration: m.duration || 0, scope: SCOPE[id] || 'full' } : null;
  }
  function isMeasurable(id) { return !!META[id]; }
  function gradeCounts() {
    var c = { A: 0, B: 0 };
    Object.keys(META).forEach(function (k) { c[META[k].grade]++; });
    return c;
  }
  function metaList() {
    var out = [];
    Object.keys(META).forEach(function (k) {
      out.push({ id: k, grade: META[k].grade, mode: META[k].mode, unit: META[k].unit, duration: META[k].duration || 0, scope: SCOPE[k] || 'full' });
    });
    return out;
  }

  window.CameraPose = {
    META: META,
    STRETCH_POSES: STRETCH_POSES,
    RHYTHM_COMMANDS: RHYTHM_COMMANDS,
    gradeOf: gradeOf,
    isMeasurable: isMeasurable,
    gradeCounts: gradeCounts,
    metaList: metaList,
    getRecords: getRecords,
    start: start,
    getAccuracyPct: accuracyPct,
    setAccuracyPct: setAccuracyPct,
    accuracyThreshold: function (easy, hard) { return thr(easy, hard); },
    ACC_KEY: ACC_KEY,
    SCOPE: SCOPE,
    getPoseSource: function () { return MP_SOURCE; },
    _live: function () { return LIVE; },
    _internals: { poseFeatures: poseFeatures, createMode: createMode, holdGate: holdGate, thr: thr, accuracyPct: accuracyPct, drawSkeleton: drawSkeleton, SCOPE: SCOPE },
    _version: '4.0.1-pro'
  };
})();
