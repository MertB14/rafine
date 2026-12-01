// Rafine: Open Library istemcisi. Zaman aşımı, iptal, eşzamanlılık sınırı, yeniden deneme, bellek önbelleği.
import { konuAdaylariniSuz, turkceBaski, idCikar, idGecerli, yazarAnahtariGecerli, kirp, temizKonular } from "./util.js";

const KOK = "https://openlibrary.org";
const ZAMAN_ASIMI = 8000;
const MAKS_ESZAMANLI = 4;
const YENIDEN_BEKLEME = 1500;
const ONBELLEK_OMRU = 10 * 60 * 1000;
const ONBELLEK_MAKS = 200;
const ALANLAR = "key,title,author_name,author_key,first_publish_year,number_of_pages_median,cover_i,subject,language,edition_count";
const BASKI_ALANLARI = "editions,editions.title,editions.language,editions.cover_i,editions.key";
const ARAMA_ALANLARI = `${ALANLAR},${BASKI_ALANLARI}`;

export class ApiHata extends Error {
  /** kod: "zaman" | "ag" | "sunucu" | "iptal" */
  constructor(kod, durum = 0) { super(kod); this.name = "ApiHata"; this.kod = kod; this.durum = durum; }
}
const iptalHatasi = () => new ApiHata("iptal");
export const iptalMi = (e) => e instanceof ApiHata && e.kod === "iptal";

// ---- ağ durumu bildirimi (çevrimdışı şeridi için) ----
const agDinleyiciler = new Set();
export function agDinle(fn) { agDinleyiciler.add(fn); }
let sonAg = true;
function agBildir(ok) { if (ok !== sonAg) { sonAg = ok; for (const f of agDinleyiciler) f(ok); } }

// ---- eşzamanlılık ----
let aktif = 0;
const bekleyen = [];
function yerAl(signal) {
  return new Promise((coz, red) => {
    if (signal?.aborted) return red(iptalHatasi());
    if (aktif < MAKS_ESZAMANLI) { aktif++; return coz(); }
    const oge = { coz: () => { aktif++; coz(); } };
    bekleyen.push(oge);
    signal?.addEventListener("abort", () => {
      const i = bekleyen.indexOf(oge);
      if (i >= 0) { bekleyen.splice(i, 1); red(iptalHatasi()); }
    }, { once: true });
  });
}
function yerBirak() { aktif--; bekleyen.shift()?.coz(); }

// ---- önbellek ----
const onbellek = new Map();
function onbellekOku(url) {
  const e = onbellek.get(url);
  if (!e) return undefined;
  if (Date.now() - e.t > ONBELLEK_OMRU) { onbellek.delete(url); return undefined; }
  return e.veri;
}
function onbellekYaz(url, veri) {
  if (onbellek.size >= ONBELLEK_MAKS) onbellek.delete(onbellek.keys().next().value);
  onbellek.set(url, { t: Date.now(), veri });
}
export function onbellekTemizle() { onbellek.clear(); }

function bekle(ms, signal) {
  return new Promise((coz, red) => {
    if (signal?.aborted) return red(iptalHatasi());
    const t = setTimeout(coz, ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); red(iptalHatasi()); }, { once: true });
  });
}

async function birDeneme(url, signal) {
  const c = new AbortController();
  let zamanAsimi = false;
  const t = setTimeout(() => { zamanAsimi = true; c.abort(); }, ZAMAN_ASIMI);
  const dis = () => c.abort();
  signal?.addEventListener("abort", dis, { once: true });
  try {
    const r = await fetch(url, { signal: c.signal, credentials: "omit" });
    if (!r.ok) return { durum: r.status, veri: null };
    return { durum: r.status, veri: await r.json() };
  } catch (e) {
    if (signal?.aborted) throw iptalHatasi();
    throw new ApiHata(zamanAsimi ? "zaman" : "ag");
  } finally {
    clearTimeout(t);
    signal?.removeEventListener("abort", dis);
  }
}

