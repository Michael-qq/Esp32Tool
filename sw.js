const CACHE_NAME = 'espconnect-static-v3';
const APP_SHELL = [
    './',
    './index.html',
    './manifest.webmanifest',
    './logo-192x192.png',
    './logo-512x512.png',
];

async function cacheFirst(request) {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
        return cachedResponse;
    }

    const networkResponse = await fetch(request);
    const copy = networkResponse.clone();
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, copy);
    return networkResponse;
}

async function networkFirst(request) {
    try {
        const networkResponse = await fetch(request);
        const copy = networkResponse.clone();
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, copy);
        return networkResponse;
    } catch {
        const cachedResponse = await caches.match(request);
        if (cachedResponse) {
            return cachedResponse;
        }
        return caches.match('./index.html');
    }
}

async function staleWhileRevalidate(request) {
    const cachedResponse = await caches.match(request);
    const fetchPromise = fetch(request)
        .then((networkResponse) => {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            return networkResponse;
        })
        .catch(() => cachedResponse);

    return cachedResponse || fetchPromise;
}

self.addEventListener('message', (event) => {
    if (event.data?.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)),
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))),
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') {
        return;
    }

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) {
        return;
    }

    if (request.mode === 'navigate') {
        event.respondWith(networkFirst(request));
        return;
    }

    if (/(?:\.png|\.jpg|\.jpeg|\.svg|\.ico|\.webp|\.gif|\.woff2?|\.ttf|\.eot|\.wasm|\.js|\.css)$/i.test(url.pathname)) {
        event.respondWith(staleWhileRevalidate(request));
        return;
    }

    event.respondWith(cacheFirst(request));
});
