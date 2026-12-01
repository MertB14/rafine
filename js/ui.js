// Rafine: DOM üreticileri, bildirim, onay penceresi. Veri her zaman textContent ile yazılır.
import { kapakUrl } from "./api.js";
import { tonHesapla, tarihBicimle } from "./util.js";
import { DURUM_ADI } from "./store.js";

const SVG_NS = "http://www.w3.org/2000/svg";

/** Güvenli öğe üretici. `metin` textContent'e gider; hiçbir yerde innerHTML kullanılmaz. */
export function el(etiket, ozellikler = {}, ...cocuklar) {
  const e = document.createElement(etiket);
  for (const [k, v] of Object.entries(ozellikler || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "sinif") e.className = v;
    else if (k === "metin") e.textContent = v;
    else if (k === "olay") for (const [ad, fn] of Object.entries(v)) e.addEventListener(ad, fn);
    else if (k === "ozel") for (const [ad, deger] of Object.entries(v)) e.style.setProperty(ad, deger);
    else if (k === "deger") e.value = v;
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  ekle(e, cocuklar);
  return e;
}
export function ekle(ebeveyn, cocuklar) {
  for (const c of cocuklar.flat()) {
    if (c === null || c === undefined || c === false) continue;
    ebeveyn.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return ebeveyn;
}
export const temizle = (e) => { e.replaceChildren(); return e; };

// ---- ikonlar ----
const IKONLAR = {
  arama: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5",
  ay: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
  gunes: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  ayar: "M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6",
  yildiz: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z",
  x: "M6 6l12 12M18 6L6 18",
  sol: "M15 5l-7 7 7 7",
  sag: "M9 5l7 7-7 7",
  arti: "M12 5v14M5 12h14",
  onay: "M5 12.5l4.5 4.5L19 7.5",
  harici: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  cevrimdisi: "M3 3l18 18M8.5 8.8A10 10 0 0 0 3 12M5.6 15.3A10 10 0 0 1 9.5 12.6M12 19.5h.01M16.5 11a10 10 0 0 1 4.5 3M12 5a14 14 0 0 1 9 3.5",
  indir: "M12 4v11M7 11l5 5 5-5M5 20h14",
  yukle: "M12 16V5M7 9l5-5 5 5M5 20h14",
  cop: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  tekrar: "M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5",
  kitap: "M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10",
  raf: "M4 20V8M9 20V5M14 20V9M17 8l4 11M3 20h18",
  oneri: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z",
  kesif: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z",
  gozKapali: "M3 3l18 18",
};
export function ikon(ad, sinif = "ikon") {
  const s = document.createElementNS(SVG_NS, "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("class", sinif);
  const p = document.createElementNS(SVG_NS, "path");
  p.setAttribute("d", IKONLAR[ad] || "");
  s.append(p);
  return s;
}

// ---- kapak ----
/** Kitap görünümlü yedek kapak + gerçek kapak (yüklenirse üstte). */
export function kapak(kitap, { boyut = "M", sinif = "" } = {}) {
  const k = el("div", { sinif: `kapak ${sinif}`.trim(), ozel: { "--ton": String(tonHesapla(kitap.baslik)) } });
  k.append(el("div", { sinif: "kapak-yedek", "aria-hidden": "true" },
    el("span", { sinif: "kapak-baslik", metin: kitap.baslik }),
    kitap.yazarlar?.[0] ? el("span", { sinif: "kapak-yazar", metin: kitap.yazarlar[0] }) : null));
  const url = kapakUrl(kitap.kapakId, boyut);
  if (url) {
    const img = el("img", { src: url, alt: "", loading: "lazy", decoding: "async", referrerpolicy: "no-referrer" });
    img.addEventListener("error", () => img.remove(), { once: true });
    k.append(img);
  }
  return k;
}

// ---- rozet, yıldız, ilerleme ----
export function durumRozeti(durum) {
  return el("span", { sinif: `rozet rozet-${durum}`, metin: DURUM_ADI[durum] });
}
export function yildizlar(puan) {
  const k = el("span", { sinif: "yildizlar", role: "img", "aria-label": `${puan} yıldız` });
  for (let i = 1; i <= 5; i++) k.append(ikon("yildiz", i <= puan ? "ikon dolu" : "ikon"));
  return k;
}
export function ilerleme(oku, toplam) {
  const yuzde = toplam ? Math.min(100, Math.round((oku / toplam) * 100)) : 0;
  const cubuk = el("div", { sinif: "ilerleme", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(yuzde), "aria-label": "Okuma ilerlemesi" },
    el("span", { sinif: "ilerleme-dolu", ozel: { width: `${yuzde}%` } }));
  return el("div", { sinif: "ilerleme-kutu" }, cubuk, el("span", { sinif: "ilerleme-metin", metin: toplam ? `${oku} / ${toplam} sayfa · %${yuzde}` : `${oku} sayfa` }));
}

/** Izgara kartı: kapak önde, altında başlık ve yazar. */
export function kart(kitap, { kayit, neden, ek } = {}) {
  const dur = kayit?.durum;
  const baglanti = el("a", { sinif: "kart-baglanti", href: `#/kitap/${kitap.id}`, "aria-label": `${kitap.baslik}${kitap.yazarlar?.[0] ? ", " + kitap.yazarlar[0] : ""}` },
    el("div", { sinif: "kart-kapak" }, kapak(kitap), dur ? durumRozeti(dur) : null),
    el("h3", { sinif: "kart-baslik", metin: kitap.baslik }),
    kitap.yazarlar?.length ? el("p", { sinif: "kart-yazar", metin: kitap.yazarlar.slice(0, 2).join(", ") }) : null,
    kitap.yil ? el("p", { sinif: "kart-meta", metin: String(kitap.yil) }) : null);
  const kok = el("article", { sinif: "kart" }, baglanti);
  if (kayit?.durum === "okuyorum") kok.append(ilerleme(kayit.okunanSayfa, kayit.sayfa));
  else if (kayit?.puan) kok.append(yildizlar(kayit.puan));
  if (neden) kok.append(el("p", { sinif: "kart-neden", metin: neden }));
  if (ek) kok.append(ek);
  return kok;
}

export const iskeletKart = () => el("div", { sinif: "kart iskelet-kart", "aria-hidden": "true" },
  el("div", { sinif: "iskelet kapak" }), el("div", { sinif: "iskelet satir" }), el("div", { sinif: "iskelet satir kisa" }));
export function iskeletIzgara(n = 10) {
  const g = el("div", { sinif: "izgara", role: "status", "aria-label": "Yükleniyor" });
  for (let i = 0; i < n; i++) g.append(iskeletKart());
  return g;
}

export function bosEkran({ ikonAdi = "kitap", baslik, metin, eylemler = [] }) {
  return el("div", { sinif: "bos" },
    el("div", { sinif: "bos-ikon" }, ikon(ikonAdi)),
    el("h2", { sinif: "bos-baslik", metin: baslik }),
    metin ? el("p", { sinif: "bos-metin", metin }) : null,
    eylemler.length ? el("div", { sinif: "bos-eylem" }, ...eylemler) : null);
}
export function hataEkrani(mesaj, tekrar) {
  return bosEkran({
    ikonAdi: "cevrimdisi", baslik: "Bir şeyler ters gitti", metin: mesaj,
    eylemler: tekrar ? [el("button", { sinif: "dugme", type: "button", olay: { click: tekrar } }, ikon("tekrar"), "Tekrar dene")] : [],
  });
}
export function hataMesaji(e) {
  if (e?.kod === "zaman") return "Open Library zamanında yanıt vermedi.";
  if (e?.kod === "ag") return navigator.onLine === false ? "Çevrimdışısın. Bağlantı gelince tekrar dene." : "Open Library'ye ulaşılamadı.";
  if (e?.kod === "sunucu") return e.durum === 429 ? "Çok fazla istek gönderildi. Birkaç saniye bekleyip tekrar dene." : "Open Library şu an yanıt vermiyor.";
  return "Beklenmeyen bir hata oluştu.";
}

// ---- bildirim (toast) ----
let bildirimKutusu = null;
export function bildirimKur(kutu) { bildirimKutusu = kutu; }
export function toast(mesaj, { eylem, sure = 5000, kalici = false } = {}) {
  const kutu = bildirimKutusu;
  if (!kutu) return () => {};
  const kapat = () => { t.remove(); if (!kutu.children.length) { try { kutu.hidePopover?.(); } catch { /* yok say */ } } };
  const t = el("div", { sinif: "toast" }, el("span", { sinif: "toast-metin", metin: mesaj }));
  if (eylem) t.append(el("button", { sinif: "toast-dugme", type: "button", metin: eylem.etiket, olay: { click: () => { kapat(); eylem.fn(); } } }));
  t.append(el("button", { sinif: "toast-kapat", type: "button", "aria-label": "Bildirimi kapat", olay: { click: kapat } }, ikon("x")));
  while (kutu.children.length >= 3) kutu.firstChild.remove();
  kutu.append(t);
  try { kutu.hidePopover?.(); kutu.showPopover?.(); } catch { /* popover desteklenmiyor */ }
  if (!kalici) setTimeout(kapat, eylem ? Math.max(sure, 7000) : sure);
  return kapat;
}

// ---- onay penceresi ----
export function onayIste({ baslik, metin, etiket = "Onayla", tehlike = false }) {
  const d = document.getElementById("onay");
  d.querySelector("#onay-baslik").textContent = baslik;
  d.querySelector("#onay-metin").textContent = metin;
  const tamam = d.querySelector("#onay-tamam");
  tamam.textContent = etiket;
  tamam.classList.toggle("tehlike", tehlike);
  return new Promise((coz) => {
    const bitir = () => { d.removeEventListener("close", bitir); coz(d.returnValue === "tamam"); };
    d.returnValue = "";
    d.addEventListener("close", bitir);
    d.showModal();
    d.querySelector("#onay-vazgec").focus();
  });
}

export const tarih = tarihBicimle;