/** JSON getirir. 429/5xx'te bir kez yeniden dener. Başarılı yanıtlar bellekte tutulur. */
export async function getir(url, { signal } = {}) {
  const eski = onbellekOku(url);
  if (eski !== undefined) return eski;
  let sonuc;
  for (let deneme = 0; deneme < 2; deneme++) {
    await yerAl(signal);
    try {
      sonuc = await birDeneme(url, signal);
    } catch (e) {
      if (e.kod === "ag" || e.kod === "zaman") agBildir(e.kod !== "ag" ? sonAg : false);
      throw e;
    } finally { yerBirak(); }
    if (sonuc.durum === 429 || sonuc.durum >= 500) {
      if (deneme === 0) { await bekle(YENIDEN_BEKLEME, signal); continue; }
    }
    break;
  }
  agBildir(true);
  if (!sonuc.veri) throw new ApiHata("sunucu", sonuc.durum);
  onbellekYaz(url, sonuc.veri);
  return sonuc.veri;
}

// ---- dönüştürücüler: API verisini güvenli, küçük kitap nesnesine çevirir ----
const tam = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null);
const metinler = (a, n, uz) => (Array.isArray(a) ? a.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, uz)).slice(0, n) : []);

function kitapOlustur({ key, title, ozgun, yazarlar, anahtarlar, kapak, yil, sayfa, konular, diller, baski }) {
  const id = idCikar(key);
  const baslik = kirp(title, 300);
  if (!id || !baslik) return null;
  return {
    id, baslik, ozgunBaslik: kirp(ozgun, 300) && kirp(ozgun, 300) !== baslik ? kirp(ozgun, 300) : "", yazarlar: metinler(yazarlar, 5, 200),
    yazarAnahtarlari: (Array.isArray(anahtarlar) ? anahtarlar : []).filter(yazarAnahtariGecerli).slice(0, 5),
    kapakId: tam(kapak, 1, 9999999999), yil: tam(yil, 0, 2200), sayfa: tam(sayfa, 1, 100000),
    konular: temizKonular(konular, 10), baski: tam(baski, 0, 10000000), turkce: Array.isArray(diller) && diller.includes("tur"),
  };
}
const aramaKitabi = (d) => {
  if (!d) return null;
  const t = turkceBaski(d);
  return kitapOlustur({
    key: d.key, title: t ? t.baslik : d.title, ozgun: t ? t.ozgunBaslik : "", yazarlar: d.author_name, anahtarlar: d.author_key, kapak: t?.kapakId ?? d.cover_i,
    yil: d.first_publish_year, sayfa: d.number_of_pages_median, konular: d.subject, diller: d.language,
  });
};
const konuKitabi = (w) => w && kitapOlustur({
  key: w.key, title: w.title, yazarlar: (w.authors || []).map((a) => a?.name),
  anahtarlar: (w.authors || []).map((a) => /^\/authors\/(OL\d+A)$/.exec(a?.key || "")?.[1]),
  kapak: w.cover_id, yil: w.first_publish_year, konular: w.subject, baski: w.edition_count,
});

