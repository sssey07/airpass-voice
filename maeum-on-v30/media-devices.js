/* ============================================================
   마음On v3.1 — 카메라 · 마이크 장치 선택 (안드로이드 박스 USB 웹캠 지원)
   ------------------------------------------------------------
   · 안드로이드 박스(TV Box)에는 내장 카메라·마이크가 없으므로 USB 웹캠(UVC)·USB 마이크를
     붙여 건강체크(카메라)와 할머니비서(마이크)에 쓴다.
   · navigator.mediaDevices.enumerateDevices() 로 연결된 모든 카메라/마이크를 보여 주고,
     고른 장치(deviceId)를 localStorage 에 저장한다.
   · getUserMedia 를 감싸 저장된 deviceId 를 우선 적용하고, 실패하면 deviceId 없이
     { video: true } 로 한 번 더 시도한다 (facingMode:'user' 고정 때문에 USB 웹캠 열기가
     실패하는 문제 방지).
   · usb.device 연결/분리(devicechange) 시 목록을 자동 갱신한다.
   ============================================================ */
(function () {
  'use strict';
  var CAM_KEY = 'maeumon_cam_device_id';
  var MIC_KEY = 'maeumon_mic_device_id';

  function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }

  function isExternal(d) {
    return /usb|webcam|web cam|uvc|external|logitech|hd camera|camera hd|fhd/i.test(d.label || '');
  }

  async function listDevices() {
    var out = { video: [], audio: [], native: null };
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        var all = await navigator.mediaDevices.enumerateDevices();
        all.forEach(function (d) {
          if (d.kind === 'videoinput') out.video.push({ id: d.deviceId, label: d.label || '', external: isExternal(d) });
          if (d.kind === 'audioinput') out.audio.push({ id: d.deviceId, label: d.label || '', external: /usb/i.test(d.label || '') });
        });
      }
    } catch (e) {}
    try {
      var TvNet = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TvNet;
      if (TvNet && TvNet.mediaDevices) out.native = await TvNet.mediaDevices();
    } catch (e) {}
    return out;
  }

  async function autoPickCamera() {
    if (lsGet(CAM_KEY)) return lsGet(CAM_KEY);
    var list = await listDevices();
    var cam = list.video.find(function (d) { return d.external; }) || list.video[0];
    if (cam && cam.id) { lsSet(CAM_KEY, cam.id); return cam.id; }
    return '';
  }

  function saveCamera(id) { lsSet(CAM_KEY, id); }
  function saveMic(id) { lsSet(MIC_KEY, id); }
  function getCamera() { return lsGet(CAM_KEY); }
  function getMic() { return lsGet(MIC_KEY); }

  /* ---------- getUserMedia 패치: 저장 장치 우선 → 실패 시 제약 없는 폴백 ---------- */
  var patched = window.__maeumMediaPatched === true;
  if (!patched && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    var origGum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async function (constraints) {
      var c = constraints ? JSON.parse(JSON.stringify(constraints)) : {};
      var camId = lsGet(CAM_KEY);
      var micId = lsGet(MIC_KEY);
      if (c.video && typeof c.video === 'object' && !c.video.deviceId && camId) {
        c.video.deviceId = { ideal: camId }; // exact 아님 → 장치가 빠져도 다른 카메라로 대체
      }
      if (c.audio && typeof c.audio === 'object' && !c.audio.deviceId && micId) {
        c.audio.deviceId = { ideal: micId };
      }
      try {
        return await origGum(c);
      } catch (err) {
        // deviceId·facingMode 때문에 USB 웹캠이 열리지 않는 경우 → 제약 없는 폴백
        var fallback = {};
        if (constraints && constraints.video) fallback.video = true;
        if (constraints && constraints.audio) fallback.audio = true;
        if (!fallback.video && !fallback.audio) throw err;
        return await origGum(fallback);
      }
    };
    window.__maeumMediaPatched = true;
  }

  /* ---------- 장치 선택 패널 ---------- */
  var panel = null;
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  }

  function ensurePanel() {
    if (panel) return panel;
    panel = el('div', 'maeum-media-backdrop');
    panel.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(20,16,12,.6);display:none;align-items:center;justify-content:center;padding:16px;';
    panel.innerHTML = [
      '<div style="width:min(92vw,640px);max-height:90vh;overflow:auto;background:#fffdf8;border:2px solid #d7ccb8;border-radius:20px;padding:18px 20px;font-family:\'Malgun Gothic\',sans-serif;color:#1f1a15;">',
      '  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #d7ccb8;padding-bottom:10px;margin-bottom:12px;">',
      '    <strong style="font-size:1.15rem;">🎥 카메라 · 마이크 장치 선택</strong>',
      '    <button type="button" data-mm-close style="background:#efe7d8;border:1.5px solid #c9bca6;border-radius:10px;padding:6px 12px;font-weight:700;cursor:pointer;">닫기</button>',
      '  </div>',
      '  <p style="margin:0 0 10px;font-size:.9rem;color:#6b5e50;line-height:1.5;">안드로이드 박스(TV Box)에서는 PC용 USB 웹캠(카메라 + USB 마이크)을 꽂으면 아래 목록에 나타납니다. USB 장치는 자동으로 우선 선택됩니다.</p>',
      '  <label style="display:block;font-weight:800;margin:8px 0 4px;">📷 카메라 (건강체크)</label>',
      '  <select data-mm-cam style="width:100%;padding:9px 10px;border:1.5px solid #c9bca6;border-radius:10px;font-weight:700;background:#fff;"></select>',
      '  <label style="display:block;font-weight:800;margin:12px 0 4px;">🎤 마이크 (음성 대화 · 건강체크)</label>',
      '  <select data-mm-mic style="width:100%;padding:9px 10px;border:1.5px solid #c9bca6;border-radius:10px;font-weight:700;background:#fff;"></select>',
      '  <div data-mm-status style="margin-top:12px;font-size:.88rem;color:#145143;background:#e3f1ea;border:1.5px solid #afd3c1;border-radius:12px;padding:9px 12px;line-height:1.45;"></div>',
      '  <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;">',
      '    <button type="button" data-mm-refresh style="background:#1c5d47;color:#fff;border:none;border-radius:10px;padding:9px 14px;font-weight:800;cursor:pointer;">🔄 목록 새로고침</button>',
      '    <button type="button" data-mm-test style="background:#efe7d8;color:#1f1a15;border:1.5px solid #c9bca6;border-radius:10px;padding:9px 14px;font-weight:800;cursor:pointer;">📷 카메라 미리보기 테스트</button>',
      '    <button type="button" data-mm-save style="background:#1c5d47;color:#fff;border:none;border-radius:10px;padding:9px 14px;font-weight:800;cursor:pointer;">설정 저장</button>',
      '  </div>',
      '  <video data-mm-preview autoplay playsinline muted style="width:100%;margin-top:12px;border-radius:12px;background:#1f1a15;display:none;transform:scaleX(-1);"></video>',
      '</div>'
    ].join('');
    document.body.appendChild(panel);
    panel.addEventListener('click', function (e) { if (e.target === panel) closePanel(); });
    panel.querySelector('[data-mm-close]').addEventListener('click', closePanel);
    panel.querySelector('[data-mm-refresh]').addEventListener('click', function () { fill(); });
    panel.querySelector('[data-mm-save]').addEventListener('click', function () {
      saveCamera(panel.querySelector('[data-mm-cam]').value);
      saveMic(panel.querySelector('[data-mm-mic]').value);
      status('✅ 저장했습니다. 건강체크·음성 대화 화면을 다시 열면 선택한 장치를 씁니다.');
    });
    panel.querySelector('[data-mm-test]').addEventListener('click', async function () {
      var v = panel.querySelector('[data-mm-preview]');
      var camId = panel.querySelector('[data-mm-cam]').value;
      try {
        if (v.srcObject) { v.srcObject.getTracks().forEach(function (t) { t.stop(); }); }
        var s = await navigator.mediaDevices.getUserMedia(camId ? { video: { deviceId: { ideal: camId } } } : { video: true });
        v.srcObject = s;
        v.style.display = 'block';
        status('✅ 카메라 화면이 나오면 정상입니다.');
      } catch (e) {
        status('❌ 카메라를 열 수 없습니다: ' + ((e && e.message) || e) + ' — USB 케이블·권한을 확인해 주세요.');
      }
    });
    return panel;
  }

  function status(t) {
    var s = panel && panel.querySelector('[data-mm-status]');
    if (s) s.textContent = t;
  }

  async function fill() {
    ensurePanel();
    var list = await listDevices();
    var camSel = panel.querySelector('[data-mm-cam]');
    var micSel = panel.querySelector('[data-mm-mic]');
    var curCam = lsGet(CAM_KEY);
    var curMic = lsGet(MIC_KEY);
    camSel.innerHTML = '';
    micSel.innerHTML = '';
    var autoCam = el('option', null, '자동 (연결된 카메라 · USB 웹캠 우선)');
    autoCam.value = '';
    camSel.appendChild(autoCam);
    list.video.forEach(function (d, i) {
      var o = el('option', null, (d.label || ('카메라 ' + (i + 1))) + (d.external ? ' · USB' : ''));
      o.value = d.id;
      camSel.appendChild(o);
    });
    var autoMic = el('option', null, '자동 (기본 마이크 · USB 마이크 우선)');
    autoMic.value = '';
    micSel.appendChild(autoMic);
    list.audio.forEach(function (d, i) {
      var o = el('option', null, (d.label || ('마이크 ' + (i + 1))) + (d.external ? ' · USB' : ''));
      o.value = d.id;
      micSel.appendChild(o);
    });
    if (!curCam) {
      var ext = list.video.find(function (d) { return d.external; });
      if (ext) curCam = ext.id;
    }
    if (!curMic) {
      var extm = list.audio.find(function (d) { return d.external; });
      if (extm) curMic = extm.id;
    }
    camSel.value = curCam || '';
    micSel.value = curMic || '';
    var lines = [];
    lines.push('카메라 ' + list.video.length + '대 · 마이크 ' + list.audio.length + '개 감지');
    if (list.video.length === 0) lines.push('카메라가 보이지 않습니다. USB 웹캠을 꽂고 [🔄 목록 새로고침]을 눌러 주세요. (안드로이드 박스는 UVC 웹캠을 지원합니다)');
    else if (!list.video.some(function (d) { return d.external; })) lines.push('USB 웹캠이 감지되지 않았습니다. 내장 카메라만 보입니다.');
    if (list.native && list.native.ok) {
      var usbMic = (list.native.inputs || []).filter(function (x) { return x.usb; });
      lines.push('안드로이드 오디오: ' + (list.native.hasBuiltInMic ? '내장 마이크 있음' : '내장 마이크 없음') + (usbMic.length ? ' · USB 오디오 ' + usbMic.length + '개' : ''));
    }
    status(lines.join(' · '));
  }

  function openPanel() { ensurePanel(); panel.style.display = 'flex'; fill(); }
  function closePanel() {
    if (!panel) return;
    panel.style.display = 'none';
    var v = panel.querySelector('[data-mm-preview]');
    if (v && v.srcObject) { v.srcObject.getTracks().forEach(function (t) { t.stop(); }); v.srcObject = null; v.style.display = 'none'; }
  }

  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', function () {
      if (panel && panel.style.display === 'flex') fill();
    });
  }

  window.MaeumMedia = {
    listDevices: listDevices,
    openPicker: openPanel,
    closePicker: closePanel,
    getCamera: getCamera,
    getMic: getMic,
    saveCamera: saveCamera,
    saveMic: saveMic,
    autoPickCamera: autoPickCamera
  };
})();
