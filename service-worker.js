const CACHE_NAME = 'scopone-girlone-v13';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './decks.json',
  './manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(APP_SHELL);
      try {
        const res = await fetch('./decks.json');
        const data = await res.json();
        const images = [data.cardBack];
        for (const deck of data.decks) {
          for (const card of deck.cards) images.push(card.image);
        }
        await cache.addAll(images);
      } catch (_) { /* Se offline o immagini mancanti, continua comunque */ }
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
