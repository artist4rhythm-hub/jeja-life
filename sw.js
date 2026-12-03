/* 제자의 삶 — 설치·오프라인용 서비스워커
 * 앱 화면 파일: 기기에 저장된 것을 바로 써서 빠르게 열림.
 *   새 버전은 이 파일(sw.js)의 CACHE 이름이 바뀌면 새 파일 전체를 한꺼번에 받아 두고 자동으로 바꿈.
 *   → 앱 파일을 GitHub에 올릴 때는 sw.js도 꼭 함께 올립니다.
 * 교재 본문·원본 사진·내 표시는 Firestore가 기기에 따로 보관합니다(오프라인 열람). */
const CACHE = 'jesam-v0.27'; // v0.27 관제탑 통계 자리
const BIBLE = 'jesam-bible-v1'; // 성경 자료는 바뀌지 않으므로 한 번 받으면 기기에 보관
const FONTS = 'jesam-fonts-v1'; // 글꼴·Firebase 프로그램: 버전 주소라 바뀌지 않음
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'backend.js', 'imgedit.js', 'bible.js', 'tts.js', 'firebase-config.js', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon-32.png'];

self.addEventListener('install', e => {
  // 새 버전 파일을 서버에서 새로 받아(브라우저 임시 저장본 무시) 한꺼번에 저장
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => ![CACHE, BIBLE, FONTS].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const keep = (name, req) => caches.open(name).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; })));
self.addEventListener('fetch', e => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET') return;
  // Firebase 프로그램·글꼴: 한 번 받으면 저장해 두고 씀
  if (url.hostname === 'www.gstatic.com' || url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com')) { e.respondWith(keep(FONTS, req)); return; }
  if (url.origin !== location.origin) return; // Firestore·로그인 요청은 건드리지 않음
  if (url.pathname.includes('/bible/')) { e.respondWith(keep(BIBLE, req)); return; }
  const path = url.pathname.replace(/^.*\//, '');
  const isShell = req.mode === 'navigate' || SHELL.includes(path) || path === '';
  if (isShell) {
    // 앱 화면: 저장본을 바로 (없으면 서버에서)
    e.respondWith(caches.open(CACHE).then(c => c.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true })
      .then(hit => hit || fetch(req).then(res => { if (res.ok && req.mode !== 'navigate') c.put(req, res.clone()); return res; }))
      .catch(() => caches.match('index.html'))));
    return;
  }
  // 그 밖의 파일(내려받기 PDF 등): 인터넷 먼저, 안 되면 저장본
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req)));
});
