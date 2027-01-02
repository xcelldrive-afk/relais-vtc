// Notifications push seulement : aucune page ni donnée n'est mise en cache.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* message illisible : texte par défaut */ }
  const url = typeof data.url === "string" && /^\/espace(\/|$)/.test(data.url) ? data.url : "/espace/notifications";
  event.waitUntil(self.registration.showNotification(data.title || "Relais VTC", {
    body: data.body || "Ouvre l'appli pour voir la nouveauté.", icon: "/icon/192", badge: "/icon/192", tag: url, data: { url }, lang: "fr", vibrate: [80, 40, 80],
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data.url;
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const page of pages) {
      if (new URL(page.url).pathname.startsWith("/espace")) {
        try { await page.navigate(url); return await page.focus(); } catch { /* page non pilotable : nouvelle fenêtre */ }
      }
    }
    return self.clients.openWindow(url);
  })());
});
