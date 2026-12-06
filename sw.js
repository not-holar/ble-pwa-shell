const CACHE_NAME = 'ble-pwa-shell-v5';
const ASSETS = [
    './',
    './index.html',
    './manifest.json',
    './icon.png'
];

self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
    );
    self.skipWaiting();
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', (e) => {
    if (e.request.method !== 'GET') return;
    const url = new URL(e.request.url);
    if (url.pathname.endsWith('/favicon.ico')) {
        e.respondWith(new Response('', { status: 204, statusText: 'No Content' }));
        return;
    }

    // Navigation requests (index.html shell page): try network first, fallback to cache when offline
    if (e.request.mode === 'navigate') {
        e.respondWith(
            fetch(e.request)
                .then((networkRes) => {
                    if (networkRes && networkRes.status === 200) {
                        const clone = networkRes.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
                    }
                    return networkRes;
                })
                .catch(() => caches.match(e.request, { ignoreSearch: true }))
        );
        return;
    }

    // Stale-While-Revalidate for shell static assets (manifest.json, icon.png, etc.)
    e.respondWith(
        caches.match(e.request, { ignoreSearch: true }).then((cachedRes) => {
            const fetchPromise = fetch(e.request)
                .then((networkRes) => {
                    if (networkRes && networkRes.status === 200) {
                        const clone = networkRes.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
                    }
                    return networkRes;
                })
                .catch(() => { /* Ignore offline fetch errors */ });

            return cachedRes || fetchPromise;
        })
    );
});
