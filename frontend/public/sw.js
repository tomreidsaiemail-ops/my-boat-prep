// My Boat Prep service worker: the app shell and every built file are kept on the phone so the app opens with no signal.
// API and sign-in calls always go to the network and are never answered from here; the app's own local copy covers them offline.
const CACHE = "mbp-shell-v3";
const SHELL = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/apple-touch-icon.png", "/favicon.png"];
const NAV_TIMEOUT = 4000;
const HASHED = /^\/static\/(?:js|css)\/.+\.[0-9a-f]{8,}\.(?:chunk\.)?(?:js|css)$|^\/static\/media\//;
const NETWORK_ONLY = /^\/(?:api\/|api$|ws|sockjs-node|asset-manifest\.json)|hot-update/;

const OFFLINE_PAGE = `<!doctype html><html lang="en-NZ"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#0b192c"><title>My Boat Prep - offline</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b192c;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px">
<main style="max-width:22rem"><h1 style="font-size:1.6rem;margin:0 0 .75rem">You're offline</h1>
<p style="line-height:1.5;margin:0 0 1.25rem">Open My Boat Prep once with a signal so it's saved on this phone. After that it opens and works at sea with no signal.</p>
<button onclick="location.reload()" style="min-height:48px;padding:0 24px;border:0;border-radius:9999px;background:#fff;color:#0b192c;font-weight:800;font-size:1rem">Try again</button></main></body></html>`;

let lastBuildCheck = 0;

// Every file the current build lists (JS, CSS, fonts, images), minus source maps; hashed files from older builds are dropped.
const cacheBuild = async () => {
  if (Date.now() - lastBuildCheck < 60000) return;
  lastBuildCheck = Date.now();
  try {
    const res = await fetch("/asset-manifest.json", { cache: "no-store" });
    if (!res.ok) return;
    const files = Object.values((await res.json()).files || {}).filter((f) => typeof f === "string" && f.startsWith("/") && !/\.(?:map|txt)$/.test(f) && f !== "/index.html");
    const cache = await caches.open(CACHE);
    const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
    await Promise.all(files.filter((f) => !have.has(f)).map((f) => cache.add(f).catch(() => {})));
    const keep = new Set(files);
    await Promise.all((await cache.keys()).filter((r) => { const p = new URL(r.url).pathname; return HASHED.test(p) && !keep.has(p); }).map((r) => cache.delete(r)));
  } catch { /* no signal or no manifest: tried again on the next visit */ }
};

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))).then(cacheBuild));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

const offlinePage = () => new Response(OFFLINE_PAGE, { headers: { "Content-Type": "text/html; charset=utf-8" } });

// Pages: the network first (so a new build shows straight away), the saved app shell when there's no signal or it's too slow.
const navigate = async (req) => {
  const cache = await caches.open(CACHE);
  const net = fetch(req).then((res) => {
    if (res.ok && !res.redirected && res.type === "basic") { cache.put("/", res.clone()); cacheBuild(); }
    return res;
  });
  net.catch(() => {});
  try {
    const first = await Promise.race([net, new Promise((r) => setTimeout(r, NAV_TIMEOUT, "slow"))]);
    if (first !== "slow") return first;
    return (await cache.match("/")) || (await net);
  } catch {
    return (await cache.match("/")) || offlinePage();
  }
};

// Built files with a hash in their name never change: from the phone first.
const cacheFirst = async (req) => {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") cache.put(req, res.clone());
  return res;
};

const networkFirst = async (req) => {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok || res.type === "opaque") cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req)) || Response.error();
  }
};

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (same && NETWORK_ONLY.test(url.pathname)) return;
  if (req.mode === "navigate") { if (same) e.respondWith(navigate(req)); return; }
  if ((same && HASHED.test(url.pathname)) || url.hostname === "fonts.gstatic.com") { e.respondWith(cacheFirst(req)); return; }
  if (same || url.hostname === "fonts.googleapis.com") e.respondWith(networkFirst(req));
});
