/* 마음On 시니어 테이블 PWA — Service Worker (앱 껍데기 오프라인 캐시) */
const CACHE_VERSION = 'maeum-on-pwa-v4.3.1-v431';
const APP_SHELL = [
  './audio-bridge.js',
  './media-devices.js',
  './maeum-edition.js',
  './maeum-points.js',
  './brain/index.html',
  './brain/css/brain.css',
  './brain/js/data.js',
  './brain/js/core.js',
  './brain/css/camera-guides.css',
  './brain/css/v41.css',
  './brain/css/v43.css',
  './brain/css/v431.css',
  './brain/js/camera-guides.js',
  './brain/js/camera-cards.js',
  './brain/js/camera-pose.js',
  './brain/js/tts-queue.js',
  './brain/js/cam-admin.js',
  './brain/js/display-guide.js',
  './brain/mirror.html',
  './brain/js/mirror.js',
  './brain/js/vendor/mediapipe/vision_bundle.mjs',
  './brain/js/vendor/mediapipe/pose_landmarker_lite.task',
  './brain/js/vendor/mediapipe/wasm/vision_wasm_internal.js',
  './brain/js/vendor/mediapipe/wasm/vision_wasm_internal.wasm',
  './brain/js/vendor/mediapipe/wasm/vision_wasm_nosimd_internal.js',
  './brain/js/vendor/mediapipe/wasm/vision_wasm_nosimd_internal.wasm',
  './brain/js/airpass-products.js',
  './brain/js/emoviti-products.js',
  './brain/js/engines-quiz.js',
  './brain/js/engines-arcade.js',
  './brain/js/engines-arcade2.js',
  './brain/js/games.js',
  './brain/js/app.js',
  './brain/js/hwatu-art.js',
  './brain/js/shop.js',
  './brain/js/special-gostop.js',
  './brain/js/special-gostop-online.js',
  './brain/js/gostop-net.js',
  './brain/js/gostop-chat.js',
  './brain/js/vendor/peerjs.min.js',
  './brain/js/vendor/qrcode.min.js',
  './brain/css/gostop-chat.css',
  './brain/css/online.css',
  './brain/controller.html',
  './brain/css/controller.css',
  './brain/js/controller.js',
  './brain/js/special-seotda.js',
  './brain/js/special-slot.js',
  './brain/assets/thumbs/b01_1.jpg',
  './brain/assets/thumbs/b01_2.jpg',
  './brain/assets/thumbs/b02_1.jpg',
  './brain/assets/thumbs/b02_2.jpg',
  './brain/assets/thumbs/b03_1.jpg',
  './brain/assets/thumbs/b03_2.jpg',
  './brain/assets/thumbs/b04_1.jpg',
  './brain/assets/thumbs/b04_2.jpg',
  './brain/assets/thumbs/b05_1.jpg',
  './brain/assets/thumbs/b05_2.jpg',
  './brain/assets/thumbs/b06_1.jpg',
  './brain/assets/thumbs/b06_2.jpg',
  './brain/assets/thumbs/b07_1.jpg',
  './brain/assets/thumbs/b07_2.jpg',
  './brain/assets/thumbs/b08_1.jpg',
  './brain/assets/thumbs/b08_2.jpg',
  './brain/assets/thumbs/b09_1.jpg',
  './brain/assets/thumbs/b09_2.jpg',
  './brain/assets/thumbs/b10_1.jpg',
  './brain/assets/thumbs/b10_2.jpg',
  './brain/assets/thumbs/b11_1.jpg',
  './brain/assets/thumbs/b11_2.jpg',
  './brain/assets/thumbs/b12_1.jpg',
  './brain/assets/thumbs/b12_2.jpg',
  './brain/assets/thumbs/b13_1.jpg',
  './brain/assets/thumbs/b13_2.jpg',
  './brain/assets/thumbs/b14_1.jpg',
  './brain/assets/thumbs/b14_2.jpg',
  './brain/assets/thumbs/b15_1.jpg',
  './brain/assets/thumbs/b15_2.jpg',
  './brain/assets/thumbs/b16_1.jpg',
  './brain/assets/thumbs/b16_2.jpg',
  './brain/assets/thumbs/b17_1.jpg',
  './brain/assets/thumbs/b17_2.jpg',
  './brain/assets/thumbs/b18_1.jpg',
  './brain/assets/thumbs/b18_2.jpg',
  './brain/assets/thumbs/h01_1.jpg',
  './brain/assets/thumbs/h01_2.jpg',
  './brain/assets/thumbs/h02_1.jpg',
  './brain/assets/thumbs/h02_2.jpg',
  './brain/assets/thumbs/h03_1.jpg',
  './brain/assets/thumbs/h03_2.jpg',
  './brain/assets/thumbs/h04_1.jpg',
  './brain/assets/thumbs/h04_2.jpg',
  './brain/assets/thumbs/h05_1.jpg',
  './brain/assets/thumbs/h05_2.jpg',
  './brain/assets/thumbs/h06_1.jpg',
  './brain/assets/thumbs/h06_2.jpg',
  './brain/assets/thumbs/h07_1.jpg',
  './brain/assets/thumbs/h07_2.jpg',
  './brain/assets/thumbs/h08_1.jpg',
  './brain/assets/thumbs/h08_2.jpg',
  './brain/assets/thumbs/h09_1.jpg',
  './brain/assets/thumbs/h09_2.jpg',
  './brain/assets/thumbs/h10_1.jpg',
  './brain/assets/thumbs/h10_2.jpg',
  './brain/assets/thumbs/m01_1.jpg',
  './brain/assets/thumbs/m01_2.jpg',
  './brain/assets/thumbs/m02_1.jpg',
  './brain/assets/thumbs/m02_2.jpg',
  './brain/assets/thumbs/m03_1.jpg',
  './brain/assets/thumbs/m03_2.jpg',
  './brain/assets/thumbs/m04_1.jpg',
  './brain/assets/thumbs/m04_2.jpg',
  './brain/assets/thumbs/m05_1.jpg',
  './brain/assets/thumbs/m05_2.jpg',
  './brain/assets/thumbs/m06_1.jpg',
  './brain/assets/thumbs/m06_2.jpg',
  './brain/assets/thumbs/m08_1.jpg',
  './brain/assets/thumbs/m08_2.jpg',
  './brain/assets/thumbs/m09_1.jpg',
  './brain/assets/thumbs/m09_2.jpg',
  './brain/assets/thumbs/m10_1.jpg',
  './brain/assets/thumbs/m10_2.jpg',
  './brain/assets/thumbs/m11_1.jpg',
  './brain/assets/thumbs/m11_2.jpg',
  './brain/assets/thumbs/m12_1.jpg',
  './brain/assets/thumbs/m12_2.jpg',
  './brain/assets/thumbs/m13_1.jpg',
  './brain/assets/thumbs/p01_1.jpg',
  './brain/assets/thumbs/p01_2.jpg',
  './brain/assets/thumbs/p02_1.jpg',
  './brain/assets/thumbs/p02_2.jpg',
  './brain/assets/thumbs/p03_1.jpg',
  './brain/assets/thumbs/p03_2.jpg',
  './brain/assets/thumbs/p04_1.jpg',
  './brain/assets/thumbs/p04_2.jpg',
  './brain/assets/thumbs/p05_1.jpg',
  './brain/assets/thumbs/p05_2.jpg',
  './brain/assets/thumbs/p06_1.jpg',
  './brain/assets/thumbs/p06_2.jpg',
  './brain/assets/thumbs/p07_1.jpg',
  './brain/assets/thumbs/p07_2.jpg',
  './brain/assets/thumbs/p08_1.jpg',
  './brain/assets/thumbs/p08_2.jpg',
  './brain/assets/thumbs/p09_1.jpg',
  './brain/assets/thumbs/p09_2.jpg',
  './brain/assets/thumbs/p10_1.jpg',
  './brain/assets/thumbs/p10_2.jpg',
  './brain/assets/thumbs/p11_1.jpg',
  './brain/assets/thumbs/p11_2.jpg',
  './brain/assets/thumbs/p12_1.jpg',
  './brain/assets/thumbs/p12_2.jpg',
  './brain/assets/thumbs/p13_1.jpg',
  './brain/assets/thumbs/p13_2.jpg',
  './brain/assets/thumbs/p14_1.jpg',
  './brain/assets/thumbs/p14_2.jpg',
  './brain/assets/thumbs/p15_1.jpg',
  './brain/assets/thumbs/p15_2.jpg',
  './brain/assets/thumbs/p16_1.jpg',
  './brain/assets/thumbs/p16_2.jpg',
  './brain/assets/thumbs/p17_1.jpg',
  './brain/assets/thumbs/p17_2.jpg',
  './brain/assets/thumbs/p18_1.jpg',
  './brain/assets/thumbs/p18_2.jpg',
  './brain/assets/thumbs/p19_1.jpg',
  './brain/assets/thumbs/p19_2.jpg',
  './brain/assets/thumbs/p20_1.jpg',
  './brain/assets/thumbs/p20_2.jpg',
  './brain/assets/thumbs/p21_1.jpg',
  './brain/assets/thumbs/p21_2.jpg',
  './brain/assets/thumbs/p22_1.jpg',
  './brain/assets/thumbs/p22_2.jpg',
  './brain/assets/thumbs/p23_1.jpg',
  './brain/assets/thumbs/p23_2.jpg',
  './brain/assets/thumbs/p24_1.jpg',
  './brain/assets/thumbs/p24_2.jpg',
  './brain/assets/thumbs/p25_1.jpg',
  './brain/assets/thumbs/p25_2.jpg',
  './brain/assets/thumbs/p26_1.jpg',
  './brain/assets/thumbs/p26_2.jpg',
  './brain/assets/thumbs/p27_1.jpg',
  './brain/assets/thumbs/p27_2.jpg',
  './brain/assets/thumbs/p28_1.jpg',
  './brain/assets/thumbs/p28_2.jpg',
  './brain/assets/thumbs/p29_1.jpg',
  './brain/assets/thumbs/p29_2.jpg',
  './brain/assets/thumbs/p30_1.jpg',
  './brain/assets/thumbs/p30_2.jpg',
  './brain/assets/thumbs/p31_1.jpg',
  './brain/assets/thumbs/p31_2.jpg',
  './brain/assets/thumbs/p32_1.jpg',
  './brain/assets/thumbs/p32_2.jpg',
  './brain/assets/thumbs/p33_1.jpg',
  './brain/assets/thumbs/p33_2.jpg',
  './brain/assets/thumbs/p34_1.jpg',
  './brain/assets/thumbs/p34_2.jpg',
  './brain/assets/thumbs/p35_1.jpg',
  './brain/assets/thumbs/p35_2.jpg',
  './brain/assets/thumbs/p36_1.jpg',
  './brain/assets/thumbs/p36_2.jpg',
  './brain/assets/thumbs/p37_1.jpg',
  './brain/assets/thumbs/p37_2.jpg',
  './brain/assets/thumbs/p38_1.jpg',
  './brain/assets/thumbs/p38_2.jpg',
  './brain/assets/thumbs/p39_1.jpg',
  './brain/assets/thumbs/p39_2.jpg',
  './brain/assets/thumbs/p40_1.jpg',
  './brain/assets/thumbs/p40_2.jpg',
  './brain/assets/thumbs/p41_1.jpg',
  './brain/assets/thumbs/p41_2.jpg',
  './brain/assets/thumbs/p42_1.jpg',
  './brain/assets/thumbs/p42_2.jpg',
  './brain/assets/thumbs/p43_1.jpg',
  './brain/assets/thumbs/p43_2.jpg',
  './brain/assets/thumbs/p44_1.jpg',
  './brain/assets/thumbs/p44_2.jpg',
  './brain/assets/thumbs/p45_1.jpg',
  './brain/assets/thumbs/p45_2.jpg',
  './brain/assets/thumbs/p46_1.jpg',
  './brain/assets/thumbs/p46_2.jpg',
  './brain/assets/thumbs/p47_1.jpg',
  './brain/assets/thumbs/p47_2.jpg'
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
