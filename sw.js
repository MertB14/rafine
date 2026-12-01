// Rafine servis çalışanı.
// Uygulama kabuğu: kurulumda önbelleğe alınır (sürüm adı değişince yenilenir). Her yayında SURUM artırılmalıdır.
// Kapaklar ve Open Library API: "stale-while-revalidate", sınırlı kayıt sayısı. Yalnızca başarılı (ok) yanıtlar saklanır.
const SURUM = "v1";
const KABUK = `rafine-kabuk-${SURUM}`;
const KAPAK = `rafine-kapak-${SURUM}`;
const API = `rafine-api-${SURUM}`;
const YAZI = `rafine-yazi-${SURUM}`;
const SINIRLAR = { [KAPAK]: 300, [API]: 200, [YAZI]: 24 };

// Yerel geliştirmede (localhost) dosyalar önce ağdan alınır, böylece değişiklikler hemen görünür.
const GELISTIRME = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

const KABUK_DOSYALARI = [
  "./", "index.html", "css/style.css",
  "js/main.js", "js/api.js", "js/store.js", "js/recommend.js", "js/ui.js", "js/util.js", "js/theme-boot.js",
  "assets/logo.svg", "assets/favicon.svg", "manifest.webmanifest",
];
const ISTEGE_BAGLI = ["assets/icon-192.svg", "assets/icon-512.svg", "assets/icon-maskable.svg", "assets/logo-yatay.svg"];

self.addEventListener("install", (olay) => {
  olay.waitUntil((async () => {
    const onbellek = await caches.open(KABUK);
    await onbellek.addAll(KABUK_DOSYALARI.map((u) => new Request(u, { cache: "reload" })));
    await Promise.all(ISTEGE_BAGLI.map((u) => onbellek.add(new Request(u, { cache: "reload" })).catch(() => {})));
  })());
});

self.addEventListener("activate", (olay) => {
  olay.waitUntil((async () => {
    const gecerli = new Set([KABUK, KAPAK, API, YAZI]);
    for (const ad of await caches.keys()) if (ad.startsWith("rafine-") && !gecerli.has(ad)) await caches.delete(ad);
    await self.clients.claim();
  })());
});

self.addEventListener("message", (olay) => {
  if (olay.data && olay.data.tur === "ATLA") self.skipWaiting();
});

async function kirp(ad) {
  const azami = SINIRLAR[ad];
  if (!azami) return;
  const onbellek = await caches.open(ad);
  const anahtarlar = await onbellek.keys();
  for (let i = 0; i < anahtarlar.length - azami; i++) await onbellek.delete(anahtarlar[i]);
}

/** Yalnızca gerçek, başarılı yanıtlar saklanır: 200 ve opak olmayan. */
const saklanabilir = (yanit) => yanit && yanit.ok && yanit.status === 200 && yanit.type !== "opaque" && yanit.type !== "error";

async function yenileVeSakla(istek, ad) {
  const yanit = await fetch(istek);
  if (saklanabilir(yanit)) {
    const onbellek = await caches.open(ad);
    await onbellek.put(istek, yanit.clone());
    await kirp(ad);
  }
  return yanit;
}

/** Stale-while-revalidate: varsa önbellekten hemen ver, arkada yenile. */
function eskiyiVerYenile(olay, istek, ad) {
  olay.respondWith((async () => {
    const onbellek = await caches.open(ad);
    const eski = await onbellek.match(istek);
    const taze = yenileVeSakla(istek, ad).catch(() => null);
    if (eski) { olay.waitUntil(taze); return eski; }
    const yanit = await taze;
    // Ağ yok ve önbellek yok: gerçek bir ağ hatası döndür (sayfa çevrimdışı durumunu gösterir).
    return yanit || Response.error();
  })());
}

self.addEventListener("fetch", (olay) => {
  const istek = olay.request;
  if (istek.method !== "GET") return;
  const url = new URL(istek.url);

  // Sayfa gezintisi: önbellekteki kabuk, yoksa ağ; çevrimdışıysa index.html.
  if (istek.mode === "navigate" && url.origin === location.origin) {
    olay.respondWith((async () => {
      const onbellek = await caches.open(KABUK);
      if (GELISTIRME) { try { return await fetch(istek); } catch { /* çevrimdışı: önbelleğe düş */ } }
      const kabuk = await onbellek.match("index.html");
      const taze = yenileVeSakla(new Request("index.html", { cache: "no-cache" }), KABUK).catch(() => null);
      if (kabuk) { olay.waitUntil(taze); return kabuk; }
      try { return await fetch(istek); } catch { return (await onbellek.match("./")) || Response.error(); }
    })());
    return;
  }

  if (url.origin === location.origin) {
    olay.respondWith((async () => {
      if (GELISTIRME) { try { return await fetch(istek); } catch { /* çevrimdışı: önbelleğe düş */ } }
      // Önbellekten hızlı ver, arkada yenile: SURUM artırılmasa bile güncel dosyalar bir sonraki açılışta gelir.
      const bulunan = await caches.match(istek, { ignoreSearch: true });
      const taze = yenileVeSakla(istek, KABUK).catch(() => null);
      if (bulunan) { olay.waitUntil(taze); return bulunan; }
      return (await taze) || Response.error();
    })());
    return;
  }

  if (url.origin === "https://openlibrary.org") {
    // Yalnızca API (JSON) uç noktaları
    if (/^\/(search|works|subjects|trending|authors)/.test(url.pathname)) eskiyiVerYenile(olay, istek, API);
    return;
  }

  if (url.origin === "https://covers.openlibrary.org") {
    // Kapak sunucusu CORS destekler, ama bazı kapaklar CORS başlığı olmayan archive.org'a
    // yönlenir. CORS isteği başarısızsa görsel yine de normal (no-cors) yolla yüklenir;
    // bu opak yanıt önbelleğe alınmaz.
    const cors = new Request(istek.url, { mode: "cors", credentials: "omit" });
    olay.respondWith((async () => {
      const onbellek = await caches.open(KAPAK);
      const eski = await onbellek.match(cors);
      if (eski) return eski;
      try {
        const yanit = await yenileVeSakla(cors, KAPAK);
        if (yanit.ok) return yanit;
      } catch { /* CORS'suz yönlendirme veya ağ hatası */ }
      return fetch(istek);
    })());
    return;
  }

  if (url.origin === "https://fonts.googleapis.com" || url.origin === "https://fonts.gstatic.com") {
    const cors = new Request(istek.url, { mode: "cors", credentials: "omit" });
    eskiyiVerYenile(olay, cors, YAZI);
  }
});
