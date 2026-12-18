/* ============================================================
   hwatu-art.js — 진짜 한국 화투(48장 + 보너스 쌍피) 그림 사용 (v2.7)
   - 48장 앞면 SVG: Wikimedia Commons 「Category:SVG Hwatu」
     (Louie Mantia, Jr. · Marcus Richert · Spenĉjo, CC BY-SA 4.0)
     배포 저장소 https://github.com/ctbot000/go-stop-game (assets/cards/)
   - brain/assets/hwatu/*.svg 를 <image> 로 불러와 표시하고,
     카드 위에 작은 이름표(월·종류)와 쌍피 ×2 배지만 덧그린다.
   - 뒤집힌 패: assets/hwatu/back.svg (자체 제작)
   ============================================================ */
(function () {
  'use strict';

  var HWATU_ASSET_BASE = 'assets/hwatu/';
  var ATTRIBUTION = {
    source: 'Wikimedia Commons — Category:SVG Hwatu (https://commons.wikimedia.org/wiki/Category:SVG_Hwatu)',
    mirror: 'https://github.com/ctbot000/go-stop-game (assets/cards/)',
    author: 'Louie Mantia, Jr. · Marcus Richert · Spenĉjo',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/'
  };

  /* ---------------- 카드 정의 ---------------- */
  function C(id, month, kind, extra) {
    var c = { id: id, month: month, kind: kind };
    if (extra) { for (var k in extra) { if (Object.prototype.hasOwnProperty.call(extra, k)) c[k] = extra[k]; } }
    c.label = labelOf(c);
    c.name = fullName(c);
    return c;
  }

  function typeShort(c) {
    if (c.kind === 'gwang') return '광';
    if (c.kind === 'yeol') return '열끗';
    if (c.kind === 'ddi') {
      if (c.ribbon === 'hong') return '홍단';
      if (c.ribbon === 'cheong') return '청단';
      if (c.ribbon === 'cho') return '초단';
      return '비띠';
    }
    if (c.kind === 'bonus') return '보너스 쌍피';
    return c.double ? '쌍피' : '피';
  }

  function labelOf(c) {
    if (c.kind === 'bonus') return '보너스 쌍피';
    if (c.month === 12 && c.kind === 'gwang') return '12월 비광';
    if (c.month === 12 && c.kind === 'yeol') return '12월 제비';
    if (c.month === 12 && c.kind === 'ddi') return '12월 비띠';
    return c.month + '월 ' + typeShort(c);
  }

  var MONTH_NAME = ['', '송학', '매조', '벚꽃', '흑싸리', '난초', '모란', '홍싸리', '공산', '국진', '단풍', '오동', '비'];
  function fullName(c) {
    if (c.kind === 'bonus') return '보너스 쌍피';
    if (c.kind === 'gwang') return c.month + '월 ' + MONTH_NAME[c.month] + ' 광';
    if (c.kind === 'yeol') return c.month + '월 ' + MONTH_NAME[c.month] + (c.month === 12 ? ' 제비' : c.month === 8 ? ' 기러기' : c.month === 10 ? ' 사슴' : c.month === 7 ? ' 멧돼지' : c.month === 2 ? ' 꾀꼬리' : c.month === 4 ? ' 두견새' : ' 열끗');
    if (c.kind === 'ddi') return c.month + '월 ' + typeShort(c);
    return c.month + '월 ' + (c.double ? '쌍피' : '피');
  }

  var FULL_DECK = [
    /* 1월 송학 — 광, 홍단, 피, 피 */
    C('m01_gwang', 1, 'gwang'), C('m01_hong', 1, 'ddi', { ribbon: 'hong' }), C('m01_pi1', 1, 'pi'), C('m01_pi2', 1, 'pi'),
    /* 2월 매조 — 열끗(꾀꼬리), 홍단, 피, 피 */
    C('m02_yeol', 2, 'yeol'), C('m02_hong', 2, 'ddi', { ribbon: 'hong' }), C('m02_pi1', 2, 'pi'), C('m02_pi2', 2, 'pi'),
    /* 3월 벚꽃 — 광, 홍단, 피, 피 */
    C('m03_gwang', 3, 'gwang'), C('m03_hong', 3, 'ddi', { ribbon: 'hong' }), C('m03_pi1', 3, 'pi'), C('m03_pi2', 3, 'pi'),
    /* 4월 흑싸리 — 열끗(두견새), 초단, 피, 피 */
    C('m04_yeol', 4, 'yeol'), C('m04_cho', 4, 'ddi', { ribbon: 'cho' }), C('m04_pi1', 4, 'pi'), C('m04_pi2', 4, 'pi'),
    /* 5월 난초 — 열끗, 초단, 피, 피 */
    C('m05_yeol', 5, 'yeol'), C('m05_cho', 5, 'ddi', { ribbon: 'cho' }), C('m05_pi1', 5, 'pi'), C('m05_pi2', 5, 'pi'),
    /* 6월 모란 — 열끗, 청단, 피, 피 */
    C('m06_yeol', 6, 'yeol'), C('m06_cheong', 6, 'ddi', { ribbon: 'cheong' }), C('m06_pi1', 6, 'pi'), C('m06_pi2', 6, 'pi'),
    /* 7월 홍싸리 — 열끗(멧돼지), 초단, 피, 피 */
    C('m07_yeol', 7, 'yeol'), C('m07_cho', 7, 'ddi', { ribbon: 'cho' }), C('m07_pi1', 7, 'pi'), C('m07_pi2', 7, 'pi'),
    /* 8월 공산 — 광(달), 열끗(기러기), 피, 피 */
    C('m08_gwang', 8, 'gwang'), C('m08_yeol', 8, 'yeol'), C('m08_pi1', 8, 'pi'), C('m08_pi2', 8, 'pi'),
    /* 9월 국진 — 열끗(국화), 청단, 피, 피 */
    C('m09_yeol', 9, 'yeol'), C('m09_cheong', 9, 'ddi', { ribbon: 'cheong' }), C('m09_pi1', 9, 'pi'), C('m09_pi2', 9, 'pi'),
    /* 10월 단풍 — 열끗(사슴), 청단, 피, 피 */
    C('m10_yeol', 10, 'yeol'), C('m10_cheong', 10, 'ddi', { ribbon: 'cheong' }), C('m10_pi1', 10, 'pi'), C('m10_pi2', 10, 'pi'),
    /* 11월 오동 — 광(봉황), 피, 피, 쌍피 */
    C('m11_gwang', 11, 'gwang'), C('m11_pi1', 11, 'pi'), C('m11_pi2', 11, 'pi'), C('m11_ssangpi', 11, 'pi', { double: true }),
    /* 12월 비 — 비광, 제비, 비띠, 쌍피 */
    C('m12_gwang', 12, 'gwang'), C('m12_yeol', 12, 'yeol'), C('m12_bi', 12, 'ddi', { ribbon: 'bi' }), C('m12_ssangpi', 12, 'pi', { double: true }),
    /* 보너스 쌍피 */
    C('bonus', 0, 'bonus', { double: true })
  ];

  /* 섯다용 20장 — 1~10월 각 2장 (광/열끗 + 띠) */
  var SEOTDA_IDS = [
    'm01_gwang', 'm01_hong', 'm02_yeol', 'm02_hong',
    'm03_gwang', 'm03_hong', 'm04_yeol', 'm04_cho',
    'm05_yeol', 'm05_cho', 'm06_yeol', 'm06_cheong',
    'm07_yeol', 'm07_cho', 'm08_gwang', 'm08_yeol',
    'm09_yeol', 'm09_cheong', 'm10_yeol', 'm10_cheong'
  ];

  var byId = {};
  FULL_DECK.forEach(function (c) { byId[c.id] = c; });

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------------- 카드 위에 덧그리는 작은 도움 표시 ---------------- */
  function sealChip(card) {
    var t = card.kind === 'bonus' ? '보너스 쌍피' : (card.month + '월 ' + typeShort(card));
    var w = Math.max(48, t.length * 15 + 18);
    return '<g><rect x="14" y="320" width="' + w + '" height="30" rx="15" fill="rgba(15,23,42,0.78)"/>' +
      '<text x="' + (14 + w / 2) + '" y="340" text-anchor="middle" font-size="17" font-weight="800" fill="#ffffff" font-family="\'Malgun Gothic\',\'Noto Sans KR\',sans-serif">' + esc(t) + '</text></g>';
  }
  function doubleBadge() {
    return '<g><circle cx="204" cy="42" r="26" fill="#f97316" stroke="#ffffff" stroke-width="3"/>' +
      '<text x="204" y="52" text-anchor="middle" font-size="25" font-weight="900" fill="#ffffff" font-family="\'Malgun Gothic\',sans-serif">×2</text></g>';
  }

  /* ---------------- 최종 SVG (실제 화투패 그림 <image> 래퍼) ---------------- */
  function svg(cardOrId, opts) {
    var card = typeof cardOrId === 'string' ? byId[cardOrId] : cardOrId;
    if (!card) return '';
    opts = opts || {};
    var src = HWATU_ASSET_BASE + (card.id === 'bonus' ? 'bonus' : card.id) + '.svg';
    var cls = opts.cls ? ' class="' + esc(opts.cls) + '"' : '';
    var overlay = sealChip(card);
    if (card.double && card.kind !== 'bonus') overlay += doubleBadge();
    /* 실제 카드 그림 비율(103.2×168.2 ≈ 0.614)을 240×360 상자 안에 맞춰 중앙 배치 */
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 360" preserveAspectRatio="xMidYMid meet"' + cls + ' aria-label="' + esc(card.label) + '" data-hwatu-id="' + esc(card.id) + '">' +
      '<image href="' + src + '" x="0" y="0" width="240" height="360" preserveAspectRatio="xMidYMid meet"/>' +
      overlay + '</svg>';
  }

  function backSvg(opts) {
    opts = opts || {};
    var cls = opts.cls ? ' class="' + esc(opts.cls) + '"' : '';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 360" preserveAspectRatio="xMidYMid meet"' + cls + ' aria-label="화투 뒷면" data-hwatu-id="back">' +
      '<image href="' + HWATU_ASSET_BASE + 'back.svg" x="0" y="0" width="240" height="360" preserveAspectRatio="xMidYMid meet"/>' +
      '</svg>';
  }

  function fullDeck() {
    return FULL_DECK.map(function (c) { return { id: c.id, month: c.month, kind: c.kind, ribbon: c.ribbon, double: !!c.double, label: c.label, name: c.name }; });
  }
  function seotdaDeck() {
    return SEOTDA_IDS.map(function (id) { var c = byId[id]; return { id: c.id, month: c.month, kind: c.kind, ribbon: c.ribbon, double: false, label: c.label, name: c.name }; });
  }
  function get(id) {
    var c = byId[id];
    if (!c) return null;
    return { id: c.id, month: c.month, kind: c.kind, ribbon: c.ribbon, double: !!c.double, label: c.label, name: c.name };
  }

  window.HWATU_ART = {
    svg: svg, backSvg: backSvg,
    fullDeck: fullDeck, seotdaDeck: seotdaDeck, get: get,
    attribution: ATTRIBUTION,
    attributionText: '화투패 그림: Louie Mantia, Jr. · Marcus Richert · Spenĉjo — Wikimedia Commons Category:SVG Hwatu — CC BY-SA 4.0',
    dataUri: function (cardOrId) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(cardOrId)); }
  };
  /* 전역 카드 목록 (게임 엔진에서 사용) */
  window.HWATU_FULL_DECK = fullDeck();
  window.HWATU_SEOTDA_DECK = seotdaDeck();
})();
