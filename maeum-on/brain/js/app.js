/* ============================================================
   app.js — 두뇌 튼튼 놀이 목록 화면 · 탭 · 건강나이 측정 탭
   ============================================================ */
(function () {
  'use strict';
  var A = window.BRAIN_APP;
  var CONTENTS = A.CONTENTS, byId = A.byId;
  var el = A.el, esc = A.esc;

  var state = { tab: 'all', sub: null };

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
        intro: function () { return '<div class="sp-intro sp-gostop">' + hw('m01_gwang') + hw('m03_gwang') + hw('m08_gwang') + hw('m11_gwang') + hw('m12_gwang') + '<div class="sp-intro-cap">실제 화투 48장 + 보너스 쌍피 · 정식 룰 고스톱</div></div>'; }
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

  function renderSubFilter() {
    var sf = document.getElementById('subFilter');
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
    return '<div class="cc" role="button" tabindex="0" data-id="' + c.id + '" style="--ac:' + color + '">' +
      '<div class="cc-thumb">' + (thumb ? '<img loading="lazy" src="' + thumb + '" alt="' + esc(c.name) + '" onerror="this.style.display=\'none\'" />' : '') +
      '<span class="cc-no">' + (c.sec === 'brain' || c.sec === 'body' || c.sec === 'healing' || c.sec === 'play' ? c.no : c.id) + '</span>' +
      '<span class="cc-play">▶ 놀기</span></div>' +
      '<div class="cc-body"><div class="cc-name">' + esc(c.name) + '</div>' +
      '<div class="cc-sub">' + subChip + mainChip + (c.players ? '<span class="cc-chip">👥 ' + esc(c.players) + '</span>' : '') + '</div></div>' +
      '</div>';
  }

  function renderList() {
    var lv = document.getElementById('listView');
    if (state.tab === 'measure') { renderMeasure(lv); return; }
    var list = CONTENTS.filter(function (c) {
      if (state.tab !== 'all' && c.sec !== state.tab) return false;
      if (state.sub && c.cat !== state.sub) return false;
      return true;
    });
    lv.innerHTML = list.map(cardHtml).join('');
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
        s += '<div class="measure-card" role="button" tabindex="0" data-id="' + it.id + '">' +
          (thumb ? '<img loading="lazy" src="' + thumb + '" alt="' + esc(it.label) + '" />' : '') +
          '<div><div class="mc-tag">' + esc(it.tag) + '</div><div class="mc-name">' + esc(it.label) + '</div>' +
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
