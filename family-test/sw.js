/* 시니어테이블 가족 페이지 v5.5.19 — 서비스 워커 (같은 출처 정적 파일만 캐시, 네트워크 우선)
   family-test/ 하위 경로 전용입니다. 빌드 도구 없음. */
var CACHE_NAME = 'senior-family-test-v5519';
var PRECACHE = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/cloud-config.js',
  './vendor/firebase-app-compat.js',
  './vendor/firebase-firestore-compat.js',
  './manifest.webmanifest',
  './fonts/BlackHanSans.woff',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) { return cache.addAll(PRECACHE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  // Firebase / Firestore API(및 SDK CDN) 요청은 캐시하지 않고 network-only 로 그대로 통과 (실시간 연결 응답 보호)
  if (/(^|\.)(firestore\.googleapis\.com|googleapis\.com|gstatic\.com|firebaseio\.com|firebaseapp\.com|cloudfunctions\.net)$/.test(url.hostname)) return;
  if (url.origin !== self.location.origin) return; // 외부(할머니비서 화면 등)는 건드리지 않음
  event.respondWith(
    fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); }).catch(function () {});
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) { return hit || caches.match('./index.html'); });
    })
  );
});
