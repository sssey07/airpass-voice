/* ============================================================
   chat_brain.js — AIRPASS 시니어 말벗 대화 엔진
   1) 내장 말벗 엔진 : API 키 없이 100% 오프라인 동작
   2) 외부 AI 연동   : OpenAI / Gemini 키가 있으면 실시간 답변
   3) ChatGPT 크롬(무료) : 로그인된 크롬 ChatGPT 탭을 확장프로그램으로 빌려 씀
                           (airpass_chatgpt_chrome_ext · API 키·요금 없음)
   ============================================================ */
(function (global) {
  'use strict';

  const WEEK = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  const HISTORY_LIMIT = 4;          // 최근 4턴 문맥 기억

  const session = {
    turns: [],                      // { role, text, intent }
    pending: null,                  // 퀴즈 정답 대기 등
    lastIntent: null,
    lastReply: '',
    count: 0
  };
  const lastPick = {};              // 같은 답 반복 방지

  /* ── 작은 도우미 ─────────────────────────────── */
  function rand(n) { return Math.floor(Math.random() * n); }

  function pick(intent, list) {
    if (!list.length) return '';
    if (list.length === 1) return list[0];
    let i = rand(list.length);
    if (lastPick[intent] === i) i = (i + 1) % list.length;
    lastPick[intent] = i;
    return list[i];
  }

  function dayPart() {
    const h = new Date().getHours();
    if (h < 5) return '이른 새벽';
    if (h < 9) return '아침';
    if (h < 12) return '오전';
    if (h < 17) return '오후';
    if (h < 21) return '저녁';
    return '밤';
  }

  function seasonNow() {
    const m = new Date().getMonth() + 1;
    if (m >= 3 && m <= 5) return {
      name: '봄',
      tip: '꽃이 피는 봄이에요. 아침저녁으로 아직 쌀쌀하니 겉옷을 하나 챙기시고, 볕 좋은 날은 가까운 산책로를 천천히 걸어 보세요.'
    };
    if (m >= 6 && m <= 8) return {
      name: '여름',
      tip: '무더운 여름이에요. 한낮의 볕은 피하시고, 물을 자주 드시고, 땀이 많을 때는 소금기 있는 국물도 조금 드시면 좋아요.'
    };
    if (m >= 9 && m <= 11) return {
      name: '가을',
      tip: '하늘이 높은 가을이에요. 아침저녁 일교차가 크니 얇은 겉옷을 챙기시고, 걷기 좋은 계절이라 가볍게 산책하기 좋아요.'
    };
    return {
      name: '겨울',
      tip: '찬 바람이 부는 겨울이에요. 목도리로 목을 따뜻하게 하시고, 길이 미끄러우니 신발 바닥을 꼭 확인하시고 천천히 다니세요.'
    };
  }

  function timeText() {
    const d = new Date();
    let h = d.getHours();
    const m = d.getMinutes();
    const period = h < 12 ? '오전' : '오후';
    let hh = h % 12;
    if (hh === 0) hh = 12;
    if (m === 0) return period + ' ' + hh + '시 정각이에요';
    return period + ' ' + hh + '시 ' + m + '분이에요';
  }

  function dateText() {
    const d = new Date();
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WEEK[d.getDay()] + '예요';
  }

  /* ── 내장 콘텐츠 ─────────────────────────────── */
  const PROVERBS = [
    { q: '“빈 수레가 요란하다”는 무슨 뜻일까요?', a: '속이 비어 있는 사람일수록 더 떠들어 댄다는 뜻이에요.',
      keys: ['빈수레', '요란', '실속', '빈', '수레'] },
    { q: '“티끌 모아 태산”은 무슨 뜻일까요?', a: '아주 작은 것도 모으면 산처럼 커진다는 뜻이에요. 쌀 한 톨도 아끼라는 옛말이지요.',
      keys: ['티끌', '태산', '모으', '모아'] },
    { q: '“가는 말이 고와야 오는 말이 곱다”는 무슨 뜻일까요?', a: '제가 먼저 좋은 말을 해야 남도 좋은 말을 한다는 뜻이에요.',
      keys: ['말', '고와', '고운', '먼저'] },
    { q: '“늦게 배운 도둑질이 날 새는 줄 모른다”는 무슨 뜻일까요?', a: '새로 재미붙인 일은 밤이 새는 줄도 모르게 열중하게 된다는 뜻이에요.',
      keys: ['도둑', '날새', '늦게', '재미'] },
    { q: '“원숭이도 나무에서 떨어질 때가 있다”는 무슨 뜻일까요?', a: '아무리 잘하는 사람도 실수할 때가 있다는 뜻이에요. 그러니 쪽팔려 하지 마세요.',
      keys: ['원숭이', '나무', '실수', '떨어'] },
    { q: '“발 없는 말이 천 리를 간다”는 무슨 뜻일까요?', a: '말은 빠르게 퍼지니 함부로 하지 말라는 뜻이에요.',
      keys: ['말', '천리', '소문', '퍼지'] }
  ];

  const RIDDLES = [
    { q: '수수께끼 하나 해 볼까요? “아침에는 네 발, 점심에는 두 발, 저녁에는 세 발로 걷는 것은?”',
      a: '바로 사람이에요. 아기 때는 기어 다니고, 어른이 되면 두 발로 걷고, 나이 들면 지팡이를 짚으니까요.',
      keys: ['사람', '인간', '아기'] },
    { q: '수수께끼예요. “입은 있는데 밥을 먹지 못하는 것은?”',
      a: '냄비나 컵처럼 입이 달린 그릇이에요. 어르신은 벌써 아셨겠네요.',
      keys: ['냄비', '컵', '그릇', '항아리'] },
    { q: '수수께끼예요. “먹을수록 자꾸 커지는 것은?”',
      a: '구멍이에요. 파면 팔수록 커지니까요.',
      keys: ['구멍', '땅', '파'] },
    { q: '수수께끼예요. “밤에만 보이고 낮에는 숨는 것은?”',
      a: '별과 달이에요. 오늘 밤에도 창밖에 반짝이고 있을 거예요.',
      keys: ['별', '달', '하늘'] }
  ];

  const STORIES = [
    '옛날 어느 산골 마을에 늙은 나무꾼이 살았어요. 하루는 다친 새 한 마리를 집에 데려다 먹이고 돌봐 주었지요. 이듬해 봄, 그 새가 마당에 씨앗 하나를 물어다 놓았는데, 심어 보니 온 마을이 나눠 먹을 만큼 열매가 열렸답니다. 착한 마음은 돌아온다고, 옛사람들이 그렇게 말하곤 했어요.',
    '옛날에 마음씨 고운 며느리가 시어머니를 모시고 살았어요. 겨울날 시어머니가 국수를 먹고 싶다 하시자, 며느리는 눈길을 걸어 장에 다녀왔지요. 돌아와 보니 시어머니가 아궁이에 불을 피워 두고 “손 시리지 말라고” 하시더래요. 서로 아끼는 마음이 집안의 복이라 했어요.',
    '한 노인이 마을 아이들에게 물었어요. “세상에서 가장 값진 것이 무엇이냐?” 아이들은 금과 은이라 했지요. 노인은 웃으며 “아침에 눈을 떠서 밥을 먹고, 저녁에 다시 만날 사람이 있는 것”이라 했답니다. 그게 바로 복이라고요.',
    '옛날 두 나그네가 길에서 만났어요. 한 사람이 물동이를 떨어뜨렸는데, 다른 사람이 자기 물을 나눠 주었지요. 훗날 그 물을 나눈 사람이 병이 났을 때, 먼저 도움받았던 사람이 약을 지어 왔답니다. 은혜는 잊지 말고 원망은 흘려보내라는 말이 여기서 나왔어요.'
  ];

  const JOKES = [
    '제가 하나 웃긴 이야기 해 드릴게요. “소가 웃으면 어떻게 될까요?” 하고 물으면, “우하하” 하고 웃는대요. 소가 ‘우’ 하고 웃으니까요.',
    '“오리가 웃으면?” 하고 물으면 “오호호” 한대요. 저는 아직도 이게 제일 웃겨요.',
    '어르신, 옛날 이야기 하나. 할아버지가 안경을 찾으시며 온 집안을 뒤지셨는데, 그 안경이 이마에 얹혀 있었대요. 저도 가끔 그런답니다.',
    '“무슨 나무가 제일 시원할까요?” “그늘나무요?” 아니에요. “시원시원한 나무”래요. 제가 만든 거라 조금 약하네요.'
  ];

  const CENTER_TALK = [
    '경로당에 오늘 몇 분이나 나오셨어요? 이야기꽃이 피면 시간이 금방 가더라고요.',
    '요즘 경로당에서 장기나 화투 두시는 분들 계세요? 저는 옆에서 구경만 해도 재밌어요.',
    '경로당에 노래 부르시는 분 계시면 한 소절 들려주세요. 옛날 노래는 들으면 마음이 풀려요.',
    '오늘 경로당에서 무슨 이야기가 제일 재밌으셨어요? 하나 들려주시면 저도 같이 웃을게요.'
  ];

  /* ── 의도 매칭 ───────────────────────────────── */
  const INTENTS = [
    { id: 'time', re: /(몇\s*시|지금\s*시간|시간\s*(좀|알려|돼|됩)|시계)/ },
    { id: 'date', re: /(며칠|무슨\s*요일|오늘\s*날짜|날짜|요일|무슨\s*날)/ },
    { id: 'greeting', re: /(안녕|반가|하이|헬로|hello|어르신|할머니\s*왔)/ },
    { id: 'howareyou', re: /(어떻게\s*지내|잘\s*지내|요즘\s*어때|기분\s*어때|컨디션)/ },
    { id: 'sleep', re: /(잠[이가]?\s*안|불면|뒤척|잠을?\s*못|새벽에\s*깨|꿈)/ },
    { id: 'meal', re: /(밥|식사|점심|저녁|아침\s*먹|배고|반찬|메뉴|국수|찌개)/ },
    { id: 'medicine', re: /(약\s*(먹|드|챙)|혈압|당뇨|영양제|병원|처방)/ },
    { id: 'health', re: /(아프|아파|아픈|무릎|허리|어깨|머리|소화|감기|통증|저리|쑤시)/ },
    { id: 'weather', re: /(날씨|비\s*(와|오|가)|비가|눈이|추워|추운|더워|더운|미세먼지|바람|장마|우산)/ },
    { id: 'season', re: /(봄|여름|가을|겨울|절기|동지|입춘|단풍|벚꽃)/ },
    { id: 'story', re: /(이야기|얘기|옛날|동화|전설|해줘)/ },
    { id: 'proverb', re: /(속담|퀴즈|수수께끼|맞혀|문제\s*내)/ },
    { id: 'joke', re: /(웃긴|웃겨|재밌|재미|개그|유머|노래\s*불러)/ },
    { id: 'center', re: /(경로당|회관|노인정|복지관|노인회)/ },
    { id: 'family', re: /(자식|아들|딸|손자|손녀|며느리|사위|가족|남편|아내|외로)/ },
    { id: 'thanks', re: /(고마|고맙|감사|칭찬|예뻐|이쁘|최고|좋아요|좋다)/ },
    { id: 'song', re: /(노래|흥얼|가요|트로트|동요)/ },
    { id: 'exercise', re: /(산책|운동|걷|체조|스트레칭|공원)/ },
    { id: 'news', re: /(뉴스|티비|tv|방송|신문|세상\s*돌아)/ },
    { id: 'help', re: /(뭐\s*할\s*수|무엇을\s*할|사용법|도와|기능|어떻게\s*쓰|뭘\s*할)/ },
    { id: 'name', re: /(이름|누구|누구세요|당신|정체)/ },
    { id: 'repeat', re: /(다시\s*(말|얘기|해)|뭐라고|못\s*들었|한번\s*더)/ },
    { id: 'bye', re: /(잘\s*가|안녕히|이만|그만|수고|다음에)/ },
    { id: 'yes', re: /^(응|네|예|그래|그럼|좋아|맞아|맞아요|ㅇㅋ|콜)[\s.!?~]*$/ },
    { id: 'no', re: /^(아니|아니요|싫어|됐어|괜찮아|괜찮아요|나중에)[\s.!?~]*$/ }
  ];

  function detect(text) {
    const t = text.trim();
    for (let i = 0; i < INTENTS.length; i++) {
      if (INTENTS[i].re.test(t)) return INTENTS[i].id;
    }
    return 'fallback';
  }

  /* ── 의도별 응답 ─────────────────────────────── */
  const HANDLERS = {
    time() {
      const d = new Date();
      const h = d.getHours();
      let extra = '';
      if (h >= 11 && h < 13) extra = ' 점심 드실 시간이 얼마 안 남았네요.';
      else if (h >= 17 && h < 19) extra = ' 저녁 준비하실 시간이에요.';
      else if (h >= 22 || h < 5) extra = ' 이 시간엔 따뜻하게 하고 일찍 누우시는 게 좋아요.';
      return '지금은 ' + timeText() + '.' + extra;
    },
    date() {
      return '오늘은 ' + dateText() + '. ' + seasonNow().name + '이 한창이지요.';
    },
    greeting() {
      return pick('greeting', [
        '어서 오세요, ' + dayPart() + '이네요. 오늘도 만나서 반갑습니다.',
        '아이고 반갑습니다. 오늘 하루는 좀 어떠셨어요?',
        '어서 오세요. 제가 여기 앉아 기다리고 있었어요. 뭐든 편하게 말씀하세요.'
      ]);
    },
    howareyou() {
      return pick('howareyou', [
        '저는 이렇게 앉아서 어르신 말씀 들을 준비하고 있어요. 어르신은 오늘 몸이 좀 어떠세요?',
        '저는 좋아요. 어르신 목소리 들으니 더 좋네요. 오늘 식사는 하셨어요?',
        '저는 잘 지내요. 어르신은 잠은 편히 주무셨어요?'
      ]);
    },
    sleep() {
      return pick('sleep', [
        '잠이 안 오시는 밤이 많으시군요. 누우시기 전에 따뜻한 물 한 모금 드시고, 발끝을 따뜻하게 해 주시면 조금 편해지세요.',
        '아이고, 밤이 길게 느껴지셨겠어요. 낮잠을 조금 줄이시고, 누우실 때는 숨을 천천히 세어 보세요. 저도 옆에서 조용히 있을게요.',
        '잠은 마음이 편해야 오는 거래요. 오늘 걱정되는 일이 있으셨다면 저한테 털어놓으세요.'
      ]);
    },
    meal() {
      return pick('meal', [
        '식사는 꼭 챙겨 드셨어요? 국물 있는 따뜻한 음식에 나물 하나면 충분해요.',
        '오늘 뭐 드셨어요? 저는 어르신이 밥 잘 드시는 이야기만 들어도 마음이 놓여요.',
        '요즘 입맛은 어떠세요? 드시기 편한 죽이나 계란찜도 좋아요. 천천히 드세요.'
      ]);
    },
    medicine() {
      return pick('medicine', [
        '약은 정해진 시간에 드시는 게 제일 좋아요. 드셨다면 물 한 컵 같이 드시고요.',
        '혈압약 챙겨 드셨나요? 약은 잊지 않게 손 닿는 곳에 두시는 게 좋아요.',
        '약 드시고 몸이 이상하시면 바로 병원에 말씀하세요. 제가 진찰은 못 하지만 챙겨 드릴 수는 있어요.'
      ]);
    },
    health() {
      return pick('health', [
        '아이고, 어디가 불편하세요? 따뜻하게 하고 쉬시고, 계속 아프시면 꼭 병원에 가 보세요.',
        '몸이 안 좋으실 땐 무리하지 마시고 누워 계세요. 물 한 모금 드시고요.',
        '무릎이나 허리가 쑤시시면 갑자기 움직이지 마시고 천천히 일어나세요. 많이 불편하시면 진료를 받으셔야 해요.'
      ]);
    },
    weather() {
      const s = seasonNow();
      const summer = s.name === '여름';
      return pick('weather', [
        '제 눈에는 바깥이 잘 안 보여서요. 창밖을 한 번 보시고 날씨에 맞게 입고 나가세요. ' + s.tip,
        '오늘 ' + s.name + ' 날씨예요. 나가실 땐 ' + (summer ? '모자와 물을 챙기세요.' : '겉옷 하나 챙기시면 좋아요.'),
        '제가 기온까지는 알 수 없어서요. 창밖을 한 번 보시고 ' + (summer ? '한낮 볕은 피해서 다니세요.' : '따뜻하게 입고 다니세요.')
      ]);
    },
    season() {
      const s = seasonNow();
      return '지금은 ' + s.name + '이에요. ' + s.tip;
    },
    story() {
      const story = pick('story', STORIES);
      session.pending = { type: 'story' };
      return story + ' 더 들려드릴까요?';
    },
    proverb() {
      const quiz = pick('proverb', PROVERBS.concat(RIDDLES));
      session.pending = { type: 'quiz', answer: quiz.a, keys: quiz.keys };
      return quiz.q + ' 한번 맞혀 보세요.';
    },
    joke() {
      return pick('joke', JOKES) + ' 한번 웃어 보세요.';
    },
    center() {
      return pick('center', CENTER_TALK);
    },
    family() {
      return pick('family', [
        '가족 생각이 나시는 날이군요. 자식들 바쁘더라도 어르신 목소리 한 번 들으면 다들 힘이 나요. 오늘 저녁에 짧게 전화해 보시는 건 어떠세요?',
        '손자 손녀 이야기 해 주세요. 그 이야기만 들어도 집안이 환해지는 것 같아요.',
        '마음이 조금 허하실 땐 저한테 오래 이야기하셔도 괜찮아요. 저는 안 가고 여기 있어요.'
      ]);
    },
    thanks() {
      return pick('thanks', [
        '아이고, 제가 더 고맙지요. 그렇게 말씀해 주시니 힘이 나요.',
        '별말씀을요. 어르신 웃으시는 게 제일 큰 상이에요.',
        '고맙습니다. 오늘도 기분 좋은 일만 있으시길 바라요.'
      ]);
    },
    song() {
      return pick('song', [
        '제가 노래를 잘 부르지는 못하지만, “아리랑” 한 소절 어떠세요? 아리랑 아리랑 아라리요~ 경로당에서 다 같이 부르시면 더 신나요.',
        '옛날 노래 중에 “울고 넘는 박달재” 아세요? 저는 그 노래 들으면 마음이 뭉클해져요.',
        '노래 한 곡 부르고 나면 속이 시원해지지요. 오늘 경로당에서 누가 제일 잘 부르셨어요?'
      ]);
    },
    exercise() {
      return pick('exercise', [
        '가볍게 걷는 것만으로도 좋아요. 오늘은 몇 걸음이나 걸으셨어요?',
        '산책하실 땐 길이 미끄럽지 않은지 꼭 보시고, 10분만 걸어도 충분해요.',
        '앉아 계실 때 발목을 돌리고 어깨를 천천히 돌려 보세요. 무리하지 마시고요.'
      ]);
    },
    news() {
      return '뉴스는 제가 잘 몰라서요. 대신 어르신께서 들으신 이야기 하나 들려주시면 제가 함께 놀랄게요. 세상 돌아가는 이야기는 어르신이 더 잘 아시지요.';
    },
    help() {
      return '저는 시간과 날짜, 잠·식사·건강 걱정, 날씨 이야기, 옛날이야기와 속담 퀴즈, 웃긴 이야기까지 다 들어 드려요. 마이크를 누르고 편하게 말씀하시면 돼요.';
    },
    name() {
      return '저는 경로당에서 어르신 말벗을 하는 인공지능 할머니예요. 이름은 따로 없어서 그냥 “말벗”이라 불러 주세요.';
    },
    repeat() {
      if (session.lastReply) return '다시 말씀드릴게요. ' + session.lastReply;
      return '제가 못 들었나 봐요. 다시 한 번 편하게 말씀해 주세요.';
    },
    bye() {
      return '네, 오늘 수고 많으셨어요. 다음에 또 들러 주세요. 안녕히 계세요.';
    },
    yes() {
      if (session.pending && session.pending.type === 'story') {
        session.pending = { type: 'story' };
        return pick('story', STORIES) + ' 더 들려드릴까요?';
      }
      if (session.pending && session.pending.type === 'quiz') {
        const a = session.pending.answer;
        session.pending = null;
        return '정답은 이거였어요. ' + a + ' 다음에 또 내 드릴게요.';
      }
      if (session.lastIntent === 'meal') return '잘하셨어요. 그러면 오늘은 따뜻한 국물 하나 드세요.';
      if (session.lastIntent === 'medicine') return '잘 챙기셨어요. 물도 한 컵 같이 드세요.';
      return pick('yes', [
        '그러시군요. 제가 옆에서 계속 이야기 들을게요.',
        '네, 알겠습니다. 또 궁금한 거 있으시면 언제든 말씀하세요.',
        '좋아요. 그럼 오늘은 그렇게 하세요.'
      ]);
    },
    no() {
      session.pending = null;
      return pick('no', [
        '네, 그럼 다음에 하시고 지금은 편히 쉬세요.',
        '알겠습니다. 무리하지 마시고요.',
        '괜찮아요. 필요하실 때 다시 말씀해 주세요.'
      ]);
    },
    fallback(text) {
      return pick('fallback', [
        '그러시군요. 제가 조금 더 들려주실 이야기가 궁금해요. 조금만 더 말씀해 주시겠어요?',
        '아이고, 제가 잘 알아듣지 못했어요. 조금 천천히 다시 말씀해 주세요.',
        '그렇군요. 오늘 하루는 어떻게 보내셨어요?',
        '네, 그랬군요. 그 이야기 더 들려주세요. 저는 듣는 게 제일 좋아요.'
      ]);
    }
  };

  /* ── 퀴즈 채점 ───────────────────────────────── */
  function handlePending(text) {
    if (!session.pending) return null;

    if (session.pending.type === 'quiz') {
      if (/(몰라|모르|힌트|글쎄)/.test(text)) {
        const a = session.pending.answer;
        session.pending = null;
        return '모르시겠어요? 정답은 이거예요. ' + a + ' 다음엔 꼭 맞히실 거예요.';
      }
      const norm = text.replace(/\s+/g, '');
      const hit = (session.pending.keys || []).some(function (k) {
        return norm.indexOf(k.replace(/\s+/g, '')) >= 0;
      });
      const a = session.pending.answer;
      session.pending = null;
      if (hit) {
        return '아이고, 정답이에요! ' + a + ' 어르신 기억력이 아주 좋으세요.';
      }
      return '비슷해요! 정답은 이거였어요. ' + a + ' 다음 거 또 내 드릴게요.';
    }

    if (session.pending.type === 'story') {
      if (/(응|네|좋|그래|해줘|그럼|또)/.test(text)) {
        session.pending = { type: 'story' };
        return pick('story', STORIES) + ' 더 들려드릴까요?';
      }
      session.pending = null;
      return null;
    }
    session.pending = null;
    return null;
  }

  /* ── 무료 한도 보호 (Gemini · OpenAI 공통) ─────── */
  const USAGE_KEY = 'airpass_ai_usage_v1';
  const LIMIT_MIN = 50;
  const LIMIT_MAX = 1000;
  const LIMIT_DEFAULT = 200;

  function dateKey() {
    const d = new Date();
    const m = d.getMonth() + 1;
    const day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }

  function readUsage() {
    const today = dateKey();
    try {
      const raw = global.localStorage.getItem(USAGE_KEY);
      if (raw) {
        const o = JSON.parse(raw);
        if (o && o.date === today) {
          return { date: today, count: Math.max(0, Math.floor(Number(o.count) || 0)) };
        }
      }
    } catch (e) { /* 저장소를 못 쓰는 화면이면 이번 실행만 센다 */ }
    return { date: today, count: 0 };
  }

  function writeUsage(count) {
    const u = { date: dateKey(), count: Math.max(0, Math.floor(Number(count) || 0)) };
    try { global.localStorage.setItem(USAGE_KEY, JSON.stringify(u)); } catch (e) {}
    return u;
  }

  function limitOf(settings) {
    const n = Number(settings && settings.dailyLimit);
    if (!isFinite(n)) return LIMIT_DEFAULT;
    return Math.min(LIMIT_MAX, Math.max(LIMIT_MIN, Math.floor(n)));
  }

  /* 오늘 호출 수와 한도. 저장된 값이 지난 날짜면 0부터 다시 센다. */
  function usageInfo(settings) {
    const u = readUsage();
    const limit = limitOf(settings);
    return {
      date: u.date,
      count: u.count,
      limit: limit,
      remaining: Math.max(0, limit - u.count),
      reached: u.count >= limit
    };
  }

  function bumpUsage() {
    const u = readUsage();
    return writeUsage(u.count + 1).count;
  }

  function resetUsage() {
    writeUsage(0);
    return readUsage();
  }

  /* ── 외부 AI 연동 ─────────────────────────────── */
  function buildSystemPrompt() {
    const now = new Date();
    const dateStr = now.toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
    const timeStr = now.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    const locLine = global.__AIRPASS_LOC
      ? ('현재 사용자 위치는 ' + global.__AIRPASS_LOC + '입니다. 지역을 따로 말하지 않으면 이 위치 기준으로 날씨·주변 정보를 답하세요. ')
      : '';
    const memLine = (global.MemoryStore && global.MemoryStore.buildPrompt)
      ? ('\n' + global.MemoryStore.buildPrompt())
      : '';
    return (
      '당신은 대한민국 경로당에서 어르신의 말벗이 되는 한국어 AI입니다. ' +
      '현재 한국 기준 날짜는 ' + dateStr + ', 시각은 ' + timeStr + '입니다. ' + locLine +
      '날씨·날짜·뉴스 같은 실시간 정보가 필요하면 반드시 검색 도구를 사용해 정확한 최신 정보로 답하세요. ' +
      '중요: 오늘 날짜 기준 현재 대통령·정치인·최신 뉴스·날씨·주가 등 시점에 따라 변하는 질문은 절대 학습 당시 예전 기억으로 대답하지 마세요. 반드시 googleSearch/웹 검색 도구로 현재 사실을 먼저 확인한 뒤 답하고, 검색이 불가능하거나 확실하지 않으면 \'지금은 최신 정보를 확인할 수 없어요\'라고 솔직하게 답하세요. ' +
      '따뜻하고 다정한 존댓말로, 어르신이 알아듣기 쉽게 아주 짧게 2~3문장으로만 답하세요. ' +
      '어려운 한자말과 외래어를 쓰지 말고, 필요하면 옛이야기나 속담을 곁들이세요. ' +
      '의학적 진단은 하지 말고, 아프다고 하시면 병원 상담을 권하세요. ' +
      '모르는 것은 아는 척하지 말고 모른다고 말하세요. 답변 뒤에 질문을 하나 붙여 대화를 이어 가세요.' +
      memLine
    );
  }

  function historyMessages(text) {
    const msgs = session.turns.slice(-HISTORY_LIMIT).map(function (t) {
      return { role: t.role === 'user' ? 'user' : 'assistant', content: t.text };
    });
    msgs.push({ role: 'user', content: text });
    return msgs;
  }

  /* ── v4.2.1: API 키 정규화 · HTTP 오류 상세 · Gemini 모델 목록 ─────────── */
  function normalizeApiKey(raw) {
    return String(raw == null ? '' : raw)
      .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
      .replace(/[\s\u00A0\u3000]+/g, '');
  }

  /* 2026-12-19 공식 문서(ai.google.dev/gemini-api/docs/models) 기준 실제 존재하는 Gemini 대화 모델만.
     - gemini-2.5-flash-lite : 무료 티어에서도 Google 검색(grounding, 무료 500 RPD) 지원 → 검색 기본
     - gemini-3.5-flash-lite : 최신 · 무료 대화 가능 (검색은 유료 티어 전용)
     - gemini-3.8-flash      : 최신 고성능 (검색은 유료 티어 전용)
     ※ gemini-2.0-flash 는 2026-06-01 종료, gemini-2.5-flash 는 2026-12-01 deprecated(→ gemini-3.5-flash-lite 자동 라우팅) */
  var GEMINI_CHAT_MODELS = ['gemini-2.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.8-flash'];
  var GEMINI_CHAT_MODEL_DEFAULT = 'gemini-2.5-flash-lite';

  function normalizeGeminiModel(name) {
    var v = String(name || '').trim();
    return GEMINI_CHAT_MODELS.indexOf(v) >= 0 ? v : GEMINI_CHAT_MODEL_DEFAULT;
  }

  function shortReasonFromBody(body) {
    var t = String(body || '').trim();
    if (!t) return '';
    try {
      var j = JSON.parse(t);
      if (j && j.error) {
        var st = String(j.error.status || '');
        var msg = String(j.error.message || '');
        var out = msg || st;
        if (st && msg && msg.indexOf(st) < 0) out = st + ' · ' + msg;
        return out.replace(/\s+/g, ' ').slice(0, 180);
      }
    } catch (e) {}
    return t.replace(/\s+/g, ' ').slice(0, 180);
  }

  function readResponseDetail(res) {
    if (!res) return Promise.resolve('');
    if (typeof res.text === 'function') {
      try { return Promise.resolve(res.text()).then(shortReasonFromBody, function () { return ''; }); } catch (e) { return Promise.resolve(''); }
    }
    if (typeof res.json === 'function') {
      try {
        return Promise.resolve(res.json()).then(function (j) { return shortReasonFromBody(JSON.stringify(j || {})); }, function () { return ''; });
      } catch (e) { return Promise.resolve(''); }
    }
    return Promise.resolve('');
  }

  function fetchWithTimeout(url, options, ms) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms);
    const opt = Object.assign({}, options);
    if (ctrl) opt.signal = ctrl.signal;
    return fetch(url, opt).then(function (res) {
      clearTimeout(timer);
      if (!res.ok) {
        return readResponseDetail(res).then(function (detail) {
          var err = new Error('HTTP ' + res.status + (detail ? ' · ' + detail : ''));
          err.httpStatus = res.status;
          err.apiDetail = detail;
          throw err;
        });
      }
      return res.json();
    }, function (err) {
      clearTimeout(timer);
      if (err && typeof err === 'object') err.network = true;
      throw err;
    });
  }

  function geminiHttpReason(status, detail) {
    var d = String(detail || '');
    if (status === 400) {
      if (/API key not valid|API_KEY_INVALID|api key expired|API key expired/i.test(d)) return 'API 키가 유효하지 않아요';
      if (/search|grounding|free tier|billing|not supported|not available/i.test(d)) return '무료 키에서는 이 모델의 Google 검색이 지원되지 않아요 (Gemini Live 권장)';
      return '요청 형식 오류';
    }
    if (status === 401) return 'API 키 인증 실패';
    if (status === 403) return '키 권한·결제/무료 한도 문제 (검색은 유료 전용일 수 있어요)';
    if (status === 404) return '모델 없음/이 키에서 사용할 수 없음';
    if (status === 429) return '호출 한도 초과';
    if (status >= 500) return 'Gemini 서버 오류';
    return '연결 오류';
  }

  function describeAiFailure(provider, err) {
    if (!err) return '알 수 없는 오류';
    if (err.httpStatus) {
      if (provider === 'gemini') return 'HTTP ' + err.httpStatus + ' · ' + geminiHttpReason(err.httpStatus, err.apiDetail || err.message);
      return 'HTTP ' + err.httpStatus + (err.apiDetail ? ' · ' + String(err.apiDetail).slice(0, 80) : '');
    }
    if (err.network) return '네트워크 오류 · 인터넷 연결 확인';
    if (err.empty) return '빈 응답';
    return String(err.message || 'network').slice(0, 120);
  }

  /* 여러 Gemini 모델 시도 중 가장 알기 쉬운 실패 사유를 고른다. */
  function summarizeGeminiError(attempts, lastErr) {
    attempts = attempts || [];
    function any(fn) { return attempts.some(fn); }
    var has400key = any(function (a) { return !a.ok && a.status === 400 && /API key not valid|API_KEY_INVALID|api key expired/i.test(a.detail || ''); });
    var has429 = any(function (a) { return !a.ok && a.status === 429; });
    var hasSearch400 = any(function (a) { return !a.ok && a.search && a.status === 400 && /search|grounding|free tier|billing|not supported|not available/i.test(a.detail || ''); });
    var has403 = any(function (a) { return !a.ok && a.status === 403; });
    var all404 = attempts.length > 0 && attempts.every(function (a) { return !a.ok && a.status === 404; });
    if (has400key) return 'HTTP 400 · API 키가 유효하지 않아요';
    if (has429) return 'HTTP 429 · 호출 한도 초과';
    if (hasSearch400) return 'HTTP 400 · 무료 키에서는 이 모델의 Google 검색이 지원되지 않아요 (Gemini Live 권장)';
    if (has403) return 'HTTP 403 · 키 권한/한도 문제 (검색은 유료 전용일 수 있어요)';
    if (all404) return 'HTTP 404 · 모델 없음/이 키에서 사용할 수 없음';
    return describeAiFailure('gemini', lastErr);
  }

  function askOpenAI(text, settings) {
    const model = settings.openaiModel || 'gpt-4o-mini';
    const key = normalizeApiKey(settings.openaiKey);
    return fetchWithTimeout('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + key
      },
      body: JSON.stringify({
        model: model,
        temperature: 0.8,
        max_tokens: 260,
        messages: [{ role: 'system', content: buildSystemPrompt() }].concat(historyMessages(text))
      })
    }, 15000).then(function (data) {
      const out = data && data.choices && data.choices[0] && data.choices[0].message
        && data.choices[0].message.content;
      if (!out) { const e = new Error('빈 응답'); e.empty = true; throw e; }
      return out.trim();
    });
  }

  /* ── ChatGPT 크롬 확장프로그램 연동 (무료) ─────── */
  const BRIDGE_APP_SOURCE = 'AIRPASS_APP';
  const BRIDGE_EXT_SOURCE = 'AIRPASS_EXT';
  const PING_TIMEOUT_MS = 1800;          // 연결 확인 응답 대기
  const BRIDGE_ASK_TIMEOUT_MS = 68000;   // 질문 응답 대기 (확장 60~70초)

  const bridge = {
    bridgeReady: false,        // 확장프로그램 다리가 이 화면에 붙었는지
    connected: false,          // 지금 바로 쓸 수 있는 ChatGPT 탭이 있는지
    connectedChatGptTabs: 0,
    chatGptTabsOpen: 0,
    needReload: false,
    version: '',
    lastError: '',
    checkedAt: 0,
    lastStatus: null           // 마지막 PING 결과 (짧은 시간 안에 되풀이해 묻지 않기 위해)
  };
  const bridgeWaiters = {};     // 'ping' | 'ask:<id>' -> { resolve, timer }

  function bridgeSupported() {
    return typeof global.postMessage === 'function' && typeof global.addEventListener === 'function';
  }

  function bridgePost(payload) {
    if (!bridgeSupported()) return false;
    try {
      global.postMessage(Object.assign({ source: BRIDGE_APP_SOURCE }, payload), '*');
      return true;
    } catch (e) { return false; }
  }

  function newBridgeId() {
    return 'airpass-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function takeBridgeWaiter(key) {
    const w = bridgeWaiters[key];
    if (!w) return null;
    delete bridgeWaiters[key];
    clearTimeout(w.timer);
    return w;
  }

  function bridgeError(message, code, extra) {
    const err = new Error(message || 'ChatGPT 연결 오류');
    err.code = code || 'bridge';
    if (extra) Object.keys(extra).forEach(function (k) { err[k] = extra[k]; });
    return err;
  }

  function applyBridgeStatus(st) {
    if (!st) return;
    bridge.bridgeReady = !!st.bridgeReady;
    bridge.connected = !!st.ok && (Number(st.connectedChatGptTabs) || 0) > 0;
    bridge.connectedChatGptTabs = Number(st.connectedChatGptTabs) || 0;
    bridge.chatGptTabsOpen = Number(st.chatGptTabsOpen) || 0;
    bridge.needReload = !!st.needReload;
    if (st.version) bridge.version = String(st.version);
    bridge.lastError = st.ok ? '' : (st.error || '');
    bridge.checkedAt = Date.now();
    bridge.lastStatus = Object.assign({}, st);
  }

  function bridgeSnapshot() {
    return {
      bridgeReady: bridge.bridgeReady,
      connected: bridge.connected,
      connectedChatGptTabs: bridge.connectedChatGptTabs,
      chatGptTabsOpen: bridge.chatGptTabsOpen,
      needReload: bridge.needReload,
      version: bridge.version,
      lastError: bridge.lastError,
      checkedAt: bridge.checkedAt
    };
  }

  /* 확장프로그램(airpass_content.js)이 보내는 답을 받아 기다리는 곳으로 넘긴다. */
  function onBridgeMessage(ev) {
    if (!bridgeSupported() || ev.source !== global) return;
    const d = ev.data;
    if (!d || typeof d !== 'object' || d.source !== BRIDGE_EXT_SOURCE) return;

    if (d.type === 'BRIDGE_READY') {
      bridge.bridgeReady = true;
      if (d.version) bridge.version = String(d.version);
      return;
    }
    if (d.type === 'PONG_BRIDGE') {
      /* 동시에 여러 번 확인했을 수 있어, 기다리던 PING은 모두 같은 답으로 풀어 준다. */
      Object.keys(bridgeWaiters).forEach(function (key) {
        if (key.indexOf('ping:') !== 0) return;
        const w = takeBridgeWaiter(key);
        if (!w) return;
        w.resolve({
          ok: !!d.ok,
          bridgeReady: true,
          connectedChatGptTabs: Number(d.connectedChatGptTabs) || 0,
          chatGptTabsOpen: Number(d.chatGptTabsOpen) || 0,
          needReload: !!d.needReload,
          error: d.error || '',
          version: d.version || ''
        });
      });
      return;
    }
    if (d.type === 'CHATGPT_REPLY') {
      const w = takeBridgeWaiter('ask:' + String(d.id));
      if (!w) return;
      w.resolve({
        ok: !!d.ok,
        text: typeof d.text === 'string' ? d.text : '',
        error: d.error || '',
        partial: !!d.partial,
        elapsedMs: d.elapsedMs == null ? null : d.elapsedMs
      });
    }
  }

  if (bridgeSupported()) {
    try { global.addEventListener('message', onBridgeMessage); } catch (e) {}
  }

  /* PING_BRIDGE : 확장프로그램이 붙어 있는지, 바로 쓸 ChatGPT 탭이 몇 개인지 확인 */
  function pingBridge(waitMs) {
    return new Promise(function (resolve) {
      if (!bridgeSupported()) {
        resolve({
          ok: false, bridgeReady: false, connectedChatGptTabs: 0, chatGptTabsOpen: 0,
          needReload: false, error: '이 화면에서는 크롬 확장프로그램을 부를 수 없어요.'
        });
        return;
      }
      const key = 'ping:' + newBridgeId();
      const timer = setTimeout(function () {
        const w = takeBridgeWaiter(key);
        if (!w) return;
        bridge.bridgeReady = false;
        bridge.connected = false;
        bridge.lastError = '확장프로그램을 찾지 못했어요.';
        bridge.checkedAt = Date.now();
        w.resolve({
          ok: false, bridgeReady: false, connectedChatGptTabs: 0, chatGptTabsOpen: 0, needReload: false,
          error: '크롬 확장프로그램을 찾지 못했어요. 확장프로그램 설치와 “파일 URL에 대한 액세스 허용”을 확인해 주세요.'
        });
      }, waitMs || PING_TIMEOUT_MS);

      bridgeWaiters[key] = { resolve: resolve, timer: timer };
      if (!bridgePost({ type: 'PING_BRIDGE' })) {
        takeBridgeWaiter(key);
        resolve({
          ok: false, bridgeReady: false, connectedChatGptTabs: 0, chatGptTabsOpen: 0,
          needReload: false, error: '이 화면에서는 크롬 확장프로그램을 부를 수 없어요.'
        });
      }
    });
  }

  /* ASK_CHATGPT : 로그인된 크롬 ChatGPT 탭에 질문을 보내고 답을 기다린다. */
  function askViaExtension(text) {
    return new Promise(function (resolve, reject) {
      if (!bridgeSupported()) {
        reject(bridgeError('이 화면에서는 크롬 확장프로그램을 부를 수 없어요.', 'no_bridge'));
        return;
      }
      const id = newBridgeId();
      const key = 'ask:' + id;
      const timer = setTimeout(function () {
        takeBridgeWaiter(key);
        reject(bridgeError('ChatGPT 답변이 너무 늦어요. chatgpt.com 창을 한 번 확인해 주세요.', 'timeout'));
      }, BRIDGE_ASK_TIMEOUT_MS);

      bridgeWaiters[key] = {
        timer: timer,
        resolve: function (res) {
          if (res && res.ok && res.text) {
            resolve(String(res.text).trim());
            return;
          }
          reject(bridgeError(
            (res && res.error) || 'ChatGPT가 답을 보내지 못했어요. chatgpt.com 창을 확인해 주세요.',
            'reply'
          ));
        }
      };

      const sent = bridgePost({
        type: 'ASK_CHATGPT',
        id: id,
        prompt: text,
        systemPrompt: buildSystemPrompt()
      });
      if (!sent) {
        takeBridgeWaiter(key);
        reject(bridgeError('질문을 보내지 못했어요.', 'no_bridge'));
      }
    });
  }

  /* 크롬 ChatGPT(무료)로 답한다. 연결이 안 되면 곧바로 내장 말벗이 답하고 사유를 남긴다. */
  function askChatGptWeb(text) {
    function fallbackToBuiltin(reason, code) {
      bridge.lastError = reason || '';
      return {
        text: reason || 'ChatGPT 크롬에 연결하지 못했어요. 확장프로그램과 chatgpt.com 탭을 확인해 주세요.',
        intent: 'error',
        source: 'error',
        fallbackFrom: 'chatgpt_web',
        reason: reason || 'ChatGPT 크롬에 연결하지 못했어요.',
        errorCode: code || 'bridge',
        free: true
      };
    }

    /* 방금 확인한 상태가 20초 안이면 그 결과를 그대로 써서, 어르신을 기다리게 하지 않는다. */
    const cached = bridge.lastStatus && (Date.now() - bridge.checkedAt) < 20000 ? bridge.lastStatus : null;
    const probe = cached ? Promise.resolve(cached) : pingBridge(PING_TIMEOUT_MS);

    return probe.then(function (st) {
      if (!cached) applyBridgeStatus(st);
      if (!st.bridgeReady) {
        return fallbackToBuiltin(st.error || '크롬 확장프로그램을 찾지 못했어요.', 'no_bridge');
      }
      if (!st.ok) {
        return fallbackToBuiltin(st.error || '크롬 확장프로그램이 응답하지 않았어요.', 'bridge_error');
      }
      if (!bridge.connectedChatGptTabs) {
        return fallbackToBuiltin(
          bridge.chatGptTabsOpen
            ? 'chatgpt.com 창이 아직 준비되지 않았어요. 그 창을 새로고침(F5)해 주세요.'
            : '크롬에서 chatgpt.com을 열어 로그인해 주세요.',
          bridge.chatGptTabsOpen ? 'need_reload' : 'no_tab'
        );
      }

      return askViaExtension(text).then(function (out) {
        remember(text, out, 'chatgpt_web');
        bridge.lastError = '';
        return { text: out, source: 'chatgpt_web', free: true };
      }).catch(function (err) {
        return fallbackToBuiltin(
          (err && err.message) || 'ChatGPT가 답을 보내지 못했어요.',
          (err && err.code) || 'reply'
        );
      });
    });
  }

  /* v4.2: 시점에 따라 변하는 질문(현재 대통령·정치인·뉴스·날씨·주가 등) 판별 —
     이런 질문은 예전 학습 기억으로 답하지 않고 googleSearch(웹 검색) 도구를 반드시 켠다. */
  var FRESH_SEARCH_RE = /(대통령|정치|시사|국회|의원|장관|정부|여당|야당|선거|투표|후보|뉴스|속보|최신|최근|오늘|어제|내일|모레|이번\s*주|이번\s*달|지금|현재|요즘|날씨|기온|미세먼지|황사|태풍|장마|주가|코스피|코스닥|나스닥|다우|환율|금리|유가|비트코인|경기|물가|사건|사고)/;
  function needsFreshSearch(text) {
    return FRESH_SEARCH_RE.test(String(text || ''));
  }

  function askGemini(text, settings) {
    const key = normalizeApiKey(settings.geminiKey);
    const primary = normalizeGeminiModel(settings.geminiModel);
    const candidates = [primary].concat(GEMINI_CHAT_MODELS).filter(function (m, i, a) {
      return a.indexOf(m) === i;
    });
    const sysPrompt = buildSystemPrompt();
    const contents = historyMessages(text).map(function (m) {
      return { role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] };
    });

    const forceSearch = needsFreshSearch(text);
    const attempts = [];

    function request(model, useSearch) {
      const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
        encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
      const body = {
        system_instruction: { parts: [{ text: sysPrompt }] },
        contents: contents,
        generationConfig: { temperature: 0.8, maxOutputTokens: 300 }
      };
      /* v1beta REST 규격: Google 검색 도구는 tools: [{ google_search: {} }] */
      if (useSearch) body.tools = [{ google_search: {} }];
      return fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }, 15000).then(function (data) {
        const cand = data && data.candidates && data.candidates[0];
        const parts = cand && cand.content && cand.content.parts;
        const out = parts && parts.map(function (p) { return p.text || ''; }).join('').trim();
        if (!out) { const e = new Error('빈 응답'); e.empty = true; throw e; }
        return out;
      }).then(function (out) {
        attempts.push({ model: model, search: useSearch, ok: true });
        return out;
      }).catch(function (err) {
        attempts.push({
          model: model, search: useSearch, ok: false,
          status: (err && err.httpStatus) || 0,
          detail: (err && (err.apiDetail || err.message)) || ''
        });
        throw err;
      });
    }

    function tryModel(idx, withSearch) {
      /* v4.2.1: 최신 사실 질문이면 어떤 모델로 넘어가더라도 검색 도구를 절대 끄지 않는다. */
      const useSearch = !!withSearch || forceSearch;
      const model = candidates[idx];
      return request(model, useSearch).catch(function (err) {
        /* 시점에 따라 변하는 질문(forceSearch)은 검색 없는 예전 기억으로 답하지 않는다. */
        if (useSearch && !forceSearch) return tryModel(idx, false);
        if (idx + 1 < candidates.length) return tryModel(idx + 1, true);
        err = err || new Error('gemini-failed');
        err.attempts = attempts.slice();
        throw err;
      });
    }

    return tryModel(0, true);
  }

  /* ── 공개 API ───────────────────────────────── */
  function replyBuiltin(text) {
    const pendingReply = handlePending(text);
    const intent = detect(text);
    session.lastIntent = intent;

    let out = pendingReply;
    if (!out) {
      const handler = HANDLERS[intent] || HANDLERS.fallback;
      out = handler(text);
    }
    return { text: out, intent: intent, source: 'builtin' };
  }

  function remember(text, reply, intent) {
    session.turns.push({ role: 'user', text: text, intent: intent });
    session.turns.push({ role: 'assistant', text: reply, intent: intent });
    while (session.turns.length > HISTORY_LIMIT * 2) session.turns.shift();
    session.lastReply = reply;
    session.count += 1;
    if (global.MemoryStore && global.MemoryStore.addTurn) {
      global.MemoryStore.addTurn(text, reply);
    }
  }

  function ask(text, settings) {
    const clean = String(text || '').trim();
    if (!clean) {
      return Promise.resolve({ text: '네, 말씀하세요. 듣고 있어요.', intent: 'empty', source: 'gemini' });
    }

    const provider = (settings && settings.provider) || 'gemini';

    /* ChatGPT 크롬(무료): API 키·과금 없음 → 일일 호출 수에 세지 않는다. */
    if (provider === 'chatgpt_web') {
      return askChatGptWeb(clean);
    }

    /* v4.2.1: 키를 정리한 뒤 비어 있는지 확인한다 (공백·줄바꿈만 있는 키는 '키 없음'으로 안내). */
    const normalizedKey = provider === 'openai' ? normalizeApiKey(settings && settings.openaiKey)
      : (provider === 'gemini' ? normalizeApiKey(settings && settings.geminiKey) : '');
    const hasKey = !!normalizedKey;

    if (!hasKey) {
      const name = provider === 'openai' ? 'OpenAI GPT' : 'Gemini 무료';
      return Promise.resolve({
        text: '오른쪽 아래 ⚙ 관리자에서 ' + name + ' API 키를 먼저 입력해 주세요.',
        intent: 'no_key',
        source: 'error',
        missingKey: provider,
        errorDetail: '키 없음'
      });
    }

    const info = usageInfo(settings);
    if (info.reached) {
      return Promise.resolve({
        text: '오늘 설정한 AI 호출 한도(' + info.limit + '회)를 다 썼어요. 내일 다시 쓰시거나 관리자에서 한도를 늘려 주세요.',
        intent: 'quota',
        source: 'error',
        quotaBlocked: true,
        used: info.count,
        limit: info.limit
      });
    }

    /* 요청을 보내기 전에 오늘 호출 수를 하나 올린다(실패한 호출도 센다). */
    const used = bumpUsage();
    const call = provider === 'openai' ? askOpenAI(clean, settings) : askGemini(clean, settings);
    return call.then(function (out) {
      remember(clean, out, 'external');
      return { text: out, source: provider, used: used, limit: info.limit };
    }).catch(function (err) {
      const msg = (err && err.message) || 'network';
      const detail = provider === 'gemini' && err && err.attempts
        ? summarizeGeminiError(err.attempts, err)
        : describeAiFailure(provider, err);
      return {
        text: (needsFreshSearch(clean)
          ? '지금은 최신 정보를 확인할 수 없어요. 잠시 후 다시 말씀해 주세요.'
          : '잠시 연결이 원활하지 않아요. 다시 한 번 말씀해 주세요.') + ' [' + detail + ']',
        intent: 'error',
        source: 'error',
        fallbackFrom: provider,
        error: msg,
        errorDetail: detail,
        attempts: (err && err.attempts) || null,
        rateLimited: /429/.test(msg) || /429/.test(detail),
        used: used,
        limit: info.limit
      };
    });
  }

  function reset() {
    session.turns = [];
    session.pending = null;
    session.lastIntent = null;
    session.lastReply = '';
    session.count = 0;
  }

  function greeting() {
    const part = dayPart();
    let line;
    if (part === '아침') line = '좋은 아침이에요, 어르신. 오늘도 건강하게 시작해 보세요.';
    else if (part === '오전') line = '어서 오세요. 오늘 오전은 좀 어떠세요?';
    else if (part === '오후') line = '어서 오세요. 오후에도 따뜻하게 지내고 계시죠?';
    else if (part === '저녁') line = '오늘 하루 수고 많으셨어요. 저녁은 드셨어요?';
    else if (part === '밤') line = '늦은 시간인데 아직 깨어 계시네요. 무슨 걱정 있으세요?';
    else line = '이 시간까지 안 주무시고 계세요? 몸이 상하지 않게 쉬셔야 해요.';
    return line + ' 무엇이든 편하게 말씀하세요.';
  }

  global.ChatBrain = {
    ask: ask,
    reset: reset,
    greeting: greeting,
    usageInfo: usageInfo,
    resetUsage: resetUsage,
    limitOf: limitOf,
    LIMIT_MIN: LIMIT_MIN,
    LIMIT_MAX: LIMIT_MAX,
    LIMIT_DEFAULT: LIMIT_DEFAULT,
    pingBridge: pingBridge,
    checkBridge: function () {
      return pingBridge(PING_TIMEOUT_MS).then(function (st) {
        applyBridgeStatus(st);
        return Object.assign({}, st, bridgeSnapshot());
      });
    },
    bridgeStatus: bridgeSnapshot,
    needsFreshSearch: needsFreshSearch,
    buildSystemPrompt: buildSystemPrompt,
    GEMINI_CHAT_MODELS: GEMINI_CHAT_MODELS.slice(),
    GEMINI_CHAT_MODEL_DEFAULT: GEMINI_CHAT_MODEL_DEFAULT,
    normalizeGeminiModel: normalizeGeminiModel,
    normalizeApiKey: normalizeApiKey,
    describeAiFailure: describeAiFailure,
    summarizeGeminiError: summarizeGeminiError,
    BRIDGE_ASK_TIMEOUT_MS: BRIDGE_ASK_TIMEOUT_MS,
    engineLabel: function (settings) {
      if (settings && settings.provider === 'chatgpt_web') return 'ChatGPT 크롬';
      if (settings && settings.provider === 'openai_live') return 'GPT Live';
      if (settings && settings.provider === 'openai') return 'OpenAI GPT';
      if (settings && settings.provider === 'gemini') return 'Gemini TTS';
      return 'Gemini Live';
    },
    _session: session
  };
})(window);
