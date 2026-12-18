/* =========================================================
   마음On 안드로이드 PWA — 앱 껍데기 · 홈 · 마음자리 · TV 리모컨
   (AIRPASS 말벗은 airpass.js)
   ========================================================= */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const pad2 = (n) => String(n).padStart(2, '0');
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const todayKey = (d) => {
    const t = d || new Date();
    return t.getFullYear() + '-' + pad2(t.getMonth() + 1) + '-' + pad2(t.getDate());
  };

  /* ---------------- 토스트 ---------------- */
  let toastTimer = null;
  function toast(msg, ms) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms || 3200);
  }

  /* ---------------- 탭 전환 ---------------- */
  const App = { currentTab: 'home', switchTab: switchTab, toast: toast };

  function switchTab(name) {
    if (['home', 'care', 'airpass', 'remote'].indexOf(name) < 0) name = 'home';
    const prev = App.currentTab;
    App.currentTab = name;
    $$('.view').forEach((v) => v.classList.toggle('active', v.dataset.view === name));
    $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    if (name === 'airpass') {
      if (window.AirpassPanel) window.AirpassPanel.onShow();
    } else if (prev === 'airpass' && window.AirpassPanel) {
      window.AirpassPanel.onHide();
    }
    if (name === 'care') Care.renderAll();
    if (name === 'remote') Remote.onShow();
    if (name === 'home') Home.updateChips();
    const view = $('view-' + name);
    if (view) view.scrollTop = 0;
    try { history.replaceState(null, '', '#' + name); } catch (e) {}
  }

  /* ---------------- 시계 · 홈 ---------------- */
  const Home = {
    updateChips() {
      const net = $('homeChipNet');
      if (net) {
        if (navigator.onLine === false) {
          net.className = 'chip warn';
          net.textContent = '📴 오프라인 (저장된 화면은 열려요)';
        } else {
          net.className = 'chip ok';
          net.textContent = '📶 온라인';
        }
      }
      const br = $('homeChipBridge');
      if (br && window.Remote) {
        const R = window.Remote;
        if (R.usbAvailable && R.usbAvailable()) {
          if (R.usbOk) { br.className = 'chip ok'; br.textContent = '🔌 USB-C IR 동글 연결됨'; }
          else { br.className = 'chip warn'; br.textContent = '🔌 USB-C IR 동글 · 꽂고 리모컨 설정에서 연결'; }
        }
        else if (R.bridgeOk) { br.className = 'chip ok'; br.textContent = '🛰 리모컨 PC 브릿지 연결됨'; }
        else if (R.stConfigured() && R.stOk) { br.className = 'chip ok'; br.textContent = '📡 SmartThings 연결됨' + (R.stName ? ' · ' + R.stName : ''); }
        else if (R.state && R.state.route === 'preview') { br.className = 'chip'; br.textContent = '👀 리모컨 미리보기 모드'; }
        else { br.className = 'chip warn'; br.textContent = '🛰 리모컨 연결 안 됨 (리모컨 설정에서 연결)'; }
      }
      const inst = $('homeChipInstall');
      if (inst) {
        const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
        if (standalone) { inst.className = 'chip ok'; inst.textContent = '✅ 앱으로 설치되어 있습니다'; }
        else { inst.className = 'chip'; inst.textContent = '📲 크롬 ⋮ 메뉴 → 앱 설치 / 홈 화면에 추가'; }
      }
    }
  };

  function greetingByHour(h) {
    if (h < 6) return '편안한 밤이에요 🌙';
    if (h < 9) return '좋은 아침이에요 🌅';
    if (h < 12) return '상쾌한 오전이에요 ☀️';
    if (h < 15) return '따뜻한 점심 시간이에요 🍚';
    if (h < 19) return '편안한 오후예요 🍵';
    if (h < 22) return '고요한 저녁이에요 🌆';
    return '편안한 밤이에요 🌙';
  }
  function hintByHour(h) {
    if (h < 9) return '천천히 일어나 따뜻한 물 한 잔 마셔 보세요.';
    if (h < 12) return '가볍게 몸을 움직이고 햇볕도 쬐어 보세요.';
    if (h < 15) return '점심은 천천히, 꼭꼭 씹어 드세요.';
    if (h < 19) return '따뜻한 차 한 잔과 함께 잠깐 쉬어 가요.';
    return '오늘 하루도 수고하셨어요. 편안히 쉬어요.';
  }

  function updateClocks() {
    const now = new Date();
    const hhmm = pad2(now.getHours()) + ':' + pad2(now.getMinutes());
    const period = now.getHours() >= 12 ? '오후' : '오전';
    let h12 = now.getHours() % 12; if (h12 === 0) h12 = 12;
    const clock = $('clock');
    if (clock) clock.textContent = period + ' ' + h12 + ':' + pad2(now.getMinutes());
    const hc = $('homeClock');
    if (hc) hc.textContent = hhmm;
    const hl = $('homeHello');
    if (hl) hl.textContent = greetingByHour(now.getHours());
    const hs = $('homeSub');
    if (hs) hs.textContent = hintByHour(now.getHours());
    // 마음자리 헤더
    const cg = $('careGreet'); if (cg) cg.textContent = greetingByHour(now.getHours());
    const cd = $('careDate');
    if (cd) cd.textContent = now.getFullYear() + '년 ' + (now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' + '일월화수목금토'[now.getDay()] + '요일';
    const ch = $('careHint'); if (ch) ch.textContent = hintByHour(now.getHours());
  }

  /* =========================================================
     마음자리 — 생활 리듬 / 대화
     ========================================================= */
  const CARE_KEY = 'maeumon_care_v1';
  const MOODS = {
    great: { emo: '😊', label: '아주 좋아요', reply: '정말 기분 좋은 날이에요! 오늘 하루도 마음껏 웃어요.' },
    good: { emo: '🙂', label: '좋아요', reply: '좋은 하루예요. 따뜻한 차 한 잔 어떠세요?' },
    ok: { emo: '😐', label: '보통이에요', reply: '평범한 하루도 소중해요. 천천히 쉬어가요.' },
    tired: { emo: '😪', label: '조금 지쳐요', reply: '오늘은 조금 지치셨군요. 푹 쉬면서 물 한 잔 드세요.' }
  };
  const RHYTHM_ITEMS = [
    { id: 'wake', icon: '🌅', label: '아침에 일어나기' },
    { id: 'med', icon: '💊', label: '아침 약 먹기' },
    { id: 'breakfast', icon: '🍚', label: '아침 식사' },
    { id: 'water', icon: '💧', label: '물 마시기' },
    { id: 'walk', icon: '🚶', label: '산책 · 가벼운 운동' },
    { id: 'lunch', icon: '🍜', label: '점심 식사' },
    { id: 'rest', icon: '😴', label: '낮잠 · 휴식' },
    { id: 'sleep', icon: '🌙', label: '저녁 준비 · 일찍 자기' }
  ];
  const TALK_PROMPTS = [
    '오늘 아침에는 무엇을 드셨어요?',
    '요즘 가장 즐거웠던 일은 무엇인가요?',
    '젊을 때 가장 좋아하셨던 노래는 무엇인가요?',
    '오늘 날씨는 어떠세요? 창밖이 보이시나요?',
    '손주들 근황은 어떠세요?',
    '오늘 꼭 해보고 싶은 일이 있으세요?',
    '오늘은 몇 시에 일어나셨어요?',
    '옛날에 살던 동네 이야기를 들려주세요.',
    '요즘 드라마나 TV에서는 무엇을 보고 계세요?',
    '오늘 누구와 이야기를 나누셨어요?',
    '가장 좋아하는 계절은 언제인가요?',
    '오늘 마음에 드는 음식 한 가지를 말씀해 주세요.'
  ];

  const Care = {
    data: null,
    playingBtn: null,

    init() {
      this.load();
      const grid = $('careMoodGrid');
      if (grid) {
        grid.addEventListener('click', (e) => {
          const b = e.target.closest('.mood-btn');
          if (!b) return;
          this.setMood(b.dataset.mood);
        });
      }
      const tg = $('careTalkGo');
      if (tg) tg.addEventListener('click', () => switchTab('airpass'));
      this.renderAll();
    },

    load() {
      let d = null;
      try { d = JSON.parse(localStorage.getItem(CARE_KEY) || 'null'); } catch (e) {}
      if (!d || typeof d !== 'object') d = {};
      d.history = (d.history && typeof d.history === 'object') ? d.history : {};
      if (d.date !== todayKey()) {
        d = { date: todayKey(), mood: '', rhythm: {}, history: d.history };
      }
      if (!d.rhythm || typeof d.rhythm !== 'object') d.rhythm = {};
      this.data = d;
      this.save();
    },
    save() {
      try { localStorage.setItem(CARE_KEY, JSON.stringify(this.data)); } catch (e) {}
    },

    setMood(mood) {
      if (!MOODS[mood]) return;
      this.data.mood = mood;
      this.data.history[todayKey()] = mood;
      // 최근 21일만 보관
      const keys = Object.keys(this.data.history).sort();
      while (keys.length > 21) delete this.data.history[keys.shift()];
      this.save();
      this.renderMood();
      this.renderWeek();
    },

    toggleRhythm(id) {
      this.data.rhythm[id] = !this.data.rhythm[id];
      this.save();
      this.renderRhythm();
      const allDone = RHYTHM_ITEMS.every((it) => !!this.data.rhythm[it.id]);
      if (allDone) toast('오늘의 생활 리듬을 모두 챘어요! 정말 잘하셨어요 👏', 3600);
    },

    speakPrompt(text, btn) {
      if (!('speechSynthesis' in window)) { toast('이 기기에서는 읽어주기를 쓸 수 없어요.'); return; }
      try {
        window.speechSynthesis.cancel();
        if (this.playingBtn) this.playingBtn.classList.remove('playing');
        this.playingBtn = btn || null;
        if (btn) btn.classList.add('playing');
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'ko-KR';
        u.rate = 0.9;
        u.onend = () => { if (btn) btn.classList.remove('playing'); if (this.playingBtn === btn) this.playingBtn = null; };
        u.onerror = () => { if (btn) btn.classList.remove('playing'); };
        window.speechSynthesis.speak(u);
      } catch (e) { toast('읽어주기를 시작하지 못했어요.'); }
    },

    renderAll() {
      this.renderMood();
      this.renderRhythm();
      this.renderTalk();
      this.renderWeek();
    },

    renderMood() {
      const mood = this.data.mood;
      $$('#careMoodGrid .mood-btn').forEach((b) => b.classList.toggle('sel', b.dataset.mood === mood));
      const r = $('careMoodReply');
      if (r) r.textContent = mood && MOODS[mood] ? MOODS[mood].reply : '오늘 기분을 눌러 주세요.';
    },

    renderRhythm() {
      const grid = $('careRhythmGrid');
      if (!grid) return;
      grid.innerHTML = '';
      let done = 0;
      RHYTHM_ITEMS.forEach((it) => {
        const isDone = !!this.data.rhythm[it.id];
        if (isDone) done++;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rhythm-item' + (isDone ? ' done' : '');
        b.setAttribute('aria-pressed', isDone ? 'true' : 'false');
        b.innerHTML = '<span class="ric" aria-hidden="true">' + it.icon + '</span>' +
          '<span class="rh-label">' + it.label + '</span>' +
          '<span class="check" aria-hidden="true">✓</span>';
        b.addEventListener('click', () => this.toggleRhythm(it.id));
        grid.appendChild(b);
      });
      const cnt = $('careRhythmCount');
      if (cnt) cnt.textContent = done + ' / ' + RHYTHM_ITEMS.length;
      const fill = $('careRhythmFill');
      if (fill) fill.style.width = Math.round((done / RHYTHM_ITEMS.length) * 100) + '%';
    },

    renderTalk() {
      const box = $('careTalkList');
      if (!box) return;
      box.innerHTML = '';
      const now = new Date();
      const dayIdx = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
      const start = (dayIdx * 4) % TALK_PROMPTS.length;
      const picks = [];
      for (let i = 0; i < 4; i++) picks.push(TALK_PROMPTS[(start + i) % TALK_PROMPTS.length]);
      picks.forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'talk-card';
        b.innerHTML = '<span>' + p + '</span><span class="spk" aria-hidden="true">🔊</span>';
        b.addEventListener('click', () => this.speakPrompt(p, b));
        box.appendChild(b);
      });
    },

    renderWeek() {
      const row = $('careMoodWeek');
      if (!row) return;
      row.innerHTML = '';
      const names = ['일', '월', '화', '수', '목', '금', '토'];
      const now = new Date();
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const k = todayKey(d);
        const m = this.data.history[k];
        const cell = document.createElement('div');
        cell.className = 'mood-day' + (i === 0 ? ' today' : '');
        const dd = document.createElement('span'); dd.className = 'd'; dd.textContent = (i === 0 ? '오늘' : names[d.getDay()]);
        const ee = document.createElement('span'); ee.className = 'e'; ee.textContent = m && MOODS[m] ? MOODS[m].emo : '·';
        cell.appendChild(dd); cell.appendChild(ee);
        row.appendChild(cell);
      }
    }
  };

  /* =========================================================
     TV 리모컨 (PC 브릿지 · SmartThings · 미리보기)
     ========================================================= */
  const RM_KEY = 'maeumon_pwa_remote_v1';
  const RM_DEFAULT_FAVORITES = [
    { ch: '9', name: 'KBS1' }, { ch: '7', name: 'KBS2' }, { ch: '11', name: 'MBC' },
    { ch: '5', name: 'SBS' }, { ch: '13', name: 'EBS1' }, { ch: '24', name: 'YTN' }
  ];
  const DIGIT_WORD = { '0': '영', '1': '일', '2': '이', '3': '삼', '4': '사', '5': '오', '6': '육', '7': '칠', '8': '팔', '9': '구' };
  const PROTOCOL_LABEL = {
    samsung_707_ok: '삼성 TV (0x707)', samsung_lg: '삼성 TV (0x7)', samsung_std: '삼성 TV 표준',
    lg_tv: 'LG TV', smb_universal: '중소기업 TV', iptv_kt: 'IPTV KT', iptv_sk: 'IPTV SK', iptv_lgu: 'IPTV LG U+'
  };

  /* ---- USB-C IR 동글 (안드로이드 앱 네이티브 플러그인 UsbIr) ---- */
  const USB_ACTION_KEY = {
    power_on: 'power', power_off: 'power', mute: 'mute',
    vol_up: 'vol_up', vol_down: 'vol_down', ch_up: 'ch_up', ch_down: 'ch_down',
    ch_prev: 'back', ok: 'ok', confirm: 'ok', enter: 'ok',
    input: 'source', input_tv: 'source',
    input_hdmi1: 'hdmi1', input_hdmi2: 'hdmi2', input_hdmi3: 'hdmi3', input_hdmi4: 'hdmi4',
    input_dvi: 'dvi', input_vga: 'vga'
  };
  const USB_LEARN_KEYS = [
    ['power', '전원'], ['vol_up', '소리 +'], ['vol_down', '소리 −'], ['mute', '조용히'],
    ['ch_up', '채널 ▲'], ['ch_down', '채널 ▼'], ['ok', '확인'], ['back', '이전/뒤로'],
    ['source', '외부입력'], ['0', '숫자 0'], ['1', '숫자 1'], ['2', '숫자 2'], ['3', '숫자 3'],
    ['4', '숫자 4'], ['5', '숫자 5'], ['6', '숫자 6'], ['7', '숫자 7'], ['8', '숫자 8'], ['9', '숫자 9']
  ];
  function usbKeyLabel(key) {
    const hit = USB_LEARN_KEYS.find((kv) => kv[0] === key);
    return hit ? hit[1] : key;
  }

  function defaultBridgeUrl() {
    try {
      if (location.port === '8765' && /^https?:$/.test(location.protocol)) return location.origin;
    } catch (e) {}
    return 'http://localhost:8765';
  }

  function numberToSinoKorean(numInput) {
    const clean = String(numInput || '').replace(/[^0-9]/g, '');
    if (!clean) return '';
    const n = parseInt(clean, 10);
    if (isNaN(n)) return clean;
    if (n === 0) return '영';
    const digits = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
    const units = ['', '십', '백', '천'];
    function chunk(val) {
      let res = '';
      const str = String(val).padStart(4, '0');
      for (let i = 0; i < 4; i++) {
        const d = parseInt(str[i], 10);
        const u = 3 - i;
        if (d === 0) continue;
        res += (d === 1 && u > 0) ? units[u] : (digits[d] + units[u]);
      }
      return res;
    }
    if (n < 10000) return chunk(n);
    const man = Math.floor(n / 10000), rest = n % 10000;
    return (man === 1 ? '만' : chunk(man) + '만') + (rest > 0 ? chunk(rest) : '');
  }
  function formatChannelSpeech(ch) {
    const s = numberToSinoKorean(ch);
    return s ? s + '번' : String(ch) + '번';
  }

  function isMixedBlocked(url) {
    try {
      if (location.protocol !== 'https:') return false;
      const u = new URL(url);
      if (u.protocol !== 'http:') return false;
      if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return false;
      return true;
    } catch (e) { return false; }
  }

  const Remote = {
    state: null,
    bridgeOk: false,
    bridgeInfo: null,
    bridgeTried: false,
    usbOk: false,
    usbInfo: null,
    stOk: false,
    stName: '',
    editingFavIndex: -1,
    digitBuffer: '',
    preferredVoice: null,
    speechWarmedUp: false,

    /* ---- 저장/불러오기 ---- */
    load() {
      const base = {
        device: '삼성 TV', protocol: 'samsung_707_ok', irPort: '',
        favorites: clone(RM_DEFAULT_FAVORITES), voiceOn: true, route: 'auto',
        bridgeUrl: defaultBridgeUrl(), stToken: '', stDevice: '',
        powerOn: false, channel: '9', channelName: 'KBS1', inputLabel: 'HDMI 1',
        volume: 20, lastAction: '', logs: [], usbLearned: {}
      };
      try {
        const raw = localStorage.getItem(RM_KEY);
        if (raw) {
          const saved = JSON.parse(raw) || {};
          Object.keys(saved).forEach((k) => { if (k in base) base[k] = saved[k]; });
        }
      } catch (e) {}
      if (!Array.isArray(base.favorites) || base.favorites.length < 6) base.favorites = clone(RM_DEFAULT_FAVORITES);
      if (!Array.isArray(base.logs)) base.logs = [];
      base.volume = Math.max(0, Math.min(100, Number(base.volume) || 0));
      this.state = base;
    },
    save() {
      try { localStorage.setItem(RM_KEY, JSON.stringify(this.state)); } catch (e) {}
    },

    log(msg) {
      const d = new Date();
      const ts = d.toLocaleDateString('ko-KR') + ' ' + d.toTimeString().slice(0, 8);
      this.state.logs.unshift('[' + ts + '] ' + msg);
      if (this.state.logs.length > 80) this.state.logs.length = 80;
      const box = $('rmLogBox');
      if (box) box.textContent = this.state.logs.length ? this.state.logs.join('\n') : '아직 기록이 없습니다.';
      this.save();
    },

    get bridgeBase() {
      return (this.state.bridgeUrl || defaultBridgeUrl()).trim().replace(/\/+$/, '');
    },
    stConfigured() {
      return !!(this.state.stToken && this.state.stToken.trim() && this.state.stDevice && this.state.stDevice.trim());
    },
    currentProtocol() {
      return this.state.protocol || 'samsung_707_ok';
    },

    /* ---- 초기화 ---- */
    init() {
      this.load();
      this.bindUi();
      this.fillSettingsInputs();
      this.renderFavorites();
      this.renderScreen();
      this.updateRoutePill();
      this.renderFavEdit();
      const box = $('rmLogBox');
      if (box) box.textContent = this.state.logs.length ? this.state.logs.join('\n') : '아직 기록이 없습니다.';
      if ('speechSynthesis' in window) {
        this.pickVoice();
        window.speechSynthesis.onvoiceschanged = () => this.pickVoice();
        document.addEventListener('pointerdown', () => this.warmupSpeech(), { passive: true });
      }
    },

    bindUi() {
      // 기기 탭
      $$('.rm-dev').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.dev === this.state.device);
        btn.addEventListener('click', () => {
          this.state.device = btn.dataset.dev;
          this.state.protocol = btn.dataset.proto;
          $$('.rm-dev').forEach((b) => b.classList.toggle('active', b === btn));
          const sel = $('rmIrProtocol'); if (sel) sel.value = this.state.protocol;
          this.save();
          this.renderScreen();
          toast(this.state.device + ' 선택 · 프로토콜 ' + (PROTOCOL_LABEL[this.state.protocol] || this.state.protocol), 2200);
        });
      });

      const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };

      on('rmPowerBtn', () => {
        this.warmupSpeech();
        this.state.powerOn = !this.state.powerOn;
        const action = this.state.powerOn ? 'power_on' : 'power_off';
        const label = this.state.powerOn ? '전원 켜기' : '전원 끄기';
        this.setLastAction(label);
        this.renderScreen();
        this.speak(label);
        this.save();
        this.dispatch(action, this.state.powerOn ? 'on' : 'off');
      });
      on('rmMuteBtn', () => {
        this.warmupSpeech();
        this.state.powerOn = true; this.state.volume = 0;
        this.setLastAction('조용히(음소거)');
        this.renderScreen(); this.speak('조용히'); this.save();
        this.dispatch('mute');
      });
      on('rmInputBtn', () => this.openInputModal());
      on('rmVolUp', () => this.handleVolume(1));
      on('rmVolDown', () => this.handleVolume(-1));
      on('rmClearBtn', () => {
        this.warmupSpeech();
        this.digitBuffer = '';
        this.setLastAction('입력 지움');
        this.renderScreen(); this.speak('지우기');
      });
      on('rmOkBtn', () => this.confirmChannel());
      on('rmOkRow4', () => this.confirmChannel());
      on('rmChUp', () => this.stepChannel(1));
      on('rmChDown', () => this.stepChannel(-1));
      on('rmChPrev', () => {
        this.warmupSpeech();
        this.state.powerOn = true;
        this.setLastAction('이전 채널');
        this.renderScreen(); this.speak('이전 채널'); this.save();
        this.dispatch('ch_prev');
      });
      $$('[data-digit]').forEach((b) => b.addEventListener('click', () => this.pressDigit(b.dataset.digit)));

      // 자주 보는 채널
      const favGrid = $('rmFavGrid');
      if (favGrid) {
        favGrid.addEventListener('click', (e) => {
          const b = e.target.closest('.rm-fav-btn');
          if (!b) return;
          this.tuneFavorite(b.dataset.ch, b.dataset.name || '');
        });
      }

      on('rmVoiceBtn', () => {
        this.state.voiceOn = !this.state.voiceOn;
        this.save();
        this.renderVoiceBtn();
        if (this.state.voiceOn) this.speak('음성 안내를 켰어요');
        toast(this.state.voiceOn ? '🔊 음성 안내를 켰어요' : '🔇 음성 안내를 껐어요', 2000);
      });

      // 리모컨 설정 모달
      on('rmSettingsBtn', () => this.openSettings());
      on('rmSettingsClose', () => this.closeSettings());
      on('rmSettingsCancel', () => this.closeSettings());
      on('rmSaveBtn', () => this.saveSettings());
      on('rmBridgeTest', () => this.testBridge(false));
      on('rmStEye', () => {
        const f = $('rmStToken');
        if (!f) return;
        const show = f.type === 'password';
        f.type = show ? 'text' : 'password';
        $('rmStEye').textContent = show ? '숨김' : '보기';
      });
      on('rmStTest', () => this.stCheck());
      on('rmIrFind', () => this.findIrPort());
      on('rmIrTest', () => this.testIrCode());
      on('rmUsbCheck', () => this.usbCheck());
      on('rmUsbLearn', () => this.usbLearn());
      on('rmUsbForget', () => this.usbForgetLearned());

      // 자주 보는 채널 편집
      const favEdit = $('rmFavEdit');
      if (favEdit) {
        favEdit.addEventListener('click', (e) => {
          const b = e.target.closest('.fav-slot');
          if (!b) return;
          this.selectFavSlot(Number(b.dataset.idx));
        });
      }
      const favPad = $('rmFavPad');
      if (favPad) {
        favPad.addEventListener('click', (e) => {
          const b = e.target.closest('button[data-fd]');
          if (!b) return;
          const numEl = $('rmFavNum');
          if (b.dataset.fd === 'del') { numEl.value = numEl.value.slice(0, -1); return; }
          if (numEl.value.length >= 3) return;
          numEl.value += b.dataset.fd;
        });
      }
      on('rmFavSave', () => this.saveFavSlot());
      on('rmFavReset', () => {
        this.state.favorites = clone(RM_DEFAULT_FAVORITES);
        this.save(); this.renderFavEdit(); this.renderFavorites();
        toast('자주 보는 채널을 기본값으로 되돌렸어요.', 2400);
      });
      on('rmLogClear', () => {
        this.state.logs = [];
        this.save();
        const box = $('rmLogBox'); if (box) box.textContent = '아직 기록이 없습니다.';
      });

      // 외부입력 모달
      on('rmInputClose', () => this.closeInputModal());
      const im = $('rmInputModal');
      if (im) im.addEventListener('click', (e) => { if (e.target === im) this.closeInputModal(); });
      const ig = $('rmInputGrid');
      if (ig) {
        ig.addEventListener('click', (e) => {
          const b = e.target.closest('button[data-input]');
          if (!b) return;
          this.closeInputModal();
          this.warmupSpeech();
          this.state.powerOn = true;
          this.state.inputLabel = b.dataset.label;
          this.setLastAction('외부입력 ' + b.dataset.label);
          this.renderScreen(); this.speak('외부입력 ' + b.dataset.label); this.save();
          this.dispatch(b.dataset.input);
        });
      }
      // 모달 배경 클릭으로 닫기
      const sm = $('rmSettingsModal');
      if (sm) sm.addEventListener('click', (e) => { if (e.target === sm) this.closeSettings(); });
    },

    /* ---- 화면 렌더 ---- */
    setLastAction(label) {
      this.state.lastAction = label;
      const el = $('rmLastAction');
      if (el) el.textContent = '최근 동작: ' + label;
    },
    renderScreen() {
      const s = this.state;
      const powerTitle = $('rmPowerTitle');
      if (powerTitle) powerTitle.textContent = s.powerOn ? (s.device + ' 시청 중입니다') : '전원이 꺼져 있습니다';
      const pIcon = $('rmPowerIcon'); if (pIcon) pIcon.textContent = s.powerOn ? '📺' : '⏻';
      const chNum = $('rmChNum'); if (chNum) chNum.textContent = this.digitBuffer || s.channel;
      const chName = $('rmChName');
      if (chName) chName.textContent = this.digitBuffer ? '채널 입력 중…' : (s.channelName || formatChannelSpeech(s.channel));
      const badge = $('rmInputBadge'); if (badge) badge.textContent = s.inputLabel;
      const sub = $('rmInputSub'); if (sub) sub.textContent = s.inputLabel;
      const vf = $('rmVolFill'); if (vf) vf.style.width = Math.max(0, Math.min(100, s.volume)) + '%';
      const vn = $('rmVolNum'); if (vn) vn.textContent = String(s.volume);
      const la = $('rmLastAction'); if (la) la.textContent = '최근 동작: ' + (s.lastAction || '없음');
      this.renderVoiceBtn();
    },
    renderVoiceBtn() {
      const b = $('rmVoiceBtn');
      if (!b) return;
      b.textContent = this.state.voiceOn ? '🔊 음성 켜짐' : '🔇 음성 꺼짐';
      b.classList.toggle('on', !!this.state.voiceOn);
    },
    renderFavorites() {
      const grid = $('rmFavGrid');
      if (!grid) return;
      grid.innerHTML = '';
      this.state.favorites.forEach((f) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rm-fav-btn';
        b.dataset.ch = f.ch;
        b.dataset.name = f.name || '';
        b.innerHTML = '<span class="fch">' + f.ch + '</span><span class="fname">' + (f.name || formatChannelSpeech(f.ch)) + '</span>';
        grid.appendChild(b);
      });
    },
    updateRoutePill() {
      const pill = $('rmRoutePill');
      if (!pill) return;
      const s = this.state;
      pill.className = 'rm-pill';
      if (s.route === 'preview') {
        pill.textContent = '👀 미리보기 모드 (화면만 바뀜)';
      } else if (s.route === 'usb' || (s.route === 'auto' && this.usbAvailable())) {
        if (this.usbOk) { pill.classList.add('ok'); pill.textContent = '● USB-C IR 동글 연결됨' + (this.usbInfo && this.usbInfo.model ? ' · ' + this.usbInfo.model : ''); }
        else { pill.classList.add('warn'); pill.textContent = '● USB-C IR 동글 · 동글을 꽂고 ⚙ 설정에서 [동글 연결 확인]'; }
      } else if (s.route === 'smartthings' || (s.route === 'auto' && !this.bridgeOk && this.stConfigured())) {
        if (this.stConfigured() && this.stOk) { pill.classList.add('ok'); pill.textContent = '● SmartThings 연결됨' + (this.stName ? ' · ' + this.stName : ''); }
        else if (this.stConfigured()) { pill.classList.add('warn'); pill.textContent = '● SmartThings · 연결 확인을 눌러 주세요'; }
        else { pill.classList.add('warn'); pill.textContent = '● SmartThings 토큰·기기 ID를 입력해 주세요'; }
      } else if (this.bridgeOk) {
        pill.classList.add('ok');
        pill.textContent = '● PC 브릿지 연결됨' + (this.bridgeInfo && this.bridgeInfo.module ? ' · ' + this.bridgeInfo.module : '');
      } else if (s.route === 'bridge') {
        pill.classList.add('err');
        pill.textContent = '● PC 브릿지 연결 안 됨 (리모컨 설정에서 확인)';
      } else {
        pill.classList.add('warn');
        pill.textContent = '● 연결 안 됨 · ⚙ 리모컨 설정에서 브릿지나 SmartThings를 연결하세요';
      }
      if (window.Home) Home.updateChips();
    },

    /* ---- USB-C IR 동글 (안드로이드 앱 전용 · PC 없이 직접 송신) ---- */
    usbPlugin() {
      try {
        const C = window.Capacitor;
        if (C && C.Plugins && C.Plugins.UsbIr) return C.Plugins.UsbIr;
      } catch (e) {}
      return null;
    },
    usbAvailable() { return !!this.usbPlugin(); },
    usbLearnedMap() {
      if (!this.state.usbLearned || typeof this.state.usbLearned !== 'object') this.state.usbLearned = {};
      return this.state.usbLearned;
    },
    usbKeysFor(action, value) {
      if (action === 'channel') {
        const digits = String(value || '').replace(/[^0-9]/g, '').slice(0, 3).split('');
        return digits.length ? digits.concat(['ok']) : [];
      }
      const k = USB_ACTION_KEY[action];
      return k ? [k] : [];
    },
    renderUsbState(msg) {
      const stEl = $('rmUsbState');
      if (!stEl) return;
      if (this.usbOk) {
        stEl.className = 'mo-state ok';
        stEl.textContent = '✅ ' + (msg || '동글 준비됨');
      } else {
        stEl.className = 'mo-state err';
        stEl.textContent = '⚠ ' + (msg || 'USB-C 동글이 연결되지 않았습니다.');
      }
    },
    async usbCheck() {
      const stEl = $('rmUsbState');
      const p = this.usbPlugin();
      if (!p) {
        if (stEl) { stEl.className = 'mo-state'; stEl.textContent = '웹 버전에서는 USB-C 동글을 직접 쓸 수 없어요. 안드로이드 앱(APK)에서만 사용할 수 있습니다.'; }
        return false;
      }
      if (stEl) { stEl.className = 'mo-state'; stEl.textContent = 'USB-C IR 동글을 찾는 중… (권한 창이 뜨면 [허용]을 눌러 주세요)'; }
      try {
        const r = await p.connect();
        this.usbInfo = r || null;
        this.usbOk = !!(r && r.ok && r.connected);
        this.renderUsbState(r && r.message);
        this.updateRoutePill();
        if (this.usbOk || (r && r.found)) this.log('USB-C 동글: ' + ((r && r.message) || '확인'));
        return this.usbOk;
      } catch (err) {
        this.usbOk = false;
        const msg = (err && err.message) || String(err);
        if (stEl) { stEl.className = 'mo-state err'; stEl.textContent = '❌ ' + msg; }
        this.updateRoutePill();
        this.log('USB-C 동글 오류: ' + msg);
        return false;
      }
    },
    async usbEnsure() {
      if (!this.usbAvailable()) return false;
      if (this.usbOk) return true;
      return await this.usbCheck();
    },
    async usbSend(action, value) {
      const p = this.usbPlugin();
      if (!p) throw new Error('USB-C 플러그인을 사용할 수 없습니다 (안드로이드 앱에서만 동작)');
      const keys = this.usbKeysFor(action, value);
      if (!keys.length) throw new Error('USB-C 동글에서 지원하지 않는 동작입니다: ' + action);
      const proto = this.currentProtocol();
      const learned = this.usbLearnedMap();
      const sent = [];
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        const lr = learned[proto + ':' + key];
        if (lr && Array.isArray(lr.timings) && lr.timings.length > 4) {
          await p.sendIr({ timings: lr.timings, freq: lr.freq || 38000 });
          sent.push(key + '(학습)');
        } else {
          await p.sendKey({ protocol: proto, key: key });
          sent.push(key);
        }
        if (i < keys.length - 1) await new Promise((res) => setTimeout(res, 60));
      }
      this.usbOk = true;
      return { ok: true, via: 'usb', keys: sent, commands: sent };
    },
    async usbLearn() {
      const p = this.usbPlugin();
      const stEl = $('rmUsbLearnState');
      if (!p) { if (stEl) { stEl.className = 'mo-state err'; stEl.textContent = '안드로이드 앱(APK)에서만 학습할 수 있어요.'; } return; }
      if (!this.usbOk) { const ok = await this.usbCheck(); if (!ok) { if (stEl) { stEl.className = 'mo-state err'; stEl.textContent = '먼저 USB-C 동글을 연결해 주세요.'; } return; } }
      const keySel = $('rmUsbLearnKey');
      const key = (keySel && keySel.value) || 'power';
      if (stEl) { stEl.className = 'mo-state'; stEl.textContent = '📡 리모컨을 동글 정면 10cm 안쪽으로 향하고 [' + usbKeyLabel(key) + '] 버튼을 눌러 주세요… (6초)'; }
      try {
        const r = await p.learnIr({ timeoutMs: 6000 });
        const timings = (r && r.timings) || [];
        if (!timings.length) throw new Error('학습된 신호가 없습니다');
        const proto = this.currentProtocol();
        this.usbLearnedMap()[proto + ':' + key] = { timings: timings, freq: 38000, ts: Date.now() };
        this.save();
        this.usbOk = true;
        if (stEl) { stEl.className = 'mo-state ok'; stEl.textContent = '✅ 학습 완료: ' + usbKeyLabel(key) + ' (' + timings.length + '개 타이밍) — 이제 이 버튼은 학습한 신호로 송신합니다.'; }
        this.log('USB-C 학습 완료 [' + (PROTOCOL_LABEL[proto] || proto) + '] ' + key + ' · ' + timings.length + ' 타이밍');
        this.renderUsbLearned();
      } catch (err) {
        const msg = (err && err.message) || String(err);
        if (stEl) { stEl.className = 'mo-state err'; stEl.textContent = '❌ ' + msg; }
        this.log('USB-C 학습 오류: ' + msg);
      }
    },
    usbForgetLearned() {
      const keySel = $('rmUsbLearnKey');
      const key = (keySel && keySel.value) || 'power';
      const proto = this.currentProtocol();
      const map = this.usbLearnedMap();
      const k = proto + ':' + key;
      if (map[k]) { delete map[k]; this.save(); }
      this.renderUsbLearned();
      const stEl = $('rmUsbLearnState');
      if (stEl) { stEl.className = 'mo-state ok'; stEl.textContent = '기본 코드로 되돌렸습니다: ' + usbKeyLabel(key); }
    },
    renderUsbLearned() {
      const map = this.usbLearnedMap();
      const proto = this.currentProtocol();
      const keys = Object.keys(map).filter((k) => k.indexOf(proto + ':') === 0);
      const el = $('rmUsbLearnedList');
      if (el) el.textContent = keys.length ? keys.map((k) => usbKeyLabel(k.split(':')[1])).join(', ') : '없음';
    },
    renderUsbSection() {
      const p = this.usbPlugin();
      const stEl = $('rmUsbState');
      if (stEl) {
        if (!p) { stEl.className = 'mo-state'; stEl.textContent = '웹 버전에서는 USB-C 동글을 직접 쓸 수 없어요. 안드로이드 앱(APK)에서 사용할 수 있습니다.'; }
        else if (this.usbOk && this.usbInfo) { stEl.className = 'mo-state ok'; stEl.textContent = '✅ ' + (this.usbInfo.message || '동글 준비됨'); }
        else { stEl.className = 'mo-state'; stEl.textContent = '아직 확인하지 않았습니다. [동글 연결 확인]을 눌러 주세요.'; }
      }
      const sel = $('rmUsbLearnKey');
      if (sel && !sel.options.length) {
        USB_LEARN_KEYS.forEach((kv) => { const o = document.createElement('option'); o.value = kv[0]; o.textContent = kv[1]; sel.appendChild(o); });
      }
      this.renderUsbLearned();
    },

    /* ---- 음성 안내 ---- */
    pickVoice() {
      if (!('speechSynthesis' in window)) return;
      const voices = window.speechSynthesis.getVoices() || [];
      const ko = voices.filter((v) => (v.lang || '').toLowerCase().includes('ko'));
      if (ko.length) this.preferredVoice = ko.find((v) => /sunhi|선희|heami|natural|online|google/i.test(v.name)) || ko[0];
    },
    warmupSpeech() {
      if (!('speechSynthesis' in window)) return;
      this.pickVoice();
      try { window.speechSynthesis.resume(); } catch (e) {}
      if (!this.speechWarmedUp) {
        this.speechWarmedUp = true;
        try {
          const w = new SpeechSynthesisUtterance(' ');
          w.lang = 'ko-KR'; w.volume = 0;
          window.speechSynthesis.speak(w);
        } catch (e) {}
      }
    },
    speak(text) {
      if (!this.state.voiceOn || !text) return;
      if (!('speechSynthesis' in window)) return;
      try {
        this.pickVoice();
        window.speechSynthesis.resume();
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'ko-KR';
        if (this.preferredVoice) u.voice = this.preferredVoice;
        u.rate = 0.85; u.pitch = 0.98; u.volume = 1.0;
        setTimeout(() => { try { window.speechSynthesis.resume(); window.speechSynthesis.speak(u); } catch (e) {} }, 30);
      } catch (e) {}
    },

    /* ---- 버튼 동작 (로컬 상태 갱신 후 전송) ---- */
    handleVolume(delta) {
      this.warmupSpeech();
      this.state.powerOn = true;
      this.state.volume = Math.max(0, Math.min(100, this.state.volume + delta * 2));
      const label = (delta > 0 ? '소리 크게' : '소리 작게') + ' (' + this.state.volume + ')';
      this.setLastAction(label);
      this.renderScreen(); this.speak(delta > 0 ? '소리 크게' : '소리 작게'); this.save();
      this.dispatch(delta > 0 ? 'vol_up' : 'vol_down', this.state.volume);
    },
    pressDigit(d) {
      this.warmupSpeech();
      this.state.powerOn = true;
      if (this.digitBuffer.length >= 3) this.digitBuffer = '';
      this.digitBuffer += d;
      this.setLastAction('숫자 ' + this.digitBuffer);
      this.renderScreen();
      this.speak(DIGIT_WORD[d] || d);
    },
    confirmChannel() {
      this.warmupSpeech();
      const target = this.digitBuffer || this.state.channel;
      this.digitBuffer = '';
      this.state.powerOn = true;
      this.state.channel = String(target);
      const fav = this.state.favorites.find((f) => String(f.ch) === String(target));
      this.state.channelName = (fav && fav.name) ? fav.name : formatChannelSpeech(target);
      this.setLastAction('채널 ' + target);
      this.renderScreen(); this.save();
      this.speak(formatChannelSpeech(target) + ' 채널');
      this.dispatch('channel', target);
    },
    stepChannel(delta) {
      this.warmupSpeech();
      this.state.powerOn = true;
      const cur = parseInt(this.state.channel, 10) || 9;
      const next = Math.max(1, cur + delta);
      this.state.channel = String(next);
      const fav = this.state.favorites.find((f) => String(f.ch) === String(next));
      this.state.channelName = (fav && fav.name) ? fav.name : formatChannelSpeech(next);
      this.setLastAction((delta > 0 ? '채널 올림' : '채널 내림') + ' (' + next + ')');
      this.renderScreen(); this.save();
      this.speak(delta > 0 ? '채널 올림' : '채널 내림');
      this.dispatch(delta > 0 ? 'ch_up' : 'ch_down', next);
    },
    tuneFavorite(ch, name) {
      this.warmupSpeech();
      this.state.powerOn = true;
      this.digitBuffer = '';
      this.state.channel = String(ch);
      const cleanName = (name || '').trim();
      this.state.channelName = cleanName || formatChannelSpeech(ch);
      this.setLastAction(cleanName ? cleanName + ' (' + ch + '번)' : ch + '번');
      this.renderScreen(); this.save();
      this.speak(cleanName || formatChannelSpeech(ch));
      this.dispatch('channel', ch);
    },

    /* ---- 브릿지 (PC) ---- */
    async bridgeFetch(path, opts, ms) {
      const base = (this.state.bridgeUrl || defaultBridgeUrl()).trim().replace(/\/+$/, '');
      if (isMixedBlocked(base)) {
        throw new Error('HTTPS 페이지에서는 http:// 주소로 직접 연결이 막힙니다(Mixed Content). PC에서 http://PC_IP:8765 로 앱을 열거나 SmartThings를 사용해 주세요');
      }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), ms || 5000);
      try {
        const res = await fetch(base + path, Object.assign({ signal: ctrl.signal }, opts || {}));
        let data = null;
        try { data = await res.json(); } catch (e) {}
        if (!res.ok || (data && data.ok === false)) {
          throw new Error((data && (data.error || data.message)) || ('HTTP ' + res.status));
        }
        return data || {};
      } catch (e) {
        if (e && e.name === 'AbortError') throw new Error('응답 시간 초과');
        if (e instanceof TypeError) throw new Error('브릿지에 닿지 못했습니다 (' + base + ')');
        throw e;
      } finally { clearTimeout(timer); }
    },

    async testBridge(silent) {
      const stEl = $('rmBridgeState');
      const inp = $('rmBridgeUrl');
      const url = ((inp && inp.value) || this.state.bridgeUrl || defaultBridgeUrl()).trim().replace(/\/+$/, '');
      this.bridgeTried = true;
      if (!silent && stEl) { stEl.className = 'mo-state'; stEl.textContent = '연결 확인 중…'; }
      if (isMixedBlocked(url)) {
        this.bridgeOk = false;
        if (!silent && stEl) {
          stEl.className = 'mo-state err';
          stEl.textContent = '❌ 지금은 HTTPS 주소에서 열려 있어 http://' + (() => { try { return new URL(url).host; } catch (e) { return url; } })() + ' 직접 호출이 막힙니다(Mixed Content). PC에서 http://PC_IP:8765 로 앱을 열거나 SmartThings를 쓰세요.';
        }
        this.updateRoutePill();
        return false;
      }
      this.state.bridgeUrl = url;
      try {
        const data = await this.bridgeFetch('/health', {}, 4500);
        if (!data || data.ok !== true) throw new Error('브릿지 응답 형식이 올바르지 않습니다');
        this.bridgeOk = true;
        this.bridgeInfo = data;
        this.save();
        const ports = Array.isArray(data.ports) ? data.ports : [];
        this.fillPortSelect(ports);
        if (!silent && stEl) {
          stEl.className = 'mo-state ok';
          stEl.textContent = '✅ 연결됨 · 마음온 브릿지 v2.3 (' + (data.module || 'NT-IRTX Ver 7.0') + ') · 시리얼 포트 ' + ports.length + '개';
        }
        this.log('브릿지 연결 확인: ' + url + ' · 포트 ' + ports.length + '개');
        this.updateRoutePill();
        return true;
      } catch (err) {
        this.bridgeOk = false;
        this.bridgeInfo = null;
        if (!silent && stEl) {
          stEl.className = 'mo-state err';
          stEl.textContent = '❌ 연결 실패: ' + err.message + ' — PC에서 bridge_server.py(또는 exe)가 켜져 있고, 같은 와이파이인지 확인해 주세요.';
        }
        this.updateRoutePill();
        return false;
      }
    },

    fillPortSelect(ports) {
      const sel = $('rmIrPort');
      if (!sel) return;
      const current = sel.value || this.state.irPort || '';
      sel.innerHTML = '<option value="">자동 찾기</option>';
      (ports || []).forEach((p) => {
        const opt = document.createElement('option');
        opt.value = p.device;
        opt.textContent = p.device + (p.description ? ' (' + p.description + ')' : '');
        sel.appendChild(opt);
      });
      if (current) {
        const has = Array.from(sel.options).some((o) => o.value === current);
        if (!has) {
          const opt = document.createElement('option');
          opt.value = current; opt.textContent = current;
          sel.appendChild(opt);
        }
        sel.value = current;
      }
    },

    async findIrPort() {
      const stEl = $('rmIrTestState');
      if (stEl) { stEl.className = 'mo-state'; stEl.textContent = 'NT-IRTX USB 포트를 찾는 중…'; }
      try {
        const data = await this.bridgeFetch('/ir/ports', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}'
        }, 5000);
        const details = (Array.isArray(data.details) ? data.details : []).filter((d) => !/bluetooth/i.test(d.description || ''));
        this.fillPortSelect(details);
        const preferred =
          details.find((d) => String(d.device).toUpperCase() === 'COM3') ||
          details.find((d) => /FT232|USB SERIAL|CH340|CP210/i.test(d.description || '')) ||
          details[0];
        if (preferred) {
          this.state.irPort = preferred.device;
          this.save();
          const sel = $('rmIrPort'); if (sel) sel.value = preferred.device;
          if (stEl) { stEl.className = 'mo-state ok'; stEl.textContent = '✅ NT-IRTX 포트: ' + preferred.device + (preferred.description ? ' (' + preferred.description + ')' : ''); }
          this.log('IR 포트 선택: ' + preferred.device);
        } else {
          if (stEl) { stEl.className = 'mo-state err'; stEl.textContent = '연결된 USB 시리얼 포트가 없습니다. NT-IRTX 동글을 PC에 꽂고 다시 찾아 주세요.'; }
        }
      } catch (err) {
        if (stEl) { stEl.className = 'mo-state err'; stEl.textContent = '❌ 포트 찾기 실패: ' + err.message; }
      }
    },

    async testIrCode() {
      const stEl = $('rmIrTestState');
      const protoSel = $('rmIrProtocol');
      const portSel = $('rmIrPort');
      if (protoSel) this.state.protocol = protoSel.value;
      if (portSel && portSel.value) this.state.irPort = portSel.value;
      this.save();
      if (stEl) { stEl.className = 'mo-state'; stEl.textContent = '테스트 신호를 보내는 중…'; }
      try {
        if (this.usbAvailable() && (this.state.route || 'auto') !== 'preview') {
          if (!this.usbOk) await this.usbCheck();
          if (this.usbOk) {
            const r = await this.usbSend('ok');
            if (stEl) { stEl.className = 'mo-state ok'; stEl.textContent = '✅ 테스트 전송 완료 [USB-C 동글]: ' + (r.commands || []).join(' / '); }
            this.log('선택 코드 테스트 성공 [USB-C 동글]: ' + (r.commands || []).join(' / '));
            this.updateRoutePill();
            return;
          }
        }
        const data = await this.bridgeFetch('/ir/send', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ port: this.state.irPort || '', protocol: this.currentProtocol(), action: 'ok' })
        }, 8000);
        if (data.port && !this.state.irPort) { this.state.irPort = data.port; this.save(); }
        if (stEl) { stEl.className = 'mo-state ok'; stEl.textContent = '✅ 테스트 전송 완료 [' + (data.port || this.state.irPort || '자동') + ']: ' + (data.commands || []).join(' / '); }
        this.log('선택 코드 테스트 성공 [' + (data.port || this.state.irPort || '자동') + ']: ' + (data.commands || []).join(' / '));
        this.bridgeOk = true; this.updateRoutePill();
      } catch (err) {
        if (stEl) { stEl.className = 'mo-state err'; stEl.textContent = '❌ 전송 실패: ' + err.message; }
        this.log('선택 코드 테스트 오류: ' + err.message);
      }
    },

    async sendIr(action, value) {
      return this.bridgeFetch('/ir/send', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ port: this.state.irPort || '', protocol: this.currentProtocol(), action: action, value: (value === undefined || value === null) ? '' : String(value) })
      }, 8000).then((data) => {
        if (data.port && !this.state.irPort) { this.state.irPort = data.port; this.save(); }
        return data;
      });
    },

    /* ---- SmartThings ---- */
    stErrorText(status) {
      if (status === 401 || status === 403) return '토큰이 올바르지 않거나 권한이 없습니다 (HTTP ' + status + ')';
      if (status === 404) return '기기 ID를 찾지 못했습니다 (HTTP 404)';
      if (status === 429) return 'SmartThings 요청이 너무 잦습니다. 잠시 뒤 다시 시도해 주세요';
      if (status >= 500) return 'SmartThings 서버에 문제가 있습니다 (HTTP ' + status + ')';
      return 'SmartThings 응답 오류 (HTTP ' + status + ')';
    },
    async stDirect(method, path, body) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 9000);
      try {
        const headers = { 'Authorization': 'Bearer ' + this.state.stToken.trim(), 'Accept': 'application/json' };
        if (body) headers['Content-Type'] = 'application/json';
        const res = await fetch('https://api.smartthings.com' + path, {
          method: method, signal: ctrl.signal, headers: headers, body: body ? JSON.stringify(body) : undefined
        });
        let data = null;
        try { data = await res.json(); } catch (e) {}
        if (!res.ok) throw new Error(this.stErrorText(res.status));
        return data || {};
      } catch (e) {
        if (e && e.name === 'AbortError') throw new Error('SmartThings 응답 시간 초과');
        if (e instanceof TypeError) { const fe = new Error('DIRECT_FAILED'); fe.isNetwork = true; throw fe; }
        throw e;
      } finally { clearTimeout(timer); }
    },
    parseStStatus(data) {
      const main = (data && data.components && data.components.main) || {};
      const out = { power: null, channel: null, volume: null };
      if (main.switch && main.switch.switch) out.power = main.switch.switch.value;
      if (main.tvChannel && main.tvChannel.tvChannel && main.tvChannel.tvChannel.value) out.channel = main.tvChannel.tvChannel.value.channel;
      if (main.audioVolume && main.audioVolume.volume) out.volume = main.audioVolume.volume.value;
      return out;
    },
    async stCheck() {
      const tokEl = $('rmStToken'), devEl = $('rmStDevice'), stEl = $('rmStState');
      if (tokEl) this.state.stToken = tokEl.value.trim();
      if (devEl) this.state.stDevice = devEl.value.trim();
      if (!this.stConfigured()) {
        if (stEl) { stEl.className = 'mo-state err'; stEl.textContent = '토큰과 기기 ID를 모두 입력해 주세요.'; }
        return;
      }
      this.save();
      if (stEl) { stEl.className = 'mo-state'; stEl.textContent = '연결 확인 중…'; }
      const dev = encodeURIComponent(this.state.stDevice);
      try {
        let name = '', st = null;
        try {
          const info = await this.stDirect('GET', '/v1/devices/' + dev);
          name = info.label || info.name || this.state.stDevice;
          const statusData = await this.stDirect('GET', '/v1/devices/' + dev + '/status');
          st = this.parseStStatus(statusData);
        } catch (e) {
          if (!(e && e.isNetwork)) throw e;
          // 브라우저 직접 호출이 CORS/네트워크로 막히면 PC 브릿지 중계로 시도
          const data = await this.bridgeFetch('/smartthings/check', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: this.state.stToken, device_id: this.state.stDevice })
          }, 12000);
          name = data.name || data.label || this.state.stDevice;
          st = data.status || st;
        }
        this.stOk = true; this.stName = name;
        if (st) {
          if (st.power) this.state.powerOn = (st.power === 'on');
          if (st.channel) this.state.channel = String(st.channel);
          if (typeof st.volume === 'number') this.state.volume = Math.max(0, Math.min(100, st.volume));
        }
        this.save();
        this.renderScreen();
        let detail = '';
        if (st) {
          detail = [st.power ? (st.power === 'on' ? '전원 켜짐' : '전원 꺼짐') : '', st.channel ? ('채널 ' + st.channel) : '', (typeof st.volume === 'number') ? ('소리 ' + st.volume) : ''].filter(Boolean).join(' · ');
        }
        if (stEl) { stEl.className = 'mo-state ok'; stEl.textContent = '✅ 연결됨: ' + name + (detail ? ' (' + detail + ')' : ''); }
        this.log('SmartThings 연결 확인: ' + name);
        this.updateRoutePill();
      } catch (err) {
        this.stOk = false; this.stName = '';
        if (stEl) { stEl.className = 'mo-state err'; stEl.textContent = '❌ 연결 실패: ' + (err && err.isNetwork ? 'SmartThings에 닿지 못했습니다 (인터넷 연결 또는 PC 브릿지 확인)' : err.message); }
        this.log('SmartThings 확인 오류: ' + (err && err.isNetwork ? 'network' : err.message));
        this.updateRoutePill();
      }
    },
    stCommandsFor(action, value) {
      const c = (capability, command, args) => [{ component: 'main', capability: capability, command: command, arguments: args || [] }];
      switch (action) {
        case 'power_on': return c('switch', 'on');
        case 'power_off': return c('switch', 'off');
        case 'mute': return c('audioVolume', 'mute');
        case 'vol_up': return c('audioVolume', 'volumeUp');
        case 'vol_down': return c('audioVolume', 'volumeDown');
        case 'ch_up': return c('tvChannel', 'channelUp');
        case 'ch_down': return c('tvChannel', 'channelDown');
        case 'channel': return c('tvChannel', 'setChannel', [{ channel: String(value) }]);
        case 'input_tv': return c('mediaInputSource', 'setInputSource', ['TV']);
        case 'input_hdmi1': return c('mediaInputSource', 'setInputSource', ['HDMI1']);
        case 'input_hdmi2': return c('mediaInputSource', 'setInputSource', ['HDMI2']);
        case 'input_hdmi3': return c('mediaInputSource', 'setInputSource', ['HDMI3']);
        case 'input_hdmi4': return c('mediaInputSource', 'setInputSource', ['HDMI4']);
        case 'input_dvi': return c('mediaInputSource', 'setInputSource', ['DVI']);
        case 'input_vga': return c('mediaInputSource', 'setInputSource', ['PC']);
        default: return null;
      }
    },
    async stCommand(action, value) {
      const commands = this.stCommandsFor(action, value);
      if (!commands) throw new Error('SmartThings에서는 이 동작을 지원하지 않습니다');
      const path = '/v1/devices/' + encodeURIComponent(this.state.stDevice.trim()) + '/commands';
      try {
        await this.stDirect('POST', path, { commands: commands });
        return '직접';
      } catch (e) {
        if (e && e.isNetwork && this.bridgeOk) {
          await this.bridgeFetch('/smartthings/command', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: this.state.stToken, device_id: this.state.stDevice, commands: commands })
          }, 12000);
          return '브릿지 중계';
        }
        throw e;
      }
    },

    /* ---- 명령 보내기 (경로 선택) ---- */
    async dispatch(action, value) {
      const route = this.state.route || 'auto';
      const stReady = this.stConfigured();
      let mode = route;
      if (route === 'auto') {
        if (this.usbAvailable()) mode = 'usb';
        else if (this.bridgeOk) mode = 'bridge';
        else if (stReady) mode = 'smartthings';
        else mode = 'preview';
      }
      if (mode === 'usb') {
        try {
          if (!this.usbOk) await this.usbCheck();
          if (this.usbOk) {
            const r = await this.usbSend(action, value);
            this.log('IR 송신 [USB-C 동글]: ' + action + (value !== undefined && value !== '' ? ' (' + value + ')' : '') + (r.commands && r.commands.length ? ' → ' + r.commands.join(' / ') : ''));
            return;
          }
          if (route === 'auto' && (this.bridgeOk || stReady)) {
            mode = this.bridgeOk ? 'bridge' : 'smartthings';
          } else {
            toast('USB-C IR 동글을 찾지 못했습니다. 동글을 꽂고 ⚙ 리모컨 설정에서 [동글 연결 확인]을 눌러 주세요.', 4000);
            this.log('USB-C 연결 실패: ' + action);
            return;
          }
        } catch (err) {
          const m = (err && err.message) || String(err);
          toast('USB-C 동글 전송 실패: ' + m, 4500);
          this.log('USB-C IR 오류: ' + m);
          return;
        }
      }
      if (mode === 'preview') {
        toast('미리보기 모드예요. ⚙ 리모컨 설정에서 PC 브릿지나 SmartThings를 연결해 주세요.', 3000);
        this.log('미리보기: ' + action + (value !== undefined && value !== '' ? ' (' + value + ')' : ''));
        return;
      }
      if (mode === 'bridge') {
        try {
          const r = await this.sendIr(action, value);
          this.log('IR 송신 [' + (r.port || this.state.irPort || '자동') + ']: ' + action + (value !== undefined && value !== '' ? ' (' + value + ')' : '') + (r.commands && r.commands.length ? ' → ' + r.commands.join(' / ') : ''));
        } catch (err) {
          const wasNetwork = /닿지 못|시간 초과|Mixed Content|Failed to fetch/i.test(err.message || '');
          if (wasNetwork) this.bridgeOk = false;
          if (wasNetwork && route === 'auto' && stReady) {
            try { const via = await this.stCommand(action, value); this.log('SmartThings(' + via + '): ' + action); this.updateRoutePill(); return; }
            catch (e2) { toast('리모컨 전송 실패: ' + e2.message, 4500); this.log('ST 오류: ' + e2.message); return; }
          }
          this.updateRoutePill();
          toast('리모컨 전송 실패: ' + err.message, 4500);
          this.log('IR 오류: ' + err.message);
        }
        return;
      }
      if (mode === 'smartthings') {
        if (!stReady) { toast('⚙ 리모컨 설정에서 SmartThings 토큰과 기기 ID를 입력해 주세요.', 3500); return; }
        try {
          const via = await this.stCommand(action, value);
          this.log('SmartThings(' + via + '): ' + action + (value !== undefined && value !== '' ? ' (' + value + ')' : ''));
        } catch (err) {
          const m = (err && err.isNetwork) ? 'SmartThings에 닿지 못했습니다 (인터넷 연결 또는 PC 브릿지 확인)' : err.message;
          toast('SmartThings 오류: ' + m, 4500);
          this.log('SmartThings 오류: ' + m);
        }
      }
    },

    /* ---- 설정 모달 ---- */
    fillSettingsInputs() {
      const s = this.state;
      const set = (id, v) => { const el = $(id); if (el) el.value = v; };
      set('rmBridgeUrl', s.bridgeUrl || defaultBridgeUrl());
      set('rmStToken', s.stToken || '');
      set('rmStDevice', s.stDevice || '');
      set('rmRouteSel', s.route || 'auto');
      set('rmIrProtocol', s.protocol || 'samsung_707_ok');
      const psel = $('rmIrPort');
      if (psel && s.irPort) {
        this.fillPortSelect([]);
        psel.value = s.irPort;
      }
    },
    openSettings() {
      this.fillSettingsInputs();
      const bs = $('rmBridgeState');
      if (bs) {
        if (this.bridgeOk) { bs.className = 'mo-state ok'; bs.textContent = '✅ 연결됨 · (' + (this.bridgeInfo && this.bridgeInfo.module ? this.bridgeInfo.module : 'NT-IRTX') + ')'; }
        else { bs.className = 'mo-state'; bs.textContent = '아직 확인하지 않았습니다. [연결 테스트]를 눌러 주세요.'; }
      }
      const ss = $('rmStState');
      if (ss) {
        if (this.stOk) { ss.className = 'mo-state ok'; ss.textContent = '✅ 연결됨: ' + this.stName; }
        else if (this.stConfigured()) { ss.className = 'mo-state'; ss.textContent = '토큰·기기 ID 입력됨 · [연결 확인]을 눌러 주세요'; }
        else { ss.className = 'mo-state'; ss.textContent = '연결 안 됨'; }
      }
      const its = $('rmIrTestState'); if (its) { its.className = 'mo-state'; its.textContent = ''; }
      this.editingFavIndex = -1;
      const panel = $('rmFavEditPanel'); if (panel) panel.classList.remove('open');
      this.renderFavEdit();
      this.renderUsbSection();
      $('rmSettingsModal').classList.add('open');
    },
    closeSettings() {
      $('rmSettingsModal').classList.remove('open');
    },
    saveSettings() {
      const v = (id) => { const el = $(id); return el ? el.value : ''; };
      const urlChanged = (v('rmBridgeUrl').trim().replace(/\/+$/, '') !== (this.state.bridgeUrl || defaultBridgeUrl()));
      this.state.bridgeUrl = v('rmBridgeUrl').trim().replace(/\/+$/, '') || defaultBridgeUrl();
      this.state.stToken = v('rmStToken').trim();
      this.state.stDevice = v('rmStDevice').trim();
      this.state.route = v('rmRouteSel') || 'auto';
      this.state.protocol = v('rmIrProtocol') || this.state.protocol;
      if (v('rmIrPort')) this.state.irPort = v('rmIrPort');
      this.save();
      this.closeSettings();
      this.updateRoutePill();
      toast('리모컨 설정이 저장되었습니다.', 2600);
      if (urlChanged) this.testBridge(true);
    },

    /* ---- 자주 보는 채널 편집 ---- */
    renderFavEdit() {
      const box = $('rmFavEdit');
      if (!box) return;
      box.innerHTML = '';
      this.state.favorites.forEach((f, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'fav-slot' + (i === this.editingFavIndex ? ' sel' : '');
        b.dataset.idx = String(i);
        b.textContent = f.ch + ' ' + (f.name || '');
        box.appendChild(b);
      });
    },
    selectFavSlot(idx) {
      if (isNaN(idx) || idx < 0 || idx >= this.state.favorites.length) return;
      this.editingFavIndex = idx;
      const f = this.state.favorites[idx];
      $('rmFavNum').value = f.ch || '';
      $('rmFavName').value = f.name || '';
      $('rmFavEditPanel').classList.add('open');
      this.renderFavEdit();
    },
    saveFavSlot() {
      if (this.editingFavIndex < 0) { toast('바꿀 채널 칸을 먼저 눌러 주세요.', 2200); return; }
      const ch = ($('rmFavNum').value || '').trim();
      if (!ch) { toast('채널 번호를 입력해 주세요.', 2200); return; }
      this.state.favorites[this.editingFavIndex] = { ch: ch, name: ($('rmFavName').value || '').trim() };
      this.save();
      this.renderFavEdit();
      this.renderFavorites();
      $('rmFavEditPanel').classList.remove('open');
      this.editingFavIndex = -1;
      toast('자주 보는 채널을 저장했어요.', 2200);
    },

    /* ---- 외부입력 모달 ---- */
    openInputModal() { $('rmInputModal').classList.add('open'); },
    closeInputModal() { $('rmInputModal').classList.remove('open'); },

    onShow() {
      this.renderScreen();
      this.updateRoutePill();
      if (this.usbAvailable() && !this.usbOk && (this.state.route || 'auto') !== 'preview' && (this.state.route || 'auto') !== 'bridge' && (this.state.route || 'auto') !== 'smartthings') {
        this.usbCheck();
      }
      if (!this.usbAvailable() && !this.bridgeTried) this.testBridge(true);
    }
  };
  window.Remote = Remote;
  window.Home = Home;

  /* ---------------- 설치(PWA) ---------------- */
  let deferredPrompt = null;
  function setupInstall() {
    const btn = $('installBtn');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (btn) btn.hidden = false;
    });
    if (btn) {
      btn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        try {
          deferredPrompt.prompt();
          await deferredPrompt.userChoice;
        } catch (e) {}
        deferredPrompt = null;
        btn.hidden = true;
      });
    }
    window.addEventListener('appinstalled', () => {
      if (btn) btn.hidden = true;
      deferredPrompt = null;
      toast('마음On 앱이 홈 화면에 설치되었습니다 🎉', 3200);
      Home.updateChips();
    });
  }

  /* ---------------- 시작 ---------------- */
  function boot() {
    // 탭
    $$('.tab').forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));
    $$('[data-goto]').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.goto)));

    // 시계
    updateClocks();
    setInterval(updateClocks, 1000);

    // 온라인 상태
    window.addEventListener('online', () => Home.updateChips());
    window.addEventListener('offline', () => Home.updateChips());

    setupInstall();
    Care.init();
    Remote.init();

    // 해시로 바로 열기
    let initial = (location.hash || '').replace('#', '');
    if (['home', 'care', 'airpass', 'remote'].indexOf(initial) < 0) initial = 'home';
    App.currentTab = 'home';
    switchTab(initial === 'home' ? 'home' : initial);
    Home.updateChips();

    // 서비스 워커 등록 (HTTPS 또는 localhost 에서만 동작)
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => { /* http LAN 주소 등에서는 등록되지 않음 */ });
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
