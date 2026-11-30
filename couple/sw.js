// 홈 화면 설치용 최소 서비스워커 (저장·가로채기 없이 그대로 통과)
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
