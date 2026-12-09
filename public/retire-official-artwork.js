// Retire cached fleet images from earlier app builds.
self.addEventListener("activate", (event) => {
  const retired = ["ships/", "ship-photos/"].map(
    (directory) => new URL(directory, self.registration.scope).href,
  );
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) {
          const url = new URL(request.url);
          if (retired.some((directory) => url.href.startsWith(directory))) {
            await cache.delete(request);
          }
        }
      }
    })(),
  );
});
