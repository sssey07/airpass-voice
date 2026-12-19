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
      var counts = gi ? gi.gradeCounts() : { A: 0, B: 0 };
      var htm = '<button class="chip' + (state.sub == null ? ' active' : '') + '" data-sub="">전체</button>' +
        '<button class="chip' + (state.sub === 'A' ? ' active' : '') + '" data-sub="A">🎯 A 핵심 측정 ' + counts.A + '</button>' +
        '<button class="chip' + (state.sub === 'B' ? ' active' : '') + '" data-sub="B">🤝 B 보조 측정 ' + counts.B + '</button>';
      sf.innerHTML = htm;
      sf.querySelectorAll('.chip').forEach(function (c) {
        c.addEventListener('click', function () {
          state.sub = c.dataset.sub || null;
          renderSubFilter();
          renderList();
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
      '<div class="cc-sub">' + subChip + mainChip + (cam ? '<span class="cc-chip cam-chip ' + cam.grade + '">' + (cam.grade === 'A' ? '🎯 핵심 측정' : '🤝 보조 측정') + '</span>' : '') + (c.players ? '<span class="cc-chip">👥 ' + esc(c.players) + '</span>' : '') + '</div></div>' +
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
      badge.textContent = SAFE ? '🏬 마음온 백화점 v3.2' : '온라인 v2.9-online';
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
        notice.innerHTML = '🧠 <b>아이핏 9988 핸디형</b> · 뇌운동 18 · 몸운동 13 · 힐링 11 · 플레이 47 · 건강나이 측정 12 · 📷 카메라 측정 25종(핵심 7 · 보조 18) — 1회 참여 완료 시 <b>참여 누적 포인트 +200P</b>가 적립됩니다.';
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
      notice.innerHTML = '🪙 <b>마음온 백화점 v3.2</b> — 📷 카메라 측정 25종(핵심 7 · 보조 18) 추가! 고스톱·섯다·슬롯머신의 점수는 <b>게임 코인(재미·기록용, 상품 교환·할인 불가)</b>으로 분리되어 있습니다. 활동 포인트는 건강체크·두뇌 놀이 참여로 쌓입니다.';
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
    html += list.map(cardHtml).join('');
    lv.innerHTML = html;
    lv.querySelectorAll('.cc').forEach(function (card) {
      card.addEventListener('click', function () {
        A.sfx('tap');
        window.openGame(card.dataset.id);
      });
    });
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
        s += '<div class="measure-card" role="button" tabindex="0" data-id="' + it.id + '">' +
          (thumb ? '<img loading="lazy" src="' + thumb + '" alt="' + esc(it.label) + '" />' : '') +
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
