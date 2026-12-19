/* ============================================================
   games.js — AIFIT 9988 89종 콘텐츠 → 게임 엔진 매핑 및 설정
   ============================================================ */
(function () {
  'use strict';
  var E = window.Engines;
  var G = window.QUIZ_GENS;
  var QUIZ = function (cfg) { return function (body, ui, s) { return E.quiz(body, ui, s, cfg); }; };

  var MAP = {};

  /* ==================== 🧠 뇌운동 18종 ==================== */
  MAP.b01 = QUIZ({ rounds: 8, gen: G.numberInference, prompt: '그림 속 수식을 보고 빈칸에 들어갈 숫자를 고르세요' });
  MAP.b02 = QUIZ({ rounds: 6, gen: G.timetable, prompt: '기차 시간표를 보고 질문에 맞는 기차를 고르세요' });
  MAP.b03 = QUIZ({ rounds: 8, gen: G.pattern, prompt: '규칙을 찾아 물음표에 들어갈 과일을 고르세요' });
  MAP.b04 = QUIZ({ rounds: 8, gen: G.cipher, prompt: '암호표를 보고 질문에 맞는 숫자를 고르세요' });
  MAP.b05 = function (body, ui, s) { E.orderTap(body, ui, s, { rounds: 6, gen: G.numberReading }); };
  MAP.b06 = QUIZ({ rounds: 8, gen: G.shapePosition, prompt: '보기에서 조건에 맞는 도형의 위치를 찾으세요' });
  MAP.b07 = QUIZ({ rounds: 8, gen: G.numberCompare, prompt: '제시된 숫자 중 가장 크거나 작은 수를 고르세요' });
  MAP.b08 = QUIZ({ rounds: 8, gen: G.letterPosition, prompt: '보기에서 조건에 맞는 글자의 위치를 찾으세요' });
  MAP.b09 = QUIZ({ rounds: 10, gen: G.quickCalc, prompt: '계산식을 확인하고 정답을 고르세요' });
  MAP.b10 = QUIZ({ rounds: 8, gen: G.spelling, prompt: '문장에서 올바른 맞춤법을 고르세요' });
  MAP.b11 = QUIZ({ rounds: 8, gen: G.idiom, prompt: '문장의 빈칸에 들어갈 알맞은 사자성어를 고르세요' });
  MAP.b12 = function (body, ui, s) { E.orderTap(body, ui, s, { rounds: 6, gen: G.syllableOrder }); };
  MAP.b13 = QUIZ({ rounds: 8, gen: G.commonLetter, prompt: '두 단어를 모두 완성할 수 있는 공통 글자를 고르세요' });
  MAP.b14 = function (body, ui, s) { E.showChoose(body, ui, s, { rounds: 8, gen: G.samePicture }); };
  MAP.b15 = QUIZ({ rounds: 6, gen: G.wordCountTarget, prompt: '표에서 제시된 단어의 개수를 세어 고르세요' });
  MAP.b16 = QUIZ({ rounds: 6, gen: G.numberCount, prompt: '보기 속 몽이(원숭이)의 개수를 세어 고르세요' });
  MAP.b17 = QUIZ({ rounds: 6, gen: G.wordCountCondition, prompt: '질문의 조건에 맞는 단어의 개수를 세어 고르세요' });
  MAP.b18 = function (body, ui, s) { E.stroop(body, ui, s, { rounds: 10 }); };

  /* ==================== 💪 몸운동 13종 ==================== */
  MAP.m01 = function (body, ui, s) { E.simonColors(body, ui, s, { rounds: 5, startLen: 2 }); };
  MAP.m02 = function (body, ui, s) { E.pathMemory(body, ui, s, { rounds: 4 }); };
  MAP.m03 = function (body, ui, s) { E.targetThrow(body, ui, s, { throws: 5 }); };
  MAP.m04 = function (body, ui, s) { E.rollAtTarget(body, ui, s, { throws: 5 }); };
  MAP.m05 = function (body, ui, s) {
    E.commandRhythm(body, ui, s, {
      duration: 30, intervalMs: 1200, mode: 'walk',
      hint: '화면에 나오는 <b>왼발·오른발</b> 박자에 맞춰 버튼을 눌러 더 멀리 걸어 보세요!',
      bg: 'linear-gradient(180deg,#bae6fd 0%,#86efac 100%)',
      commands: [
        { key: 'L', label: '왼발!', btn: '🦶 왼발', cls: 'blue', move: '🚶', say: '왼발' },
        { key: 'R', label: '오른발!', btn: '🦶 오른발', cls: 'orange', move: '🚶', say: '오른발' }
      ]
    });
  };
  MAP.m06 = function (body, ui, s) { E.steppingStones(body, ui, s, { rounds: 3 }); };
  MAP.m07 = function (body, ui, s) {
    E.commandRhythm(body, ui, s, {
      duration: 40, intervalMs: 1300, mode: 'rhythm',
      hint: '음악에 맞춰 화면에 나오는 <b>동작과 발판 신호</b>를 따라 해 보세요!',
      bg: 'linear-gradient(180deg,#fce7f3 0%,#e0e7ff 100%)',
      commands: [
        { key: 'L', label: '⬅️ 왼발!', btn: '⬅️ 왼발', cls: 'blue', move: '🙌 양팔 올리기', say: '왼발, 양팔 올리기' },
        { key: 'R', label: '➡️ 오른발!', btn: '➡️ 오른발', cls: 'orange', move: '👏 손뼉 치기', say: '오른발, 손뼉 치기' },
        { key: 'U', label: '⬆️ 양발!', btn: '⬆️ 양발', cls: 'primary', move: '🤸 허리 숙이기', say: '양발, 허리 숙이기' },
        { key: 'B', label: '⏺ 제자리!', btn: '⏺ 제자리', cls: 'gold', move: '🎵 리듬 타기', say: '제자리, 리듬 타기' }
      ]
    });
  };
  MAP.m08 = function (body, ui, s) { E.sitStand30(body, ui, s, { duration: 30 }); };
  MAP.m09 = function (body, ui, s) { E.figure8Walk(body, ui, s, {}); };
  MAP.m10 = function (body, ui, s) { E.walkTimer(body, ui, s, { duration: 360, lapMeters: 50 }); };
  MAP.m11 = function (body, ui, s) { E.coneReturnTimer(body, ui, s, {}); };
  MAP.m12 = function (body, ui, s) { E.marchCounter(body, ui, s, { duration: 120 }); };
  MAP.m13 = function (body, ui, s) {
    E.followExercise(body, ui, s, {
      poses: [
        { emoji: '🙆', name: '양팔 위로 쭉 펴기', desc: '의자에 앉아 양팔을 하늘로 길게 뻗어요', sec: 12 },
        { emoji: '🙌', name: '양옆으로 팔 벌리기', desc: '어깨 높이로 양팔을 넓게 벌려요', sec: 12 },
        { emoji: '🧘', name: '목 천천히 돌리기', desc: '고개를 천천히 오른쪽, 왼쪽으로 돌려요', sec: 12 },
        { emoji: '💪', name: '어깨 돌리기', desc: '어깨를 뒤로 크게 천천히 돌려요', sec: 12 },
        { emoji: '🤸', name: '허리 숙여 손끝 닿기', desc: '무릎을 조금 굽히고 천천히 상체를 숙여요', sec: 12 },
        { emoji: '🦵', name: '한쪽 다리 들어 올리기', desc: '의자를 잡고 한쪽 다리를 천천히 들어요', sec: 12 },
        { emoji: '🦶', name: '발목 돌리기', desc: '양쪽 발목을 천천히 돌려요', sec: 10 },
        { emoji: '😮‍💨', name: '천천히 심호흡', desc: '코로 들이쉬고 입으로 길게 내쉬어요', sec: 12 }
      ]
    });
  };

  /* ==================== 🌿 힐링 11종 ==================== */
  MAP.h01 = function (body, ui, s) { E.gostopMatch(body, ui, s, { turns: 10 }); };
  MAP.h02 = function (body, ui, s) { E.yutNori(body, ui, s, {}); };
  MAP.h03 = function (body, ui, s) { E.soccerBlock(body, ui, s, { duration: 40 }); };
  MAP.h04 = function (body, ui, s) {
    E.whackMole(body, ui, s, { main: '🐞', bonus: '🌟', label: '무당벌레', duration: 40, hint: '나타나는 무당벌레를 빠르게 터치하세요! 🌟황금벌레는 +30점!' });
  };
  MAP.h05 = function (body, ui, s) {
    E.whackMole(body, ui, s, { main: '🦀', bonus: '🌟', label: '크랩', duration: 40, bg: 'linear-gradient(180deg,#bae6fd 0%,#fde68a 55%,#fdba74 100%)', hint: '해변에 나타나는 크랩을 빠르게 터치하세요! 🌟황금 크랩은 +30점!' });
  };
  MAP.h06 = function (body, ui, s) { E.seasonsPlay(body, ui, s, {}); };
  MAP.h07 = function (body, ui, s) { E.koiPond(body, ui, s, {}); };
  MAP.h08 = function (body, ui, s) {
    E.healingWalk(body, ui, s, {
      label: '힐링 걷기 봄', hint: '꽃밭을 걸으며 봄을 느껴 보세요. 화면을 터치하면 한 걸음씩 걸어요!',
      emojis: ['🌸', '🌷', '🌼', '🦋', '🐝'],
      bg: 'linear-gradient(180deg,#bae6fd 0%,#fce7f3 50%,#86efac 100%)'
    });
  };
  MAP.h09 = function (body, ui, s) {
    E.healingWalk(body, ui, s, {
      label: '힐링 걷기 가을', hint: '가을 낙엽 위를 걸으며 가을을 느껴 보세요. 화면을 터치하면 한 걸음씩 걸어요!',
      emojis: ['🍁', '🍂', '🌰', '🌾', '🍎'],
      bg: 'linear-gradient(180deg,#fde68a 0%,#fdba74 55%,#fef3c7 100%)'
    });
  };
  MAP.h10 = function (body, ui, s) { E.bowling(body, ui, s, { frames: 10 }); };
  MAP.h11 = function (body, ui, s) { E.gostopMatch(body, ui, s, { turns: 10, target: 100, coop: true }); };

  /* ==================== 🎮 플레이 47종 ==================== */
  MAP.p01 = function (body, ui, s) {
    E.commandRhythm(body, ui, s, {
      duration: 30, intervalMs: 1100, mode: 'step',
      hint: '사이드 스텝! <b>왼발·오른발·가운데</b> 구령에 맞춰 더 많이 밟아 보세요!',
      bg: 'linear-gradient(180deg,#e0f2fe 0%,#fef9c3 100%)',
      commands: [
        { key: 'L', label: '왼발!', btn: '🦶 왼발', cls: 'blue', move: '⬅️', say: '왼발' },
        { key: 'R', label: '오른발!', btn: '🦶 오른발', cls: 'orange', move: '➡️', say: '오른발' },
        { key: 'C', label: '가운데!', btn: '⏺ 가운데', cls: 'gold', move: '⬇️', say: '가운데' }
      ]
    });
  };
  MAP.p02 = function (body, ui, s) { E.footprintSequence(body, ui, s, { duration: 60 }); };
  MAP.p03 = function (body, ui, s) { E.padOrderAvoid(body, ui, s, { duration: 45 }); };
  MAP.p04 = function (body, ui, s) {
    E.laneDodge(body, ui, s, { hero: '🧍', obstacles: ['⚡', '🔺', '💥'], hint: '사방에서 다가오는 레이저를 ◀ ▶ 버튼으로 피하세요!', duration: 40, bg: 'linear-gradient(180deg,#312e81 0%,#7c3aed 60%,#f97316 100%)' });
  };
  MAP.p05 = function (body, ui, s) {
    E.laneDodge(body, ui, s, { hero: '🏃', obstacles: ['🪨', '🌵', '🛢️', '🪵'], hint: '나타나는 장애물을 ◀ ▶ 버튼으로 피해 달려요!', duration: 40 });
  };
  MAP.p06 = function (body, ui, s) { E.longJump(body, ui, s, { attempts: 3 }); };
  MAP.p07 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '별자리', emojis: ['⭐', '🌟', '✨', '🌠', '💫', '🌙'], teams: true, turnTime: 25, bg: 'linear-gradient(180deg,#0f172a 0%,#312e81 100%)', hint: '제한 시간 안에 나타나는 별자리를 최대한 많이 터치하세요!' });
  };
  MAP.p08 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '직업', emojis: ['👨‍⚕️', '👩‍🍳', '👮', '👩‍🏫', '🚒', '👨‍🌾', '🧑‍🔧', '👩‍💼'], teams: true, turnTime: 25, hint: '제한 시간 안에 나타나는 직업을 최대한 많이 터치하세요!' });
  };
  MAP.p09 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '태양계 행성', emojis: ['☀️', '🌍', '🌕', '🪐', '☄️', '⭐'], teams: true, turnTime: 25, bg: 'radial-gradient(circle at 50% 30%, #1e3a8a 0%, #020617 100%)', hint: '제한 시간 안에 나타나는 태양계 행성을 최대한 많이 터치하세요!' });
  };
  MAP.p10 = function (body, ui, s) { E.numberReaction(body, ui, s, { duration: 30 }); };
  MAP.p11 = QUIZ({ rounds: 5, targetCorrect: 5, lockMs: 2000, points: 20, gen: G.quickCalc, cols: 4, prompt: '수학 공식을 보고 정답을 터치하세요! 오답을 누르면 2초 동안 잠겨요. 먼저 5번 맞히면 승리!', finishTitle: '숫자 서커스 승리!' });
  MAP.p12 = function (body, ui, s) {
    E.baseDefense(body, ui, s, { objs: ['🛸', '☄️', '👽'], base: '🏰', duration: 45, hint: '본진으로 다가오는 우주물체를 터치해 본진을 방어하세요!' });
  };
  MAP.p13 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '해양동물', emojis: ['🐠', '🐟', '🐙', '🦀', '🐬', '🐳', '🦈', '🐡'], teams: true, turnTime: 25, bg: 'linear-gradient(180deg,#0ea5e9 0%,#0369a1 60%,#082f49 100%)', hint: '제한 시간 안에 나타나는 해양동물을 최대한 많이 터치하세요!' });
  };
  MAP.p14 = function (body, ui, s) { E.numberFarm(body, ui, s, { duration: 45 }); };
  MAP.p15 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '박스', emojis: ['📦', '🎁', '🧰'], duration: 30, hint: '반대편에 있는 박스를 터치해 제한 시간 안에 최대한 많이 획득하세요!' });
  };
  MAP.p16 = function (body, ui, s) { E.flipCards(body, ui, s, { duration: 30 }); };
  MAP.p17 = function (body, ui, s) { E.brickBreaker(body, ui, s, { duration: 45 }); };
  MAP.p18 = function (body, ui, s) { E.circleSmash(body, ui, s, { duration: 30 }); };
  MAP.p19 = function (body, ui, s) {
    E.baseDefense(body, ui, s, { objs: ['⚪', '🔴', '🔵'], base: '⚽', duration: 40, bg: 'linear-gradient(180deg,#0f766e 0%,#115e59 100%)', hint: '공을 터치해 상대에게 보내고 본진으로 오는 공을 막으세요!' });
  };
  MAP.p20 = function (body, ui, s) { E.cardMemory(body, ui, s, {}); };
  MAP.p21 = function (body, ui, s) {
    E.baseDefense(body, ui, s, { objs: ['🐗', '🦍', '🐻', '🐺'], base: '🏕️', duration: 45, bg: 'linear-gradient(180deg,#164e63 0%,#14532d 100%)', hint: '하단 본진으로 다가오는 동물들을 터치해 본진을 방어하세요!' });
  };
  MAP.p22 = function (body, ui, s) { E.ddrDance(body, ui, s, { duration: 35 }); };
  MAP.p23 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '공룡', emojis: ['🦕', '🦖', '🐊', '🦎'], teams: true, turnTime: 25, bg: 'linear-gradient(180deg,#bbf7d0 0%,#4ade80 100%)', hint: '제한 시간 안에 등장하는 공룡을 맞혀 상대팀보다 높은 점수를 획득하세요!' });
  };
  MAP.p24 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '우주 괴물', emojis: ['👾', '👽', '🤖', '🛸'], teams: true, turnTime: 25, bg: 'radial-gradient(circle at 50% 30%, #312e81 0%, #020617 100%)', hint: '제한 시간 안에 나타나는 우주 괴물을 최대한 많이 터치하세요!' });
  };
  MAP.p25 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '도둑', emojis: ['🥷', '🦹', '🕵️'], teams: true, turnTime: 25, bg: 'linear-gradient(180deg,#475569 0%,#1e293b 100%)', hint: '제한 시간 안에 나타나는 도둑들을 터치해 높은 점수를 획득하세요!' });
  };
  MAP.p26 = function (body, ui, s) {
    E.whackMole(body, ui, s, { main: '🐹', bonus: '🌟', label: '두더지', duration: 40, bg: 'linear-gradient(180deg,#bae6fd 0%,#86efac 45%,#a16207 100%)', hint: '농작물을 파헤치는 두더지를 터치해 지켜 주세요! 🌟황금 두더지는 +30점!' });
  };
  MAP.p27 = function (body, ui, s) { E.balloonRise(body, ui, s, { duration: 30 }); };
  MAP.p28 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '우주선', emojis: ['🛸', '🚀', '👾', '✈️'], teams: true, turnTime: 25, bg: 'radial-gradient(circle at 50% 40%, #1d4ed8 0%, #020617 100%)', hint: '날아오는 우주선을 터치해 높은 점수를 획득하세요!' });
  };
  MAP.p29 = function (body, ui, s) {
    E.baseDefense(body, ui, s, { objs: ['🎾', '🟡', '🟢'], base: '🎾', duration: 40, bg: 'linear-gradient(180deg,#16a34a 0%,#15803d 100%)', hint: '테니스공을 터치해 상대에게 스매싱하고, 내 본진으로 오는 공을 막으세요!' });
  };
  MAP.p30 = function (body, ui, s) {
    E.baseDefense(body, ui, s, { objs: ['☄️', '🛸', '🌑'], base: '🌍', duration: 45, hint: '제한 시간 내, 본진으로 다가오는 우주물체를 터치해 지구를 방어하세요!' });
  };
  MAP.p31 = function (body, ui, s) {
    E.catchFalling(body, ui, s, { drops: ['🎁', '🎀', '🧦', '🔔'], catcher: '📦', label: '선물', duration: 45, bg: 'linear-gradient(180deg,#bfdbfe 0%,#e0e7ff 60%,#fef9c3 100%)', hint: '떨어지는 선물 위치에 상자를 옮겨 선물을 받으세요!' });
  };
  MAP.p32 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '버블', emojis: ['🫧', '🔵', '🟣', '🟢', '🟠'], teams: true, turnTime: 25, bg: 'linear-gradient(180deg,#e0f2fe 0%,#bae6fd 100%)', hint: '제한 시간 안에 화면에 나타나는 컬러 버블을 상대팀보다 많이 터치하세요!' });
  };
  MAP.p33 = function (body, ui, s) {
    E.baseDefense(body, ui, s, { objs: ['🚀', '💣', '🧨'], base: '🛡️', duration: 45, bg: 'linear-gradient(180deg,#1e293b 0%,#0f172a 100%)', hint: '제한 시간 내, 본진이 공격받지 않도록 미사일을 터치해 방어하세요!' });
  };
  MAP.p34 = function (body, ui, s) {
    E.laneDodge(body, ui, s, { hero: '🧍', obstacles: ['🦠', '🧪', '☣️'], hint: '◀ ▶ 버튼으로 바이러스를 피해 움직이며 최대 거리를 기록하세요!', duration: 40, bg: 'linear-gradient(180deg,#dcfce7 0%,#bbf7d0 100%)' });
  };
  MAP.p35 = function (body, ui, s) { E.fallingColorRhythm(body, ui, s, { duration: 40 }); };
  MAP.p36 = function (body, ui, s) {
    E.laneDodge(body, ui, s, { hero: '🐶', obstacles: ['🚧', '🚗', '🌳', '🪧'], hint: '◀ ▶ 버튼으로 장애물을 피해 멍멍이의 도시 여행을 도와주세요!', duration: 40, bg: 'linear-gradient(180deg,#bae6fd 0%,#fde68a 70%,#94a3b8 100%)' });
  };
  MAP.p37 = function (body, ui, s) { E.orderTap(body, ui, s, { rounds: 6, gen: G.flagPattern }); };
  MAP.p38 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '캔디', emojis: ['🍬', '🍭', '🍫', '🍩', '🍪'], duration: 35, bg: 'linear-gradient(180deg,#fce7f3 0%,#e9d5ff 100%)', hint: '제한 시간 내, 무작위로 나오는 캔디를 최대한 많이 터치해 높은 점수를 획득하세요!' });
  };
  MAP.p39 = function (body, ui, s) {
    E.catchFalling(body, ui, s, { drops: ['🍎', '🍌', '🍇', '🍓', '🍉', '🍊'], catcher: '🧺', label: '과일', duration: 45, hint: '떨어지는 과일 위치로 바구니를 옮겨 과일을 받으세요!' });
  };
  MAP.p40 = function (body, ui, s) {
    E.whackMole(body, ui, s, { main: '🐞', bonus: '🌟', label: '무당벌레', duration: 45, hint: '풀숲에서 나타나는 무당벌레를 터치하세요! 🌟황금벌레는 +30점!' });
  };
  MAP.p41 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '풍선', emojis: ['🎈', '🎈', '🎈', '🔴', '🟡', '🔵', '🟢'], duration: 40, hint: '제한 시간 내, 화면에 나타나는 여러 모양의 풍선을 최대한 많이 터치해 터트리세요!' });
  };
  MAP.p42 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '크랩', emojis: ['🦀', '🦞'], duration: 40, bg: 'linear-gradient(180deg,#bae6fd 0%,#fde68a 60%,#fdba74 100%)', hint: '제한 시간 내, 화면에 나타나는 크랩을 최대한 많이 터치해 잡으세요!' });
  };
  MAP.p43 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '과일', emojis: ['🍉', '🍎', '🍌', '🍇', '🍓', '🍑', '🍍'], duration: 40, bg: 'linear-gradient(180deg,#fce7f3 0%,#fef3c7 100%)', hint: '제한 시간 내, 화면에 나타나는 과일을 최대한 많이 터치해 자르세요!' });
  };
  MAP.p44 = function (body, ui, s) { E.fireworks(body, ui, s, {}); };
  MAP.p45 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '풍선', emojis: ['🎈', '🎈', '🎉'], teams: true, turnTime: 25, hint: '제한 시간 내, 가장 많은 풍선을 터트려 점수를 획득한 팀이 승리합니다!' });
  };
  MAP.p46 = function (body, ui, s) {
    E.tapTargets(body, ui, s, { label: '풍선', emojis: ['🎈', '🎀', '🫧'], bonusEmoji: '🌟', bonusScore: 30, teams: true, turnTime: 25, hint: '제한 시간 내, 풍선을 터트려 점수를 획득하세요! 🌟특별한 풍선은 +30점!' });
  };
  MAP.p47 = function (body, ui, s) { E.herdSheep(body, ui, s, { duration: 60, sheep: 8 }); };

  /* ==================== ⭐ 스페셜 게임 3종 (콘텐츠 목록 최상단) ==================== */
  MAP.sp01 = function (body, ui, s) { window.SPECIAL_GOSTOP.start(body, ui, s); };
  MAP.sp02 = function (body, ui, s) { window.SPECIAL_SEOTDA.start(body, ui, s); };
  MAP.sp03 = function (body, ui, s) { window.SPECIAL_SLOT.start(body, ui, s); };

  window.startEngine = function (id, body, ui, s, opts) {
    opts = opts || {};
    // v3.2: 카메라 측정 모드 — A/B등급 콘텐츠를 카메라 자세·모션 측정 엔진으로 실행
    if (opts.mode === 'camera' && window.CameraPose && window.CameraPose.isMeasurable(id)) {
      var ok = window.CameraPose.start(window.BRAIN_APP.byId[id], body, ui, s, opts);
      if (ok) return;
    }
    var fn = MAP[id];
    if (typeof fn !== 'function') {
      body.innerHTML = '<div class="quiz-wrap"><div class="quiz-question"><div class="q-mid">이 콘텐츠는 준비 중입니다: ' + id + '</div></div></div>';
      return;
    }
    fn(body, ui, s, opts || {});
  };
  window.GAME_MAP = MAP;
})();
