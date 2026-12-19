/* ============================================================
   app.js — 두뇌 튼튼 놀이 목록 화면 · 탭 · 건강나이 측정 탭
   ============================================================ */
(function () {
  'use strict';
  var A = window.BRAIN_APP;
  var CONTENTS = A.CONTENTS, byId = A.byId;
  var el = A.el, esc = A.esc;

  var ZONE = (function () {
    try {
      var z = (new URLSearchParams(location.search).get('zone') || '').toLowerCase();
      return (z === 'aifit' || z === 'playzone') ? z : null;
    } catch (e) { return null; }
  })();
  var SAFE = (window.MAEUM_SAFE === true || window.MAEUM_EDITION === 'safe');

  var state = { tab: 'all', sub: null, zone: ZONE };

  /* ⭐ 스페셜 게임 카드/소개 화면 미리보기 (실제 화투패·슬롯 심볼 벡터) */
  window.SPECIAL_PREVIEW = (function () {
    function hw(id, cls) { return '<span class="sp-card ' + (cls || '') + '">' + window.HWATU_ART.svg(id) + '</span>'; }
    function slotSym(name) {
      var S = window.SPECIAL_SLOT;
      return '<span class="sp-sym">' + ((S && S._symbolSvg) ? S._symbolSvg(name) : '') + '</span>';
    }
    return {
      sp01: {
        thumb: function () { return '<div class="sp-thumb sp-gostop">' + hw('m01_gwang') + hw('m08_gwang') + hw('m03_hong') + '<span class="sp-stamp">고!</span></div>'; },
        intro: function () { return '<div class="sp-intro sp-gostop">' + hw('m01_gwang') + hw('m03_gwang') + hw('m08_gwang') + hw('m11_gwang') + hw('m12_gwang') + '<div class="sp-intro-cap">📱 QR 패 컨트롤러 · 🌐 온라인 대전 · 실제 화투 48장</div></div>'; }
      },
      sp02: {
        thumb: function () { return '<div class="sp-thumb sp-seotda">' + hw('m03_gwang') + hw('m08_gwang') + '<span class="sp-stamp">38광땡!</span></div>'; },
        intro: function () { return '<div class="sp-intro sp-seotda">' + hw('m03_gwang') + hw('m08_gwang') + hw('m10_yeol') + hw('m01_gwang') + '<div class="sp-intro-cap">1~10월 20장 · 정식 족보(광땡~망통) · 2~3인 AI 대전</div></div>'; }
      },
      sp03: {
        thumb: function () { return '<div class="sp-thumb sp-slot"><div class="sp-reel-row">' + slotSym('seven') + slotSym('diamond') + slotSym('wild') + '</div></div>'; },
        intro: function () { return '<div class="sp-intro sp-slot"><div class="sp-reel-row">' + slotSym('seven') + slotSym('seven') + slotSym('seven') + slotSym('wild') + slotSym('scatter') + '</div><div class="sp-intro-cap">5릴 × 3단 · 9페이라인 · WILD·SCATTER · 프리 스핀</div></div>'; }
      }
    };
  })();

  var TAB_INFO = {
    all: { color: '#1e293b' },
    brain: { color: '#c9471f' },
    body: { color: '#c2507c' },
    healing: { color: '#80350e' },
    play: { color: '#1e9ccb' },
    measure: { color: '#1f7a6c' }
  };
  var SUBS = {
    brain: ['전두엽', '두정엽', '측두엽', '후두엽'],
    body: ['인지복합형', '신체기능형']
  };

  function refreshTTSButtons() {
    var on = A.isTTSOn();
    var b1 = document.getElementById('ttsToggle'), b2 = document.getElementById('gTtsBtn');
    if (b1) { b1.classList.toggle('on', on); b1.innerHTML = on ? '🔊 음성 안내 켜짐' : '🔇 음성 안내 꺼짐'; }
    if (b2) { b2.classList.toggle('on', on); b2.textContent = on ? '🔊' : '🔇'; }
  }

  function camOf(id) {
    return (window.CameraPose && window.CameraPose.gradeOf) ? window.CameraPose.gradeOf(id) : null;
  }

  function renderSubFilter() {
    var sf = document.getElementById('subFilter');
    if (state.tab === 'camera') {
      sf.className = 'sub-filter show';
      var gi = window.CameraPose;
      var total = (gi && gi.metaList) ? gi.metaList().length : 0;
      var pct = (window.CamAdmin && window.CamAdmin.getPct) ? window.CamAdmin.getPct() : ((gi && gi.getAccuracyPct) ? gi.getAccuracyPct() : 80);
      sf.innerHTML = '<span class="chip active">🎮 카메라 운동 ' + total + '종 — 💪 전신운동 2 · 🙌 상반신운동 3</span>' +
        '<button type="button" class="chip cam-admin-gear" id="camAdminGearBtn" title="PIN 1234 · 판정 정확도 0~100% (기본 80%)">⚙ 판정 관리자 · 판정 기준 ' + pct + '%</button>';
      var gear = document.getElementById('camAdminGearBtn');
      if (gear) gear.addEventListener('click', function () {
        if (!window.CamAdmin) return;
        window.CamAdmin.open({
          onSave: function (p2) {
            if (A.toast) A.toast('카메라 판정 기준을 ' + p2 + '%로 저장했습니다.');
            renderSubFilter();
          }
        });
      });
      return;
    }
    var subs = SUBS[state.tab];
    if (!subs) { sf.className = 'sub-filter'; sf.innerHTML = ''; return; }
    sf.className = 'sub-filter show';
    var html = '<button class="chip' + (state.sub == null ? ' active' : '') + '" data-sub="">전체</button>';
    subs.forEach(function (s) {
      html += '<button class="chip' + (state.sub === s ? ' active' : '') + '" data-sub="' + esc(s) + '">' + (A.CAT_EMOJI[s] || '') + ' ' + esc(s) + '</button>';
    });
    sf.innerHTML = html;
    sf.querySelectorAll('.chip').forEach(function (c) {
      c.addEventListener('click', function () {
        state.sub = c.dataset.sub || null;
        renderSubFilter();
        renderList();
      });
    });
  }

  function specialCardHtml(c) {
    var color = A.colorOf(c);
    var prev = (window.SPECIAL_PREVIEW && window.SPECIAL_PREVIEW[c.id]) ? window.SPECIAL_PREVIEW[c.id].thumb() : '';
    var chips = (c.cgs || []).slice(0, 2).map(function (g) { return '<span class="cc-chip">' + esc(g) + '</span>'; }).join('');
    return '<div class="cc cc-special" role="button" tabindex="0" data-id="' + c.id + '" style="--ac:' + color + '">' +
      '<div class="cc-thumb special">' + prev +
      '<span class="cc-special-badge">' + esc(c.badge || '⭐ 스페셜 게임') + '</span>' +
      '<span class="cc-no">' + (c.no || 1) + '</span>' +
      '<span class="cc-play">▶ 놀기</span></div>' +
      '<div class="cc-body"><div class="cc-name">' + esc(c.name) + '</div>' +
      '<div class="cc-sub"><span class="cc-chip main" style="--ac:' + color + '">' + esc(c.cat) + '</span>' + chips + '</div></div>' +
      '</div>';
  }

  function cardHtml(c) {
    if (c.special) return specialCardHtml(c);
    /* v4.3: 카메라 운동 5종 — 피비서 취향 커스텀 SVG 일러스트 카드 */
    if (c.camArt && window.CameraCards && window.CameraCards.info(c.id)) return window.CameraCards.cardHtml(c);
    var color = A.colorOf(c);
    var thumb = (c.thumbs && c.thumbs[0]) ? 'assets/thumbs/' + esc(c.thumbs[0]) : '';
    var mainChip = (c.cgs && c.cgs.length) ? '<span class="cc-chip main" style="--ac:' + color + '">' + esc(c.cgs[0]) + '</span>' : '';
    var subChip = c.cat ? '<span class="cc-chip">' + (A.CAT_EMOJI[c.cat] || '') + ' ' + esc(c.cat) + '</span>' : '';
    var cam = camOf(c.id);
    var camBadge = cam ? '<span class="cc-cam-badge ' + cam.grade + '">📷 카메라 측정</span>' : '';
    return '<div class="cc" role="button" tabindex="0" data-id="' + c.id + '" style="--ac:' + color + '">' +
      '<div class="cc-thumb">' + (thumb ? '<img loading="lazy" src="' + thumb + '" alt="' + esc(c.name) + '" onerror="this.style.display=\'none\'" />' : '') +
      '<span class="cc-no">' + (c.sec === 'brain' || c.sec === 'body' || c.sec === 'healing' || c.sec === 'play' ? c.no : c.id) + '</span>' +
      camBadge +
      '<span class="cc-play">▶ 놀기</span></div>' +
      '<div class="cc-body"><div class="cc-name">' + esc(c.name) + '</div>' +
      '<div class="cc-sub">' + subChip + mainChip + (cam ? '<span class="cc-chip cam-chip ' + cam.grade + '">' + '📷 카메라 게임' + '</span>' : '') + (c.players ? '<span class="cc-chip">👥 ' + esc(c.players) + '</span>' : '') + '</div></div>' +
      '</div>';
  }

  function zoneContents() {
    return CONTENTS.filter(function (c) {
      if (state.zone === 'aifit' && c.sec === 'special') return false;
      if (state.zone === 'playzone' && c.sec !== 'special') return false;
      return true;
    });
  }

  function updateTabCounts() {
    var base = zoneContents();
    function cnt(fn) { return base.filter(fn).length; }
    var tabs = document.getElementById('tabs');
    if (!tabs) return;
    var map = {
      all: base.length,
      camera: cnt(function (c) { return !!camOf(c.id); }),
      special: cnt(function (c) { return c.sec === 'special'; }),
      brain: cnt(function (c) { return c.sec === 'brain'; }),
      body: cnt(function (c) { return c.sec === 'body'; }),
      healing: cnt(function (c) { return c.sec === 'healing'; }),
      play: cnt(function (c) { return c.sec === 'play'; }),
      measure: 12
    };
    tabs.querySelectorAll('.tab').forEach(function (t) {
      var sm = t.querySelector('small');
      if (sm && map[t.dataset.tab] != null) sm.textContent = map[t.dataset.tab];
    });
  }

  function setupZoneUi() {
    var badge = document.getElementById('editionBadge');
    if (badge) {
      badge.textContent = SAFE ? '🏬 마음On 프로 v4.3.1' : '온라인 v2.9-online';
      badge.classList.add(SAFE ? 'safe' : 'proto');
    }
    var brand = document.getElementById('brainBrandTitle');
    var tabs = document.getElementById('tabs');
    var notice = document.getElementById('zoneNotice');
    if (state.zone === 'aifit') {
      if (brand) brand.innerHTML = '🧠 아이핏 9988 핸디형 <span class="brand-sub">뇌운동·몸운동·힐링·플레이·건강나이</span>';
      var sp = tabs && tabs.querySelector('.tab[data-tab="special"]');
      if (sp) sp.style.display = 'none';
      if (notice) {
        notice.className = 'zone-notice';
        notice.innerHTML = '🧠 <b>아이핏 9988 핸디형</b> · 뇌운동 18 · 몸운동 13 · 힐링 11 · 플레이 47 · 건강나이 측정 12 · 🎮📷 <b>카메라 운동 5종</b> — 💪 전신운동 2(<b>허리건강</b>·<b>다리건강</b>) · 🙌 상반신운동 3(<b>목건강</b>·<b>덩실덩실 체조</b>·<b>어깨튼튼</b>) · 점수·성공도 % · ⏹ 중간에 그만하기 · 📱 폰으로 보기(MediaPipe 골격·원격 시작/중단) — 1회 참여 완료 시 <b>참여 누적 포인트 +200P</b>가 적립됩니다.';
      }
    } else if (state.zone === 'playzone') {
      if (brand) brand.innerHTML = '🎮 도전 리얼 플레이존 <span class="brand-sub">고스톱 · 섯다 · 슬롯머신</span>';
      if (tabs) tabs.style.display = 'none';
      if (notice) {
        notice.className = 'zone-notice playzone' + (SAFE ? ' safe' : '');
        notice.innerHTML = SAFE
          ? '🪙 고스톱·섯다·슬롯머신의 점수는 <b>재미·기록용 게임 코인</b>입니다 — 상품 교환·할인 불가. 🏬 마음온 백화점에는 건강 활동으로 적립한 <b>활동 포인트</b>만 사용할 수 있습니다.'
          : '🎮 고스톱·섯다·슬롯머신에서 딴 포인트가 🏬 마음온 백화점 할인 포인트(10P = 1원)로 그대로 적립됩니다!';
      }
    } else if (SAFE && notice) {
      notice.className = 'zone-notice safe';
      notice.innerHTML = '🪙 <b>마음On 프로 v4.3.1</b> — 🏬 마음온 백화점 <b>상품 상세 우측 하단 고정 플로팅 바</b>(← 뒤로가기 · 📋 주문내역 · ✕ 닫기, 스크롤해도 그대로) · 목록 상단 버튼 확대 · 🎮📷 <b>카메라 운동 5종 전면 개편</b>: 💪 전신운동 2(<b>허리건강</b> 앉았다 일어서기 · <b>다리건강</b> 좌·우 무릎 추적) · 🙌 상반신운동 3(<b>목건강</b> 얼굴·목 좌우 왕복 · <b>덩실덩실 체조</b> 뽕짝 드럼 비트 박자 성공/실패 · <b>어깨튼튼</b> 좌·우 어깨 기준점 실루엣) · 점수·성공도 % · ⏹ 중간에 그만하기 · 📱 폰으로 보기 <b>MediaPipe 33관절 실시간 골격</b> + 원격 [▶ 시작하기]/[⏹ 중간에 그만하기] · TV 안내 배지 정리 · 하단 버튼 바 정리 · 할머니비서 GPT Live web_search · Gemini Live Blob 프레임 · 🀄 고스톱 맞고 AI/친구랑 · 📡 무선 미러링 · 오프라인 AI 자세 인식 내장 · 판정 기준 0~100% 관리자 설정 · 📴 미러링 끄기. 고스톱·섯다·슬롯머신의 점수는 <b>게임 코인(재미·기록용, 상품 교환·할인 불가)</b>으로 분리되어 있습니다.';
    }
    updateTabCounts();
  }

  function playzoneBannerHtml() {
    return '<div class="pz-banner' + (SAFE ? ' safe' : '') + '">' +
      '<div class="pz-left"><div class="pz-title">🎯 도전 리얼 플레이존</div>' +
      '<div class="pz-sub">' + (SAFE
        ? '🪙 게임 코인은 재미·기록용 점수 (상품 교환·할인 불가) — 열심히 놀고 기록에 도전해 보세요!'
        : '고스톱 · 섯다 · 슬롯머신에서 딴 포인트로 🏬 마음온 백화점 상품을 할인받아 보세요! (10P = 1원)') + '</div>' +
      '<div class="pz-credit">🀄 화투패 그림: Louie Mantia, Jr. · Marcus Richert · Spenĉjo — Wikimedia Commons Category:SVG Hwatu — CC BY-SA 4.0</div></div>' +
      '<button type="button" class="pz-shop-btn" onclick="window.MaeumShop && window.MaeumShop.open()">🏬 노력한 포인트로 백화점 가기</button>' +
      '</div>';
  }

  function renderList() {
    var lv = document.getElementById('listView');
    if (lv) lv.className = 'list-view tab-' + state.tab;
    if (state.tab === 'measure') { renderMeasure(lv); return; }
    var list = zoneContents().filter(function (c) {
      if (state.tab === 'camera') {
        var g = camOf(c.id);
        if (!g) return false;
        if (state.sub && g.grade !== state.sub) return false;
        return true;
      }
      if (state.tab !== 'all' && c.sec !== state.tab) return false;
      if (state.sub && c.cat !== state.sub) return false;
      return true;
    });
    var html = (state.zone === 'playzone') ? playzoneBannerHtml() : '';
    if (state.tab === 'camera') {
      /* v4.3: 💪 전신운동 (2) · 🙌 상반신운동 (3) 섹션으로 나눠 표시 */
      var full = list.filter(function (c) { return (c.camGroup || 'upper') === 'full'; });
      var upper = list.filter(function (c) { return (c.camGroup || 'upper') === 'upper'; });
      if (full.length) html += CameraCardsSection('full', full);
      if (upper.length) html += CameraCardsSection('upper', upper);
    } else {
      html += list.map(cardHtml).join('');
    }
    lv.innerHTML = html;
    lv.querySelectorAll('.cc').forEach(function (card) {
      card.addEventListener('click', function () {
        A.sfx('tap');
        var c = byId[card.dataset.id];
        if (c && c.camArt && window.CameraPose && CameraPose.gradeOf && CameraPose.gradeOf(c.id)) {
          /* 카드 [▶ 시작하기] → 소개 화면 건너뛰고 바로 카메라 운동 시작 */
          window.openGame(card.dataset.id, { autoStart: 'camera', autoBegin: true });
        } else {
          window.openGame(card.dataset.id);
        }
      });
    });
  }

  function CameraCardsSection(group, items) {
    var CC = window.CameraCards;
    var head = CC ? CC.sectionHead(group, items.length) : '<div class="cam-sec-head ' + group + '"><span class="cam-sec-title">' + (group === 'full' ? '💪 전신운동' : '🙌 상반신운동') + ' (' + items.length + ')</span></div>';
    return head + items.map(cardHtml).join('');
  }

  function renderMeasure(lv) {
    var M = window.BRAIN_MEASURE;
    var html = '<div class="measure-wrap">';
    function block(title, intro, items) {
      var s = '<div class="measure-block"><div class="measure-head"><h3>' + title + '</h3></div>' +
        '<p class="measure-intro">' + esc(intro) + '</p><div class="measure-grid">';
      items.forEach(function (it) {
        var c = byId[it.id];
        if (!c) return;
        var thumb = (c.thumbs && c.thumbs[0]) ? 'assets/thumbs/' + esc(c.thumbs[0]) : '';
        var mcam = camOf(it.id);
        var medArt = (c.camArt && window.CameraCards && window.CameraCards.info(c.id)) ? '<div class="mc-camart">' + window.CameraCards.art(c.camArt) + '</div>' : '';
        s += '<div class="measure-card" role="button" tabindex="0" data-id="' + it.id + '">' +
          (medArt || (thumb ? '<img loading="lazy" src="' + thumb + '" alt="' + esc(it.label) + '" />' : '')) +
          '<div><div class="mc-tag">' + esc(it.tag) + (mcam ? ' · <span class="mc-cam ' + mcam.grade + '">📷 카메라 측정</span>' : '') + '</div><div class="mc-name">' + esc(it.label) + '</div>' +
          '<div class="mc-tag" style="color:#64748b">▶ 측정 시작</div></div></div>';
      });
      s += '</div></div>';
      return s;
    }
    html += block('🧠 뇌 측정 (7종)', M.introBrain, M.brain);
    html += block('💪 몸 측정 (5종)', M.introBody, M.body);
    html += '</div>';
    lv.innerHTML = html;
    lv.querySelectorAll('.measure-card').forEach(function (card) {
      card.addEventListener('click', function () {
        A.sfx('tap');
        window.openGame(card.dataset.id, { measure: true });
      });
    });
  }

  function init() {
    refreshTTSButtons();
    if (window.MaeumShop) window.MaeumShop.refreshHud();
    setupZoneUi();
    var tabs = document.getElementById('tabs');
    tabs.querySelectorAll('.tab').forEach(function (t) {
      t.addEventListener('click', function () {
        tabs.querySelectorAll('.tab').forEach(function (x) { x.classList.remove('active'); });
        t.classList.add('active');
        state.tab = t.dataset.tab;
        state.sub = null;
        renderSubFilter();
        renderList();
        document.getElementById('listView').scrollTop = 0;
      });
    });
    renderSubFilter();
    renderList();

    // 두뇌 놀이 컨텐츠의 시작 안내가 열릴 때 TTS 버튼 상태 동기화
    document.addEventListener('click', function () { refreshTTSButtons(); }, true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
