// 한국사 연구소 서비스 워커: 앱 설치와 오프라인 열람을 맡습니다.
// 사이트 파일은 늘 인터넷에서 먼저 받고(새 내용이 바로 보임), 끊겼거나 너무 느리면 저장해 둔 것을 보여 줍니다.
// 기본 파일(CORE)에 새 페이지나 스크립트를 더하면 VERSION도 올려 주세요.
const VERSION = 'v18';
const CORE_CACHE = `khi-core-${VERSION}`;
const RUNTIME_CACHE = `khi-runtime-${VERSION}`;
const SLOW_MS = 4000;

const CORE = [
  './', 'index.html', 'about.html', 'translation.html', 'museum.html', 'library.html', 'foreign.html', 'maps.html', 'debate.html', 'tools.html', 'chronology.html', 'skyrecords.html', 'walk.html', 'offline.html',
  'css/nav.css', 'css/artifact.css',
  'js/nav.js', 'js/pwa.js', 'js/skyrecords.js', 'js/eclipse-core.js', 'js/notices.js', 'js/library.js', 'js/maps.js', 'js/debate.js', 'js/debate-banner.js', 'js/museum.js', 'js/artifact-view.js', 'js/cite.js', 'js/plan3d.js', 'js/building3d.js', 'js/garden3d.js', 'js/interior3d.js', 'js/seonbi3d.js', 'js/walk.js', 'js/route3d.js', 'js/chronology-core.js', 'js/chronology.js', 'js/firebase-config.js', 'js/vendor/three-lite.js',
  'data/artifacts.json', 'data/ancient.json', 'data/sources.json', 'data/neighbors.json', 'data/history-maps.json', 'data/korea-base.json', 'data/old-maps.json', 'data/debates.json', 'data/chronology.json', 'data/sky-records.json', 'data/eclipse-elements.json', 'data/east-asia.json',
  'manifest.webmanifest', 'img/favicon.svg', 'img/logo.svg', 'img/icons/icon-192.png',
];

// 주소에 버전이 들어 있거나 거의 바뀌지 않는 바깥 자료(글꼴, Firebase 모듈). Firestore 데이터는 저장하지 않습니다.
const isStaticCdn = url =>
  url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' ||
  (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('/pretendard@')) ||
  (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/'));

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CORE_CACHE);
    await cache.addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // 같은 도메인의 다른 사이트 저장소는 건드리지 않도록 우리 것(khi-)만 지웁니다.
    for (const k of await caches.keys())
      if (k.startsWith('khi-') && k !== CORE_CACHE && k !== RUNTIME_CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

const keyOf = req => { const u = new URL(req.url); u.search = ''; u.hash = ''; return u.href; };
const storable = res => res.ok && res.status === 200 && !res.redirected;

async function lookup(key) {
  return (await (await caches.open(CORE_CACHE)).match(key)) || (await (await caches.open(RUNTIME_CACHE)).match(key));
}

async function store(key, res) {
  const core = await caches.open(CORE_CACHE);
  const cache = (await core.match(key)) ? core : await caches.open(RUNTIME_CACHE);
  await cache.put(key, res);
}

// 인터넷 우선, 실패하거나 SLOW_MS를 넘기면 저장본
async function networkFirst(e) {
  const req = e.request, key = keyOf(req);
  const net = fetch(req).then(res => {
    if (storable(res)) e.waitUntil(store(key, res.clone()).catch(() => {}));
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  let timer;
  const slow = new Promise(r => { timer = setTimeout(r, SLOW_MS); });
  try {
    const res = await Promise.race([net, slow]);
    if (res) return res;
    return (await lookup(key)) || (await net);
  } catch (err) {
    const saved = await lookup(key);
    if (saved) return saved;
    if (req.mode === 'navigate') return (await lookup(new URL('offline.html', self.registration.scope).href)) || Response.error();
    return Response.error();
  } finally { clearTimeout(timer); }
}

// 저장본 우선, 없으면 받아서 저장 (유물 사진, 옛 지도 사진, 글꼴)
async function cacheFirst(e, key, request) {
  const saved = await lookup(key);
  if (saved) return saved;
  const res = await fetch(request);
  if (storable(res)) e.waitUntil(store(key, res.clone()).catch(() => {}));
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.href.startsWith(self.registration.scope)) {
    if (/\/img\/(artifacts|maps)\//.test(url.pathname)) e.respondWith(cacheFirst(e, keyOf(req), req));
    else e.respondWith(networkFirst(e));
  } else if (isStaticCdn(url)) {
    // CORS로 받아야 저장 공간을 부풀리지 않고 성공 여부도 확인할 수 있습니다.
    e.respondWith(cacheFirst(e, req.url, new Request(req.url, { mode: 'cors', credentials: 'omit' })).catch(() => Response.error()));
  }
});

// 설치한 앱에서 열면 유물 사진을 모두 받아 두어 오프라인에서도 전시관을 볼 수 있게 합니다.
self.addEventListener('message', e => {
  if (e.data !== 'save-artifacts') return;
  e.waitUntil((async () => {
    const list = async file => { const res = await lookup(new URL(file, self.registration.scope).href); return res ? res.json() : []; };
    const cache = await caches.open(RUNTIME_CACHE);
    for (const it of [...await list('data/artifacts.json'), ...(await list('data/ancient.json')).map(d => d.site)]) { // 유물과 고대관의 유적 사진
      if (!it.img || !it.img.src) continue;
      const u = new URL(it.img.src, self.registration.scope).href;
      if (!u.startsWith(self.registration.scope) || await cache.match(u)) continue;
      try { await cache.add(u); } catch { /* 다음에 열 때 다시 시도 */ }
    }
  })());
});
