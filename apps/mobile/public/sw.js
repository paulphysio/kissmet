// Kissmet's service worker: shows the daily notification and opens the app
// when it's tapped. It does nothing else (no caching, no tracking).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let msg = { title: "Kissmet", body: "Your fortune cookie is ready.", url: "/today" };
  try { if (event.data) msg = { ...msg, ...event.data.json() }; } catch (e) { /* keep the default */ }
  event.waitUntil(self.registration.showNotification(msg.title, {
    body: msg.body,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: "kissmet-daily",
    data: { url: msg.url || "/today" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/today", self.location.origin).href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if ("navigate" in c) { await c.focus(); return c.navigate(url); }
    }
    return self.clients.openWindow(url);
  })());
});
