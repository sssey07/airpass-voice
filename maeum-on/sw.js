/* 마음On 안드로이드 PWA — Service Worker (앱 껍데기 오프라인 캐시) */
const CACHE_VERSION = 'maeum-on-pwa-v1.3.0';
const APP_SHELL = [
  './',
  './index.html',
  './app.css?v=2.3.0',
  './app.js?v=2.3.0',
  './airpass.js?v=2.3.0',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon-180.png',
  './icons/favicon-32.png',
  './assets/airpass-logo.png',
  './assets/modu-ai-logo.png'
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
  // 앱 껍데기(같은 주소의 정적 파일)만 캐시로 처리한다.
  // Gemini·OpenAI·SmartThings·PC 브릿지 등 외부/로컬 API 요청은 가로채지 않는다.
  if (url.origin !== self.location.origin) return;
  if (url.port === '8765') return; // 브릿지 서버 API(/health, /ir/…, /smartthings/…)는 항상 네트워크로

  const isNavigation = req.mode === 'navigate';
  if (isNavigation) {
    // 화면 이동은 네트워크 우선, 실패 시 캐시된 index.html
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html'))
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
