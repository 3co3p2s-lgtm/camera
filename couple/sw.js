// 연인 캘린더 서비스워커 v2 — 홈 화면 설치 + 휴대폰 알림 받기
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { data: { title: '우리 캘린더', body: e.data ? e.data.text() : '' } }; }
  const m = d.data || d.notification || d;
  e.waitUntil((async () => {
    // 채팅 알림인데 앱을 보고 있으면 띄우지 않음
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (m.tag === 'chat' && list.some(c => c.visibilityState === 'visible' && c.url.includes('/camera/couple/'))) return;
    await self.registration.showNotification(m.title || '💕 우리 캘린더', {
      body: m.body || '', tag: m.tag || 'couple', renotify: true,
      icon: 'icon-192.png', badge: 'icon-192.png', vibrate: [80, 40, 80],
      data: { url: m.url || './' }
    });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = list.find(x => x.url.includes('/camera/couple/'));
    if (c) { await c.focus(); if (url.includes('chat=1')) c.postMessage({ openChat: 1 }); return; }
    await self.clients.openWindow(url);
  })());
});
