/* ============================================================
   camera-cards.js — 마음On v4.3 🎨 카메라 운동 5종 커스텀 SVG 일러스트
   ------------------------------------------------------------
   · 기존 AIRPASS 썸네일(깨진/검은 이미지) 대신, 전신운동 2종 + 상반신운동 3종
     카드 전용으로 직접 그린 인라인 SVG 일러스트 (외부 이미지 0 · 선명 · 깨짐 없음)
       m08 허리건강 · m12 다리건강 · cam_neck 목건강 · cam_dance 덩실덩실 체조 · p01 어깨튼튼
   ============================================================ */
(function () {
  'use strict';

  var ART = {};

  /* 1) 허리건강 — 의자에서 일어서기 · 허리(척추) 반짝 */
  ART.m08 =
    '<svg class="ccv43-svg" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    '<defs>' +
    '<linearGradient id="m08bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ecfdf5"/><stop offset="0.55" stop-color="#d1fae5"/><stop offset="1" stop-color="#6ee7b7"/></linearGradient>' +
    '<linearGradient id="m08shirt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d9488"/><stop offset="1" stop-color="#0f766e"/></linearGradient>' +
    '<radialGradient id="m08glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#34d399" stop-opacity="0.85"/><stop offset="1" stop-color="#34d399" stop-opacity="0"/></radialGradient>' +
    '</defs>' +
    '<rect width="320" height="160" fill="url(#m08bg)"/>' +
    '<circle cx="42" cy="26" r="30" fill="#a7f3d0" opacity="0.55"/>' +
    '<circle cx="292" cy="132" r="42" fill="#6ee7b7" opacity="0.38"/>' +
    '<ellipse cx="160" cy="146" rx="140" ry="10" fill="#065f46" opacity="0.14"/>' +
    /* 의자 */
    '<g>' +
    '<rect x="44" y="64" width="12" height="72" rx="6" fill="#b45309"/>' +
    '<rect x="44" y="112" width="70" height="14" rx="7" fill="#d97706"/>' +
    '<rect x="56" y="124" width="9" height="24" rx="4" fill="#92400e"/>' +
    '<rect x="100" y="124" width="9" height="24" rx="4" fill="#92400e"/>' +
    '</g>' +
    /* 일어선 사람 */
    '<g>' +
    '<circle cx="214" cy="34" r="16" fill="#fed7aa" stroke="#b45309" stroke-width="3"/>' +
    '<path d="M197 28 q17 -14 34 0 q-8 -6 -17 -6 q-9 0 -17 6z" fill="#e5e7eb"/>' +
    '<rect x="192" y="52" width="44" height="56" rx="18" fill="url(#m08shirt)"/>' +
    '<path d="M200 56 L186 84" stroke="#0f766e" stroke-width="11" stroke-linecap="round"/>' +
    '<path d="M228 56 L246 82" stroke="#0f766e" stroke-width="11" stroke-linecap="round"/>' +
    '<circle cx="185" cy="86" r="6" fill="#fed7aa"/>' +
    '<circle cx="247" cy="84" r="6" fill="#fed7aa"/>' +
    '<rect x="199" y="104" width="14" height="42" rx="7" fill="#1e3a8a"/>' +
    '<rect x="216" y="104" width="14" height="42" rx="7" fill="#1e3a8a"/>' +
    '</g>' +
    /* 허리 척추 반짝 */
    '<circle cx="194" cy="82" r="30" fill="url(#m08glow)"/>' +
    '<path d="M193 66 q9 8 0 16 q10 8 0 18 q12 8 1 16" fill="none" stroke="#052e16" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="1 0"/>' +
    '<path d="M193 66 q9 8 0 16 q10 8 0 18 q12 8 1 16" fill="none" stroke="#6ee7b7" stroke-width="2.2" stroke-linecap="round"/>' +
    '<g fill="#fde047" stroke="#a16207" stroke-width="1.5"><path d="M160 44 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z"/><path d="M250 112 l2.5 5 5 .8 -4 3.8 .8 5 -4.3 -2.3 -4.3 2.3 .8 -5 -4 -3.8 5 -.8z"/></g>' +
    /* ↑ 일어서기 화살표 */
    '<g><path d="M148 118 V64" stroke="#059669" stroke-width="10" stroke-linecap="round"/>' +
    '<path d="M126 78 L148 54 L170 78" fill="none" stroke="#059669" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></g>' +
    '<g opacity="0.9"><path d="M172 60 q10 6 0 14" fill="none" stroke="#10b981" stroke-width="4" stroke-linecap="round"/><path d="M182 52 q16 12 0 26" fill="none" stroke="#10b981" stroke-width="4" stroke-linecap="round" opacity="0.6"/></g>' +
    '</svg>';

  /* 2) 다리건강 — 좌/우 무릎 번갈아 높이 들기 */
  ART.m12 =
    '<svg class="ccv43-svg" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    '<defs>' +
    '<linearGradient id="m12bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ecfeff"/><stop offset="0.55" stop-color="#cffafe"/><stop offset="1" stop-color="#5eead4"/></linearGradient>' +
    '<linearGradient id="m12leg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0e7490"/><stop offset="1" stop-color="#155e75"/></linearGradient>' +
    '</defs>' +
    '<rect width="320" height="160" fill="url(#m12bg)"/>' +
    '<circle cx="286" cy="28" r="34" fill="#99f6e4" opacity="0.55"/>' +
    '<circle cx="26" cy="138" r="34" fill="#5eead4" opacity="0.35"/>' +
    '<ellipse cx="160" cy="148" rx="140" ry="10" fill="#0f766e" opacity="0.14"/>' +
    /* 서 있는 사람(상반신) */
    '<g>' +
    '<circle cx="160" cy="30" r="15" fill="#fed7aa" stroke="#b45309" stroke-width="3"/>' +
    '<path d="M144 24 q16 -13 32 0 q-8 -6 -16 -6 q-8 0 -16 6z" fill="#e5e7eb"/>' +
    '<rect x="139" y="46" width="42" height="50" rx="17" fill="#0d9488"/>' +
    '<path d="M142 54 L120 72 L118 52" fill="none" stroke="#0f766e" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M178 54 L200 76 L206 58" fill="none" stroke="#0f766e" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</g>' +
    /* 디딤 다리 (오른쪽) */
    '<rect x="162" y="94" width="15" height="48" rx="7.5" fill="url(#m12leg)"/>' +
    '<ellipse cx="172" cy="144" rx="15" ry="6" fill="#164e63"/>' +
    /* 든 무릎 (왼쪽 · 위로 쏙) */
    '<g class="ccv43-knee-up">' +
    '<path d="M156 96 L126 96" stroke="#0e7490" stroke-width="15" stroke-linecap="round"/>' +
    '<path d="M126 96 Q112 98 114 116 L116 132" fill="none" stroke="#0e7490" stroke-width="14" stroke-linecap="round"/>' +
    '<ellipse cx="116" cy="136" rx="14" ry="6" fill="#164e63" transform="rotate(-18 116 136)"/>' +
    '<circle cx="126" cy="96" r="17" fill="none" stroke="#fde047" stroke-width="6" opacity="0.95"/>' +
    '<circle cx="126" cy="96" r="25" fill="none" stroke="#fde047" stroke-width="3" opacity="0.55"/>' +
    '</g>' +
    /* ⬆ 무릎 화살표 + 반짝 */
    '<g><path d="M92 112 V46" stroke="#0891b2" stroke-width="9" stroke-linecap="round"/><path d="M74 62 L92 42 L110 62" fill="none" stroke="#0891b2" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></g>' +
    '<g><path d="M232 122 V58" stroke="#14b8a6" stroke-width="9" stroke-linecap="round" opacity="0.75"/><path d="M214 74 L232 54 L250 74" fill="none" stroke="#14b8a6" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity="0.75"/></g>' +
    '<g fill="#fde047" stroke="#b45309" stroke-width="1.4"><path d="M238 26 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z"/><path d="M84 30 l2.5 5 5 .8 -4 3.8 .8 5 -4.3 -2.3 -4.3 2.3 .8 -5 -4 -3.8 5 -.8z"/></g>' +
    '</svg>';

  /* 3) 목건강 — 고개 좌·우 크게 기울이기 */
  ART.cam_neck =
    '<svg class="ccv43-svg" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    '<defs>' +
    '<linearGradient id="nckbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff7ed"/><stop offset="0.55" stop-color="#ffedd5"/><stop offset="1" stop-color="#fdba74"/></linearGradient>' +
    '<linearGradient id="ncksh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fb923c"/><stop offset="1" stop-color="#ea580c"/></linearGradient>' +
    '</defs>' +
    '<rect width="320" height="160" fill="url(#nckbg)"/>' +
    '<circle cx="34" cy="30" r="34" fill="#fed7aa" opacity="0.6"/>' +
    '<circle cx="290" cy="128" r="40" fill="#fdba74" opacity="0.35"/>' +
    /* 어깨·가슴 */
    '<path d="M104 160 q0 -44 56 -44 q56 0 56 44 z" fill="url(#ncksh)"/>' +
    '<path d="M132 128 q28 10 56 0" fill="none" stroke="#fff7ed" stroke-width="5" stroke-linecap="round" opacity="0.7"/>' +
    /* 목 */
    '<rect x="148" y="70" width="24" height="40" rx="12" fill="#fed7aa" stroke="#c2410c" stroke-width="3"/>' +
    /* 얼굴 (좌우로 기우는 느낌) */
    '<g transform="rotate(-9 160 54)">' +
    '<circle cx="160" cy="48" r="30" fill="#fed7aa" stroke="#c2410c" stroke-width="3.5"/>' +
    '<path d="M130 42 q30 -24 60 0 q-14 -10 -30 -10 q-16 0 -30 10z" fill="#e5e7eb"/>' +
    '<circle cx="149" cy="48" r="3.6" fill="#1e293b"/><circle cx="171" cy="48" r="3.6" fill="#1e293b"/>' +
    '<path d="M150 62 q10 8 20 0" fill="none" stroke="#9a3412" stroke-width="3.5" stroke-linecap="round"/>' +
    '<circle cx="141" cy="58" r="4.5" fill="#fb923c" opacity="0.45"/><circle cx="179" cy="58" r="4.5" fill="#fb923c" opacity="0.45"/>' +
    '</g>' +
    /* 목 척추 곡선 화살표 */
    '<path d="M116 54 q-14 14 4 38" fill="none" stroke="#f59e0b" stroke-width="5" stroke-linecap="round" opacity="0.85"/>' +
    '<path d="M204 54 q14 14 -4 38" fill="none" stroke="#f59e0b" stroke-width="5" stroke-linecap="round" opacity="0.85"/>' +
    /* 좌우 큰 화살표 */
    '<g><path d="M28 72 H96" stroke="#f97316" stroke-width="11" stroke-linecap="round"/><path d="M54 48 L28 72 L54 96" fill="none" stroke="#f97316" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></g>' +
    '<g><path d="M292 72 H224" stroke="#f97316" stroke-width="11" stroke-linecap="round"/><path d="M266 48 L292 72 L266 96" fill="none" stroke="#f97316" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></g>' +
    '<g fill="#fde047" stroke="#b45309" stroke-width="1.4"><path d="M94 24 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z"/><path d="M228 18 l2.5 5 5 .8 -4 3.8 .8 5 -4.3 -2.3 -4.3 2.3 .8 -5 -4 -3.8 5 -.8z"/></g>' +
    '</svg>';

  /* 4) 덩실덩실 체조 — 뽕짝 드럼 + 신난 상반신 */
  ART.cam_dance =
    '<svg class="ccv43-svg" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    '<defs>' +
    '<linearGradient id="dncbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdf2f8"/><stop offset="0.5" stop-color="#ede9fe"/><stop offset="1" stop-color="#c7d2fe"/></linearGradient>' +
    '<linearGradient id="dncsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ec4899"/><stop offset="1" stop-color="#be185d"/></linearGradient>' +
    '<linearGradient id="dncdrum" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f87171"/><stop offset="1" stop-color="#b91c1c"/></linearGradient>' +
    '</defs>' +
    '<rect width="320" height="160" fill="url(#dncbg)"/>' +
    '<circle cx="50" cy="132" r="46" fill="#f9a8d4" opacity="0.35"/>' +
    '<circle cx="286" cy="36" r="42" fill="#a5b4fc" opacity="0.45"/>' +
    /* 박자 물결 */
    '<g fill="none" stroke="#ec4899" stroke-width="4" stroke-linecap="round" opacity="0.55"><path d="M112 24 q8 -10 16 0 t16 0 t16 0"/><path d="M200 128 q8 -10 16 0 t16 0 t16 0" stroke="#6366f1"/></g>' +
    /* 신난 상반신(양팔 번쩍) */
    '<g>' +
    '<circle cx="166" cy="40" r="16" fill="#fed7aa" stroke="#9d174d" stroke-width="3"/>' +
    '<path d="M150 34 q16 -14 32 0 q-8 -6 -16 -6 q-8 0 -16 6z" fill="#1f2937"/>' +
    '<rect x="144" y="58" width="44" height="54" rx="18" fill="url(#dncsh)"/>' +
    '<path d="M148 62 L120 36" stroke="#be185d" stroke-width="11" stroke-linecap="round"/>' +
    '<path d="M184 62 L212 34" stroke="#be185d" stroke-width="11" stroke-linecap="round"/>' +
    '<circle cx="117" cy="33" r="7" fill="#fed7aa"/><circle cx="215" cy="31" r="7" fill="#fed7aa"/>' +
    '</g>' +
    /* 뽕짝 드럼 */
    '<g>' +
    '<ellipse cx="86" cy="106" rx="46" ry="16" fill="#7f1d1d" opacity="0.25"/>' +
    '<path d="M44 82 L44 118 Q44 132 86 132 Q128 132 128 118 L128 82 Z" fill="url(#dncdrum)"/>' +
    '<ellipse cx="86" cy="82" rx="42" ry="15" fill="#fef3c7" stroke="#f59e0b" stroke-width="5"/>' +
    '<ellipse cx="86" cy="82" rx="28" ry="9" fill="none" stroke="#fbbf24" stroke-width="3" opacity="0.8"/>' +
    '<path d="M56 100 q30 12 60 0" fill="none" stroke="#fde047" stroke-width="4" stroke-linecap="round" opacity="0.8"/>' +
    /* 드럼 스틱 */
    '<path d="M34 56 L74 84" stroke="#b45309" stroke-width="6" stroke-linecap="round"/>' +
    '<circle cx="33" cy="55" r="7" fill="#fde047"/>' +
    '<path d="M136 50 L102 82" stroke="#b45309" stroke-width="6" stroke-linecap="round"/>' +
    '<circle cx="137" cy="49" r="7" fill="#fde047"/>' +
    '</g>' +
    /* 음표 */
    '<g fill="#6366f1"><path d="M250 44 l0 -22 18 -5 0 20" fill="none" stroke="#4f46e5" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="247" cy="46" rx="8" ry="6" transform="rotate(-18 247 46)"/><ellipse cx="265" cy="39" rx="8" ry="6" transform="rotate(-18 265 39)"/></g>' +
    '<g fill="#ec4899"><path d="M60 20 l0 -12 10 -3" fill="none" stroke="#db2777" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="57" cy="22" rx="6" ry="4.5"/></g>' +
    '<g fill="#fde047" stroke="#b45309" stroke-width="1.2"><path d="M232 106 l2.5 5 5 .8 -4 3.8 .8 5 -4.3 -2.3 -4.3 2.3 .8 -5 -4 -3.8 5 -.8z"/><path d="M290 84 l2 4 4 .6 -3 3 .6 4 -3.6 -2 -3.6 2 .6 -4 -3 -3 4 -.6z"/></g>' +
    '</svg>';

  /* 5) 어깨튼튼 — 좌·우 어깨 기준점 실루엣 */
  ART.p01 =
    '<svg class="ccv43-svg" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    '<defs>' +
    '<linearGradient id="shsbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef2ff"/><stop offset="0.55" stop-color="#e0e7ff"/><stop offset="1" stop-color="#a5b4fc"/></linearGradient>' +
    '<linearGradient id="shssh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#4338ca"/></linearGradient>' +
    '</defs>' +
    '<rect width="320" height="160" fill="url(#shsbg)"/>' +
    '<circle cx="30" cy="34" r="32" fill="#c7d2fe" opacity="0.6"/>' +
    '<circle cx="294" cy="130" r="42" fill="#a5b4fc" opacity="0.4"/>' +
    /* 좌·우 기준점 실루엣 존 */
    '<g fill="rgba(99,102,241,0.14)" stroke="#6366f1" stroke-width="4" stroke-dasharray="8 6">' +
    '<rect x="12" y="46" width="58" height="86" rx="16"/>' +
    '<rect x="250" y="46" width="58" height="86" rx="16"/>' +
    '</g>' +
    '<path d="M22 72 H60" stroke="#4338ca" stroke-width="7" stroke-linecap="round"/><path d="M36 56 L20 72 L36 88" fill="none" stroke="#4338ca" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M298 72 H260" stroke="#4338ca" stroke-width="7" stroke-linecap="round"/><path d="M284 56 L300 72 L284 88" fill="none" stroke="#4338ca" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<text x="41" y="124" text-anchor="middle" font-size="13" font-weight="900" fill="#3730a3" font-family="Malgun Gothic, sans-serif">왼쪽</text>' +
    '<text x="279" y="124" text-anchor="middle" font-size="13" font-weight="900" fill="#3730a3" font-family="Malgun Gothic, sans-serif">오른쪽</text>' +
    /* 상반신 사람 (어깨 강조) */
    '<g>' +
    '<circle cx="160" cy="36" r="16" fill="#fed7aa" stroke="#4338ca" stroke-width="3"/>' +
    '<path d="M144 30 q16 -13 32 0 q-8 -6 -16 -6 q-8 0 -16 6z" fill="#e5e7eb"/>' +
    '<path d="M118 104 Q120 58 160 58 Q200 58 202 104 L202 142 L118 142 Z" fill="url(#shssh)"/>' +
    '<path d="M118 74 Q100 84 94 104" fill="none" stroke="#4f46e5" stroke-width="13" stroke-linecap="round"/>' +
    '<path d="M202 74 Q220 84 226 104" fill="none" stroke="#4f46e5" stroke-width="13" stroke-linecap="round"/>' +
    /* 어깨 관절 강조 */
    '<circle cx="122" cy="70" r="11" fill="#fde047" stroke="#a16207" stroke-width="3"/>' +
    '<circle cx="198" cy="70" r="11" fill="#fde047" stroke="#a16207" stroke-width="3"/>' +
    '<path d="M134 70 H186" stroke="#fde047" stroke-width="5" stroke-linecap="round" stroke-dasharray="5 5"/>' +
    '</g>' +
    '<g fill="#fde047" stroke="#b45309" stroke-width="1.3"><path d="M238 30 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1z"/><path d="M74 134 l2.5 5 5 .8 -4 3.8 .8 5 -4.3 -2.3 -4.3 2.3 .8 -5 -4 -3.8 5 -.8z"/></g>' +
    '</svg>';

  var META_INFO = {
    m08: { group: 'full', ribbon: '💪 전신운동', accent: '#10b981', soft: '#ecfdf5', title: '허리건강', desc: '의자에 앉았다 일어서면 1회 · 허리와 하체 근력', badge: '⏱ 2분 · 📷 카메라' },
    m12: { group: 'full', ribbon: '💪 전신운동', accent: '#14b8a6', soft: '#ecfeff', title: '다리건강', desc: '왼무릎·오른무릎을 번갈아 올렸다 내리면 1회 · 하체 근력', badge: '⏱ 2분 · 📷 카메라' },
    cam_neck: { group: 'upper', ribbon: '🙌 상반신운동', accent: '#f97316', soft: '#fff7ed', title: '목건강', desc: '고개를 좌·우로 크게 번갈아 움직이면 1회 · 목 건강', badge: '⏱ 2분 · 📷 카메라' },
    cam_dance: { group: 'upper', ribbon: '🙌 상반신운동', accent: '#ec4899', soft: '#fdf2f8', title: '덩실덩실 체조', desc: '뽕짝 드럼 박자에 맞춰 상반신을 덩실덩실 · 리듬 운동', badge: '⏱ 2분 · 📷 카메라' },
    p01: { group: 'upper', ribbon: '🙌 상반신운동', accent: '#6366f1', soft: '#eef2ff', title: '어깨튼튼', desc: '어깨를 좌·우 기준점 실루엣까지 옮기면 1회 · 어깨 근력', badge: '⏱ 2분 · 📷 카메라' }
  };

  function art(id) {
    return ART[id] || ART.m08;
  }
  function info(id) {
    return META_INFO[id] || null;
  }
  function cardHtml(c) {
    var id = c && c.id;
    var m = META_INFO[id];
    if (!m) return '';
    return '<div class="cc cc-camv43 group-' + m.group + '" role="button" tabindex="0" data-id="' + id + '" data-camgroup="' + m.group + '" style="--ac:' + m.accent + ';--soft:' + m.soft + '">' +
      '<div class="ccv43-ribbon">' + m.ribbon + '</div>' +
      '<div class="ccv43-art">' + art(id) + '</div>' +
      '<div class="ccv43-body">' +
      '  <div class="ccv43-title">' + m.title + '</div>' +
      '  <div class="ccv43-desc">' + m.desc + '</div>' +
      '  <div class="ccv43-meta"><span class="ccv43-pill">' + m.badge + '</span><span class="ccv43-stat">점수 · 성공도 %</span></div>' +
      '  <div class="ccv43-start">▶ 시작하기</div>' +
      '</div>' +
      '</div>';
  }
  function sectionHead(group, count) {
    if (group === 'full') {
      return '<div class="cam-sec-head full"><span class="cam-sec-emoji">💪</span><span class="cam-sec-title">전신운동</span><span class="cam-sec-count">(' + count + ')</span><span class="cam-sec-sub">온몸을 크게 움직여요 · 카메라 2분</span></div>';
    }
    return '<div class="cam-sec-head upper"><span class="cam-sec-emoji">🙌</span><span class="cam-sec-title">상반신운동</span><span class="cam-sec-count">(' + count + ')</span><span class="cam-sec-sub">앉아서도 OK · 얼굴·목·어깨를 추적해요</span></div>';
  }

  window.CameraCards = {
    art: art,
    info: info,
    cardHtml: cardHtml,
    sectionHead: sectionHead,
    _ids: Object.keys(META_INFO),
    _version: '4.3.1'
  };
})();
