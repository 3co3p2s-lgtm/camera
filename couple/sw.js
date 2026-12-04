// 연인 캘린더 서비스워커 v4 — 홈 화면 설치 + 휴대폰 알림 받기
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { data: { title: '우리 캘린더', body: e.data ? e.data.text() : '' } }; }
  const m = d.data || d.notification || d;
  e.waitUntil((async () => {
    // 아이콘 숫자(배지): 아이폰 홈 화면 앱은 직접 올려야 함
    try { const c = await caches.open('badge'); const r = await c.match('n'); const n = (r ? +(await r.text()) : 0) + 1; await c.put('n', new Response(String(n))); if (self.navigator.setAppBadge) await self.navigator.setAppBadge(n); } catch (x) {}
    // 채팅 알림인데 앱을 보고 있으면 띄우지 않음
    // 아이폰은 알림을 안 띄우면 알림 권한이 꺼질 수 있어서 항상 띄움 (보고 있을 땐 애초에 안 보냄)
    await self.registration.showNotification(m.title || '💕 우리 캘린더', {
      body: m.body || '', tag: m.tag || 'couple', renotify: true,
      icon: 'icon-192.png', badge: 'icon-192.png', vibrate: [80, 40, 80],
      data: { url: m.url || './' }
    });
  })());
});

self.addEventListener('message', e => { if (e.data && e.data.clearBadge) e.waitUntil(caches.open('badge').then(c => c.put('n', new Response('0')))); });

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
