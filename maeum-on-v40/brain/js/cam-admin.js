/* ============================================================
   cam-admin.js — 마음On v4.0 🎮 카메라 콘텐츠 통합 관리자 모드 (PIN 1234)
   ------------------------------------------------------------
   · 판정 정확도 슬라이더: 0% ~ 100% (5% 단위, 기본값 80%)
   · 저장 키: maeumon_cam_accuracy_pct
   · 카메라 게임 목록 상단 ⚙ 버튼 · 메인 숨은 관리자(5회 터치)에서 진입
   · 저장하면 window 이벤트 'maeumon-cam-accuracy-change' 로
     camera-pose.js 의 각 게임 hitThreshold 가 실시간 연동된다.
   ============================================================ */
(function () {
  'use strict';

  var KEY = 'maeumon_cam_accuracy_pct';
  var DEFAULT_PCT = 80;
  var PIN = '1234';
  var STEP = 5;

  function snap(v) {
    v = Number(v);
    if (!isFinite(v)) v = DEFAULT_PCT;
    v = Math.round(v / STEP) * STEP;
    return Math.min(100, Math.max(0, v));
  }

  function getPct() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw == null || raw === '') return DEFAULT_PCT;
      return snap(raw);
    } catch (e) { return DEFAULT_PCT; }
  }

  function setPct(v) {
    var p = snap(v);
    try { localStorage.setItem(KEY, String(p)); } catch (e) {}
    try {
      window.dispatchEvent(new CustomEvent('maeumon-cam-accuracy-change', { detail: { pct: p } }));
    } catch (e) {}
    return p;
  }

  /* ---------- 스타일 (자체 주입 — 어떤 페이지에서 열어도 동일) ---------- */
  function injectStyle() {
    if (document.getElementById('camAdminStyle')) return;
    var st = document.createElement('style');
    st.id = 'camAdminStyle';
    st.textContent = [
      '.cma-back{position:fixed;inset:0;z-index:99990;background:rgba(15,23,42,.72);display:flex;align-items:center;justify-content:center;padding:2vh 2vw;font-family:"Malgun Gothic","Apple SD Gothic Neo",sans-serif;}',
      '.cma-card{width:min(94vw,820px);max-height:94vh;overflow:auto;background:#fff;border-radius:26px;box-shadow:0 24px 70px rgba(0,0,0,.45);padding:clamp(18px,3vh,34px) clamp(18px,3vw,40px);color:#0f172a;}',
      '.cma-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;}',
      '.cma-title{font-size:clamp(22px,3.2vh,34px);font-weight:900;color:#0f172a;margin:0;}',
      '.cma-x{border:0;background:#e2e8f0;color:#334155;border-radius:999px;font-weight:900;font-size:clamp(18px,2.4vh,24px);padding:8px 18px;cursor:pointer;}',
      '.cma-sub{font-size:clamp(15px,2vh,20px);color:#475569;font-weight:700;line-height:1.5;margin:0 0 14px;}',
      '.cma-pin-dots{display:flex;justify-content:center;gap:14px;margin:18px 0 8px;}',
      '.cma-dot{width:22px;height:22px;border-radius:50%;border:3px solid #94a3b8;background:#fff;}',
      '.cma-dot.on{background:#0d9488;border-color:#0d9488;}',
      '.cma-pin-msg{text-align:center;font-size:18px;font-weight:800;color:#dc2626;min-height:24px;margin-bottom:6px;}',
      '.cma-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;max-width:420px;margin:0 auto;}',
      '.cma-key{border:0;border-radius:16px;background:#f1f5f9;box-shadow:0 3px 0 #cbd5e1;font-size:clamp(24px,4vh,34px);font-weight:900;color:#0f172a;padding:clamp(10px,2vh,18px) 0;cursor:pointer;}',
      '.cma-key:active{transform:translateY(2px);box-shadow:0 1px 0 #cbd5e1;}',
      '.cma-key.alt{background:#fef3c7;box-shadow:0 3px 0 #fcd34d;font-size:clamp(15px,2.2vh,20px);}',
      '.cma-key.ok{background:#ccfbf1;box-shadow:0 3px 0 #5eead4;font-size:clamp(15px,2.2vh,20px);}',
      '.cma-val{text-align:center;font-size:clamp(34px,6.4vh,64px);font-weight:900;color:#0d9488;margin:6px 0 2px;letter-spacing:-1px;}',
      '.cma-val small{font-size:.42em;color:#64748b;font-weight:800;display:block;margin-top:2px;}',
      '.cma-slider{width:100%;height:44px;accent-color:#0d9488;cursor:pointer;margin:8px 0 2px;}',
      '.cma-scale{display:flex;justify-content:space-between;font-size:14px;font-weight:800;color:#94a3b8;padding:0 2px;}',
      '.cma-note{background:#f0fdfa;border:2px solid #99f6e4;border-radius:14px;padding:12px 16px;font-size:clamp(14px,1.9vh,18px);font-weight:700;color:#115e59;line-height:1.55;margin-top:12px;}',
      '.cma-actions{display:flex;gap:12px;justify-content:flex-end;margin-top:18px;}',
      '.cma-btn{border:0;border-radius:16px;padding:clamp(12px,2vh,16px) clamp(20px,3vw,32px);font-size:clamp(17px,2.4vh,22px);font-weight:900;cursor:pointer;}',
      '.cma-btn.cancel{background:#e2e8f0;color:#334155;}',
      '.cma-btn.save{background:#0d9488;color:#fff;box-shadow:0 4px 0 #0f766e;}',
      '.cma-btn.save:active{transform:translateY(2px);box-shadow:0 2px 0 #0f766e;}'
    ].join('\n');
    document.head.appendChild(st);
  }

  var modal = null;
  var st = { authed: false, pinInput: '', sliderVal: getPct(), onSave: null, opts: {} };

  function close() {
    if (modal && modal.parentNode) modal.parentNode.removeChild(modal);
    modal = null;
  }

  function renderPin() {
    modal.innerHTML =
      '<div class="cma-card" role="dialog" aria-modal="true" aria-label="카메라 판정 관리자 인증">' +
        '<div class="cma-head"><h3 class="cma-title">🔒 카메라 판정 관리자</h3><button type="button" class="cma-x" data-cma="close">✕ 닫기</button></div>' +
        '<p class="cma-sub">관리자 비밀번호(PIN) 4자리를 눌러 주세요.</p>' +
        '<div class="cma-pin-dots" id="cmaDots">' + [0, 1, 2, 3].map(function (i) { return '<i class="cma-dot' + (i < st.pinInput.length ? ' on' : '') + '"></i>'; }).join('') + '</div>' +
        '<div class="cma-pin-msg" id="cmaPinMsg"></div>' +
        '<div class="cma-pad">' +
          [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button type="button" class="cma-key" data-cma="key" data-k="' + n + '">' + n + '</button>'; }).join('') +
          '<button type="button" class="cma-key alt" data-cma="del">⌫ 지움</button>' +
          '<button type="button" class="cma-key" data-cma="key" data-k="0">0</button>' +
          '<button type="button" class="cma-key ok" data-cma="enter">확인</button>' +
        '</div>' +
      '</div>';
  }

  function renderSlider() {
    st.sliderVal = getPct();
    modal.innerHTML =
      '<div class="cma-card" role="dialog" aria-modal="true" aria-label="카메라 판정 정확도 설정">' +
        '<div class="cma-head"><h3 class="cma-title">⚙ 카메라 콘텐츠 통합 관리자</h3><button type="button" class="cma-x" data-cma="close">✕ 닫기</button></div>' +
        '<p class="cma-sub">모든 카메라 AR 게임의 <b>동작 판정 기준</b>을 한 번에 조절합니다. (0%~100% · 5% 단위 · 기본 80%)</p>' +
        '<div class="cma-val" id="cmaVal">판정 기준: ' + st.sliderVal + '%<small>높을수록 엄격 · 낮을수록 관대</small></div>' +
        '<input type="range" class="cma-slider" id="cmaSlider" min="0" max="100" step="' + STEP + '" value="' + st.sliderVal + '" aria-label="판정 정확도" />' +
        '<div class="cma-scale"><span>0% (관대)</span><span>50%</span><span>80% (기본)</span><span>100% (엄격)</span></div>' +
        '<div class="cma-note">🎯 <b>엄격(높은 %)</b>: 팔을 더 높이·크게 들어야 성공하고, 반동·살짝 움직임·반대 방향은 성공으로 세지 않습니다.<br>🙌 <b>관대(낮은 %)</b>: 동작이 작아도 성공으로 인정합니다. 어르신 컨디션에 맞게 조절해 주세요.</div>' +
        '<div class="cma-actions">' +
          '<button type="button" class="cma-btn cancel" data-cma="close">취소</button>' +
          '<button type="button" class="cma-btn save" data-cma="save">저장</button>' +
        '</div>' +
      '</div>';
    var sl = modal.querySelector('#cmaSlider');
    var val = modal.querySelector('#cmaVal');
    sl.addEventListener('input', function () {
      st.sliderVal = snap(sl.value);
      val.innerHTML = '판정 기준: ' + st.sliderVal + '%<small>높을수록 엄격 · 낮을수록 관대</small>';
    });
  }

  function render() {
    if (!modal) return;
    if (!st.authed) renderPin(); else renderSlider();
  }

  function open(opts) {
    opts = opts || {};
    injectStyle();
    close();
    st.authed = !!opts.authed;
    st.pinInput = '';
    st.onSave = opts.onSave || null;
    st.opts = opts;
    modal = document.createElement('div');
    modal.className = 'cma-back';
    modal.id = 'camAdminModal';
    modal.addEventListener('click', function (ev) {
      if (ev.target === modal) { close(); return; }
      var el = ev.target.closest ? ev.target.closest('[data-cma]') : null;
      if (!el) return;
      var act = el.getAttribute('data-cma');
      if (act === 'close') { close(); return; }
      if (!st.authed) {
        if (act === 'key') {
          if (st.pinInput.length < 4) st.pinInput += el.getAttribute('data-k');
          if (st.pinInput.length === 4) {
            if (st.pinInput === PIN) { st.authed = true; render(); }
            else {
              st.pinInput = '';
              render();
              var m = modal.querySelector('#cmaPinMsg'); if (m) m.textContent = '비밀번호가 틀렸어요. 다시 눌러 주세요.';
            }
          } else render();
        } else if (act === 'del') { st.pinInput = st.pinInput.slice(0, -1); render(); }
        else if (act === 'enter') {
          if (st.pinInput === PIN) { st.authed = true; render(); }
          else { st.pinInput = ''; render(); var m2 = modal.querySelector('#cmaPinMsg'); if (m2) m2.textContent = '비밀번호 4자리를 눌러 주세요.'; }
        }
        return;
      }
      if (act === 'save') {
        var p = setPct(st.sliderVal);
        close();
        if (typeof st.onSave === 'function') { try { st.onSave(p); } catch (e) {} }
      }
    });
    document.body.appendChild(modal);
    render();
  }

  window.CamAdmin = {
    KEY: KEY,
    PIN: PIN,
    DEFAULT_PCT: DEFAULT_PCT,
    getPct: getPct,
    setPct: setPct,
    open: open,
    close: close,
    isAuthed: function () { return !!st.authed; }
  };
})();
