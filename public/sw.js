// Minimal service worker: caches static assets (JS/CSS/fonts/images) with
// a stale-while-revalidate strategy so repeat visits and flaky-network
// loads are fast, and serves a tiny offline fallback for page navigations
// that fail with no cache and no network. Intentionally does NOT cache
// API routes, Supabase calls, or HTML navigations themselves — those
// should always be fresh. This keeps "slow even on good network" fast on
// repeat loads, and gives slow/no-network loads something to show instead
// of a blank screen.

const CACHE_NAME = "aza-static-v1";
const OFFLINE_URL = "/offline.html";

const PRECACHE_URLS = [OFFLINE_URL];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// A single flaky request (one dropped packet, a brief mobile-data hiccup)
// must not make the whole app look "offline" — that's indistinguishable
// from a real outage to the person using it, and mobile connections drop
// individual requests far more often than they go genuinely offline.
// Retry a couple of times with a short delay before giving up and
// showing the offline fallback.
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(request, attempts = 3, delayMs = 400) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fetch(request.clone());
    } catch (err) {
      lastError = err;
      if (i < attempts - 1) await sleep(delayMs * (i + 1));
    }
  }
  throw lastError;
}

function isStaticAsset(request) {
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.startsWith("/_next/static/")) return true;
  if (url.pathname.startsWith("/icons/") || url.pathname.startsWith("/welcome/")) return true;
  return /\.(?:js|css|woff2?|ttf|otf|png|jpe?g|webp|svg|gif|ico)$/.test(url.pathname);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  // Page navigations: go to the network first (always want fresh HTML/
  // data), and only fall back to the offline page if that fails and
  // nothing cached is available.
  if (request.mode === "navigate") {
    event.respondWith(
      fetchWithRetry(request).catch(() => caches.match(OFFLINE_URL))
    );
    return;
  }

  // JS chunks: network-first. CACHE_NAME never rotates between deploys
  // (same sw.js bytes each time → browser never sees a new SW to install
  // → activate's cache cleanup never re-runs), so stale-while-revalidate
  // could serve an old cached chunk forever against a freshly deployed
  // HTML/build — a silent hydration failure (blank white page, overlay
  // already hidden, no error). Always try the network first for JS so a
  // new deploy's HTML always runs its own matching JS; fall back to cache
  // only when truly offline.
  if (isStaticAsset(request)) {
    if (/\.js$/.test(new URL(request.url).pathname)) {
      event.respondWith(
        caches.open(CACHE_NAME).then(async (cache) => {
          try {
            const response = await fetch(request);
            if (response && response.status === 200) cache.put(request, response.clone());
            return response;
          } catch (err) {
            const cached = await cache.match(request);
            if (cached) return cached;
            throw err;
          }
        })
      );
      return;
    }
    // Other static assets (images/fonts/icons/css): stale-while-revalidate
    // is still fine — a stale icon or image can't break hydration.
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => undefined);
        return cached || networkFetch || fetch(request);
      })
    );
  }
  // Everything else (API routes, Supabase, etc.) is left untouched —
  // always goes straight to the network.
});