// ---- uç noktalar ----
function lucenTemizle(q) {
  let s = String(q ?? "").replace(/[:\\()[\]{}^~*?]/g, " ").replace(/\s+/g, " ").trim();
  if ((s.match(/"/g) || []).length % 2) s = s.replace(/"/g, "");
  return s.slice(0, 200);
}

/** Arama. Dönüş: {toplam, kitaplar, sayfa}. */
export async function ara({ q = "", tur = false, yazar = "", konu = false, sayfa = 1, signal } = {}) {
  let sorgu;
  if (yazar) {
    if (!yazarAnahtariGecerli(yazar)) throw new ApiHata("sunucu", 400);
    sorgu = `author_key:${yazar}`;
  } else if (konu) {
    sorgu = `subject:"${lucenTemizle(q).replace(/"/g, "")}"`;
  } else {
    sorgu = lucenTemizle(q);
  }
  if (!sorgu || sorgu === 'subject:""') return { toplam: 0, kitaplar: [], sayfa: 1 };
  if (tur) sorgu += " language:tur";
  const s = Math.min(Math.max(1, sayfa | 0), 50);
  const url = `${KOK}/search.json?q=${encodeURIComponent(sorgu)}&lang=tr&fields=${ARAMA_ALANLARI}&limit=20&page=${s}`;
  const v = await getir(url, { signal });
  return { toplam: Number(v.numFound) || 0, kitaplar: (v.docs || []).map(aramaKitabi).filter(Boolean), sayfa: s };
}

/** Tek eserin özet verisi (sayfa, yıl, yazar...). Bulunamazsa null. */
export async function kitapGetir(id, { signal } = {}) {
  if (!idGecerli(id)) return null;
  const url = `${KOK}/search.json?q=${encodeURIComponent(`key:/works/${id}`)}&lang=tr&fields=${ARAMA_ALANLARI}&limit=1`;
  const v = await getir(url, { signal });
  return aramaKitabi((v.docs || [])[0]);
}

/** Açıklamadaki işaretlemeyi sadeleştirir: [metin](url) -> metin, kaynak ayracından sonrası atılır. */
export function aciklamaTemizle(m) {
  let s = typeof m === "string" ? m : typeof m?.value === "string" ? m.value : "";
  s = s.replace(/\r/g, "").split(/\n-{5,}/)[0];
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\[([^\]]+)\]\[\d*\]/g, "$1").replace(/[*_]{1,3}([^*_\n]+)[*_]{1,3}/g, "$1");
  return s.replace(/\n{3,}/g, "\n\n").trim().slice(0, 4000);
}

/** Eser ayrıntısı: özet ve konular. */
export async function eser(id, { signal } = {}) {
  if (!idGecerli(id)) throw new ApiHata("sunucu", 400);
  const v = await getir(`${KOK}/works/${id}.json`, { signal });
  return { aciklama: aciklamaTemizle(v.description), konular: temizKonular(v.subjects, 10), baslik: kirp(v.title, 300) };
}

/** Konu sayfası: o konunun öne çıkan eserleri. */
export async function konuKitaplari(slug, { signal } = {}) {
  if (!/^[a-z0-9_]{2,60}$/.test(slug)) throw new ApiHata("sunucu", 400);
  const v = await getir(`${KOK}/subjects/${slug}.json?limit=24`, { signal });
  return konuAdaylariniSuz((v.works || []).map(konuKitabi).filter(Boolean)).map((k) => ({ ...k, konular: k.konular.length ? k.konular : [slug.replace(/_/g, " ")] }));
}

/** Bu haftanın trend kitapları. */
export async function trend({ signal } = {}) {
  const v = await getir(`${KOK}/trending/weekly.json?limit=24`, { signal });
  return (v.works || []).map(aramaKitabi).filter(Boolean);
}

/** Yazarın kitapları (öneri için, popüler olandan başlar). */
export async function yazarKitaplari({ anahtar, ad }, { signal } = {}) {
  if (anahtar && yazarAnahtariGecerli(anahtar)) {
    const v = await getir(`${KOK}/search.json?q=${encodeURIComponent(`author_key:${anahtar}`)}&sort=editions&lang=tr&fields=${ARAMA_ALANLARI}&limit=12`, { signal });
    return (v.docs || []).map(aramaKitabi).filter(Boolean);
  }
  const v = await getir(`${KOK}/search.json?author=${encodeURIComponent(lucenTemizle(ad))}&sort=editions&lang=tr&fields=${ARAMA_ALANLARI}&limit=12`, { signal });
  return (v.docs || []).map(aramaKitabi).filter(Boolean);
}

const KAPAK_BOYUT = { S: "S", M: "M", L: "L" };
/** Kapak adresi; yalnızca doğrulanmış tam sayı id'den üretilir. Kapak yoksa 404 döner (yedek kapak gösterilir). */
export function kapakUrl(id, boyut = "M") {
  if (!Number.isInteger(id) || id < 1) return null;
  return `https://covers.openlibrary.org/b/id/${id}-${KAPAK_BOYUT[boyut] || "M"}.jpg?default=false`;
}
export const kitapUrl = (id) => (idGecerli(id) ? `${KOK}/works/${id}` : null);
