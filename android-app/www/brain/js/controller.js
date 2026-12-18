/* ============================================================
   controller.js — 마음On v2.9 📱 스마트폰 QR 개인 패 컨트롤러
   - QR 링크: brain/controller.html?room=XXXX&role=controller
   - 또는 방 코드 4자리 직접 입력으로 접속
   - 내 손패만 크게 표시(진짜 화투패 48장 SVG) · 내 차례 진동/소리 알림 ·
     패 터치 시 호스트 테이블로 즉시 전송 · 고/스톱·흔들기 · 대화(인사 6종·음성)
   ============================================================ */
(function () {
  'use strict';
  var ART = window.HWATU_ART;
  var NET = window.GOSTOP_NET;
  var CHAT = window.GOSTOP_CHAT;
  var VOICE = window.GOSTOP_VOICE;
  var SEAT_NAMES = ['1번 어르신', '2번 어르신', '3번 어르신', '4번 어르신'];
  var qs = new URLSearchParams(location.search);
  var ROOM = NET.normalizeRoom(qs.get('room') || '');
  var stage = document.getElementById('ctrlStage');
  var chatWrap = document.getElementById('ctrlChat');

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function nm(i) { return SEAT_NAMES[i] || ((i + 1) + '번'); }
  function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  var S = {
    screen: 'enter',          /* enter | connecting | main | rejected */
    room: ROOM,
    entry: '',
    client: null, chat: null,
    welcome: null, state: null,
    connState: 'connecting', connTransport: 'none', rejectReason: '',
    chatOpen: false, unread: 0,
    tts: CHAT.talkEnabled(),
    busyUntil: 0
  };

  /* ---------------- 화면: 방 코드 입력 ---------------- */
  function renderEnter() {
    var code = S.entry || '';
    var shown = '';
    for (var i = 0; i < 4; i++) shown += '<span class="ctrl-code-digit' + (i < code.length ? ' on' : '') + '">' + (i < code.length ? code[i] : '•') + '</span>';
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    var pad = keys.map(function (k) { return '<button type="button" class="ctrl-key" data-cact="key" data-k="' + k + '">' + k + '</button>'; }).join('');
    pad += '<button type="button" class="ctrl-key fn" data-cact="key" data-k="del">⌫</button>';
    pad += '<button type="button" class="ctrl-key" data-cact="key" data-k="0">0</button>';
    pad += '<button type="button" class="ctrl-key fn go" data-cact="enter">▶</button>';
    stage.innerHTML =
      '<div class="ctrl-enter">' +
        '<div class="ctrl-brand"><span class="ctrl-brand-logo">🎴</span> 마음On <b>패 컨트롤러</b></div>' +
        '<div class="ctrl-enter-desc">테이블 화면에 나온 <b>4자리 방 코드</b>를<br>입력해 주세요</div>' +
        '<div class="ctrl-code-display" aria-label="방 코드">' + shown + '</div>' +
        '<div class="ctrl-keypad">' + pad + '</div>' +
        '<div class="ctrl-enter-tip">📷 QR을 찍었다면 이 화면이 자동으로 열립니다</div>' +
      '</div>';
  }

  /* ---------------- 화면: 연결 중 ---------------- */
  function connChip(st, tr) {
    if (st === 'connected' && tr === 'local') return { cls: 'local', emoji: '🟢', text: '같은 기기 연결' };
    return { cls: st, emoji: NET.statusEmoji(st), text: NET.statusText(st) };
  }
  function renderConnecting() {
    var ci = connChip(S.connState, S.connTransport);
    var old = stage.querySelector('.ctrl-conn-line');
    if (old && S.screen === 'connecting') {
      old.className = 'ctrl-conn-line st-' + ci.cls;
      old.innerHTML = ci.emoji + ' ' + esc(ci.text);
      return;
    }
    stage.innerHTML =
      '<div class="ctrl-connecting">' +
        '<div class="ctrl-conn-emoji">📡</div>' +
        '<div class="ctrl-conn-title">방 <b>' + esc(S.room) + '</b> 에 연결하는 중…</div>' +
        '<div class="ctrl-conn-line st-' + ci.cls + '">' + ci.emoji + ' ' + esc(ci.text) + '</div>' +
        '<div class="ctrl-conn-tip">테이블 화면 가까이에서 잠시만 기다려 주세요.<br>연결되면 내 패가 자동으로 나타납니다.</div>' +
        '<button type="button" class="ctrl-big-btn ghost" data-cact="cancel">← 취소</button>' +
      '</div>';
  }

  function renderRejected() {
    stage.innerHTML =
      '<div class="ctrl-connecting">' +
        '<div class="ctrl-conn-emoji">😥</div>' +
        '<div class="ctrl-conn-title">방이 가득 찼어요</div>' +
        '<div class="ctrl-conn-tip">방 <b>' + esc(S.room) + '</b>의 좌석이 모두 찼습니다.<br>테이블 화면의 방 코드를 다시 확인해 주세요.</div>' +
        '<button type="button" class="ctrl-big-btn" data-cact="cancel">← 방 코드 다시 입력</button>' +
      '</div>';
  }

  /* ---------------- 화면: 내 패 컨트롤러 (메인) ---------------- */
  function renderMain() {
    var w = S.welcome || {};
    var s = S.state;
    var mySeat = (s && s.mySeat != null) ? s.mySeat : (w.seat != null ? w.seat : 0);
    var count = w.count || (s && s.count) || 2;
    var ci = connChip(S.connState, S.connTransport);
    var started = !!(s && s.started);
    var myTurn = started && s && !s.ended && s.phase === 'play' && s.turnSeat === mySeat;
    var myDecide = started && s && !s.ended && s.phase === 'decide' && s.decideSeat === mySeat;
    var ended = started && s && s.ended;

    /* 상태 히어로 */
    var heroCls = 'ctrl-hero', heroHtml = '';
    if (!started) {
      heroHtml = '<div class="ctrl-hero-emoji">⏳</div>' +
        '<div class="ctrl-hero-title">테이블에서 게임을 시작하면<br><span>내 패가 여기에 나옵니다</span></div>' +
        '<div class="ctrl-hero-sub">🪑 내 자리: <b>' + nm(mySeat) + '</b>' + (mySeat >= 0 ? ' (1번 어르신 자리에 앉으면 먼저 시작합니다)' : '') + '</div>';
    } else if (ended) {
      heroCls += ' ended';
      var st = s.settlement || {};
      var title = st.draw ? '😮 나가리 (무승부)' : ('🏆 ' + esc(st.winnerName || '') + ' 승리!' + (st.finalScore ? ' (' + st.finalScore + '점)' : ''));
      heroHtml = '<div class="ctrl-hero-emoji">' + (st.winner === mySeat ? '🎉' : '🏁') + '</div>' +
        '<div class="ctrl-hero-title">' + title + '</div>' +
        '<div class="ctrl-hero-notes">' + (st.notes || []).map(function (n) { return '<span class="ctrl-note">' + esc(n) + '</span>'; }).join('') + '</div>' +
        '<div class="ctrl-hero-sub">테이블에서 <b>한 판 더</b>를 누르면 자동으로 이어집니다</div>';
    } else if (myDecide) {
      heroCls += ' decide';
      heroHtml = '<div class="ctrl-hero-emoji">🔥</div><div class="ctrl-hero-title">' + s.scores[mySeat] + '점! 고 또는 스톱을<br><span>골라 주세요</span></div>';
    } else if (s.phase === 'decide') {
      heroCls += ' wait';
      heroHtml = '<div class="ctrl-hero-emoji">🔥</div><div class="ctrl-hero-title">' + nm(s.decideSeat) + ' ' + s.scores[s.decideSeat] + '점 —<br><span>고/스톱 선택 중…</span></div>';
    } else if (myTurn) {
      heroCls += ' myturn';
      heroHtml = '<div class="ctrl-hero-emoji">🟢</div><div class="ctrl-hero-title">내 차례! 패를 눌러<br><span>내 주세요</span></div>';
    } else {
      heroCls += ' wait';
      heroHtml = '<div class="ctrl-hero-emoji">⏳</div><div class="ctrl-hero-title">' + (s.turnSeat >= 0 ? nm(s.turnSeat) : '') + ' 차례예요<br><span>잠시 기다려 주세요</span></div>';
    }

    var html = '<div class="ctrl-app' + (myTurn ? ' is-myturn' : '') + (myDecide ? ' is-decide' : '') + (ended ? ' is-ended' : '') + '">';
    html += '<header class="ctrl-head">' +
      '<span class="ctrl-brand-small">🎴 내 패 컨트롤러</span>' +
      '<span class="ctrl-conn st-' + ci.cls + '">' + ci.emoji + ' ' + esc(ci.text) + '</span>' +
      '</header>';
    html += '<div class="ctrl-sub">' +
      '<span class="ctrl-seat-badge" style="--sc:' + ['#0d9488', '#b45309', '#7c3aed', '#0369a1'][mySeat] + '">🪑 내 자리 <b>' + nm(mySeat) + '</b></span>' +
      '<span class="ctrl-room">방 ' + esc(S.room) + '</span>' +
      '<button type="button" class="ctrl-tts-btn" data-cact="tts">' + (S.tts ? '🔊 음성 안내' : '🔇 음성 안내') + '</button>' +
      '</div>';

    html += '<section class="' + heroCls + '">' + heroHtml + '</section>';

    /* 좌석 바꾸기 (아직 시작 전) */
    if (!started) {
      var sb = '<div class="ctrl-seatchange"><span class="ctrl-seatchange-label">자리 바꾸기</span>';
      for (var i = 0; i < count; i++) {
        sb += '<button type="button" class="ctrl-seat-btn' + (i === mySeat ? ' on' : '') + '" data-cact="seat" data-seat="' + i + '">' + nm(i) + '</button>';
      }
      sb += '</div>';
      html += sb;
    }

    if (started && s && !ended) {
      var c = s.counts[mySeat] || { gwang: 0, yeol: 0, ddi: 0, pi: 0 };
      html += '<div class="ctrl-stats">' +
        '<div class="ctrl-stat big">내 점수 <b>' + s.scores[mySeat] + '점</b>' + (s.goCount[mySeat] ? ' <small>고 ' + s.goCount[mySeat] + '</small>' : '') + '</div>' +
        '<div class="ctrl-stat">광 ' + c.gwang + ' · 열끗 ' + c.yeol + ' · 띠 ' + c.ddi + ' · 피 ' + c.pi + '장</div>' +
        '<div class="ctrl-stat">🂠 상대 덱 ' + s.deckCount + '장' + (s.shakeTotal ? ' · ✖ 배수 ' + Math.pow(2, s.shakeTotal) : '') + '</div>' +
        '</div>';
    }
    if (started && s && s.lastResult && s.lastResult.msg && !ended) {
      html += '<div class="ctrl-msg">' + s.lastResult.msg + '</div>';
    }

    /* 손패 */
    if (started && s && !ended) {
      var hand = s.myHand || [];
      var shake = (myTurn && s.myShakeable && s.myShakeable.length) ? s.myShakeable : [];
      html += '<main class="ctrl-hand-zone' + (myTurn ? ' active' : '') + '">';
      html += '<div class="ctrl-hand-label"><span>🙋 내 손패 <b>' + hand.length + '장</b></span>' +
        '<span class="ctrl-hand-hint">' + (myTurn ? '패를 누르면 테이블로 바로 전달!' : '내 차례에만 낼 수 있어요') + '</span></div>';
      if (shake.length) {
        html += '<div class="ctrl-shake-row">' + shake.map(function (m) {
          return '<button type="button" class="ctrl-shake-btn" data-cact="shake" data-month="' + m + '">🫨 ' + m + '월 흔들기 (×2)</button>';
        }).join('') + '</div>';
      }
      html += '<div class="ctrl-hand">';
      if (!hand.length) html += '<div class="ctrl-hand-empty">손에 든 패가 없어요</div>';
      else hand.forEach(function (id, k) {
        html += '<button type="button" class="ctrl-card' + (myTurn ? ' playable' : ' waiting') + '" data-cact="card" data-idx="' + k + '" data-card="' + esc(id) + '"' + (myTurn ? '' : ' disabled') + '>' +
          '<span class="ctrl-card-svg">' + ART.svg(id) + '</span></button>';
      });
      html += '</div></main>';
    }

    /* 하단 버튼 */
    html += '<footer class="ctrl-foot">' +
      '<button type="button" class="ctrl-foot-btn chat' + (S.chatOpen ? ' on' : '') + '" data-cact="chat">💬 대화' + (S.unread ? ' <span class="ctrl-unread">' + S.unread + '</span>' : '') + '</button>' +
      '<button type="button" class="ctrl-foot-btn voice' + (VOICE && VOICE.isEnabled() ? ' on' : '') + '" data-cact="voice">' + (VOICE && VOICE.isEnabled() ? '🔴 음성 끄기' : '🎤 음성 대화') + '</button>' +
      '<button type="button" class="ctrl-foot-btn leave" data-cact="leave">↩ 나가기</button>' +
      '</footer>';

    /* 고/스톱 모달 */
    if (myDecide) {
      html += '<div class="ctrl-modal"><div class="ctrl-modal-card">' +
        '<div class="ctrl-modal-title">🎉 내 차례! ' + s.scores[mySeat] + '점</div>' +
        '<div class="ctrl-modal-sub">스톱하면 이 점수로 이깁니다.<br>고를 부르면 한 판 더 이어집니다.</div>' +
        '<div class="ctrl-modal-btns">' +
          '<button type="button" class="ctrl-mbtn stop" data-cact="stop"><span>🛑 스톱</span><small>이기기</small></button>' +
          '<button type="button" class="ctrl-mbtn go" data-cact="go"><span>🔥 고</span><small>계속하기</small></button>' +
        '</div></div></div>';
    }

    html += '</div>';
    stage.innerHTML = html;
  }

  function render() {
    if (S.screen === 'enter') renderEnter();
    else if (S.screen === 'connecting') renderConnecting();
    else if (S.screen === 'rejected') renderRejected();
    else renderMain();
  }

  /* ---------------- 상태 반영 ---------------- */
  function applyState(s) {
    if (!s || typeof s !== 'object') return;
    var prev = S.state;
    S.state = s;
    if (s.mySeat != null && S.welcome) S.welcome.seat = s.mySeat;
    var myTurnNow = s.started && !s.ended && s.phase === 'play' && s.turnSeat === s.mySeat;
    var wasMyTurn = prev ? (prev.started && !prev.ended && prev.phase === 'play' && prev.turnSeat === prev.mySeat) : false;
    if (myTurnNow && !wasMyTurn) {
      vibrate([260, 120, 260]);
      CHAT.ding();
      CHAT.speak('내 차례입니다. 패를 눌러 내 주세요.');
      document.body.classList.add('flash-turn');
      setTimeout(function () { document.body.classList.remove('flash-turn'); }, 1500);
    }
    var myDecideNow = s.started && !s.ended && s.phase === 'decide' && s.decideSeat === s.mySeat;
    var wasDecide = prev && prev.phase === 'decide' && prev.decideSeat === prev.mySeat;
    if (myDecideNow && !wasDecide) {
      vibrate([300, 100, 300]);
      CHAT.ding();
      CHAT.speak('고 또는 스톱을 골라 주세요.');
    }
    var endedNow = s.started && s.ended;
    var wasEnded = prev && prev.ended;
    if (endedNow && !wasEnded) {
      vibrate([200, 100, 200, 100, 400]);
      CHAT.ding();
    }
    render();
  }

  function updateConnChip() {
    var el = stage.querySelector('.ctrl-conn');
    if (!el) return;
    var ci = connChip(S.connState, S.connTransport);
    el.className = 'ctrl-conn st-' + ci.cls;
    el.textContent = ci.emoji + ' ' + ci.text;
  }

  /* ---------------- 채팅 · 음성 ---------------- */
  function updateVoiceUi(info) {
    info = info || { text: '', enabled: false };
    var local = S.connTransport === 'local';
    var text = local ? '같은 기기 연습 모드에서는 음성 통화를 쓸 수 없어요 (실제 휴대폰으로 접속하면 사용 가능)' : (info.text || '');
    var on = local ? false : !!info.enabled;
    if (S.chat) S.chat.setVoice(text, on, local);
    var b = stage.querySelector('[data-cact="voice"]');
    if (b) {
      b.classList.toggle('on', on);
      b.textContent = on ? '🔴 음성 끄기' : '🎤 음성 대화';
      b.disabled = local;
    }
  }

  function toggleVoice() {
    if (!S.client) return;
    if (S.connTransport === 'local') {
      updateVoiceUi({ text: '같은 기기 연습 모드에서는 음성 통화를 쓸 수 없어요 — 실제 휴대폰으로 접속하면 사용할 수 있습니다', enabled: false });
      return;
    }
    if (VOICE.isEnabled()) {
      VOICE.disable();
      S.client.send({ t: 'voice', on: false });
      updateVoiceUi(VOICE.info());
      return;
    }
    VOICE.enable().then(function (r) {
      if (r.ok) { S.client.send({ t: 'voice', on: true }); updateVoiceUi(VOICE.info()); }
      else updateVoiceUi({ text: r.text || '마이크를 켤 수 없어요', enabled: false });
    });
  }

  function setupChat() {
    if (S.chat) { S.chat.destroy(); S.chat = null; }
    chatWrap.innerHTML = '';
    S.chat = CHAT.mount(chatWrap, {
      title: '💬 대화', collapsed: false,
      onSend: function (text, kind) {
        if (S.client) S.client.send({ t: 'chat', text: text, kind: kind || 'text' });
      },
      onVoiceClick: toggleVoice
    });
    chatWrap.classList.toggle('hidden', !S.chatOpen);
  }

  function setChatOpen(open) {
    S.chatOpen = !!open;
    if (S.chatOpen) { S.unread = 0; if (S.chat) S.chat.setCollapsed(false); }
    chatWrap.classList.toggle('hidden', !S.chatOpen);
    if (S.screen === 'main') render();
  }

  /* ---------------- 연결 ---------------- */
  function resetClient() {
    if (S.client) { try { S.client.close(); } catch (e) {} }
    S.client = null;
    try { VOICE.reset(); } catch (e) {}
  }

  function connectTo(room) {
    room = NET.normalizeRoom(room);
    if (room.length !== 4) return;
    resetClient();
    S.room = room; S.screen = 'connecting'; S.welcome = null; S.state = null;
    S.connState = 'connecting'; S.connTransport = 'none';
    S.unread = 0;
    render();
    var rid = null;
    try { rid = sessionStorage.getItem('gc_ctrl_rid_' + room) || null; } catch (e) {}
    if (!rid) { rid = NET.genRid(); try { sessionStorage.setItem('gc_ctrl_rid_' + room, rid); } catch (e) {} }
    try { history.replaceState(null, '', '?room=' + encodeURIComponent(room) + '&role=controller'); } catch (e) {}

    var client = NET.join({
      room: room, role: 'controller', rid: rid,
      onOpen: function (w, info) {
        /* 전송(PeerJS) 연결이 열리면 __welcome 이 온다. 좌석 정보가 담긴 게임 welcome 은 onMessage 로 온다. */
        if (S.client !== client) return;
        if (S.screen === 'connecting') renderConnecting();
      },
      onMessage: function (d) {
        if (S.client !== client) return;
        if (d.t === 'welcome') {
          var firstWelcome = !S.welcome;
          S.welcome = d;
          S.screen = 'main';
          S.connState = 'connected';
          if (d.state) S.state = d.state; else if (!d.started) S.state = null;
          updateVoiceUi(VOICE ? VOICE.info() : { text: '', enabled: false });
          render();
          if (firstWelcome) {
            vibrate([60, 60, 120]);
            CHAT.speak('방 ' + room + '에 연결되었습니다. ' + nm(d.seat) + ' 자리입니다.');
          }
          return;
        }
        if (d.t === 'state') { applyState(d); return; }
        if (d.t === 'chat') {
          if (!S.chatOpen) S.unread++;
          if (S.chat) S.chat.receive({ who: d.who || (d.seat >= 0 ? nm(d.seat) : '테이블'), text: d.text, kind: d.kind });
          if (S.screen === 'main') {
            var cb = stage.querySelector('[data-cact="chat"]');
            if (cb) cb.innerHTML = '💬 대화' + (S.unread ? ' <span class="ctrl-unread">' + S.unread + '</span>' : '');
          }
          return;
        }
        if (d.t === 'roster') { if (VOICE) VOICE.setRoster(d.list); return; }
        if (d.t === 'rejected') { S.rejectReason = d.reason || 'full'; S.screen = 'rejected'; render(); return; }
      },
      onStatus: function (st) {
        if (S.client !== client) return;
        S.connState = st.state; S.connTransport = st.transport || 'none';
        if (st.state === 'rejected') { S.screen = 'rejected'; render(); return; }
        if (S.screen === 'connecting') renderConnecting();
        else if (S.screen === 'main') updateConnChip();
      }
    });
    S.client = client;
    setupChat();
    if (VOICE) VOICE.init({ peer: client.peer, myPeerId: client.peerId, onStatus: updateVoiceUi });
  }

  /* ---------------- 클릭 처리 ---------------- */
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest ? ev.target.closest('[data-cact]') : null;
    if (!el) return;
    var act = el.getAttribute('data-cact');

    if (act === 'key') {
      var k = el.getAttribute('data-k');
      if (k === 'del') S.entry = (S.entry || '').slice(0, -1);
      else if ((S.entry || '').length < 4) S.entry = (S.entry || '') + k;
      render();
      if (S.entry && S.entry.length === 4) {
        CHAT.ding();
        vibrate(40);
        connectTo(S.entry);
      }
      return;
    }
    if (act === 'enter') { if ((S.entry || '').length === 4) { CHAT.ding(); connectTo(S.entry); } return; }
    if (act === 'cancel') { resetClient(); S.screen = 'enter'; S.entry = ''; S.state = null; S.welcome = null; render(); return; }

    if (act === 'tts') {
      S.tts = !S.tts;
      try { localStorage.setItem('maeum_gc_tts', S.tts ? '1' : '0'); } catch (e) {}
      render();
      return;
    }
    if (act === 'chat') { setChatOpen(!S.chatOpen); return; }
    if (act === 'voice') { toggleVoice(); return; }
    if (act === 'leave') {
      resetClient();
      if (S.chat) { S.chat.destroy(); S.chat = null; }
      chatWrap.classList.add('hidden');
      S.screen = 'enter'; S.entry = ''; S.state = null; S.welcome = null; S.chatOpen = false;
      try { history.replaceState(null, '', '?role=controller'); } catch (e) {}
      render();
      return;
    }

    if (S.screen !== 'main' || !S.client || !S.state) return;
    var s = S.state, mySeat = s.mySeat;
    if (act === 'seat') {
      S.client.send({ t: 'seat', seat: Number(el.getAttribute('data-seat')) });
      vibrate(30);
      return;
    }
    if (Date.now() < S.busyUntil) return;
    if (act === 'card') {
      if (!(s.started && !s.ended && s.phase === 'play' && s.turnSeat === mySeat)) return;
      S.busyUntil = Date.now() + 450;
      vibrate(50);
      CHAT.ding();
      S.client.send({ t: 'play', idx: Number(el.getAttribute('data-idx')) });
      return;
    }
    if (act === 'shake') {
      S.busyUntil = Date.now() + 450;
      S.client.send({ t: 'shake', month: Number(el.getAttribute('data-month')) });
      return;
    }
    if (act === 'go') {
      if (!(s.phase === 'decide' && s.decideSeat === mySeat)) return;
      S.busyUntil = Date.now() + 600;
      CHAT.ding();
      S.client.send({ t: 'go' });
      return;
    }
    if (act === 'stop') {
      if (!(s.phase === 'decide' && s.decideSeat === mySeat)) return;
      S.busyUntil = Date.now() + 600;
      CHAT.ding();
      S.client.send({ t: 'stop' });
      return;
    }
  });

  /* ---------------- 시작 ---------------- */
  if (ROOM.length === 4) {
    connectTo(ROOM);
  } else {
    S.screen = 'enter';
    render();
  }

  window.addEventListener('pagehide', function () { if (S.client) { try { S.client.send({ t: '__bye' }); } catch (e) {} } });
})();
