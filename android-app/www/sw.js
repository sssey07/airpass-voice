/* 마음On 시니어 테이블 PWA — Service Worker (앱 껍데기 오프라인 캐시) */
const CACHE_VERSION = 'maeum-on-pwa-v2.4.0';
const APP_SHELL = [
  './',
  './index.html',
  './airpass-logo.png',
  './modu-ai-logo.png',
  './manifest.webmanifest',
  './remote/index.html',
  './vital/index.html',
  './vital/maeum_on_config.json',
  './vital/webhook.txt',
  './vital/esrc_cmean_remote_hr_estimation_w10.csv',
  './grandma/index.html',
  './grandma/css/style.css',
  './grandma/js/memory_store.js',
  './grandma/js/chat_brain.js',
  './grandma/js/voice_engine.js',
  './grandma/js/gemini_live.js',
  './grandma/js/openai_live.js',
  './grandma/js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon-180.png',
  './icons/favicon-32.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => Promise.all(APP_SHELL.map((url) =>
        // HTTP 캐시를 건너뛰고 항상 새 파일로 캐시를 채운다
        fetch(new Request(url, { cache: 'reload' }))
          .then((res) => (res && res.ok ? cache.put(url, res) : null))
          .catch(() => null)
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // 같은 주소의 정적 파일만 캐시로 처리한다 (Gemini·OpenAI·SmartThings·PC 브릿지 등 외부/로컬 API 제외).
  if (url.origin !== self.location.origin) return;
  if (url.port === '8765') return;

  // 화면 이동(통합 UI · 리모컨 · 건강체크 · 할머니비서 페이지): 네트워크 우선, 실패 시 캐시된 같은 페이지
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // 정적 파일: 캐시 우선 + 뒤에서 갱신(stale-while-revalidate)
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
