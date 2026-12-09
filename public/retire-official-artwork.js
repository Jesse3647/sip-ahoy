// One-time migration retained for users upgrading from the official-artwork release.
// No journal/IndexedDB data is touched. New photos live under ship-photos/.
self.addEventListener("activate", (event) => {
  const retired = new Set([
    "hero.webp",
    "legend.webp",
    "star.webp",
    "icon.webp",
    "allure.webp",
    "harmony.webp",
    "symphony.webp",
    "oasis.webp",
    "utopia.webp",
    "wonder.webp",
    "adventure.webp",
    "anthem.webp",
    "brilliance.webp",
    "enchantment.webp",
    "explorer.webp",
    "freedom.webp",
    "grandeur.webp",
    "independence.webp",
    "jewel.webp",
    "liberty.webp",
    "mariner.webp",
    "navigator.webp",
    "odyssey.webp",
    "ovation.webp",
    "quantum.webp",
    "radiance.webp",
    "serenade.webp",
    "spectrum.webp",
    "vision.webp",
    "voyager.webp",
    "rhapsody.webp",
  ]);
  const base = new URL("ships/", self.registration.scope).href;
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) {
          const url = new URL(request.url);
          if (
            url.href.startsWith(base) &&
            retired.has(url.pathname.slice(new URL(base).pathname.length))
          ) {
            await cache.delete(request);
          }
        }
      }
    })(),
  );
});
