/* ============================================================
   camera-pose.js — 마음On v3.2 📷 카메라 자세·모션 측정 엔진
   ------------------------------------------------------------
   · 이중 엔진
     1순위: MediaPipe Tasks Vision PoseLandmarker (CDN, 33개 관절 랜드마크)
             → 골반-무릎 비율(앉았다 일어서기), 무릎 각도(제자리 걷기),
               손목-어깨 위치(팔 들기·손뼉), 몸 중심 이동(사이드스텝),
               골반 높이(점프) 기반 카운트 + 골격 오버레이
     2순위(오프라인 폴백): Canvas 프레임 차분 + 상/하/좌/우 영역 모션 중심
             (Centroid Y/X) 추적기 — 카메라 픽셀 변화만으로 오프라인에서도
             앉았다 일어서기·제자리 걷기·사이드스텝·점프·팔 동작·활동량 측정
   · 카메라를 여는 즉시 2순위 모션 감지로 시작(화면이 절대 멈추지 않음).
     MediaPipe 가 6초 안에 준비되면 1순위로 자동 승격, 실패·타임아웃 또는
     6초 이상 자세 미인식 시 자동으로 2순위 모션 감지로 폴백.
   · USB 웹캠 우선 자동 연결: v3.1 media-devices.js(getUserMedia 패치) 재사용
     + 카메라 화면 장치 전환 드롭다운.
   · A등급(핵심 측정): m05 · m07 · m08 · m12 · m13 · p01 · p06
     B등급(보조 측정): 활동량(움직임 횟수·활동 점수) — 18종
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
    /* ---------- A등급 — 카메라 핵심 측정 (7종) ---------- */
    m08: {
      grade: 'A', mode: 'sitstand', duration: 30, unit: '회',
      hint: '의자에 앉았다가 <b>완전히 일어서면</b> 1회! 30초 동안 최대한 많이 일어서세요.',
      idle: '의자에 앉아 준비하세요. 시작을 누르면 셉니다.',
      startMsg: '일어서면 <b>1회</b>! 앉았다 다시 일어서세요.'
    },
    m12: {
      grade: 'A', mode: 'march', duration: 120, unit: '걸음',
      hint: '<b>무릎을 높이 들어</b> 2분 동안 제자리 걷기! 한 걸음마다 셉니다.',
      idle: '편하게 서서 준비하세요. 시작을 누르면 셉니다.',
      startMsg: '<b>무릎을 높이</b> 들어 제자리에서 걸어 주세요!'
    },
    m13: {
      grade: 'A', mode: 'stretch', unit: '동작',
      hint: '화면에 나오는 <b>시범 동작</b>을 천천히 따라 해 보세요. 자세를 잡으면 성공!',
      idle: '편하게 서서 준비하세요. 시작을 누르면 동작을 안내합니다.',
      startMsg: '첫 번째 동작을 시작합니다!'
    },
    m07: {
      grade: 'A', mode: 'rhythm', duration: 40, unit: '회',
      hint: '음악에 맞춰 화면에 나오는 <b>동작</b>을 따라 해 보세요!',
      idle: '편하게 서서 준비하세요. 시작을 누르면 동작을 알려 드립니다.',
      startMsg: '화면에 나오는 동작을 따라 해 보세요!'
    },
    m05: {
      grade: 'A', mode: 'march', duration: 30, unit: '스텝',
      hint: '화면에 나오는 <b>왼발·오른발</b> 박자에 맞춰 제자리에서 걸어 보세요!',
      idle: '편하게 서서 준비하세요. 시작을 누르면 셉니다.',
      startMsg: '<b>왼발·오른발</b> 교대로 제자리 걷기!'
    },
    p01: {
      grade: 'A', mode: 'side', duration: 30, unit: '스텝',
      hint: '<b>왼쪽·오른쪽으로 사이드스텝!</b> 몸을 옆으로 옮기면 1회!',
      idle: '가운데 서서 준비하세요. 시작을 누르면 셉니다.',
      startMsg: '<b>왼쪽·오른쪽으로</b> 사이드스텝!'
    },
    p06: {
      grade: 'A', mode: 'jump', attempts: 3, maxDuration: 180, unit: '회',
      hint: '<b>제자리에서 힘차게 점프!</b> 3회 점프하면 완료!',
      idle: '제자리에 서서 준비하세요. 시작을 누르면 점프를 셉니다.',
      startMsg: '힘차게 <b>점프!</b> 착지하면 기록됩니다!'
    },

    /* ---------- B등급 — 카메라 보조 측정 (활동량 · 18종) ---------- */
    m01: { grade: 'B', mode: 'activity', duration: 30, unit: '회', hint: '카메라가 <b>몸의 움직임</b>을 보조 측정합니다. 발판을 밟으며 자유롭게 움직여 보세요!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    m02: { grade: 'B', mode: 'activity', duration: 30, unit: '회', hint: '카메라가 <b>몸의 움직임</b>을 보조 측정합니다. 길을 따라 천천히 이동해 보세요!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    m03: { grade: 'B', mode: 'activity', duration: 30, unit: '회', hint: '카메라가 <b>던지기 팔 동작·움직임</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    m04: { grade: 'B', mode: 'activity', duration: 30, unit: '회', hint: '카메라가 <b>굴리기 팔 동작·움직임</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    m06: { grade: 'B', mode: 'activity', duration: 30, unit: '회', hint: '카메라가 <b>점프·이동 동작</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    m09: { grade: 'B', mode: 'activity', duration: 45, unit: '회', hint: '카메라가 <b>일어서기·이동 동작</b>을 보조 측정합니다. (기록은 타이머 기준)', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    m10: { grade: 'B', mode: 'activity', duration: 60, unit: '회', hint: '카메라가 <b>걸음 수·이동량</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    m11: { grade: 'B', mode: 'activity', duration: 45, unit: '회', hint: '카메라가 <b>일어서기·이동 동작</b>을 보조 측정합니다. (기록은 타이머 기준)', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    h03: { grade: 'B', mode: 'activity', duration: 40, unit: '회', hint: '카메라가 <b>발차기·좌우 이동 동작</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    h06: { grade: 'B', mode: 'activity', duration: 30, unit: '회', hint: '카메라가 <b>발밟기 활동량</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    h08: { grade: 'B', mode: 'activity', duration: 30, unit: '회', hint: '카메라가 <b>걸음 수·이동량</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    h09: { grade: 'B', mode: 'activity', duration: 30, unit: '회', hint: '카메라가 <b>걸음 수·이동량</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    h10: { grade: 'B', mode: 'activity', duration: 30, unit: '회', hint: '카메라가 <b>굴리기 팔 동작·움직임</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    p02: { grade: 'B', mode: 'activity', duration: 30, unit: '회', hint: '카메라가 <b>발밟기 스텝</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    p03: { grade: 'B', mode: 'activity', duration: 30, unit: '회', hint: '카메라가 <b>발밟기 스텝</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    p04: { grade: 'B', mode: 'activity', duration: 30, unit: '회', hint: '카메라가 <b>점프·좌우 회피 동작</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    p05: { grade: 'B', mode: 'activity', duration: 30, unit: '회', hint: '카메라가 <b>점프·좌우 회피 동작</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' },
    p22: { grade: 'B', mode: 'activity', duration: 35, unit: '회', hint: '카메라가 <b>상·하·좌·우 몸동작</b>을 보조 측정합니다!', idle: '준비되면 시작을 눌러 주세요. 화면에 몸을 보여 주세요.' }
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
     4. 1순위: MediaPipe Tasks Vision PoseLandmarker (CDN, 타임아웃 · 자동 폴백)
     ============================================================ */
  var MP_BUNDLE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
  var MP_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
  var MP_MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
  var MP_TIMEOUT_MS = 6000;
  var MP_LOST_MS = 6000;

  function loadPoseLandmarker(timeoutMs) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (!done) { done = true; reject(new Error('mediapipe timeout')); }
      }, timeoutMs);
      (function () {
        import(/* webpackIgnore: true */ MP_BUNDLE).then(function (vision) {
          if (done) return null;
          return vision.FilesetResolver.forVisionTasks(MP_WASM).then(function (fileset) {
            if (done) return null;
            return vision.PoseLandmarker.createFromOptions(fileset, {
              baseOptions: { modelAssetPath: MP_MODEL, delegate: 'CPU' },
              runningMode: 'VIDEO',
              numPoses: 1,
              minPoseDetectionConfidence: 0.45,
              minPosePresenceConfidence: 0.45,
              minTrackingConfidence: 0.45
            });
          });
        }).then(function (landmarker) {
          if (done) {
            try { if (landmarker && landmarker.close) landmarker.close(); } catch (e) {}
            return;
          }
          done = true;
          clearTimeout(timer);
          resolve({ landmarker: landmarker, vision: true });
        }).catch(function (err) {
          if (!done) { done = true; clearTimeout(timer); reject(err); }
        });
      })();
    });
  }

  /* 33개 랜드마크 → 자세 특징값 */
  function poseFeatures(L) {
    if (!L || L.length < 29) return null;
    function vis(i) { return L[i] != null && (L[i].visibility == null || L[i].visibility > 0.35); }
    var need = [11, 12, 23, 24, 25, 26, 27, 28];
    var ok = true;
    for (var k = 0; k < need.length; k++) { if (!vis(need[k])) { ok = false; break; } }
    if (!ok) return null;
    function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
    var sL = L[11], sR = L[12], eL = L[13], eR = L[14], wL = L[15], wR = L[16];
    var hL = L[23], hR = L[24], kL = L[25], kR = L[26], aL = L[27], aR = L[28], nose = L[0];
    var sMid = mid(sL, sR), hMid = mid(hL, hR), kMid = mid(kL, kR), aMid = mid(aL, aR);
    var torso = Math.max(0.05, hMid.y - sMid.y);
    var legLen = Math.max(0.12, aMid.y - hMid.y);
    var seatRatio = (kMid.y - hMid.y) / legLen;
    var kneeL = angleDeg(hL, kL, aL), kneeR = angleDeg(hR, kR, aR);
    var raiseL = (kneeL < 125 && (hMid.y - kL.y) > -0.02) || (aL.y < kR.y - 0.02 && kneeL < 150);
    var raiseR = (kneeR < 125 && (hMid.y - kR.y) > -0.02) || (aR.y < kL.y - 0.02 && kneeR < 150);
    var wristAboveL = vis(15) && wL.y < sL.y - 0.05;
    var wristAboveR = vis(16) && wR.y < sR.y - 0.05;
    var armsUp = wristAboveL && wristAboveR;
    var bodyCX = (sMid.x + hMid.x) / 2;
    var armsSide = false;
    if (vis(15) && vis(16)) {
      var outL = Math.abs(wL.x - bodyCX) > Math.abs(sL.x - bodyCX) + 0.07 && wL.y > sL.y - 0.18 && wL.y < hMid.y + 0.05;
      var outR = Math.abs(wR.x - bodyCX) > Math.abs(sR.x - bodyCX) + 0.07 && wR.y > sR.y - 0.18 && wR.y < hMid.y + 0.05;
      armsSide = outL && outR;
    }
    var wristDist = (vis(15) && vis(16)) ? Math.sqrt(Math.pow(wL.x - wR.x, 2) + Math.pow(wL.y - wR.y, 2)) : 1;
    var clap = vis(15) && vis(16) && wristDist < 0.11 && wL.y > sMid.y - 0.12 && wL.y < hMid.y + 0.05;
    // 몸 중심(미러 표시 좌표)
    var bodyX = 1 - bodyCX;        // 표시 좌표 x
    var hipY = hMid.y;             // 영상 좌표 y (위 = 작음)
    var noseY = nose ? nose.y : sMid.y;
    return {
      valid: true,
      seatRatio: seatRatio, torso: torso, legLen: legLen,
      kneeL: kneeL, kneeR: kneeR, raiseL: raiseL, raiseR: raiseR,
      armsUp: armsUp, armsSide: armsSide, clap: clap, wristDist: wristDist,
      bodyX: bodyX, hipY: hipY, noseY: noseY,
      sMid: sMid, hMid: hMid, aMid: aMid,
      L: L
    };
  }

  /* ============================================================
     5. 측정 모드들 (모션 추적기 · 자세 랜드마크 공용)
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

  function createMode(mode, meta, ctx, content) {
    /* ---------------- 앉았다 일어서기 (A) ---------------- */
    if (mode === 'sitstand') {
      var s = { count: 0, state: 'unknown', lastAt: 0 };
      var estTop = null, refMin = 1, refMax = 0, upY = 0.4, downY = 0.5;
      var seatState = 'unknown', cur = s;
      var leg = { state: 'unknown' };
      function onState(prev, st, now) {
        if (st === 'up') {
          if (prev !== 'up' && now - s.lastAt > 500) {
            s.count++; s.lastAt = now;
            ctx.setCount(s.count);
            ctx.say(koCount(s.count) + '!' + (s.count % 5 === 0 ? ' 잘하셨어요!' : ''));
            ctx.sfx('pop'); ctx.flash('👍');
            ctx.setMsg('잘했어요! 이제 <b>앉아 주세요</b>');
            ctx.setState('🙋 서 있음');
          }
        } else if (st === 'down') {
          ctx.setMsg('다시 <b>일어서세요!</b>');
          ctx.setState('🪑 앉음');
        }
      }
      return {
        unit: meta.unit,
        start: function () { ctx.setMsg(meta.startMsg); ctx.setState('🪑 준비'); },
        update: function (now, a, f) {
          if (f && f.valid) {
            if (leg.state === 'unknown' && cur.state !== 'unknown') leg.state = cur.state;
            var next = f.seatRatio > 0.30 ? 'up' : (f.seatRatio < 0.14 ? 'down' : cur.state);
            var prev = stableSwitch(leg, 'state', next);
            if (prev != null && prev !== next) onState(prev, next, now);
            return;
          }
          if (!a || a.count < 6) return;
          if (estTop == null) estTop = a.topY; else estTop = estTop * 0.65 + a.topY * 0.35;
          if (estTop < refMin) refMin = estTop;
          if (estTop > refMax) refMax = estTop;
          var span = refMax - refMin;
          if (span < 0.06) return;
          upY = refMin + 0.35 * span; downY = refMin + 0.65 * span;
          if (cur.state === 'unknown') { cur.state = estTop < upY ? 'up' : (estTop > downY ? 'down' : 'unknown'); if (cur.state === 'up') onState('unknown', 'up', now); else if (cur.state === 'down') onState('unknown', 'down', now); return; }
          var st = estTop < upY ? 'up' : (estTop > downY ? 'down' : cur.state);
          if (st !== cur.state) { cur.streak = (cur.streak || 0) + 1; if (cur.streak >= 2) { var p = cur.state; cur.state = st; cur.streak = 0; onState(p, st, now); } }
          else cur.streak = 0;
        },
        overlayInfo: function () { return { upY: upY, downY: downY, estTop: estTop, spanOk: (refMax - refMin) >= 0.06 }; },
        debug: function () { return { count: s.count, state: cur.state, poseState: leg.state, estTop: estTop, refMin: refMin, refMax: refMax }; },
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

    /* ---------------- 제자리 걷기 · 육상 걷기 (A) ---------------- */
    if (mode === 'march') {
      var m = { count: 0, lastSide: '', lastAt: 0, dipped: true };
      var lg = { L: false, R: false };
      function countStep(side, now) {
        m.count++; m.lastAt = now; m.lastSide = side; m.dipped = false;
        ctx.setCount(m.count);
        ctx.say(koCount(m.count) + '!' + (m.count % 5 === 0 ? ' 잘하셨어요!' : ''));
        ctx.sfx('pop'); ctx.flash(side === 'L' ? '🦵' : '🦶');
        ctx.setState(side === 'L' ? '⬅️ 왼발' : '➡️ 오른발');
        ctx.setMsg('잘하고 있어요! <b>무릎을 높이</b> 계속 걸어 주세요!');
      }
      return {
        unit: meta.unit,
        start: function () { ctx.setMsg(meta.startMsg); },
        update: function (now, a, f) {
          if (f && f.valid) {
            var rl = f.raiseL, rr = f.raiseR;
            var prL = stableSwitch(lg, 'L', !!rl);
            var prR = stableSwitch(lg, 'R', !!rr);
            if (!lg.L && !lg.R) m.dipped = true;
            var changedL = (prL === false && lg.L === true) ? 'L' : null;
            var changedR = (prR === false && lg.R === true) ? 'R' : null;
            if (changedL && changedR) return; // 양발 동시 = 점프
            var side = changedL || changedR;
            if (side && now - m.lastAt > 220) countStep(side, now);
            return;
          }
          if (!a) return;
          var enter = Math.max(0.0025, a.floor * 2.5);
          if (a.energy < enter * 0.4) { m.dipped = true; return; }
          var L = a.leftE, R = a.rightE;
          if (Math.max(L, R) < enter) return;
          var sd = L > R * 1.35 ? 'L' : (R > L * 1.35 ? 'R' : '');
          if (!sd) return;
          var gap = now - m.lastAt;
          if (sd !== m.lastSide) { if (gap > 140) countStep(sd, now); }
          else if (m.dipped && gap > 420) countStep(sd, now);
        },
        overlayInfo: function () { return { lastSide: m.lastSide }; },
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

    /* ---------------- 사이드스텝 (A) ---------------- */
    if (mode === 'side') {
      var sd0 = { count: 0, lastAt: 0, estX: null, baseX: null };
      function sideCount(side, now) {
        sd0.count++; sd0.lastAt = now;
        sd0.baseX = sd0.estX;
        ctx.setCount(sd0.count);
        var word = side === 'L' ? '왼쪽!' : '오른쪽!';
        ctx.say(word + ' ' + koCount(sd0.count) + '!');
        ctx.sfx('pop'); ctx.flash(side === 'L' ? '⬅️' : '➡️');
        ctx.setState(side === 'L' ? '⬅️ 왼쪽 스텝' : '➡️ 오른쪽 스텝');
        ctx.setMsg('좋아요! 이번엔 <b>반대쪽</b>으로도 옮겨 보세요!');
      }
      function feedSide(x, now, minGap) {
        if (x == null) return;
        if (sd0.estX == null) { sd0.estX = x; sd0.baseX = x; return; }
        sd0.estX = sd0.estX * 0.7 + x * 0.3;
        var d = sd0.estX - sd0.baseX;   // > 0 : 화면 오른쪽(미러 표시 좌표)
        if (Math.abs(d) > 0.045 && now - sd0.lastAt > (minGap || 260)) {
          sideCount(d < 0 ? 'L' : 'R', now);
        }
      }
      return {
        unit: meta.unit,
        start: function () { ctx.setMsg(meta.startMsg); },
        update: function (now, a, f) {
          if (f && f.valid) { feedSide(f.bodyX, now, 260); return; }
          if (!a) return;
          var enter = Math.max(0.0025, a.floor * 2.5);
          if (a.energy > enter) feedSide(a.cx, now, 260);
        },
        overlayInfo: function () { return { baseX: sd0.baseX, estX: sd0.estX }; },
        debug: function () { return { count: sd0.count, baseX: sd0.baseX, estX: sd0.estX }; },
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

    /* ---------------- 멀리뛰기 (점프 · A) ---------------- */
    if (mode === 'jump') {
      var jp = { count: 0, attempts: meta.attempts || 3, lastAt: 0, air: false, baseY: null, estY: null, minY: 1, bestCm: 0 };
      function finishJump() {
        ctx.done({
          icon: '🦘', title: '멀리뛰기 ' + jp.attempts + '회 완료!',
          scoreText: '최고 도약 높이 참고 ' + jp.bestCm + 'cm', score: null,
          msg: '카메라로 점프 ' + jp.count + '회를 측정했어요! (도약 높이는 화면 기준 참고값)'
        }, { value: jp.count, unit: '회', score: jp.bestCm });
      }
      function feedJumpY(y, now) {
        if (y == null) return;
        if (jp.baseY == null) { jp.baseY = y; jp.estY = y; return; }
        jp.estY = jp.estY * 0.6 + y * 0.4;
        if (!jp.air) {
          jp.baseY = jp.baseY * 0.985 + jp.estY * 0.015;
          if (jp.estY < jp.baseY - 0.045 && now - jp.lastAt > 450) {
            jp.air = true; jp.minY = jp.estY;
            ctx.setMsg('🦘 좋아요! 착지하면 기록됩니다!');
            ctx.say('점프!'); ctx.sfx('whistle');
          }
        } else {
          if (jp.estY < jp.minY) jp.minY = jp.estY;
          if (jp.estY > jp.baseY - 0.015) {
            jp.air = false; jp.count++; jp.lastAt = now;
            var hgt = Math.max(0, jp.baseY - jp.minY);
            var cm = Math.round(hgt * 280);
            if (cm > jp.bestCm) jp.bestCm = cm;
            ctx.setCount(jp.count);
            ctx.say(koCount(jp.count) + '!');
            ctx.sfx('pop'); ctx.flash('🦘');
            ctx.setState('🦘 ' + jp.count + ' / ' + jp.attempts + '회');
            if (jp.count >= jp.attempts) finishJump();
            else ctx.setMsg('좋아요! <b>' + jp.count + ' / ' + jp.attempts + '회</b> — 다시 점프하세요!');
          }
        }
      }
      return {
        unit: meta.unit,
        start: function () { ctx.setMsg(meta.startMsg); ctx.setState('🦘 0 / ' + jp.attempts + '회'); },
        update: function (now, a, f) {
          if (f && f.valid) { feedJumpY(f.hipY, now); return; }
          if (!a) return;
          var enter = Math.max(0.0025, a.floor * 2.5);
          if (a.energy > enter * 0.5) feedJumpY(a.cy, now);
        },
        overlayInfo: function () { return { baseY: jp.baseY, estY: jp.estY }; },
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

    /* ---------------- 체조 (8동작 자세 인식 · A) ---------------- */
    if (mode === 'stretch') {
      var st = { idx: 0, startedAt: null, ok: 0, poseOk: false, quietMs: 0, burstE: 0, lowerBurst: 0, upperBurst: 0, lastTick: 0, cand: {}, hold: {} };
      function pose() { return STRETCH_POSES[st.idx]; }
      function showPose() {
        var p = pose();
        ctx.setPoseCard('<div class="cpc-emoji">' + p.emoji + '</div><div class="cpc-name">' + esc(p.name) + '</div><div class="cpc-desc">' + esc(p.desc) + '</div><div class="cpc-ok" id="camPoseOk"></div>');
        ctx.setState('동작 ' + (st.idx + 1) + ' / ' + STRETCH_POSES.length);
      }
      function beginPose(i, now) {
        st.idx = i; st.startedAt = now; st.poseOk = false; st.quietMs = 0; st.burstE = 0; st.lowerBurst = 0; st.upperBurst = 0; st.cand = {}; st.hold = {};
        if (i >= STRETCH_POSES.length) { finishStretch(); return; }
        var p = pose();
        showPose();
        ctx.say(p.name + '. ' + p.desc);
      }
      function poseSuccess(now) {
        if (st.poseOk) return;
        st.poseOk = true; st.ok++;
        ctx.setCount(st.ok);
        ctx.flash('✅');
        ctx.say('좋아요! ' + pose().name + ' 성공!');
        ctx.sfx('good');
        var okEl = document.getElementById('camPoseOk');
        if (okEl) okEl.innerHTML = '✅ 성공!';
        ctx.setMsg('✅ <b>성공!</b> 잠시 유지하다 다음 동작으로 넘어갑니다.');
      }
      function finishStretch() {
        ctx.done({
          icon: '🧘', title: '체조를 모두 마쳤어요!',
          scoreText: '성공 ' + st.ok + ' / ' + STRETCH_POSES.length + ' 동작', score: null,
          msg: '카메라로 자세를 확인해 ' + st.ok + '개 동작을 성공했어요!'
        }, { value: st.ok, unit: '동작', score: st.ok });
      }
      function condMotion(p, a, f, dtMs) {
        // 자세 엔진이 있으면 관절 기반, 없으면 모션 에너지 기반
        if (f && f.valid) {
          if (p.key === 'armsUp') return f.armsUp;
          if (p.key === 'armsSide') return f.armsSide;
          if (p.key === 'bend') return (f.torso < (st.torsoRef || 99) * 0.62) || (f.noseY > f.hMid.y - 0.02);
          if (p.key === 'legRaise') return f.raiseL || f.raiseR;
        }
        if (p.key === 'armsUp' || p.key === 'armsSide') return st.upperBurst > Math.max(0.006, (a ? a.floor : 0.002) * 3);
        if (p.key === 'legRaise' || p.key === 'ankleRoll') return st.lowerBurst > Math.max(0.005, (a ? a.floor : 0.002) * 2.5);
        if (p.key === 'bend') return st.burstE > Math.max(0.007, (a ? a.floor : 0.002) * 3.5);
        if (p.key === 'headTurn' || p.key === 'shoulderRoll') return st.upperBurst > Math.max(0.005, (a ? a.floor : 0.002) * 2.5);
        return st.burstE > Math.max(0.006, (a ? a.floor : 0.002) * 3);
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
          // 모션 에너지 누적 (창 내 최대치)
          if (a) {
            st.burstE = Math.max(st.burstE, a.energy);
            if (a.energy > Math.max(0.003, a.floor * 2.5)) {
              st.upperBurst = Math.max(st.upperBurst, a.upperE);
              st.lowerBurst = Math.max(st.lowerBurst, a.lowerE);
            }
            if (a.energy < Math.max(0.003, a.floor * 2.2)) st.quietMs += dt; else st.quietMs = 0;
          }
          if (f && f.valid && f.torso) st.torsoRef = Math.max(f.torso, (st.torsoRef || 0) * 0.999);
          var el = (now - st.startedAt) / 1000;
          var sec = p.sec || 12;
          ctx.setTimeText(Math.max(0, Math.ceil(sec - el)) + '초');
          ctx.setGauge(clamp(1 - el / sec, 0, 1));
          if (!st.poseOk) {
            if (p.key === 'breathe') {
              if (st.quietMs >= 2200) poseSuccess(now);
            } else if (condMotion(p, a, f, dt)) {
              st.hold[p.key] = (st.hold[p.key] || 0) + 1;
              if (st.hold[p.key] >= 2) poseSuccess(now);
            } else {
              st.hold[p.key] = 0;
            }
          }
          if (el >= sec) beginPose(st.idx + 1, now);
        },
        getClock: function () { return null; }, // update()에서 직접 표시
        debug: function () { return { idx: st.idx, ok: st.ok, poseOk: st.poseOk, burstE: st.burstE }; },
        overlayInfo: function () { return {}; },
        result: function () {
          return { icon: '🧘', title: '체조 완료!', scoreText: '성공 ' + st.ok + ' / ' + STRETCH_POSES.length + ' 동작', score: null, msg: '' };
        },
        recordValue: function () { return { value: st.ok, unit: '동작', score: st.ok }; }
      };
    }

    /* ---------------- 9988 타타타 음악체조 (구령 따라 하기 · A) ---------------- */
    if (mode === 'rhythm') {
      var rh = { ok: 0, idx: -1, cmdStart: 0, windowMs: 2500, done: false, burstE: 0, upperBurst: 0, centerBurst: 0, quiet: 0, hit: false, lastTick: 0 };
      function nextCmd(now) {
        var prevIdx = rh.idx;
        var i = Math.floor(Math.random() * RHYTHM_COMMANDS.length);
        if (i === prevIdx) i = (i + 1) % RHYTHM_COMMANDS.length;
        rh.idx = i; rh.cmdStart = now; rh.done = false; rh.burstE = 0; rh.upperBurst = 0; rh.centerBurst = 0; rh.hit = false;
        var c = RHYTHM_COMMANDS[i];
        ctx.setPoseCard('<div class="cpc-emoji">' + c.emoji + '</div><div class="cpc-name">' + esc(c.label) + '</div><div class="cpc-desc">화면의 동작을 따라 해 보세요!</div><div class="cpc-ok" id="camPoseOk"></div>');
        ctx.say(c.say);
      }
      function hitCmd(now) {
        if (rh.hit) return;
        rh.hit = true; rh.ok++;
        ctx.setCount(rh.ok);
        ctx.flash('✅');
        ctx.say('좋아요! ' + koCount(rh.ok) + '!');
        ctx.sfx('good');
        var okEl = document.getElementById('camPoseOk');
        if (okEl) okEl.innerHTML = '✅ 성공!';
        ctx.setMsg('✅ <b>성공!</b> 다음 동작을 준비하세요.');
      }
      function cond(rhythmCmd, a, f) {
        if (f && f.valid) {
          if (rhythmCmd.key === 'armsUp') return f.armsUp;
          if (rhythmCmd.key === 'clap') return f.clap;
          if (rhythmCmd.key === 'bend') return (f.torso < (rh.torsoRef || 99) * 0.62) || (f.noseY > f.hMid.y - 0.02);
          if (rhythmCmd.key === 'rhythm') return rh.burstE > Math.max(0.004, (a ? a.floor : 0.002) * 2.2);
        }
        if (rhythmCmd.key === 'armsUp') return rh.upperBurst > Math.max(0.006, (a ? a.floor : 0.002) * 3);
        if (rhythmCmd.key === 'clap') return rh.centerBurst > Math.max(0.003, (a ? a.floor : 0.002) * 2);
        if (rhythmCmd.key === 'bend') return rh.burstE > Math.max(0.007, (a ? a.floor : 0.002) * 3.5);
        return rh.burstE > Math.max(0.004, (a ? a.floor : 0.002) * 2.2);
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
          if (f && f.valid && f.torso) rh.torsoRef = Math.max(f.torso, (rh.torsoRef || 0) * 0.999);
          var c = RHYTHM_COMMANDS[rh.idx];
          if (!rh.hit && now - rh.cmdStart > 350 && cond(c, a, f)) hitCmd(now);
          if (now - rh.cmdStart > rh.windowMs) nextCmd(now);
        },
        debug: function () { return { ok: rh.ok, idx: rh.idx, hit: rh.hit }; },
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

    /* ---------------- B등급: 활동량 보조 측정 ---------------- */
    if (mode === 'activity') {
      var ac = { bursts: 0, lastBurst: 0, lastAt: 0, sumE: 0, n: 0, peak: 0, activeMs: 0, lastTick: 0 };
      return {
        unit: meta.unit,
        start: function () { ctx.setMsg('카메라가 <b>몸의 움직임</b>을 보조 측정합니다. 자유롭게 움직여 보세요!'); },
        update: function (now, a, f) {
          if (!a) return;
          var dt = ac.lastTick ? Math.min(200, now - ac.lastTick) : 16;
          ac.lastTick = now;
          ac.sumE += a.energy; ac.n++;
          if (a.energy > ac.peak) ac.peak = a.energy;
          var enter = Math.max(0.003, a.floor * 2.5);
          if (a.energy > enter) {
            ac.activeMs += dt;
            if (now - ac.lastBurst > 420) {
              ac.bursts++; ac.lastBurst = now;
              ctx.setCount(ac.bursts);
              ctx.sfx('pop'); ctx.flash('✨');
              var score = activityScore();
              ctx.setMsg('움직임 <b>' + ac.bursts + '회</b> · 활동 점수 <b>' + score + '점</b>');
            }
          }
          if (f && f.valid) ac.activeMs += dt * 0.5;
        },
        debug: function () { return { bursts: ac.bursts, avgE: ac.n ? ac.sumE / ac.n : 0, score: activityScore() }; },
        overlayInfo: function () { return {}; },
        getClock: function () { return null; },
        result: function () {
          var score = activityScore();
          return {
            icon: '🤸', title: '움직임 보조 측정 완료!',
            scoreText: '활동 점수 ' + score + '점', score: score,
            msg: '카메라가 움직임 ' + ac.bursts + '회를 보조 측정했어요! (활동 점수 ' + score + '점)'
          };
        },
        recordValue: function () { return { value: ac.bursts, unit: '회', score: activityScore() }; }
      };
      function activityScore() {
        var avg = ac.n ? ac.sumE / ac.n : 0;
        var sc = Math.round(avg * 650 + ac.bursts * 2.2 + (ac.activeMs / 1000) * 1.2);
        return clamp(sc, 0, 100);
      }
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

  function drawSkeleton(c2, L, m) {
    c2.lineCap = 'round'; c2.lineJoin = 'round';
    for (var pass = 0; pass < 2; pass++) {
      c2.strokeStyle = pass === 0 ? 'rgba(255,255,255,0.85)' : '#22d3ee';
      c2.lineWidth = pass === 0 ? 12 : 6;
      c2.beginPath();
      for (var i = 0; i < POSE_CONN.length; i++) {
        var a = L[POSE_CONN[i][0]], b = L[POSE_CONN[i][1]];
        if (!a || !b) continue;
        if ((a.visibility != null && a.visibility < 0.3) || (b.visibility != null && b.visibility < 0.3)) continue;
        var p1 = mapPt(m, a.x, a.y), p2 = mapPt(m, b.x, b.y);
        c2.moveTo(p1.x, p1.y); c2.lineTo(p2.x, p2.y);
      }
      c2.stroke();
    }
    var keys = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
    for (var k = 0; k < keys.length; k++) {
      var q = L[keys[k]]; if (!q) continue;
      var pp = mapPt(m, q.x, q.y);
      c2.beginPath(); c2.arc(pp.x, pp.y, 9, 0, Math.PI * 2);
      c2.fillStyle = '#facc15'; c2.fill();
      c2.lineWidth = 3; c2.strokeStyle = '#0f172a'; c2.stroke();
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
      '<div class="cam-hint">' + meta.hint + '<span class="cam-grade-tag ' + grade.toLowerCase() + '">' +
        (grade === 'A' ? '🎯 A등급 · 카메라 핵심 측정' : '🤝 B등급 · 카메라 보조 측정') + '</span></div>',
      '<div class="cam-stage" id="camStage">',
      '  <video id="camVideo" class="cam-video" autoplay playsinline muted></video>',
      '  <canvas id="camCanvas" class="cam-overlay"></canvas>',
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
      startBtn: wrap.querySelector('#camStartBtn'),
      nextBtn: wrap.querySelector('#camNextBtn'),
      touchBtn: wrap.querySelector('#camTouchBtn'),
      devSel: wrap.querySelector('#camDeviceSel')
    };
    var c2d = refs.canvas.getContext('2d');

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

    function forceMotionEngine() {
      try {
        var q = new URLSearchParams(location.search).get('cam_engine');
        if (q === 'motion') return true;
        return localStorage.getItem('maeumon_cam_engine') === 'motion';
      } catch (e) { return false; }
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
      refs.quad.classList.remove('hidden');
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
        drawSkeleton(c2d, lastPoseLm, m);
      } else if (lastMotion) {
        var info = modeObj && modeObj.overlayInfo ? modeObj.overlayInfo() : null;
        drawMotionGuide(c2d, lastMotion, m, w, h, meta.mode, info);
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
            refs.quad.classList.remove('hidden');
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
          // 디버그 스냅샷(검증용)
          LIVE.mode = meta.mode; LIVE.grade = grade; LIVE.engine = engine;
          LIVE.poseState = poseState; LIVE.running = running; LIVE.counting = counting;
          LIVE.energy = a ? a.energy : 0; LIVE.cx = a ? a.cx : null; LIVE.cy = a ? a.cy : null;
          LIVE.topY = a ? a.topY : null;
          LIVE.count = refs.count ? Number(refs.count.textContent) || 0 : 0;
          LIVE.debug = modeObj.debug ? modeObj.debug() : null;
          LIVE.hasPose = !!(engine === 'pose' && f);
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
      stopStream();
      try { if (poseObj && poseObj.close) poseObj.close(); } catch (e) {}
      poseObj = null; poseState = 'failed';
      try { if (navigator.mediaDevices && navigator.mediaDevices.removeEventListener) navigator.mediaDevices.removeEventListener('devicechange', onDeviceChange); } catch (e) {}
      removeInfoFilter();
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

  var LIVE = { mode: null, grade: null, engine: 'motion', poseState: 'idle', running: false, counting: false, energy: 0, cx: null, cy: null, topY: null, count: 0, debug: null, hasPose: false };

  /* ============================================================
     8. 공개 API
     ============================================================ */
  function gradeOf(id) {
    var m = META[id];
    return m ? { grade: m.grade, mode: m.mode, unit: m.unit, duration: m.duration || 0 } : null;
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
      out.push({ id: k, grade: META[k].grade, mode: META[k].mode, unit: META[k].unit, duration: META[k].duration || 0 });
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
    _live: function () { return LIVE; },
    _version: '3.2'
  };
})();
