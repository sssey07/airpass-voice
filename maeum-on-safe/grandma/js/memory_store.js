/* ============================================================
   memory_store.js — 이전 대화 기억 저장 (localStorage)
   - 같은 PC/브라우저에서 다시 열어도 최근 대화 내용을 기억해 이어간다.
   ============================================================ */
(function (global) {
  'use strict';

  const KEY = 'airpass_senior_memory_v1';
  const MAX_TURNS = 24;

  function load() {
    try {
      const raw = global.localStorage.getItem(KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function save(arr) {
    try {
      global.localStorage.setItem(KEY, JSON.stringify(arr.slice(-MAX_TURNS)));
    } catch (e) {}
  }

  function cleanText(t, limit) {
    const s = String(t || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    return s.length > limit ? s.slice(0, limit) + '…' : s;
  }

  function addTurn(userText, botText) {
    const u = cleanText(userText, 160);
    const b = cleanText(botText, 220);
    if (!u && !b) return;
    const arr = load();
    const last = arr[arr.length - 1];
    if (last && last.u === u && last.b === b) return;
    const now = new Date();
    const stamp = (now.getMonth() + 1) + '/' + now.getDate() + ' ' +
      String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    arr.push({ t: stamp, u: u, b: b });
    save(arr);
  }

  function buildPrompt() {
    const arr = load();
    if (!arr.length) return '';
    const recent = arr.slice(-12).map(function (item) {
      const parts = [];
      if (item.u) parts.push('어르신: ' + item.u);
      if (item.b) parts.push('비서: ' + item.b);
      return '[' + (item.t || '') + '] ' + parts.join(' / ');
    });
    return '이전 대화 기록입니다. 이미 나온 정보(사는 곳, 이름, 가족, 관심사 등)는 다시 묻지 말고 자연스럽게 이어서 대화하세요:\n' + recent.join('\n');
  }

  function clear() {
    try { global.localStorage.removeItem(KEY); } catch (e) {}
  }

  function count() {
    return load().length;
  }

  global.MemoryStore = {
    addTurn: addTurn,
    buildPrompt: buildPrompt,
    list: load,
    clear: clear,
    count: count
  };
})(window);
