// Keep this cache separate from other apps sharing a GitHub Pages origin.
const prefix = 'heart-sudoku-v';
const version = prefix + '4';
const files = [
  './', './index.html', './style.css', './app.js', './icons.js',
  './engine.js', './game.js', './hints.js', './puzzles.js', './offline.js',
  './friends.js', './manifest.webmanifest', './birds.svg', './icon.svg',
  './characters/sweetie.webp', './characters/mom.webp', './characters/spectator.webp',
  './characters/thankful.webp', './characters/sister.webp', './characters/abstract.webp',
  './characters/ugly_collector.webp', './characters/self_strategy.webp',
  './characters/attacker.webp', './characters/player.webp',
  './icon-180.png', './icon-192.png', './icon-512.png'
];
const urls = files.map(path => new URL(path, self.registration.scope).href);
const options = {ignoreSearch:true, ignoreVary:true};

// Some persistent WebKit profiles acknowledge Cache.put but cannot read the
// entry back. Only use this second store if a read-after-write check fails.
// Store the complete, sub-megabyte static release as one atomic IDB value.
function snapshot(mode, data) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('heart-sudoku-offline', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('releases');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('releases', mode === 'read' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('releases');
      let request;
      if (mode === 'write') request = store.put(data, version);
      if (mode === 'read') request = store.get(version);
      if (mode === 'clean') {
        const keys = store.getAllKeys();
        keys.onsuccess = () => keys.result.filter(k => k !== version).forEach(k => store.delete(k));
      }
      tx.oncomplete = () => { db.close(); resolve(request?.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}
const intact = bundle => urls.every(url => bundle?.[url]?.bytes?.byteLength);
async function hasCache() {
  try {
    const cache = await caches.open(version);
    const hits = await Promise.all(urls.map(u => cache.match(u, options)));
    return hits.every(r => r?.ok);
  } catch { return false; }
}

function toResponse(asset) {
  return new Response(asset.bytes, {headers:{'Content-Type':asset.type}});
}
async function install() {
  const entries = await Promise.all(urls.map(async url => {
    const response = await fetch(url, {cache:'reload'});
    if (!response.ok) throw Error('Missing file: ' + url);
    return [url, {type:response.headers.get('Content-Type'), bytes:await response.arrayBuffer()}];
  }));
  try {
    const cache = await caches.open(version);
    await Promise.all(entries.map(([url,asset]) => cache.put(url,toResponse(asset))));
    if (await hasCache()) return;
  } catch { /* Check the alternative store before declaring the release ready. */ }
  await snapshot('write', Object.fromEntries(entries));
  if (!intact(await snapshot('read'))) throw Error('Cannot persist offline data');
}
// A running game stays on its loaded code. The next launch can use the
// verified update even if another tab is still open.
self.addEventListener('install', event => event.waitUntil(install().then(() => self.skipWaiting())));
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys().catch(() => []);
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== version).map(k => caches.delete(k)));
    await snapshot('clean').catch(() => {});
    await self.clients.claim();
  })());
});
let backup;
self.addEventListener('fetch', event => {
  const {request} = event;
  const url = request.url.split('?')[0];
  if (request.method !== 'GET' || !urls.includes(url)) return;
  event.respondWith((async () => {
    const cached = await caches.match(url, {...options, cacheName:version}).catch(() => null);
    if (cached) return cached;
    backup ??= snapshot('read').catch(() => null);
    const saved = (await backup)?.[url];
    if (saved) return toResponse(saved);
    return fetch(request);
  })());
});
self.addEventListener('message', event => {
  if (event.data !== 'verify' || !event.ports[0]) return;
  event.waitUntil((async () => {
    const ready = await hasCache() || intact(await snapshot('read').catch(() => null));
    event.ports[0].postMessage(ready);
  })());
});
