/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { build, files, version } from '$service-worker';

const dev = import.meta.env.DEV;
const sw = self as unknown as ServiceWorkerGlobalScope;
const cacheName = `shell-${version}`;
// The landing page's pictures are large and only a visitor needs them.
const shell = ['/', ...build, ...files.filter((f) => !f.startsWith('/landing/'))];
const held = new Set(shell);

// No skipWaiting: a new worker waits until the app is closed, so a session
// never changes under the person's hands. The next launch picks it up.
sw.addEventListener('install', (event) => {
	if (dev) return;
	event.waitUntil(caches.open(cacheName).then((c) => c.addAll(shell)));
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== cacheName).map((k) => caches.delete(k)))));
});

sw.addEventListener('fetch', (event) => {
	const { request } = event;
	const url = new URL(request.url);
	// The API is never kept: the run queue is what rides out a lost signal, and
	// an old answer shown as a new one would be worse than none.
	if (dev || request.method !== 'GET' || url.origin !== sw.location.origin || url.pathname.startsWith('/api/')) return;

	if (request.mode === 'navigate') {
		// Online, the server answers. Offline, the shell starts the app, which
		// reads the address and the run on the phone.
		event.respondWith(fetch(request).catch(async () => (await caches.match('/')) ?? Response.error()));
		return;
	}
	if (held.has(url.pathname)) event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request)));
});
