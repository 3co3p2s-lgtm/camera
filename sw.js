// 뽀샤캠 서비스워커: 저장하지 않고, 앱을 열 때 항상 서버의 최신 화면을 받음
let upgrade = false;
self.addEventListener('install', () => { upgrade = !!self.registration.active; self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  await self.clients.claim();
  if (!upgrade) return;
  // 자동 업데이트가 없던 옛 화면(v1.8 이하)이 떠 있으면 한 번 새로 열기
  const home = new URL('./', self.registration.scope).pathname;
  for (const c of await self.clients.matchAll({ type: 'window' })) {
    const u = new URL(c.url);
    if (u.pathname === home || u.pathname === home + 'index.html') { u.searchParams.set('v', 'new'); await c.navigate(u.href).catch(() => {}); }
  }
})()));
self.addEventListener('fetch', e => {
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request, { cache: 'no-store' }));
});
