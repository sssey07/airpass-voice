/* ============================================================
   hwatu-art.js — 실제 한국 화투(48장 + 보너스 쌍피) 벡터 그림
   - 1월 송학 ~ 12월 비, 광·열끗·띠(홍단·청단·초단·비띠)·피·쌍피
   - SVG 벡터라서 844×390 ~ 4K 어떤 해상도에서도 선명
   ============================================================ */
(function () {
  'use strict';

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

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /* ---------------- 그림 도우미 ---------------- */
  function blossom(cx, cy, r, petal, center, rot) {
    var p = '';
    for (var i = 0; i < 5; i++) {
      p += '<g transform="rotate(' + (i * 72 + (rot || 0)) + ' ' + cx + ' ' + cy + ')">' +
        '<ellipse cx="' + cx + '" cy="' + (cy - r * 0.62).toFixed(1) + '" rx="' + (r * 0.44).toFixed(1) + '" ry="' + (r * 0.62).toFixed(1) + '" fill="' + petal + '"/>' +
        '</g>';
    }
    p += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.26).toFixed(1) + '" fill="' + center + '"/>';
    for (var j = 0; j < 5; j++) {
      var a = j * 72 * Math.PI / 180;
      p += '<circle cx="' + (cx + Math.cos(a) * r * 0.1).toFixed(1) + '" cy="' + (cy + Math.sin(a) * r * 0.1).toFixed(1) + '" r="' + (r * 0.06).toFixed(1) + '" fill="#b45309"/>';
    }
    return p;
  }

  function pineCluster(cx, cy, r) {
    var s = '<g>';
    for (var i = 0; i < 9; i++) {
      var ang = (-160 + i * 17) * Math.PI / 180;
      s += '<line x1="' + cx + '" y1="' + cy + '" x2="' + (cx + Math.cos(ang) * r).toFixed(1) + '" y2="' + (cy + Math.sin(ang) * r * 0.75).toFixed(1) + '" stroke="#166534" stroke-width="5" stroke-linecap="round"/>';
    }
    s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (r * 0.22).toFixed(1) + '" ry="' + (r * 0.16).toFixed(1) + '" fill="#14532d"/></g>';
    return s;
  }

  function crane(x, y, s) {
    var b = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">';
    b += '<path d="M-10 6 C-32 8 -50 0 -62 -14 C-46 -10 -30 -12 -12 -6 Z" fill="#111827"/>';
    b += '<ellipse cx="-2" cy="0" rx="34" ry="19" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>';
    b += '<path d="M18 0 C28 -10 26 -28 34 -40 C40 -48 50 -48 54 -42 C48 -40 44 -36 42 -28 C38 -14 40 -4 28 8 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>';
    b += '<circle cx="51" cy="-45" r="4.2" fill="#dc2626"/>';
    b += '<circle cx="51" cy="-42" r="1.5" fill="#111827"/>';
    b += '<path d="M56 -42 L70 -37 L56 -34 Z" fill="#f59e0b"/>';
    b += '<path d="M-20 -6 C-4 -16 14 -14 22 -2 C10 4 -8 4 -20 -6 Z" fill="#111827"/>';
    b += '<line x1="-6" y1="16" x2="-8" y2="36" stroke="#111827" stroke-width="3"/>';
    b += '<line x1="8" y1="16" x2="10" y2="36" stroke="#111827" stroke-width="3"/>';
    b += '<path d="M-14 36 L0 36 M0 36 L16 36" stroke="#111827" stroke-width="3" stroke-linecap="round"/>';
    b += '</g>';
    return b;
  }

  function warbler(x, y, s) {
    var g = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">';
    g += '<ellipse cx="0" cy="0" rx="30" ry="20" fill="#a3a62a"/>';
    g += '<ellipse cx="6" cy="6" rx="22" ry="12" fill="#fef08a"/>';
    g += '<path d="M-24 0 C-38 -8 -44 -16 -46 -24 C-36 -18 -28 -14 -18 -12 Z" fill="#4d7c0f"/>';
    g += '<circle cx="22" cy="-14" r="13" fill="#a3a62a"/>';
    g += '<circle cx="26" cy="-16" r="2.4" fill="#111827"/>';
    g += '<path d="M33 -14 L44 -10 L33 -8 Z" fill="#f59e0b"/>';
    g += '<path d="M-6 -12 C6 -22 20 -18 24 -6 C12 -6 2 -6 -6 -12 Z" fill="#65a30d"/>';
    g += '<line x1="-4" y1="18" x2="-6" y2="30" stroke="#44403c" stroke-width="3"/><line x1="8" y1="18" x2="8" y2="30" stroke="#44403c" stroke-width="3"/>';
    g += '</g>';
    return g;
  }

  function curtain() {
    var s = '<g>';
    s += '<rect x="14" y="14" width="212" height="80" fill="#b91c1c"/>';
    for (var i = 0; i < 11; i++) s += '<rect x="' + (18 + i * 20) + '" y="14" width="9" height="80" fill="#ffffff" opacity="0.92"/>';
    for (var j = 0; j < 5; j++) s += '<path d="M' + (14 + j * 42.4).toFixed(1) + ' 94 q21.2 20 42.4 0 l0 -80 l-42.4 0 Z" fill="#b91c1c"/>';
    s += '<rect x="14" y="14" width="212" height="10" fill="#7f1d1d"/>';
    for (var k = 0; k < 5; k++) s += '<circle cx="' + (35 + k * 42.4).toFixed(1) + '" cy="106" r="6" fill="#facc15"/>';
    s += '</g>';
    return s;
  }

  function cuckoo(x, y, s) {
    var g = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">';
    g += '<ellipse cx="0" cy="0" rx="32" ry="18" fill="#64748b"/>';
    g += '<ellipse cx="4" cy="6" rx="22" ry="10" fill="#cbd5e1"/>';
    g += '<path d="M-28 -2 C-42 -8 -52 -6 -60 0 C-48 4 -38 6 -26 8 Z" fill="#334155"/>';
    g += '<circle cx="24" cy="-12" r="12" fill="#64748b"/>';
    g += '<circle cx="28" cy="-14" r="2.4" fill="#111827"/>';
    g += '<path d="M34 -12 L46 -8 L34 -6 Z" fill="#f59e0b"/>';
    g += '<path d="M-8 -12 C4 -22 18 -18 22 -6 C10 -6 0 -6 -8 -12 Z" fill="#475569"/>';
    g += '<path d="M-14 16 l-4 18 M2 18 l2 16" stroke="#334155" stroke-width="3" stroke-linecap="round"/>';
    g += '</g>';
    return g;
  }

  function orchid(cx, cy, s) {
    var g = '<g transform="translate(' + cx + ' ' + cy + ') scale(' + s + ')">';
    for (var i = 0; i < 5; i++) g += '<g transform="rotate(' + (i * 72) + ')"><ellipse cx="0" cy="-22" rx="10" ry="20" fill="#f3e8ff" stroke="#9333ea" stroke-width="2"/></g>';
    g += '<circle r="8" fill="#c026d3"/><path d="M0 0 q-12 14 -6 26 q10 -6 6 -26 Z" fill="#a21caf"/>';
    g += '</g>';
    return g;
  }

  function peony(cx, cy, r) {
    var g = '<g transform="translate(' + cx + ' ' + cy + ')">';
    for (var i = 0; i < 8; i++) g += '<g transform="rotate(' + (i * 45) + ')"><ellipse cx="0" cy="' + (-r * 0.62).toFixed(1) + '" rx="' + (r * 0.48).toFixed(1) + '" ry="' + (r * 0.55).toFixed(1) + '" fill="#fb7185" stroke="#e11d48" stroke-width="2"/></g>';
    for (var j = 0; j < 6; j++) g += '<g transform="rotate(' + (j * 60 + 30) + ')"><ellipse cx="0" cy="' + (-r * 0.3).toFixed(1) + '" rx="' + (r * 0.3).toFixed(1) + '" ry="' + (r * 0.34).toFixed(1) + '" fill="#fda4af" stroke="#e11d48" stroke-width="1.5"/></g>';
    g += '<circle r="' + (r * 0.22).toFixed(1) + '" fill="#facc15"/>';
    g += '</g>';
    return g;
  }

  function boar(x, y, s) {
    var g = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">';
    g += '<ellipse cx="0" cy="0" rx="52" ry="30" fill="#7c4a24"/>';
    [[-30, 24], [-10, 26], [16, 26], [34, 24]].forEach(function (p) { g += '<rect x="' + p[0] + '" y="' + p[1] + '" width="10" height="22" rx="4" fill="#4b2e14"/>'; });
    g += '<ellipse cx="44" cy="2" rx="26" ry="22" fill="#8b5a2b"/>';
    g += '<ellipse cx="66" cy="8" rx="12" ry="10" fill="#a16a38"/>';
    g += '<circle cx="62" cy="6" r="2.5" fill="#3f2610"/><circle cx="70" cy="6" r="2.5" fill="#3f2610"/>';
    g += '<path d="M62 14 q4 10 12 6" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>';
    g += '<path d="M30 -18 L38 -36 L48 -16 Z" fill="#6b4220"/>';
    g += '<circle cx="48" cy="-6" r="3" fill="#111827"/>';
    g += '<path d="M-48 0 q-16 -8 -20 6" stroke="#5b3418" stroke-width="5" fill="none"/>';
    g += '</g>';
    return g;
  }

  function geese(x, y, s, color) {
    var g = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="none" stroke="' + color + '" stroke-width="5" stroke-linecap="round">';
    g += '<path d="M-22 -8 Q-10 -14 0 0 Q10 -14 22 -8"/>';
    g += '<path d="M-14 14 Q-6 10 0 20 Q6 10 14 14"/>';
    g += '</g>';
    return g;
  }

  function chrys(cx, cy, r, c1, c2) {
    var g = '<g transform="translate(' + cx + ' ' + cy + ')">';
    for (var i = 0; i < 16; i++) g += '<g transform="rotate(' + (i * 22.5) + ')"><ellipse cx="0" cy="' + (-r * 0.6).toFixed(1) + '" rx="' + (r * 0.16).toFixed(1) + '" ry="' + (r * 0.42).toFixed(1) + '" fill="' + c1 + '" stroke="' + c2 + '" stroke-width="1.2"/></g>';
    g += '<circle r="' + (r * 0.3).toFixed(1) + '" fill="#f59e0b"/><circle r="' + (r * 0.16).toFixed(1) + '" fill="#b45309"/>';
    g += '</g>';
    return g;
  }

  function sakeCup(x, y, s) {
    var g = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">';
    g += '<path d="M-30 -16 L30 -16 L18 20 L-18 20 Z" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="3"/>';
    g += '<ellipse cx="0" cy="-16" rx="30" ry="8" fill="#93c5fd" stroke="#1e3a8a" stroke-width="3"/>';
    g += '<path d="M18 20 L26 30 L-26 30 L-18 20 Z" fill="#1e40af"/>';
    g += '<text x="0" y="12" text-anchor="middle" font-size="20" font-weight="900" fill="#fff" font-family="\'Malgun Gothic\',sans-serif">九</text>';
    g += '</g>';
    return g;
  }

  function maple(x, y, s, color, rot) {
    var p = '<g transform="translate(' + x + ' ' + y + ') rotate(' + (rot || 0) + ') scale(' + s + ')">';
    p += '<path d="M0 0 L-6 -14 L-22 -10 L-14 -22 L-30 -30 L-12 -34 L-10 -48 L0 -36 L10 -48 L12 -34 L30 -30 L14 -22 L22 -10 L6 -14 Z" fill="' + color + '" stroke="#7c2d12" stroke-width="2" stroke-linejoin="round"/>';
    p += '<line x1="0" y1="0" x2="0" y2="22" stroke="#7c2d12" stroke-width="4"/>';
    p += '<path d="M0 2 L0 -32 M0 -10 L-18 -26 M0 -10 L18 -26" stroke="#7c2d12" stroke-width="1.6" opacity="0.7"/>';
    p += '</g>';
    return p;
  }

  function deer(x, y, s) {
    var g = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">';
    g += '<ellipse cx="0" cy="0" rx="46" ry="24" fill="#b45309"/>';
    g += '<path d="M-30 -12 C-40 -38 -26 -54 -14 -60 L-6 -50 C-18 -42 -22 -30 -18 -14 Z" fill="#b45309"/>';
    g += '<ellipse cx="-6" cy="-62" rx="20" ry="14" fill="#c2703a"/>';
    g += '<path d="M-24 -66 L-34 -72 L-22 -74 Z" fill="#92400e"/>';
    g += '<circle cx="-12" cy="-66" r="2.6" fill="#111827"/>';
    g += '<circle cx="0" cy="-60" r="3" fill="#1c1917"/>';
    g += '<path d="M-2 -74 L-4 -96 M-4 -88 L-14 -98 M-4 -84 L6 -96 M4 -78 L14 -88" stroke="#78350f" stroke-width="5" stroke-linecap="round" fill="none"/>';
    [[-26, 18], [-8, 22], [16, 22], [34, 16]].forEach(function (p) { g += '<rect x="' + p[0] + '" y="' + p[1] + '" width="9" height="34" rx="4" fill="#92400e"/>'; });
    g += '<path d="M40 -4 q10 -6 12 -16" stroke="#b45309" stroke-width="6" fill="none" stroke-linecap="round"/>';
    g += '</g>';
    return g;
  }

  function phoenix(x, y, s) {
    var g = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">';
    g += '<path d="M-6 6 C-30 30 -58 40 -78 36 C-56 22 -34 10 -10 -4 Z" fill="#f97316"/>';
    g += '<path d="M-4 12 C-24 44 -50 62 -74 66 C-52 44 -30 24 -6 2 Z" fill="#facc15"/>';
    g += '<path d="M0 16 C-14 48 -34 70 -52 82 C-36 54 -18 30 2 6 Z" fill="#ef4444"/>';
    g += '<ellipse cx="8" cy="0" rx="32" ry="22" fill="#fbbf24" stroke="#b45309" stroke-width="2"/>';
    g += '<circle cx="34" cy="-12" r="14" fill="#f59e0b"/>';
    g += '<circle cx="38" cy="-14" r="2.6" fill="#111827"/>';
    g += '<path d="M46 -12 L62 -8 L46 -4 Z" fill="#dc2626"/>';
    g += '<path d="M30 -24 L36 -38 L42 -22 Z" fill="#ef4444"/>';
    g += '<path d="M-8 -8 C8 -28 30 -24 36 -6 C20 -6 4 0 -8 -8 Z" fill="#22d3ee" stroke="#0e7490" stroke-width="2"/>';
    g += '<path d="M-24 2 C-36 -10 -50 -12 -62 -8 C-48 2 -36 8 -22 10 Z" fill="#16a34a"/>';
    g += '</g>';
    return g;
  }

  function rainDrops() {
    var s = '';
    for (var i = 0; i < 38; i++) {
      var x = 16 + ((i * 37) % 208), y = 16 + ((i * 53) % 300);
      s += '<line x1="' + x + '" y1="' + y + '" x2="' + (x - 8) + '" y2="' + (y + 22) + '" stroke="#bae6fd" stroke-width="2" opacity="0.35" stroke-linecap="round"/>';
    }
    return s;
  }

  function rainman(x, y, s) {
    var g = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">';
    g += '<path d="M-58 -34 Q0 -96 58 -34 Q34 -44 18 -34 Q0 -44 -18 -34 Q-34 -44 -58 -34 Z" fill="#facc15" stroke="#92400e" stroke-width="3"/>';
    g += '<path d="M0 -64 L0 -16" stroke="#78350f" stroke-width="2.5"/>';
    g += '<path d="M0 -16 q0 12 -10 12" stroke="#78350f" stroke-width="2.5" fill="none"/>';
    g += '<circle cx="0" cy="-6" r="14" fill="#fcd9b6"/><path d="M-16 -10 Q0 -26 16 -10 L16 -4 L-16 -4 Z" fill="#1f2937"/>';
    g += '<path d="M-22 8 L22 8 L28 66 L-28 66 Z" fill="#1e3a8a" stroke="#0f172a" stroke-width="2"/>';
    g += '<rect x="-16" y="66" width="12" height="30" rx="4" fill="#111827"/><rect x="6" y="66" width="12" height="30" rx="4" fill="#111827"/>';
    g += '</g>';
    return g;
  }

  function swallow(x, y, s, color) {
    var g = '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">';
    g += '<path d="M-46 0 C-26 -22 -4 -20 10 -2 C22 -16 40 -18 56 -8 C40 -6 26 2 14 14 C2 2 -20 12 -46 0 Z" fill="' + color + '"/>';
    g += '<path d="M-46 0 C-30 6 -14 10 0 8 L-30 24 C-36 16 -42 8 -46 0 Z" fill="' + color + '" opacity="0.85"/>';
    g += '<circle cx="40" cy="-8" r="2.2" fill="#111827"/><path d="M54 -8 L66 -4 L54 0 Z" fill="#f59e0b"/>';
    g += '</g>';
    return g;
  }

  function willow() {
    var s = '<g stroke="#16a34a" stroke-width="5" fill="none" stroke-linecap="round">';
    for (var i = 0; i < 7; i++) {
      var x0 = 14 + i * 16;
      s += '<path d="M' + x0 + ' 14 C' + (x0 + 10) + ' 70 ' + (x0 - 6) + ' 130 ' + (x0 + 8) + ' 200"/>';
      s += '<ellipse cx="' + (x0 + 6) + '" cy="64" rx="6" ry="14" fill="#4ade80" stroke="none" transform="rotate(20 ' + (x0 + 6) + ' 64)"/>';
      s += '<ellipse cx="' + (x0 + 2) + '" cy="120" rx="6" ry="14" fill="#22c55e" stroke="none" transform="rotate(-16 ' + (x0 + 2) + ' 120)"/>';
      s += '<ellipse cx="' + (x0 + 8) + '" cy="170" rx="6" ry="14" fill="#4ade80" stroke="none" transform="rotate(14 ' + (x0 + 8) + ' 170)"/>';
    }
    s += '</g>';
    return s;
  }

  /* ---------------- 월별 장면 ---------------- */
  var ART = {};

  ART[1] = function (card, uid) {
    var d = '<radialGradient id="' + uid + 'bg" cx="35%" cy="25%" r="85%"><stop offset="0%" stop-color="#fff6d8"/><stop offset="100%" stop-color="#ffc98a"/></radialGradient>';
    var b = '<rect x="14" y="14" width="212" height="332" fill="url(#' + uid + 'bg)"/>';
    b += '<circle cx="72" cy="86" r="44" fill="#dc2626" opacity="0.92"/><circle cx="72" cy="86" r="53" fill="none" stroke="#f97316" stroke-width="2" opacity="0.45"/>';
    b += '<path d="M14 300 Q70 250 130 285 T226 270 L226 346 L14 346 Z" fill="#d6b98c" opacity="0.55"/>';
    b += '<path d="M56 346 C64 300 80 250 96 200 C104 172 100 140 84 116 L98 110 C118 140 120 178 112 214 C100 262 92 310 88 346 Z" fill="#5b3a1e"/>';
    b += '<path d="M104 210 C140 190 162 168 176 138 L188 144 C172 180 144 204 108 226 Z" fill="#5b3a1e"/>';
    b += '<path d="M96 168 C72 150 52 138 30 132 L32 120 C60 126 84 140 102 156 Z" fill="#5b3a1e"/>';
    [[64, 104, 40], [144, 124, 42], [34, 120, 34], [168, 128, 32], [102, 86, 30]].forEach(function (p) { b += pineCluster(p[0], p[1], p[2]); });
    if (card.kind === 'gwang') b += crane(124, 194, 1.34);
    else b += crane(140, 212, 0.84);
    return { d: d, b: b };
  };

  ART[2] = function (card, uid) {
    var d = '<linearGradient id="' + uid + 'bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff1f2"/><stop offset="100%" stop-color="#fecdd3"/></linearGradient>';
    var b = '<rect x="14" y="14" width="212" height="332" fill="url(#' + uid + 'bg)"/>';
    b += '<path d="M20 316 C56 286 78 244 104 208 C128 176 156 140 196 92 L206 104 C170 150 142 190 118 222 C94 256 70 296 44 328 Z" fill="#4a2c1d"/>';
    b += '<path d="M120 196 C142 200 166 196 190 180 L196 190 C170 210 142 214 114 208 Z" fill="#4a2c1d"/>';
    b += '<path d="M70 268 C52 250 36 240 18 236 L20 224 C44 230 62 242 80 260 Z" fill="#4a2c1d"/>';
    [[66, 246, 22, '#fb7185', '#fde68a'], [110, 204, 24, '#f43f5e', '#fde68a'], [160, 150, 26, '#fb7185', '#fff7ed'], [196, 100, 20, '#f43f5e', '#fde68a'], [36, 286, 18, '#fb7185', '#fde68a'], [176, 196, 18, '#fda4af', '#fde68a']].forEach(function (p) { b += blossom(p[0], p[1], p[2], p[3], p[4], 0); });
    [[142, 180, 7], [92, 232, 6], [204, 128, 6]].forEach(function (p) { b += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '" fill="#e11d48"/>'; });
    if (card.kind === 'yeol') b += warbler(148, 168, 1.22);
    if (card.kind === 'pi') b += blossom(120, 276, 22, '#f43f5e', '#fde68a', 0);
    return { d: d, b: b };
  };

  ART[3] = function (card, uid) {
    var d = '<linearGradient id="' + uid + 'bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff0f6"/><stop offset="100%" stop-color="#f9a8d4"/></linearGradient>';
    var b = '<rect x="14" y="14" width="212" height="332" fill="url(#' + uid + 'bg)"/>';
    if (card.kind === 'gwang') b += curtain();
    b += '<path d="M20 330 C58 300 88 262 118 228 C144 198 170 168 206 132 L214 144 C180 182 154 214 128 244 C100 280 68 318 42 342 Z" fill="#3f2d20"/>';
    b += '<path d="M120 238 C142 244 168 238 190 220 L198 232 C172 252 142 258 114 252 Z" fill="#3f2d20"/>';
    [[62, 286, 20], [104, 238, 24], [150, 190, 22], [192, 148, 18], [54, 214, 16], [128, 160, 16], [180, 236, 16], [86, 180, 14], [204, 196, 12]].forEach(function (p, i) {
      b += blossom(p[0], p[1], p[2], i % 2 ? '#fbcfe8' : '#fff1f2', '#e11d48', i * 18);
    });
    /* 떨어지는 꽃잎 */
    [[172, 278, -20], [140, 306, 30], [70, 170, 50], [200, 260, 10]].forEach(function (p) {
      b += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="7" ry="4" fill="#fda4af" transform="rotate(' + p[2] + ' ' + p[0] + ' ' + p[1] + ')"/>';
    });
    return { d: d, b: b };
  };

  ART[4] = function (card, uid) {
    var d = '<linearGradient id="' + uid + 'bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312e81"/><stop offset="55%" stop-color="#1e1b4b"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>';
    var b = '<rect x="14" y="14" width="212" height="332" fill="url(#' + uid + 'bg)"/>';
    /* 흑싸리 줄기 */
    b += '<g fill="none" stroke="#c4b5fd" stroke-width="4" stroke-linecap="round">';
    b += '<path d="M26 340 C54 290 74 240 96 190 C114 148 142 112 176 82"/>';
    b += '<path d="M96 190 C64 166 44 150 24 116"/>';
    b += '<path d="M120 150 C150 152 178 144 208 118"/>';
    b += '<path d="M60 282 C88 274 114 258 132 232"/>';
    b += '</g>';
    /* 잎사귀 */
    [[52, 290, -30], [76, 244, 25], [104, 190, -25], [56, 164, 35], [28, 128, -15], [132, 134, 20], [166, 110, -20], [196, 126, 30], [96, 268, 15], [128, 244, -20], [150, 162, 40], [42, 210, -35]].forEach(function (p, i) {
      b += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="15" ry="7" fill="' + (i % 2 ? '#a78bfa' : '#7c3aed') + '" transform="rotate(' + p[2] + ' ' + p[0] + ' ' + p[1] + ')"/>';
    });
    /* 꽃 */
    [[64, 200, 6], [110, 164, 5], [156, 136, 6], [86, 262, 5], [186, 156, 5], [34, 246, 5]].forEach(function (p) { b += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '" fill="#f0abfc"/>'; });
    if (card.kind === 'yeol') b += cuckoo(132, 200, 1.15);
    return { d: d, b: b };
  };

  ART[5] = function (card, uid) {
    var d = '<linearGradient id="' + uid + 'bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ecfdf5"/><stop offset="100%" stop-color="#6ee7b7"/></linearGradient>';
    var b = '<rect x="14" y="14" width="212" height="332" fill="url(#' + uid + 'bg)"/>';
    /* 난초 잎 */
    b += '<g fill="none" stroke-linecap="round">';
    b += '<path d="M40 342 C60 280 70 210 60 140 C54 108 40 86 20 72" stroke="#166534" stroke-width="11"/>';
    b += '<path d="M60 342 C78 280 110 224 150 182 C178 152 206 136 226 130" stroke="#15803d" stroke-width="10"/>';
    b += '<path d="M74 342 C98 296 140 270 196 258 C210 254 220 250 228 244" stroke="#22c55e" stroke-width="8"/>';
    b += '<path d="M50 342 C40 300 22 270 6 252" stroke="#16a34a" stroke-width="8"/>';
    b += '</g>';
    if (card.kind === 'pi') {
      b += orchid(152, 190, 1.1);
    } else {
      b += orchid(96, 160, 1.25);
      b += orchid(170, 214, 1.45);
      b += orchid(60, 248, 1.0);
    }
    [[130, 300, 40], [180, 296, -30], [70, 110, 20]].forEach(function (p) { b += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="12" ry="6" fill="#34d399" opacity="0.7" transform="rotate(' + p[2] + ' ' + p[0] + ' ' + p[1] + ')"/>'; });
    return { d: d, b: b };
  };

  ART[6] = function (card, uid) {
    var d = '<radialGradient id="' + uid + 'bg" cx="50%" cy="40%" r="80%"><stop offset="0%" stop-color="#fff7ed"/><stop offset="100%" stop-color="#fdba74"/></radialGradient>';
    var b = '<rect x="14" y="14" width="212" height="332" fill="url(#' + uid + 'bg)"/>';
    /* 잎 */
    [[50, 290, -35, 46], [110, 300, 20, 42], [184, 284, 35, 40], [60, 120, 30, 34], [190, 130, -25, 32]].forEach(function (p) {
      b += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="' + p[3] + '" ry="' + (p[3] * 0.4) + '" fill="#16a34a" stroke="#166534" stroke-width="2" transform="rotate(' + p[2] + ' ' + p[0] + ' ' + p[1] + ')"/>';
    });
    b += peony(100, 174, 50);
    b += peony(176, 232, 38);
    if (card.kind !== 'pi') b += peony(58, 268, 30);
    else b += '<circle cx="60" cy="270" r="10" fill="#fb7185"/>';
    return { d: d, b: b };
  };

  ART[7] = function (card, uid) {
    var d = '<linearGradient id="' + uid + 'bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#9f1239"/><stop offset="60%" stop-color="#7f1d1d"/><stop offset="100%" stop-color="#450a0a"/></linearGradient>';
    var b = '<rect x="14" y="14" width="212" height="332" fill="url(#' + uid + 'bg)"/>';
    /* 홍싸리 줄기 */
    b += '<g fill="none" stroke="#fecaca" stroke-width="4" stroke-linecap="round" opacity="0.85">';
    b += '<path d="M30 340 C58 292 78 244 100 196 C118 156 146 118 182 88"/>';
    b += '<path d="M100 196 C70 182 46 166 24 136"/>';
    b += '<path d="M124 154 C152 156 178 146 206 122"/>';
    b += '<path d="M70 272 C98 268 124 252 140 228"/>';
    b += '</g>';
    /* 붉은 싸리 잎 (3장씩 뭉친 모양) */
    [[56, 280, -30], [84, 232, 20], [108, 180, -20], [56, 162, 30], [28, 140, -10], [138, 138, 15], [170, 112, -15], [196, 126, 25], [98, 262, 10], [136, 242, -15], [156, 166, 35], [44, 212, -30], [156, 204, 0], [72, 130, 10]].forEach(function (p, i) {
      var c = i % 2 ? '#fb7185' : '#f43f5e';
      for (var k = -1; k <= 1; k++) {
        b += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="12" ry="6" fill="' + c + '" transform="rotate(' + (p[2] + k * 40) + ' ' + p[0] + ' ' + p[1] + ')"/>';
      }
    });
    if (card.kind === 'yeol') b += boar(108, 214, 1.05);
    return { d: d, b: b };
  };

  ART[8] = function (card, uid) {
    var d = '<linearGradient id="' + uid + 'bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0b1226"/><stop offset="60%" stop-color="#1e3a8a"/><stop offset="100%" stop-color="#312e81"/></linearGradient>';
    var b = '<rect x="14" y="14" width="212" height="332" fill="url(#' + uid + 'bg)"/>';
    for (var i = 0; i < 28; i++) {
      var sx = 18 + ((i * 73) % 206), sy = 18 + ((i * 47) % 150);
      b += '<circle cx="' + sx + '" cy="' + sy + '" r="' + (1 + (i % 3) * 0.6) + '" fill="#e0f2fe" opacity="' + (0.5 + (i % 4) * 0.12) + '"/>';
    }
    b += '<path d="M14 300 Q56 244 96 274 T160 258 T226 286 L226 346 L14 346 Z" fill="#0b1226"/>';
    b += '<path d="M14 326 Q70 292 120 312 T226 304 L226 346 L14 346 Z" fill="#020617" opacity="0.85"/>';
    if (card.kind === 'gwang') {
      b += '<circle cx="120" cy="118" r="74" fill="#fef9c3" opacity="0.18"/><circle cx="120" cy="118" r="62" fill="#fef08a"/><circle cx="138" cy="102" r="10" fill="#fde047" opacity="0.7"/><circle cx="100" cy="136" r="8" fill="#fde047" opacity="0.6"/>';
    } else if (card.kind === 'yeol') {
      b += '<circle cx="178" cy="62" r="30" fill="#fef08a"/>';
      b += geese(52, 152, 1.2, '#f8fafc') + geese(94, 114, 0.9, '#e2e8f0') + geese(122, 178, 0.7, '#f8fafc');
    } else {
      b += '<circle cx="170" cy="84" r="38" fill="#fef08a"/>';
      b += '<path d="M36 152 q30 -26 58 0 q-28 -8 -58 0 Z" fill="#e2e8f0" opacity="0.5"/>';
    }
    return { d: d, b: b };
  };

  ART[9] = function (card, uid) {
    var d = '<linearGradient id="' + uid + 'bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fefce8"/><stop offset="100%" stop-color="#fbbf24"/></linearGradient>';
    var b = '<rect x="14" y="14" width="212" height="332" fill="url(#' + uid + 'bg)"/>';
    /* 국화 잎 */
    [[50, 292, -25], [110, 306, 15], [180, 286, 30], [52, 128, 20], [188, 140, -20]].forEach(function (p) {
      b += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="40" ry="15" fill="#15803d" stroke="#166534" stroke-width="2" transform="rotate(' + p[2] + ' ' + p[0] + ' ' + p[1] + ')"/>';
    });
    b += chrys(96, 170, 54, '#fff7ed', '#d97706');
    b += chrys(182, 232, 40, '#fde68a', '#b45309');
    b += chrys(52, 250, 34, '#ffffff', '#d97706');
    if (card.kind === 'yeol') b += sakeCup(150, 292, 1.0);
    return { d: d, b: b };
  };

  ART[10] = function (card, uid) {
    var d = '<linearGradient id="' + uid + 'bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff7ed"/><stop offset="100%" stop-color="#fb923c"/></linearGradient>';
    var b = '<rect x="14" y="14" width="212" height="332" fill="url(#' + uid + 'bg)"/>';
    b += '<path d="M14 316 Q80 280 140 300 T226 282 L226 346 L14 346 Z" fill="#c2410c" opacity="0.35"/>';
    b += maple(52, 130, 1.05, '#dc2626', -25);
    b += maple(176, 96, 0.9, '#ea580c', 25);
    b += maple(196, 200, 0.85, '#f59e0b', 45);
    b += maple(48, 296, 0.9, '#dc2626', 160);
    b += maple(150, 292, 0.7, '#ea580c', 110);
    if (card.kind === 'yeol') b += deer(124, 226, 1.02);
    return { d: d, b: b };
  };

  ART[11] = function (card, uid) {
    var d = '<linearGradient id="' + uid + 'bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#faf5ff"/><stop offset="100%" stop-color="#c4b5fd"/></linearGradient>';
    var b = '<rect x="14" y="14" width="212" height="332" fill="url(#' + uid + 'bg)"/>';
    /* 오동나무 줄기 */
    b += '<path d="M60 346 C68 296 82 250 100 214 C110 194 118 170 118 144 L136 144 C136 176 128 204 118 226 C104 262 96 304 92 346 Z" fill="#78350f"/>';
    b += '<path d="M124 196 C150 186 172 166 188 138 L198 146 C182 178 158 200 126 212 Z" fill="#78350f"/>';
    /* 오동잎 (큰 잎) */
    [[50, 268, -30, 46], [164, 170, 30, 42], [86, 130, -15, 40], [192, 250, 25, 36], [48, 190, 20, 30]].forEach(function (p) {
      b += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="' + p[3] + '" ry="' + (p[3] * 0.52) + '" fill="#22c55e" stroke="#15803d" stroke-width="2.5" transform="rotate(' + p[2] + ' ' + p[0] + ' ' + p[1] + ')"/>';
      b += '<line x1="' + (p[0] - p[3] * 0.5) + '" y1="' + p[1] + '" x2="' + (p[0] + p[3] * 0.5) + '" y2="' + p[1] + '" stroke="#15803d" stroke-width="2" transform="rotate(' + p[2] + ' ' + p[0] + ' ' + p[1] + ')"/>';
    });
    /* 오동꽃 (보라색 종 모양) */
    [[92, 232, 0], [118, 244, 15], [72, 200, -15], [140, 214, 25], [104, 194, 5]].forEach(function (p) {
      b += '<g transform="translate(' + p[0] + ' ' + p[1] + ') rotate(' + p[2] + ')"><path d="M-10 -16 Q0 -24 10 -16 L14 8 Q0 16 -14 8 Z" fill="#a855f7" stroke="#7e22ce" stroke-width="2"/><ellipse cx="0" cy="8" rx="12" ry="5" fill="#e9d5ff"/></g>';
    });
    if (card.kind === 'gwang') b += phoenix(126, 176, 1.22);
    return { d: d, b: b };
  };

  ART[12] = function (card, uid) {
    var d = '<linearGradient id="' + uid + 'bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="65%" stop-color="#1e3a5f"/><stop offset="100%" stop-color="#334155"/></linearGradient>';
    var b = '<rect x="14" y="14" width="212" height="332" fill="url(#' + uid + 'bg)"/>';
    b += rainDrops();
    b += willow();
    /* 물결 */
    b += '<path d="M14 322 q26 -12 52 0 t52 0 t52 0 t56 0 L226 346 L14 346 Z" fill="#38bdf8" opacity="0.35"/>';
    if (card.kind === 'gwang') b += rainman(128, 224, 1.2);
    else if (card.kind === 'yeol') { b += swallow(112, 180, 1.5, '#0f172a'); b += swallow(170, 240, 1.0, '#1e3a8a'); }
    else if (card.kind === 'pi') { b += '<path d="M104 236 q30 -18 60 0 q-30 18 -60 0 Z" fill="#7dd3fc" opacity="0.6"/>'; }
    return { d: d, b: b };
  };

  function artBonus(card, uid) {
    var d = '<linearGradient id="' + uid + 'bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff7cc"/><stop offset="50%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#ea580c"/></linearGradient>';
    var b = '<rect x="14" y="14" width="212" height="332" fill="url(#' + uid + 'bg)"/>';
    /* 복주머니 */
    b += '<path d="M120 118 C74 118 58 170 70 216 C82 264 158 264 170 216 C182 170 166 118 120 118 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="4"/>';
    b += '<path d="M92 124 Q120 104 148 124 L142 142 Q120 128 98 142 Z" fill="#fde68a" stroke="#b45309" stroke-width="3"/>';
    b += '<path d="M96 134 q-24 -18 -34 -4 M144 134 q24 -18 34 -4" stroke="#b45309" stroke-width="4" fill="none"/>';
    b += '<circle cx="120" cy="192" r="34" fill="#fef08a" stroke="#b45309" stroke-width="3"/>';
    b += '<text x="120" y="206" text-anchor="middle" font-size="44" font-weight="900" fill="#b91c1c" font-family="\'Malgun Gothic\',sans-serif">福</text>';
    b += '<text x="120" y="300" text-anchor="middle" font-size="36" font-weight="900" fill="#fff" stroke="#7c2d12" stroke-width="1.4" font-family="\'Malgun Gothic\',sans-serif">×2 쌍피</text>';
    [[44, 80, 8], [196, 100, 10], [202, 284, 7], [40, 280, 9]].forEach(function (p) { b += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + p[2] + '" fill="#fef08a" stroke="#b45309" stroke-width="2"/>'; });
    return { d: d, b: b };
  }

  /* ---------------- 띠 · 휘장 ---------------- */
  function ribbonBand(ribbon) {
    var color = '#dc2626', dark = '#7f1d1d', text = '';
    if (ribbon === 'hong') { color = '#d81b3c'; dark = '#7f1d1d'; text = '홍단'; }
    else if (ribbon === 'cheong') { color = '#1d4ed8'; dark = '#1e3a8a'; text = '청단'; }
    else if (ribbon === 'cho') { color = '#e0483a'; dark = '#7f1d1d'; text = ''; }
    else if (ribbon === 'bi') { color = '#7c3aed'; dark = '#4c1d95'; text = '비'; }
    var g = '<g transform="rotate(-25 120 180)">';
    g += '<rect x="6" y="148" width="228" height="60" rx="6" fill="' + color + '" stroke="' + dark + '" stroke-width="4"/>';
    g += '<rect x="16" y="156" width="208" height="44" rx="3" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="2" stroke-dasharray="7 5"/>';
    if (text) {
      g += '<text x="120" y="190" text-anchor="middle" font-size="36" font-weight="900" fill="#ffffff" font-family="\'Malgun Gothic\',\'Noto Sans KR\',sans-serif" letter-spacing="8">' + text + '</text>';
    } else {
      g += '<path d="M28 178 q22 -12 44 0 t44 0 t44 0 t44 0" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="4" stroke-linecap="round"/>';
    }
    g += '</g>';
    return g;
  }

  function gwangSeal() {
    return '<g><circle cx="200" cy="50" r="23" fill="#facc15" stroke="#b45309" stroke-width="3"/>' +
      '<text x="200" y="61" text-anchor="middle" font-size="27" font-weight="900" fill="#7c2d12" font-family="\'Batang\',serif">光</text></g>';
  }

  function doubleBadge() {
    return '<g><circle cx="200" cy="50" r="24" fill="#f97316" stroke="#ffffff" stroke-width="3"/>' +
      '<text x="200" y="60" text-anchor="middle" font-size="23" font-weight="900" fill="#ffffff" font-family="\'Malgun Gothic\',sans-serif">×2</text></g>';
  }

  function sealChip(card) {
    var t = card.kind === 'bonus' ? '보너스 쌍피' : (card.month + '월 ' + typeShort(card));
    var w = Math.max(48, t.length * 15 + 18);
    return '<g><rect x="16" y="314" width="' + w + '" height="26" rx="13" fill="rgba(15,23,42,0.72)"/>' +
      '<text x="' + (16 + w / 2) + '" y="332" text-anchor="middle" font-size="15" font-weight="800" fill="#ffffff" font-family="\'Malgun Gothic\',\'Noto Sans KR\',sans-serif">' + esc(t) + '</text></g>';
  }

  /* ---------------- 최종 SVG ---------------- */
  function svg(cardOrId, opts) {
    var card = typeof cardOrId === 'string' ? byId[cardOrId] : cardOrId;
    if (!card) return '';
    opts = opts || {};
    var uid = 'h' + card.id.replace(/[^a-z0-9]/gi, '') + '_';
    var art = card.kind === 'bonus' ? artBonus(card, uid) : (ART[card.month] ? ART[card.month](card, uid) : { d: '', b: '' });
    var inner = '';
    inner += '<rect x="2" y="2" width="236" height="356" rx="18" fill="#b91c1c"/>';
    inner += '<rect x="7" y="7" width="226" height="346" rx="14" fill="#7f1d1d"/>';
    inner += '<rect x="11" y="11" width="218" height="338" rx="11" fill="#fdf8e8"/>';
    inner += '<clipPath id="' + uid + 'clip"><rect x="14" y="14" width="212" height="332" rx="7"/></clipPath>';
    inner += '<g clip-path="url(#' + uid + 'clip)">' + art.b + '</g>';
    inner += '<rect x="14" y="14" width="212" height="332" rx="7" fill="none" stroke="#7f1d1d" stroke-width="3"/>';
    if (card.kind === 'ddi') inner += ribbonBand(card.ribbon);
    if (card.kind === 'gwang') inner += gwangSeal();
    if (card.double && card.kind !== 'bonus') inner += doubleBadge();
    inner += sealChip(card);
    var cls = opts.cls ? ' class="' + esc(opts.cls) + '"' : '';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 360" preserveAspectRatio="xMidYMid meet"' + cls + ' aria-label="' + esc(card.label) + '">' +
      '<defs>' + (art.d || '') + '</defs>' + inner + '</svg>';
  }

  function backSvg(opts) {
    opts = opts || {};
    var inner = '';
    inner += '<rect x="2" y="2" width="236" height="356" rx="18" fill="#b91c1c"/>';
    inner += '<rect x="8" y="8" width="224" height="344" rx="13" fill="#7f1d1d"/>';
    inner += '<rect x="16" y="16" width="208" height="328" rx="8" fill="#991b1b"/>';
    /* 전통 금박 무늬 */
    for (var y = 0; y < 5; y++) {
      for (var x = 0; x < 3; x++) {
        var cx = 54 + x * 66, cy = 54 + y * 62;
        inner += '<g transform="translate(' + cx + ' ' + cy + ') rotate(45)" opacity="0.5"><rect x="-16" y="-16" width="32" height="32" fill="none" stroke="#fbbf24" stroke-width="3"/><rect x="-7" y="-7" width="14" height="14" fill="#fbbf24" opacity="0.6"/></g>';
      }
    }
    inner += '<circle cx="120" cy="180" r="52" fill="#7f1d1d" stroke="#fbbf24" stroke-width="4"/>';
    inner += '<text x="120" y="200" text-anchor="middle" font-size="56" font-weight="900" fill="#fbbf24" font-family="\'Batang\',serif">花</text>';
    inner += '<rect x="16" y="16" width="208" height="328" rx="8" fill="none" stroke="#fbbf24" stroke-width="2" opacity="0.6"/>';
    var cls = opts.cls ? ' class="' + esc(opts.cls) + '"' : '';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 360" preserveAspectRatio="xMidYMid meet"' + cls + ' aria-label="화투 뒷면">' + inner + '</svg>';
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
    dataUri: function (cardOrId) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(cardOrId)); }
  };
  /* 전역 카드 목록 (게임 엔진에서 사용) */
  window.HWATU_FULL_DECK = fullDeck();
  window.HWATU_SEOTDA_DECK = seotdaDeck();
})();
