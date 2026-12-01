// Rafine: öneri puanlama ve neden metinleri. Saf fonksiyonlar, DOM yok.
import { temizKonular, konuSlug, konuAdi, yonelme, normallestir, konuBilinenMi, oneriKonulari } from "./util.js";

/** Bir kitabın profile katkısı: sevilen kitap daha çok, beğenilmeyen çok az sayılır. */
export function agirlik(k) {
  if (k.durum === "okudum") {
    if (k.puan >= 4) return 3;
    if (k.puan === 3) return 1.5;
    if (k.puan >= 1) return 0.25;
    return 1.5;
  }
  if (k.durum === "okuyorum") return 1.5;
  return 0.5; // okuyacağım
}

const okunmus = (k) => k.durum === "okudum" || k.durum === "okuyorum";

export const konuNedeni = (konu, okundu) => `${konuAdi(konu)} ${okundu ? "okuduğun" : "okumak istediğin"} için`;
export function yazarNedeni(ad, puan, okundu = true) {
  if (puan >= 4) return `${yonelme(ad)} ${puan} yıldız verdiğin için`;
  return `${ad} ${okundu ? "okuduğun" : "okumak istediğin"} için`;
}

/**
 * Rafı arama planına çevirir: en çok geçen konular ve sevilen yazarlar.
 * Dönüş: { konular: [{konu, slug, neden, agirlik}], yazarlar: [{ad, anahtar, neden, puan}] }
 */
export function plan(raf, { konuSayisi = 3, yazarSayisi = 3 } = {}) {
  const kitaplar = Object.values(raf || {});
  const konular = new Map();
  const yazarlar = new Map();
  for (const k of kitaplar) {
    const w = agirlik(k);
    for (const t of oneriKonulari(k.konular, 10)) {
      const e = konular.get(t) || { konu: t, agirlik: 0, okundu: false };
      e.agirlik += w; e.okundu ||= okunmus(k);
      konular.set(t, e);
    }
    if (w < 1.5 && k.durum !== "okuyacagim") continue; // beğenilmeyen yazar öneri kaynağı olmaz
    (k.yazarlar || []).forEach((ad, i) => {
      const e = yazarlar.get(ad) || { ad, anahtar: null, agirlik: 0, puan: 0, okundu: false };
      e.agirlik += w;
      e.anahtar ||= k.yazarAnahtarlari?.[i] || null;
      e.puan = Math.max(e.puan, k.durum === "okudum" ? k.puan : 0);
      e.okundu ||= okunmus(k);
      yazarlar.set(ad, e);
    });
  }
  const sirala = (a, b) => b.agirlik - a.agirlik || (a.konu ?? a.ad).localeCompare(b.konu ?? b.ad);
  // Tür niteliğinde bilinen konular (distopya, tarih...) gürültülü etiketlerden hafifçe önde tutulur.
  for (const e of konular.values()) e.agirlik += konuBilinenMi(e.konu) ? 0.6 : 0;
  const kon = [...konular.values()].filter((e) => konuSlug(e.konu)).sort(sirala).slice(0, konuSayisi)
    .map((e) => ({ konu: e.konu, slug: konuSlug(e.konu), agirlik: e.agirlik, neden: konuNedeni(e.konu, e.okundu) }));
  const yaz = [...yazarlar.values()].filter((e) => e.agirlik >= 1.5 || e.puan >= 4 || !e.okundu).sort(sirala).slice(0, yazarSayisi)
    .map((e) => ({ ad: e.ad, anahtar: e.anahtar, puan: e.puan, neden: yazarNedeni(e.ad, e.puan, e.okundu) }));
  return { konular: kon, yazarlar: yaz };
}

/**
 * Aday kitapları süzer ve sıralar.
 * adaylar: [{kitap:{id,...}, neden, skor}]. Rafta olanlar ve "ilgisiz" işaretlenenler çıkarılır,
 * aynı kitap tek kez (en yüksek skorlu neden ile) kalır, nedenlere göre dönüşümlü dizilir.
 */
const kitapAnahtari = (k) => `${normallestir(k.baslik)}|${normallestir(k.yazarlar?.[0] ?? "")}`;

export function oneriSec(adaylar, raf, ilgisiz, azami = 30) {
  const yasak = new Set([...Object.keys(raf || {}), ...(ilgisiz || [])]);
  // Open Library aynı kitabı birden çok "eser" olarak tutabilir: başlık + yazar eşleşmesi de rafta sayılır.
  const raftakiler = new Set(Object.values(raf || {}).map(kitapAnahtari));
  const en = new Map();
  for (const a of adaylar) {
    const id = a?.kitap?.id;
    if (!id || yasak.has(id) || !a.kitap.baslik || raftakiler.has(kitapAnahtari(a.kitap))) continue;
    const eski = en.get(id);
    if (!eski || a.skor > eski.skor) en.set(id, a);
  }
  // Aynı başlık+yazar tek kez: en yüksek skorlu kalır.
  const tekil = new Map();
  for (const a of en.values()) {
    const k = kitapAnahtari(a.kitap);
    if (!tekil.has(k) || a.skor > tekil.get(k).skor) tekil.set(k, a);
  }
  en.clear();
  for (const a of tekil.values()) en.set(a.kitap.id, a);
  const gruplar = new Map();
  for (const a of [...en.values()].sort((x, y) => y.skor - x.skor)) {
    if (!gruplar.has(a.neden)) gruplar.set(a.neden, []);
    gruplar.get(a.neden).push(a);
  }
  const sirali = [...gruplar.values()];
  const cikti = [];
  for (let i = 0; cikti.length < azami && sirali.some((g) => i < g.length); i++) {
    for (const g of sirali) if (i < g.length && cikti.length < azami) cikti.push(g[i]);
  }
  return cikti;
}

/** Keşif kuyruğu: ilk n öneri (kitap + neden). */
export function kesifKuyrugu(oneriler, n = 10) {
  return oneriler.slice(0, n).map((o) => ({ ...o.kitap, neden: o.neden }));
}

/** Konu sonuçları için skor: sıradaki konu daha ağır, listenin başı daha iyi. */
export const konuSkoru = (konuSirasi, i, kapakVar) => 2 - konuSirasi * 0.4 - i * 0.01 + (kapakVar ? 0.1 : 0);
export const yazarSkoru = (puan, i, kapakVar) => (puan >= 4 ? 3 : 1.8) - i * 0.01 + (kapakVar ? 0.1 : 0);
