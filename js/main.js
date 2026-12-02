// Rafine: giriş noktası. Yönlendirme, ekranlar, olaylar.
import * as api from "./api.js";
import * as S from "./store.js";
import * as R from "./recommend.js";
import { genelKonuMu, genisKonuMu, normallestir, debounce, bugun, tarihBicimle, sayiBicimle, konuAdi, idGecerli } from "./util.js";
import { el, ikon, kapak, kart, durumRozeti, ilerleme, iskeletIzgara, bosEkran, hataEkrani, hataMesaji, toast, bildirimKur, onayIste } from "./ui.js";

const $ = (s, k = document) => k.querySelector(s);
const kok = $("#icerik");
const girdi = $("#arama");
const detayPencere = $("#pencere");
const detayIc = $("#pencere-ic");
const ayarPencere = $("#ayarlar");
const BASLIK = "Rafine";

/** Listelerde görülen kitaplar (adres ile açılan ayrıntı için). */
const bilinen = new Map();
const goster = (k) => { bilinen.set(k.id, k); return k; };

// =========================================================== yönlendirme
const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

export function rotaCoz(hash) {
  const h = String(hash || "").replace(/^#\/?/, "");
  const i = h.indexOf("?");
  const yol = i < 0 ? h : h.slice(0, i);
  const p = new URLSearchParams(i < 0 ? "" : h.slice(i + 1));
  const [a, b] = yol.split("/").filter(Boolean).map(dec);
  switch (a) {
    case "ara": return { tip: "ara", q: (p.get("q") || "").slice(0, 200), tur: p.get("tur") === "1", yazar: /^OL\d{1,12}A$/.test(p.get("yazar") || "") ? p.get("yazar") : "", k: p.get("k") === "1" };
    case "raf": return { tip: "raf", durum: S.DURUMLAR.includes(b) ? b : "" };
    case "kitap": return idGecerli(b) ? { tip: "kitap", id: b } : { tip: "bos" };
    case "oneriler": return { tip: "oneriler" };
    case "kesif": return { tip: "kesif" };
    default: return { tip: "bos" };
  }
}
export function aramaHash({ q = "", tur = false, yazar = "", k = false } = {}) {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (yazar) p.set("yazar", yazar);
  if (k) p.set("k", "1");
  if (tur) p.set("tur", "1");
  const s = p.toString();
  return s ? `#/ara?${s}` : "#/ara";
}

let sonHash = location.hash;
let oncekiHash = null;
let gezildi = 0;
let sonSayfa = null; // altta çizili sayfa rotası
let sonSayfaAnahtari = "";
let kirli = false;
let turFiltresi = false;
let sonRaf = "";

const varsayilanHash = () => (S.sayilar().toplam ? "#/raf" : "#/ara");

function git(hash, { degistir = false } = {}) {
  if (location.hash === hash) { yonlendir(); return; }
  if (degistir) { history.replaceState(null, "", hash); sonHash = hash; yonlendir(); }
  else location.hash = hash;
}

window.addEventListener("hashchange", () => {
  gezildi++;
  oncekiHash = sonHash;
  sonHash = location.hash;
  yonlendir();
});

function yonlendir() {
  let r = rotaCoz(location.hash);
  if (r.tip === "bos") { git(varsayilanHash(), { degistir: true }); return; }
  if (r.tip === "raf" && !r.durum) { git(`#/raf/${rafVarsayilani()}`, { degistir: true }); return; }
  if (r.tip === "kitap") {
    if (!sonSayfa) {
      const alt = rotaCoz(varsayilanHash());
      cizSayfa(alt.tip === "raf" ? { tip: "raf", durum: rafVarsayilani() } : alt);
    }
    kitapAc(r.id);
    return;
  }
  detayiBirak();
  cizSayfa(r);
}

function rafVarsayilani() {
  const s = S.sayilar();
  if (sonRaf && s[sonRaf]) return sonRaf;
  return ["okuyorum", "okuyacagim", "okudum"].find((d) => s[d]) || "okuyorum";
}

function sayfaAnahtari(r) { return JSON.stringify(r); }

function cizSayfa(r, { zorla = false } = {}) {
  const anahtar = sayfaAnahtari(r);
  const ayni = anahtar === sonSayfaAnahtari;
  if (ayni && !zorla) return;
  sonSayfa = r;
  sonSayfaAnahtari = anahtar;
  sekmeIsaretle(r.tip);
  if (!ayni) window.scrollTo(0, 0);
  switch (r.tip) {
    case "ara": document.title = (r.q ? `${r.q} · Ara` : "Ara") + ` · ${BASLIK}`; aramaCiz(r); break;
    case "raf": sonRaf = r.durum; document.title = `Rafım · ${S.DURUM_ADI[r.durum]} · ${BASLIK}`; rafCiz(r); break;
    case "oneriler": document.title = `Öneriler · ${BASLIK}`; onerilerCiz(); break;
    case "kesif": document.title = `Keşif · ${BASLIK}`; kesifCiz(); break;
  }
}
function yenidenCiz() { if (sonSayfa) cizSayfa(sonSayfa, { zorla: true }); }

function sekmeIsaretle(tip) {
  for (const a of document.querySelectorAll(".sekme")) {
    if (a.dataset.sekme === tip) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
}

/** Yeniden çizimde odağı data-odak değerine göre korur. */
function odakKoru(fn) {
  const a = document.activeElement;
  const anahtar = a && kok.contains(a) ? a.dataset.odak : null;
  fn();
  if (anahtar) kok.querySelector(`[data-odak="${anahtar}"]`)?.focus({ preventScroll: true });
  else if (a && a !== document.body && !a.isConnected) kok.focus({ preventScroll: true });
}

// =========================================================== ağ ve çevrimdışı şeridi
let apiAg = true;
function cevrimdisiGuncelle() {
  const yok = navigator.onLine === false || !apiAg;
  $("#cevrimdisi").hidden = !yok;
  girdi.placeholder = yok ? "Çevrimdışısın: arama için bağlantı gerekir" : "Kitap, yazar veya ISBN ara…";
}
api.agDinle((ok) => { apiAg = ok; cevrimdisiGuncelle(); });
window.addEventListener("offline", cevrimdisiGuncelle);
window.addEventListener("online", () => { apiAg = true; cevrimdisiGuncelle(); });

// =========================================================== arama
const aramaD = { anahtar: null, r: null, kitaplar: [], toplam: 0, sayfa: 0, durum: "bos", hata: null, ek: false, trend: null, trendDurum: "bos" };
let aramaIstegi = null;

function aramaCiz(r) {
  if (document.activeElement !== girdi) girdi.value = r.yazar ? "" : r.q;
  turFiltresi = r.tur;
  if (!r.q && !r.yazar) { aramaD.anahtar = null; aramaIstegi?.abort(); hosgeldinCiz(); return; }
  const anahtar = JSON.stringify([r.q, r.tur, r.yazar, r.k]);
  aramaD.r = r;
  if (anahtar !== aramaD.anahtar || aramaD.durum === "hata") { aramaD.anahtar = anahtar; aramaBaslat(1); }
  else aramaGoster();
}

async function aramaBaslat(sayfa) {
  aramaIstegi?.abort();
  const c = (aramaIstegi = new AbortController());
  const r = aramaD.r;
  if (sayfa === 1) { aramaD.kitaplar = []; aramaD.toplam = 0; aramaD.durum = "yukleniyor"; } else aramaD.ek = true;
  aramaD.hata = null;
  aramaGoster();
  try {
    const s = await api.ara({ q: r.q, tur: r.tur, yazar: r.yazar, konu: r.k, sayfa, signal: c.signal });
    if (c !== aramaIstegi) return;
    const var_ = new Set(aramaD.kitaplar.map((k) => k.id));
    aramaD.kitaplar.push(...s.kitaplar.filter((k) => !var_.has(k.id)).map(goster));
    aramaD.toplam = s.toplam;
    aramaD.sayfa = sayfa;
    aramaD.durum = "hazir";
  } catch (e) {
    if (api.iptalMi(e) || c !== aramaIstegi) return;
    aramaD.hata = e;
    if (sayfa === 1) aramaD.durum = "hata"; else toast(hataMesaji(e));
  }
  aramaD.ek = false;
  if (sonSayfa?.tip === "ara") aramaGoster();
}

function hosgeldinCiz() {
  const sayfa = el("div", {},
    el("section", { sinif: "karsilama" },
      el("h1", { sinif: "baslik-lg", metin: S.sayilar().toplam ? "Sıradaki kitabını bul" : "Kitabını bul, sıradakini keşfet." }),
      el("p", { metin: "Başlık, yazar veya ISBN ile ara. Bulduğun kitabı Okuyorum, Okuyacağım ya da Okudum rafına ekle; Rafine rafına bakarak sana yeni kitaplar önerir." })),
    el("section", { sinif: "bolum" },
      el("h2", { sinif: "baslik-md", metin: "Bu hafta öne çıkanlar" }),
      el("div", { id: "trend-alan" })));
  kok.replaceChildren(sayfa);
  trendGoster();
  if (aramaD.trendDurum === "bos" || aramaD.trendDurum === "hata") trendYukle();
}
async function trendYukle() {
  aramaD.trendDurum = "yukleniyor"; trendGoster();
  try { aramaD.trend = (await api.trend()).map(goster); aramaD.trendDurum = "hazir"; }
  catch (e) { aramaD.trendDurum = "hata"; aramaD.trendHata = e; }
  if (sonSayfa?.tip === "ara" && !sonSayfa.q && !sonSayfa.yazar) trendGoster();
}
function trendGoster() {
  const alan = $("#trend-alan");
  if (!alan) return;
  if (aramaD.trendDurum === "yukleniyor" || aramaD.trendDurum === "bos") alan.replaceChildren(iskeletIzgara(8));
  else if (aramaD.trendDurum === "hata") alan.replaceChildren(hataEkrani(hataMesaji(aramaD.trendHata), trendYukle));
  else alan.replaceChildren(el("div", { sinif: "izgara" }, ...aramaD.trend.map((k) => kart(k, { kayit: S.al().raf[k.id] }))));
}

function aramaGoster() {
  const r = aramaD.r;
  odakKoru(() => {
    const bilgi = el("p", { sinif: "sonuc-bilgi", "aria-live": "polite" });
    if (aramaD.durum === "yukleniyor") bilgi.textContent = "Aranıyor…";
    else if (aramaD.durum === "hazir") bilgi.textContent = aramaD.toplam ? `${sayiBicimle(aramaD.toplam)} sonuç` : "Sonuç yok";
    const anahtar = el("label", { sinif: "anahtar" },
      el("input", { type: "checkbox", "data-odak": "tur", checked: r.tur, olay: { change: (e) => git(aramaHash({ ...r, tur: e.target.checked }), { degistir: true }) } }),
      el("span", { sinif: "anahtar-iz", "aria-hidden": "true" }), "Sadece Türkçe baskısı olanlar");
    if (r.tur) anahtar.querySelector("input").checked = true;
    const sayfa = el("div", {}, el("div", { sinif: "arac-cubugu" }, bilgi, r.yazar ? null : anahtar));

    if (r.yazar || r.k) {
      sayfa.insertBefore(el("div", { sinif: "arac-cubugu" },
        el("span", { sinif: "filtre-ozeti" }, el("span", { sinif: "gozlem", metin: r.k ? "Konu" : "Yazar" }), el("strong", { metin: r.k ? konuAdi(r.q) : r.q || "Yazarın kitapları" }),
          el("a", { sinif: "cip", href: aramaHash({ q: r.q, tur: r.tur }), metin: "Temizle" }))), sayfa.firstChild);
    }

    if (aramaD.durum === "yukleniyor") sayfa.append(iskeletIzgara(10));
    else if (aramaD.durum === "hata") sayfa.append(hataEkrani(hataMesaji(aramaD.hata), () => aramaBaslat(1)));
    else if (!aramaD.kitaplar.length) {
      sayfa.append(bosEkran({
        ikonAdi: "arama", baslik: "Eşleşen kitap bulunamadı",
        metin: r.tur ? "Türkçe baskı filtresini kapatmayı ya da farklı yazımlarla aramayı dene." : "Yazımı kontrol et, yazar adıyla ya da ISBN ile dene.",
        eylemler: r.tur ? [el("button", { sinif: "dugme", type: "button", olay: { click: () => git(aramaHash({ ...r, tur: false }), { degistir: true }) } }, "Filtreyi kapat")] : [],
      }));
    } else {
      sayfa.append(el("div", { sinif: "izgara" }, ...aramaD.kitaplar.map((k) => kart(k, { kayit: S.al().raf[k.id] }))));
      if (aramaD.kitaplar.length < aramaD.toplam) {
        sayfa.append(el("div", { sinif: "daha-fazla" }, el("button", {
          sinif: "dugme ikincil", type: "button", "data-odak": "daha", disabled: aramaD.ek, olay: { click: () => aramaBaslat(aramaD.sayfa + 1) },
        }, aramaD.ek ? "Yükleniyor…" : "Daha fazla göster")));
      }
    }
    kok.replaceChildren(sayfa);
  });
}

const aramaGir = debounce((v) => {
  const q = v.trim();
  const r = rotaCoz(location.hash);
  git(q ? aramaHash({ q, tur: turFiltresi }) : "#/ara", { degistir: r.tip === "ara" });
}, 350);
girdi.addEventListener("input", () => aramaGir(girdi.value));
girdi.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing) { aramaGir.iptal(); const q = girdi.value.trim(); if (q) git(aramaHash({ q, tur: turFiltresi }), { degistir: rotaCoz(location.hash).tip === "ara" }); }
  if (e.key === "Escape" && girdi.value) { girdi.value = ""; aramaGir(""); }
});

// =========================================================== raf
let rafSirala = "eklenme";
let rafMetin = "";
const SIRALAMALAR = {
  eklenme: (a, b) => b.eklenme.localeCompare(a.eklenme),
  baslik: (a, b) => a.baslik.localeCompare(b.baslik, "tr"),
  yazar: (a, b) => (a.yazarlar[0] || "~").localeCompare(b.yazarlar[0] || "~", "tr") || a.baslik.localeCompare(b.baslik, "tr"),
  puan: (a, b) => b.puan - a.puan || a.baslik.localeCompare(b.baslik, "tr"),
};
const SIRA_ADI = { eklenme: "Eklenme (yeni önce)", baslik: "Başlık (A-Z)", yazar: "Yazar (A-Z)", puan: "Puan (yüksek önce)" };
const BOS_RAF = {
  okuyorum: ["Şu an okuduğun bir kitap yok", "Okumaya başladığında kitabı buraya al; sayfa ilerlemeni burada takip edersin."],
  okuyacagim: ["Okuma listen boş", "Merak ettiğin kitapları buraya ekle. Öneriler ve Keşif sekmesi de buraya kitap taşır."],
  okudum: ["Henüz okuduğun kitap yok", "Bitirdiğin kitapları puanla, not al. Hedefin ve istatistiklerin burada görünür."],
};

function hedefPaneli() {
  const ist = S.istatistik();
  const panel = el("section", { sinif: "panel", "aria-label": `${ist.yil} okuma hedefi ve istatistikler` });
  const sol = el("div", {});
  if (ist.hedef) {
    sol.append(
      el("div", { sinif: "panel-baslik" }, el("span", { sinif: "gozlem", metin: `${ist.yil} okuma hedefi` }),
        el("button", { sinif: "dugme ikincil kucuk", type: "button", olay: { click: () => ayarlariAc(true) } }, "Hedefi değiştir")),
      el("p", { sinif: "hedef-sayi" }, `${ist.okunan} `, el("small", { metin: `/ ${ist.hedef} kitap` })),
      el("div", { sinif: "hedef-cubuk", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(ist.yuzde), "aria-label": "Yıllık hedef ilerlemesi" }, el("span", { ozel: { width: `${ist.yuzde}%` } })),
      el("p", { sinif: "meta", metin: ist.okunan >= ist.hedef ? "Hedefine ulaştın, tebrikler!" : `Hedefe ${ist.kalan} kitap kaldı · %${ist.yuzde}` }));
  } else {
    sol.append(el("span", { sinif: "gozlem", metin: `${ist.yil} okuma hedefi` }),
      el("p", { sinif: "meta", metin: "Bu yıl kaç kitap okumak istediğini belirle, ilerlemeni burada gör." }),
      el("button", { sinif: "dugme ikincil kucuk", type: "button", olay: { click: () => ayarlariAc(true) } }, "Hedef belirle"));
  }
  sol.classList.add("panel-tam");
  const kompakt = el("div", { sinif: "panel-kompakt" },
    ist.hedef
      ? [el("span", { sinif: "kompakt-hedef", metin: `${ist.yil}: ${ist.okunan} / ${ist.hedef} kitap` }),
        el("div", { sinif: "hedef-cubuk", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(ist.yuzde), "aria-label": "Yıllık hedef ilerlemesi" }, el("span", { ozel: { width: `${ist.yuzde}%` } }))]
      : el("button", { sinif: "dugme ikincil kucuk", type: "button", olay: { click: () => ayarlariAc(true) } }, `${ist.yil} hedefi belirle`),
    el("span", { sinif: "meta", metin: `${sayiBicimle(ist.toplamSayfa)} sayfa` }));
  const konular = ist.enCokKonu.filter((t) => !genelKonuMu(t.konu) && !genisKonuMu(t.konu)).slice(0, 3);
  const detay = el("details", { sinif: "panel-detay" }, el("summary", { metin: "İstatistikler" }),
    el("div", { sinif: "istat" },
      el("div", {}, el("strong", { metin: String(ist.okunan) }), el("span", { metin: `${ist.yil}'de okunan` })),
      el("div", {}, el("strong", { metin: sayiBicimle(ist.toplamSayfa) }), el("span", { metin: "sayfa" })),
      el("div", {}, el("strong", { metin: String(ist.toplamOkunan) }), el("span", { metin: "toplam okunan" }))),
    konular.length ? el("div", { sinif: "panel-konu" }, el("span", { sinif: "meta", metin: "En çok okunan konular:" }),
      ...konular.map((t) => el("a", { sinif: "cip", href: aramaHash({ q: t.konu, k: true }), metin: `${konuAdi(t.konu)} · ${t.adet}` }))) : null);
  detay.open = !matchMedia("(max-width: 640px)").matches;
  panel.append(sol, kompakt, detay);
  return panel;
}

function rafCiz(r) {
  const sayi = S.sayilar();
  odakKoru(() => {
    const sayfa = el("div", {});
    if (!sayi.toplam) {
      sayfa.append(el("div", { sinif: "sayfa-baslik" }, el("h1", { sinif: "baslik-lg", metin: "Rafım" })),
        bosEkran({
          ikonAdi: "raf", baslik: "Rafın henüz boş", metin: "Kitap arayıp rafına ekle ya da kayıtlı bir yedeği yükle. Rafın yalnızca bu tarayıcıda durur.",
          eylemler: [el("a", { sinif: "dugme", href: "#/ara" }, ikon("arama"), "Kitap ara"), el("button", { sinif: "dugme ikincil", type: "button", olay: { click: () => ayarlariAc() } }, ikon("yukle"), "Yedekten yükle")],
        }));
      kok.replaceChildren(sayfa);
      return;
    }
    sayfa.append(el("div", { sinif: "sayfa-baslik" }, el("h1", { sinif: "baslik-lg", metin: "Rafım" })), hedefPaneli());
    const sekmeler = el("nav", { sinif: "alt-sekmeler", "aria-label": "Raflar" });
    for (const d of ["okuyorum", "okuyacagim", "okudum"]) {
      const a = el("a", { href: `#/raf/${d}`, "data-odak": `raf-${d}` }, S.DURUM_ADI[d], " ", el("span", { sinif: "sayac", metin: String(sayi[d]) }));
      if (d === r.durum) a.setAttribute("aria-current", "page");
      sekmeler.append(a);
    }
    sayfa.append(sekmeler);
    const arac = el("div", { sinif: "raf-arac" },
      el("input", { sinif: "girdi", type: "search", placeholder: "Rafında ara…", "aria-label": "Rafında ara", "data-odak": "raf-ara", deger: rafMetin, maxlength: "100",
        olay: { input: (e) => { rafMetin = e.target.value; izgara(); } } }),
      el("label", {}, "Sırala",
        el("select", { sinif: "girdi", "data-odak": "raf-sira", olay: { change: (e) => { rafSirala = e.target.value; izgara(); } } },
          ...Object.entries(SIRA_ADI).map(([k, v]) => el("option", { value: k, selected: k === rafSirala, metin: v })))));
    const alan = el("div", {});
    sayfa.append(arac, alan);
    const izgara = () => {
      const t = normallestir(rafMetin).split(" ").filter(Boolean);
      const liste = S.rafListesi(r.durum)
        .filter((k) => { const h = normallestir([k.baslik, k.ozgunBaslik, ...k.yazarlar, ...k.konular].join(" ")); return t.every((x) => h.includes(x)); })
        .sort(SIRALAMALAR[rafSirala]);
      if (!liste.length) {
        const [b, m] = rafMetin ? ["Eşleşen kitap yok", "Aramayı değiştir ya da temizle."] : BOS_RAF[r.durum];
        alan.replaceChildren(bosEkran({ ikonAdi: "kitap", baslik: b, metin: m, eylemler: rafMetin ? [] : [el("a", { sinif: "dugme", href: "#/ara" }, ikon("arama"), "Kitap ara")] }));
      } else alan.replaceChildren(el("div", { sinif: "izgara" }, ...liste.map((k) => kart(goster(k), { kayit: k }))));
    };
    izgara();
    kok.replaceChildren(sayfa);
  });
}

// =========================================================== öneriler
const oneriD = { imza: "", durum: "bos", adaylar: [], plan: null, trend: false, hata: null };
let oneriIstegi = null;

function planImzasi(p) { return JSON.stringify([p.konular.map((k) => k.slug), p.yazarlar.map((y) => y.anahtar || y.ad)]); }

/** Rafa göre aday kitapları API'den toplar. Durumu oneriD'de tutar. */
async function oneriHazirla(zorla = false) {
  const plan = R.plan(S.al().raf);
  const imza = planImzasi(plan);
  if (!zorla && oneriD.durum === "hazir" && oneriD.imza === imza) return;
  if (oneriD.durum === "yukleniyor" && oneriD.imza === imza && oneriD.bekleyen) return oneriD.bekleyen;
  oneriIstegi?.abort();
  const c = (oneriIstegi = new AbortController());
  oneriD.imza = imza; oneriD.plan = plan; oneriD.durum = "yukleniyor"; oneriD.hata = null;
  const is = (async () => {
    const adaylar = [];
    let hata = null, tamam = 0;
    const gorevler = [];
    if (!plan.konular.length && !plan.yazarlar.length) {
      oneriD.trend = true;
      gorevler.push(api.trend({ signal: c.signal }).then((l) => l.forEach((k, j) => adaylar.push({ kitap: k, neden: "Bu hafta öne çıkanlar", skor: 1 - j * 0.01 }))));
    } else {
      oneriD.trend = false;
      plan.konular.forEach((k, i) => gorevler.push(api.konuKitaplari(k.slug, { signal: c.signal })
        .then((l) => l.forEach((b, j) => adaylar.push({ kitap: b, neden: k.neden, skor: R.konuSkoru(i, j, !!b.kapakId) })))));
      plan.yazarlar.forEach((y) => gorevler.push(api.yazarKitaplari({ anahtar: y.anahtar, ad: y.ad }, { signal: c.signal })
        .then((l) => l.forEach((b, j) => adaylar.push({ kitap: b, neden: y.neden, skor: R.yazarSkoru(y.puan, j, !!b.kapakId) })))));
    }
    for (const s of await Promise.allSettled(gorevler)) { if (s.status === "fulfilled") tamam++; else if (!api.iptalMi(s.reason)) hata = s.reason; }
    if (c !== oneriIstegi) return;
    adaylar.forEach((a) => goster(a.kitap));
    oneriD.adaylar = adaylar;
    oneriD.bekleyen = null;
    if (!tamam && hata) { oneriD.durum = "hata"; oneriD.hata = hata; } else oneriD.durum = "hazir";
  })();
  oneriD.bekleyen = is;
  return is;
}
const oneriListesi = (azami = 24) => R.oneriSec(oneriD.adaylar, S.al().raf, S.al().ilgisiz, azami);

async function onerilerCiz(zorla = false) {
  oneriGoster();
  await oneriHazirla(zorla);
  if (sonSayfa?.tip === "oneriler") oneriGoster();
}

function rafaEkle(kitap, dur = "okuyacagim") {
  const k = S.durumAyarla(kitap, dur);
  if (!k) { toast("Kitap rafa eklenemedi."); return null; }
  toast(`“${kitap.baslik}” ${S.DURUM_ADI[dur]} rafına eklendi.`, { eylem: { etiket: "Geri al", fn: () => S.rafaKaldir(kitap.id) } });
  return k;
}
function ilgisizYap(kitap) {
  S.ilgisizYap(kitap.id);
  toast("Bu kitabı bir daha önermeyeceğiz.", { eylem: { etiket: "Geri al", fn: () => S.ilgisizGeriAl(kitap.id) } });
}

function oneriGoster() {
  odakKoru(() => {
    const sayfa = el("div", {});
    sayfa.append(el("div", { sinif: "sayfa-baslik" }, el("h1", { sinif: "baslik-lg", metin: "Öneriler" }),
      el("button", { sinif: "dugme ikincil kucuk", type: "button", disabled: oneriD.durum === "yukleniyor", olay: { click: () => { oneriD.durum = "bos"; onerilerCiz(true); } } }, ikon("tekrar"), "Yenile")));
    if (oneriD.durum === "yukleniyor" || oneriD.durum === "bos") sayfa.append(el("p", { sinif: "meta", metin: "Rafına bakılıyor…", "aria-live": "polite" }), iskeletIzgara(10));
    else if (oneriD.durum === "hata") sayfa.append(hataEkrani(hataMesaji(oneriD.hata), () => { oneriD.durum = "bos"; onerilerCiz(true); }));
    else {
      const p = oneriD.plan;
      if (oneriD.trend) {
        sayfa.append(el("p", { sinif: "meta", metin: S.sayilar().toplam ? "Rafındaki kitaplardan yeterli ipucu çıkmadı, şimdilik haftanın öne çıkanları." : "Rafına birkaç kitap ekle, öneriler kişiselleşsin. Şimdilik bu haftanın öne çıkanları." }));
      } else {
        const parcalar = [];
        if (p.konular.length) parcalar.push(`Konular: ${p.konular.map((k) => konuAdi(k.konu)).join(", ")}`);
        if (p.yazarlar.length) parcalar.push(`Yazarlar: ${p.yazarlar.map((y) => y.ad).join(", ")}`);
        sayfa.append(el("p", { sinif: "meta", metin: `Rafına göre hazırlandı. ${parcalar.join(" · ")}` }));
      }
      const liste = oneriListesi();
      if (!liste.length) {
        sayfa.append(bosEkran({ ikonAdi: "oneri", baslik: "Şimdilik yeni öneri yok", metin: "Önerilenlerin hepsi zaten rafında ya da ilgisiz işaretli. Rafına başka kitaplar ekleyip yenile.", eylemler: [el("a", { sinif: "dugme", href: "#/ara" }, "Kitap ara")] }));
      } else {
        sayfa.append(el("div", { sinif: "izgara" }, ...liste.map((o) => kart(o.kitap, {
          neden: o.neden,
          ek: el("div", { sinif: "kart-eylem" },
            el("button", { sinif: "dugme kucuk", type: "button", "aria-label": `Okuyacağım listesine ekle: ${o.kitap.baslik}`, olay: { click: () => rafaEkle(o.kitap) } }, ikon("arti"), "Listeme ekle"),
            el("button", { sinif: "dugme ikincil kucuk", type: "button", "aria-label": `${o.kitap.baslik}: İlgilenmiyorum`, olay: { click: () => ilgisizYap(o.kitap) } }, "İlgilenmiyorum")),
        }))));
      }
    }
    kok.replaceChildren(sayfa);
  });
}

// =========================================================== keşif
let kesifYukleniyor = false;
let kesifHata = null;
let kesifGorulen = new Set();

function kesifTemizle() {
  const d = S.al();
  const { kuyruk, konum } = d.kesif;
  const gecerli = (k) => !d.raf[k.id] && !d.ilgisiz.includes(k.id);
  const yeni = kuyruk.filter(gecerli);
  if (yeni.length === kuyruk.length) return;
  const yeniKonum = kuyruk.slice(0, konum).filter(gecerli).length;
  S.kesifAyarla(yeni, yeniKonum);
}

async function kesifKur() {
  kesifYukleniyor = true; kesifHata = null; kesifGoster();
  try {
    oneriD.durum = oneriD.durum === "hazir" ? "hazir" : "bos";
    await oneriHazirla(false);
    if (oneriD.durum === "hata") throw oneriD.hata;
    let aday = oneriListesi(40).filter((o) => !kesifGorulen.has(o.kitap.id));
    if (aday.length < 3) aday = oneriListesi(40);
    S.kesifAyarla(R.kesifKuyrugu(aday, 10), 0);
  } catch (e) { kesifHata = e; }
  kesifYukleniyor = false;
  if (sonSayfa?.tip === "kesif") kesifGoster();
}

function kesifCiz() {
  kesifTemizle();
  if (!S.al().kesif.kuyruk.length && !kesifYukleniyor && !kesifHata) { kesifKur(); return; }
  kesifGoster();
}

function kesifGit(n) {
  const { kuyruk, konum } = S.al().kesif;
  S.kesifAyarla(kuyruk, Math.min(Math.max(0, konum + n), kuyruk.length));
}

function kesifGoster() {
  const { kuyruk, konum } = S.al().kesif;
  odakKoru(() => {
    const sayfa = el("div", {});
    sayfa.append(el("div", { sinif: "sayfa-baslik" }, el("h1", { sinif: "baslik-lg", metin: "Keşif" })));
    if (kesifYukleniyor) {
      sayfa.append(el("p", { sinif: "meta", metin: "Kuyruğun hazırlanıyor…", "aria-live": "polite" }), el("div", { sinif: "kesif", role: "status", "aria-label": "Yükleniyor" },
        el("div", { sinif: "iskelet kapak" }), el("div", { sinif: "kesif-bilgi" }, el("div", { sinif: "iskelet satir" }), el("div", { sinif: "iskelet satir kisa" }))));
    } else if (kesifHata) {
      sayfa.append(hataEkrani(hataMesaji(kesifHata), () => { kesifHata = null; kesifKur(); }));
    } else if (!kuyruk.length || konum >= kuyruk.length) {
      sayfa.append(bosEkran({
        ikonAdi: "kesif", baslik: kuyruk.length ? "Kuyruk bitti" : "Gösterecek kitap yok",
        metin: kuyruk.length ? "Önerilen kitapların hepsine baktın. Yeni bir kuyruk hazırlayabilirsin." : "Rafına birkaç kitap ekleyip yeni bir kuyruk hazırla.",
        eylemler: [el("button", { sinif: "dugme", type: "button", "data-odak": "yeni-kuyruk", olay: { click: () => { kuyruk.forEach((x) => kesifGorulen.add(x.id)); S.kesifAyarla([], 0); kesifKur(); } } }, ikon("tekrar"), "Yeni kuyruk")].concat(konum > 0 ? [el("button", { sinif: "dugme ikincil", type: "button", olay: { click: () => kesifGit(-1) } }, "Önceki kitaba dön")] : []),
      }));
    } else {
      const k = kuyruk[konum];
      goster(k);
      sayfa.append(el("div", { sinif: "kesif-gezin" },
        el("button", { sinif: "dugme ikincil", type: "button", disabled: konum === 0, "data-odak": "onceki", olay: { click: () => kesifGit(-1) } }, ikon("sol"), "Önceki"),
        el("span", { sinif: "kesif-sayac", "aria-live": "polite", metin: `${konum + 1} / ${kuyruk.length}` }),
        el("button", { sinif: "dugme ikincil", type: "button", "data-odak": "sonraki", olay: { click: () => kesifGit(1) } }, "Sonraki", ikon("sag"))));
      const ozet = el("p", { sinif: "okuma", metin: "" });
      const bilgi = el("div", { sinif: "kesif-bilgi" },
        k.neden ? el("span", { sinif: "kesif-neden", metin: k.neden }) : null,
        el("h2", { sinif: "baslik-lg", metin: k.baslik }),
        k.yazarlar.length ? el("p", { sinif: "kesif-yazar", metin: k.yazarlar.join(", ") }) : null,
        el("p", { sinif: "meta", metin: [k.yil, k.sayfa ? `${k.sayfa} sayfa` : null].filter(Boolean).join(" · ") }),
        ozet,
        el("div", { sinif: "kesif-eylem" },
          el("button", { sinif: "dugme", type: "button", "data-odak": "ekle", "aria-label": `Okuyacağım listesine ekle: ${k.baslik}`, olay: { click: () => kesifEkle(k, true) } }, ikon("arti"), "Listeme ekle"),
          el("button", { sinif: "dugme ikincil", type: "button", "data-odak": "ilgisiz", olay: { click: () => kesifEkle(k, false) } }, "İlgilenmiyorum"),
          el("a", { sinif: "dugme ikincil", href: `#/kitap/${k.id}` }, "Ayrıntı")));
      sayfa.append(el("div", { sinif: "kesif" }, kapak(k, { boyut: "L" }), bilgi));
      api.eser(k.id).then((e) => { if (e.aciklama && ozet.isConnected) ozet.textContent = e.aciklama.length > 420 ? e.aciklama.slice(0, 420).replace(/\s+\S*$/, "") + "…" : e.aciklama; }).catch(() => {});
    }
    kok.replaceChildren(sayfa);
  });
}

function kesifEkle(k, ekleme) {
  // Store aboneliği kuyruğu temizler (kesifTemizle); konum aynı kalarak sıradaki kitaba geçilir.
  if (ekleme) rafaEkle(k); else ilgisizYap(k);
}

// =========================================================== kitap ayrıntısı (pencere)
const detay = { id: null, kitap: null, eser: null, eserDurum: "bos", durum: "yukleniyor", token: 0 };
let detayIstegi = null;

function detayiBirak() {
  detayIstegi?.abort();
  detay.id = null; detay.token++;
  if (detayPencere.open) detayPencere.close();
}

async function kitapAc(id) {
  if (detay.id === id && detayPencere.open) return;
  detayIstegi?.abort();
  const c = (detayIstegi = new AbortController());
  const token = ++detay.token;
  Object.assign(detay, { id, kitap: S.al().raf[id] || bilinen.get(id) || null, eser: null, eserDurum: "yukleniyor", durum: "yukleniyor" });
  if (detay.kitap) detay.durum = "hazir";
  if (!detayPencere.open) detayPencere.showModal();
  detayCiz();
  const gecerli = () => token === detay.token;

  if (!detay.kitap) {
    try {
      const k = await api.kitapGetir(id, { signal: c.signal });
      if (!gecerli()) return;
      if (!k) { detay.durum = "yok"; detayCiz(); return; }
      detay.kitap = goster(k);
    } catch (e) {
      if (api.iptalMi(e) || !gecerli()) return;
      detay.durum = "hata"; detay.hata = e; detayCiz(); return;
    }
  }
  detay.durum = "hazir";
  document.title = `${detay.kitap.baslik} · ${BASLIK}`;
  detayCiz();

  // Özet ve konular
  api.eser(id, { signal: c.signal }).then((e) => {
    if (!gecerli()) return;
    detay.eser = e; detay.eserDurum = "hazir";
    if (!detay.kitap.konular?.length && e.konular.length) { detay.kitap = { ...detay.kitap, konular: e.konular }; S.metaTamamla(id, detay.kitap); }
    detayCiz();
  }).catch((e) => { if (api.iptalMi(e) || !gecerli()) return; detay.eserDurum = "hata"; detayCiz(); });

  // Türkçe adı bilinmeyen kitap (rafta olsa da): Türkçe baskı başlığı aranır; raftaki kayıt da yükseltilir
  if (!detay.kitap.ozgunBaslik) {
    api.kitapGetir(id, { signal: c.signal }).then((t) => {
      if (!gecerli() || !t?.ozgunBaslik) return;
      const yeni = { baslik: t.baslik, ozgunBaslik: t.ozgunBaslik, kapakId: t.kapakId ?? detay.kitap.kapakId };
      if (S.al().raf[id]) S.guncelle(id, yeni);
      detay.kitap = goster({ ...detay.kitap, ...yeni });
      document.title = `${detay.kitap.baslik} · ${BASLIK}`;
      detayCiz();
    }).catch(() => {});
  }

  // Eksik meta (sayfa, yıl, yazar) tamamlanır
  const k = detay.kitap;
  if (k.sayfa == null || !k.yazarlar?.length || k.yil == null) {
    api.kitapGetir(id, { signal: c.signal }).then((tam) => {
      if (!gecerli() || !tam) return;
      const yeni = { ...k };
      for (const a of ["yazarlar", "yazarAnahtarlari", "kapakId", "yil", "sayfa", "konular"]) {
        const bos = yeni[a] == null || (Array.isArray(yeni[a]) && !yeni[a].length);
        if (bos && tam[a] != null) yeni[a] = tam[a];
      }
      detay.kitap = { ...detay.kitap, ...yeni };
      S.metaTamamla(id, detay.kitap);
      goster(detay.kitap);
      detayCiz();
    }).catch(() => {});
  }
}

detayPencere.addEventListener("close", () => {
  detayIstegi?.abort();
  detay.id = null; detay.token++;
  const r = rotaCoz(location.hash);
  if (r.tip !== "kitap") return;
  // Kullanıcı kapattı: geçmişte uygulama içi bir önceki sayfa varsa oraya dön.
  const onceki = oncekiHash ? rotaCoz(oncekiHash) : null;
  if (gezildi > 0 && onceki && onceki.tip !== "kitap" && onceki.tip !== "bos") history.back();
  else git(sonSayfa ? hashOlustur(sonSayfa) : varsayilanHash(), { degistir: true });
  if (kirli) { kirli = false; yenidenCiz(); }
});

function hashOlustur(r) {
  switch (r.tip) {
    case "ara": return aramaHash(r);
    case "raf": return `#/raf/${r.durum}`;
    case "oneriler": return "#/oneriler";
    case "kesif": return "#/kesif";
    default: return varsayilanHash();
  }
}

function kapatUst(baslik) {
  return el("div", { sinif: "pencere-ust" }, el("span", { sinif: "gozlem", metin: baslik }),
    el("button", { sinif: "ikon-dugme", type: "button", "aria-label": "Kapat", "data-odak": "kapat", olay: { click: () => detayPencere.close() } }, ikon("x")));
}

function detayCiz() {
  const odakli = document.activeElement;
  const odak = odakli && detayIc.contains(odakli) ? odakli.dataset.odak : null;
  const parca = [];
  if (detay.durum === "yukleniyor" || (detay.durum !== "hazir" && !detay.kitap)) {
    if (detay.durum === "hata") parca.push(kapatUst("Kitap"), hataEkrani(hataMesaji(detay.hata), () => kitapAc(detay.id)));
    else if (detay.durum === "yok") parca.push(kapatUst("Kitap"), bosEkran({ ikonAdi: "kitap", baslik: "Kitap bulunamadı", metin: "Bu adreste bir kitap yok ya da Open Library'den kaldırılmış.", eylemler: [el("a", { sinif: "dugme", href: "#/ara" }, "Kitap ara")] }));
    else parca.push(kapatUst("Kitap"), el("div", { sinif: "detay-ust", role: "status", "aria-label": "Yükleniyor" }, el("div", { sinif: "iskelet kapak" }), el("div", { sinif: "yukleniyor-satirlar" }, el("div", { sinif: "iskelet satir" }), el("div", { sinif: "iskelet satir kisa" }))));
    detayIc.replaceChildren(...parca);
    detayIc.querySelector("[data-odak=kapat]")?.focus();
    return;
  }
  const k = detay.kitap;
  const kayit = S.al().raf[k.id];
  const yazarlar = el("p", { sinif: "detay-yazar" });
  (k.yazarlar || []).forEach((ad, i) => {
    if (i) yazarlar.append(", ");
    const anahtar = k.yazarAnahtarlari?.[i];
    yazarlar.append(anahtar ? el("a", { href: aramaHash({ q: ad, yazar: anahtar }), metin: ad, title: `${ad} kitapları` }) : document.createTextNode(ad));
  });
  const meta = el("div", { sinif: "detay-meta" },
    k.yil ? el("span", { metin: `İlk yayın: ${k.yil}` }) : null,
    k.sayfa ? el("span", { metin: `${k.sayfa} sayfa` }) : null,
    kayit ? durumRozeti(kayit.durum) : null);

  const ust = el("div", { sinif: "detay-ust" }, kapak(k, { boyut: "L" }),
    el("div", { sinif: "detay-bilgi" }, el("h2", { id: "pencere-baslik", sinif: "baslik-lg", metin: k.baslik }),
      k.ozgunBaslik && k.ozgunBaslik !== k.baslik ? el("p", { sinif: "meta detay-ozgun", metin: `Özgün adı: ${k.ozgunBaslik}` }) : null,
      k.yazarlar?.length ? yazarlar : null, meta));

  // raf durumu
  const dugmeler = el("div", { sinif: "durum-dugmeleri", role: "group", "aria-label": "Raf durumu" },
    ...["okuyacagim", "okuyorum", "okudum"].map((d) => el("button", {
      type: "button", "data-durum": d, "data-odak": `durum-${d}`, "aria-pressed": String(kayit?.durum === d),
      olay: { click: () => detayDurum(d) },
    }, S.DURUM_ADI[d])));
  const durumBolumu = el("section", { sinif: "detay-bolum" }, el("h3", { sinif: "baslik-sm", metin: kayit ? "Rafındaki durumu" : "Rafına ekle" }), dugmeler);
  if (kayit) durumBolumu.append(kisiselBolum(kayit));

  const bolumler = [kapatUst("Kitap"), ust, durumBolumu];

  // özet
  const ozet = el("section", { sinif: "detay-bolum" }, el("h3", { sinif: "baslik-sm", metin: "Özet" }));
  if (detay.eserDurum === "yukleniyor") ozet.append(el("div", { sinif: "yukleniyor-satirlar", role: "status", "aria-label": "Özet yükleniyor" }, el("div", { sinif: "iskelet satir" }), el("div", { sinif: "iskelet satir" }), el("div", { sinif: "iskelet satir kisa" })));
  else if (detay.eserDurum === "hata") ozet.append(el("p", { sinif: "meta", metin: "Özet yüklenemedi. " }, ), el("button", { sinif: "dugme ikincil kucuk", type: "button", olay: { click: () => { detay.eserDurum = "yukleniyor"; detayCiz(); api.eser(detay.id).then((e) => { detay.eser = e; detay.eserDurum = "hazir"; detayCiz(); }).catch(() => { detay.eserDurum = "hata"; detayCiz(); }); } } }, "Tekrar dene"));
  else if (detay.eser?.aciklama) ozet.append(el("div", { sinif: "okuma" }, ...detay.eser.aciklama.split(/\n{2,}/).map((p) => el("p", { metin: p.replace(/\n/g, " ") }))));
  else ozet.append(el("p", { sinif: "meta", metin: "Bu kitap için Open Library'de özet yok." }));
  bolumler.push(ozet);

  const konular = (k.konular?.length ? k.konular : detay.eser?.konular || []).slice(0, 8);
  if (konular.length) bolumler.push(el("section", { sinif: "detay-bolum" }, el("h3", { sinif: "baslik-sm", metin: "Konular" }),
    el("div", { sinif: "cipler" }, ...konular.map((t) => el("a", { sinif: "cip", href: aramaHash({ q: t, k: true }), metin: konuAdi(t) })))));

  const alt = el("div", { sinif: "alt-eylemler" },
    el("a", { sinif: "dugme ikincil", href: api.kitapUrl(k.id), target: "_blank", rel: "noopener noreferrer" }, ikon("harici"), "Open Library'de aç"));
  if (kayit) alt.append(el("button", { sinif: "dugme metin", type: "button", "data-odak": "kaldir", olay: { click: detayKaldir } }, ikon("cop"), "Raftan kaldır"));
  bolumler.push(alt);

  detayIc.replaceChildren(...bolumler);
  if (odak) detayIc.querySelector(`[data-odak="${odak}"]`)?.focus({ preventScroll: true });
  else if (!detayIc.contains(document.activeElement)) detayIc.querySelector("[data-odak=kapat]")?.focus({ preventScroll: true });
}

function kisiselBolum(kayit) {
  const id = kayit.id;
  const kaydet = (alanlar) => { const k = S.guncelle(id, alanlar); if (k) detay.kitap = { ...detay.kitap, ...k }; return k; };
  const kutu = el("div", { sinif: "kisisel" });

  // puan
  const puan = el("div", {}, el("span", { sinif: "alan", id: "puan-etiket", metin: "Puanın" }));
  const satir = el("div", { sinif: "puan-satir", role: "radiogroup", "aria-labelledby": "puan-etiket" });
  for (let i = 1; i <= 5; i++) {
    satir.append(el("button", {
      sinif: `puan-yildiz${i <= kayit.puan ? " dolu" : ""}`, type: "button", role: "radio", "aria-checked": String(i === kayit.puan),
      "aria-label": `${i} yıldız`, "data-odak": `puan-${i}`, tabindex: i === (kayit.puan || 1) ? "0" : "-1",
      olay: { click: () => { kaydet({ puan: i === kayit.puan ? 0 : i }); detayCiz(); }, keydown: (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); kaydet({ puan: Math.min(5, (kayit.puan || 0) + 1) }); detayCiz(); }
        if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); kaydet({ puan: Math.max(0, (kayit.puan || 1) - 1) }); detayCiz(); }
      } },
    }, ikon("yildiz")));
  }
  if (kayit.puan) satir.append(el("span", { sinif: "meta", metin: `${kayit.puan} / 5` }));
  puan.append(satir);
  kutu.append(puan);

  // sayfa ilerlemesi
  if (kayit.durum === "okuyorum" || kayit.sayfa) {
    const ilerlemeAlan = el("div", {});
    const goster_ = () => ilerlemeAlan.replaceChildren(kayit.sayfa ? ilerleme(S.al().raf[id]?.okunanSayfa ?? 0, kayit.sayfa) : el("span", { sinif: "meta", metin: `${S.al().raf[id]?.okunanSayfa ?? 0} sayfa okundu` }));
    goster_();
    kutu.append(el("div", {}, el("label", { sinif: "alan", for: "sayfa-girdi", metin: kayit.sayfa ? `Okunan sayfa (toplam ${kayit.sayfa})` : "Okunan sayfa" }),
      el("div", { sinif: "sayfa-satir" }, el("input", {
        id: "sayfa-girdi", sinif: "girdi", type: "number", inputmode: "numeric", min: "0", max: String(kayit.sayfa || 100000), deger: String(kayit.okunanSayfa),
        olay: { change: (e) => { const v = Math.max(0, Math.min(kayit.sayfa || 100000, parseInt(e.target.value, 10) || 0)); e.target.value = String(v); kaydet({ okunanSayfa: v }); goster_(); } },
      })), ilerlemeAlan));
  }

  // tarihler
  const tarih = (alan, etiket, deger) => el("div", {}, el("label", { sinif: "alan", for: `t-${alan}`, metin: etiket }),
    el("input", { id: `t-${alan}`, sinif: "girdi", type: "date", deger, max: "2200-12-31", olay: { change: (e) => kaydet({ [alan]: e.target.value || "" }) } }));
  kutu.append(el("div", { sinif: "tarih-satir" }, tarih("baslama", "Başlama tarihi", kayit.baslama), tarih("bitis", "Bitiş tarihi", kayit.bitis)));
  if (kayit.baslama || kayit.bitis) kutu.append(el("p", { sinif: "meta", metin: [kayit.baslama && `Başladın: ${tarihBicimle(kayit.baslama)}`, kayit.bitis && `Bitirdin: ${tarihBicimle(kayit.bitis)}`].filter(Boolean).join(" · ") }));

  // not
  const kaydetNot = debounce((v) => kaydet({ not: v }), 500);
  kutu.append(el("div", {}, el("label", { sinif: "alan", for: "not-girdi", metin: "Notların" }),
    el("textarea", { id: "not-girdi", sinif: "girdi", maxlength: "5000", rows: "4", placeholder: "Alıntılar, düşünceler, hatırlatmalar…", "data-odak": "not", deger: kayit.not,
      olay: { input: (e) => kaydetNot(e.target.value), change: (e) => { kaydetNot.iptal(); kaydet({ not: e.target.value }); } } })));
  return kutu;
}

function detayDurum(d) {
  const k = detay.kitap;
  const onceki = S.al().raf[k.id];
  if (onceki?.durum === d) return;
  const sonuc = S.durumAyarla(k, d);
  if (!sonuc) { toast("Kitap rafa eklenemedi."); return; }
  detay.kitap = { ...k, ...sonuc };
  toast(onceki ? `Durum: ${S.DURUM_ADI[d]}` : `“${k.baslik}” ${S.DURUM_ADI[d]} rafına eklendi.`);
  detayCiz();
}
function detayKaldir() {
  const eski = S.rafaKaldir(detay.id);
  if (!eski) return;
  toast(`“${eski.baslik}” raftan kaldırıldı.`, { eylem: { etiket: "Geri al", fn: () => { S.kaydiGeriYukle(eski); if (detay.id === eski.id) detayCiz(); } } });
  detayCiz();
}

// arka plana tıklayınca kapat (metin seçimi sürüklemesini yok say)
for (const d of [detayPencere, ayarPencere]) {
  let basladi = false;
  d.addEventListener("pointerdown", (e) => { basladi = e.target === d; });
  d.addEventListener("click", (e) => { if (e.target === d && basladi) d.close(); });
}
for (const b of document.querySelectorAll("[data-kapat]")) b.addEventListener("click", () => b.closest("dialog").close());

// =========================================================== ayarlar ve yedek
function ayarlariAc(hedefOdak = false) {
  const d = S.al();
  for (const r of ayarPencere.querySelectorAll("[name=tema-sec]")) r.checked = r.value === d.tema;
  const yil = new Date().getFullYear();
  $("#hedef-etiket").textContent = `${yil} yıllık hedef (kitap)`;
  $("#hedef-girdi").value = d.hedef[String(yil)] || "";
  $("#yedek-sonuc").textContent = "";
  ayarPencere.showModal();
  if (hedefOdak) $("#hedef-girdi").focus();
}
$("#ayar-ac").addEventListener("click", () => ayarlariAc());
$("#yedek-indir").replaceChildren(ikon("indir"), "Rafı indir");
$("#yedek-yukle").replaceChildren(ikon("yukle"), "Yedekten yükle");

for (const r of ayarPencere.querySelectorAll("[name=tema-sec]")) r.addEventListener("change", () => S.temaAyarla(r.value));
$("#hedef-girdi").addEventListener("change", (e) => {
  const yil = new Date().getFullYear();
  const n = parseInt(e.target.value, 10);
  if (!e.target.value || n === 0) { S.hedefAyarla(yil, 0); toast("Okuma hedefi kaldırıldı."); }
  else if (S.hedefAyarla(yil, n)) toast(`${yil} hedefi: ${n} kitap.`);
  else { toast("Hedef 1 ile 1000 arasında olmalı."); e.target.value = S.al().hedef[String(yil)] || ""; }
});

$("#yedek-indir").addEventListener("click", () => {
  const blob = new Blob([S.yedekMetni()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = el("a", { href: url, download: `rafine-yedek-${bugun()}.json` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  $("#yedek-sonuc").textContent = `${S.sayilar().toplam} kitaplık yedek indirildi.`;
});
$("#yedek-yukle").addEventListener("click", () => $("#yedek-dosya").click());
$("#yedek-dosya").addEventListener("change", async (e) => {
  const dosya = e.target.files[0];
  e.target.value = "";
  const sonuc = $("#yedek-sonuc");
  if (!dosya) return;
  if (dosya.size > S.SINIR.dosyaBayt) { sonuc.textContent = "Dosya çok büyük (en fazla 5 MB)."; return; }
  const mod = ayarPencere.querySelector("[name=yedek-mod]:checked").value;
  if (mod === "degistir" && !(await onayIste({ baslik: "Rafı yedekle değiştir?", metin: "Mevcut rafın, notların ve hedeflerin silinip yedektekiyle değiştirilecek. Önce rafını indirmeni öneririz.", etiket: "Değiştir", tehlike: true }))) return;
  let metin;
  try { metin = await dosya.text(); } catch { sonuc.textContent = "Dosya okunamadı."; return; }
  const s = S.iceAktar(metin, mod);
  if (s.hata) { sonuc.textContent = s.hata; return; }
  const parcalar = [`${s.eklenen} kitap eklendi`];
  if (s.guncellenen) parcalar.push(`${s.guncellenen} güncellendi`);
  if (s.atlanan) parcalar.push(`${s.atlanan} geçersiz kayıt atlandı`);
  sonuc.textContent = parcalar.join(", ") + ".";
  toast(sonuc.textContent);
  if (!s.kaydedildi) depolamaHatasi();
});
$("#hepsini-sil").addEventListener("click", async () => {
  const ok = await onayIste({ baslik: "Tüm veriler silinsin mi?", metin: "Raf, notlar, puanlar, okuma hedefi ve tercihlerin bu tarayıcıdan silinecek. Bu işlem geri alınamaz. Önce rafını indirmeni öneririz.", etiket: "Hepsini sil", tehlike: true });
  if (!ok) return;
  S.tumunuSil();
  oneriD.durum = "bos"; oneriD.adaylar = []; aramaD.anahtar = null;
  ayarPencere.close();
  toast("Tüm veriler silindi.");
});

// =========================================================== tema
const koyuMedya = matchMedia("(prefers-color-scheme: dark)");
function temaUygula() {
  const t = S.al().tema;
  const kok_ = document.documentElement;
  if (t === "acik") kok_.setAttribute("data-theme", "light");
  else if (t === "koyu") kok_.setAttribute("data-theme", "dark");
  else kok_.removeAttribute("data-theme");
  const koyu = t === "koyu" || (t === "sistem" && koyuMedya.matches);
  const dugme = $("#tema");
  dugme.replaceChildren(ikon(koyu ? "gunes" : "ay"));
  dugme.setAttribute("aria-label", koyu ? "Açık temaya geç" : "Koyu temaya geç");
  dugme.title = koyu ? "Açık tema" : "Koyu tema";
}
$("#tema").addEventListener("click", () => {
  const koyu = S.al().tema === "koyu" || (S.al().tema === "sistem" && koyuMedya.matches);
  S.temaAyarla(koyu ? "acik" : "koyu");
});
koyuMedya.addEventListener("change", temaUygula);

// =========================================================== depolama hataları, abonelik
let hataGosterildi = false;
function depolamaHatasi() {
  const h = S.hataAl();
  if (!h) { hataGosterildi = false; return; }
  if (hataGosterildi) return;
  hataGosterildi = true;
  toast(h === "dolu" ? "Kaydedilemedi: tarayıcı depolaması dolu. Rafını indirip yedekle, sonra yer aç." : "Kaydedilemedi: tarayıcı depolamasına erişilemiyor. Değişiklikler yalnızca bu oturumda kalır.", { kalici: true });
}

function sayacGuncelle() {
  const n = S.sayilar().toplam;
  const s = $("#raf-sayi");
  s.textContent = String(n);
  s.hidden = !n;
}

S.abone((_d, kaynak) => {
  sayacGuncelle();
  temaUygula();
  depolamaHatasi();
  const r = sonSayfa;
  if (kaynak === "disari") { oneriD.durum = "bos"; kirli = false; if (detay.id && detayPencere.open) detayCiz(); yenidenCiz(); return; }
  if (!r) return;
  if (detayPencere.open) { kirli = true; return; }
  if (r.tip === "raf") yenidenCiz();
  else if (r.tip === "ara") aramaD.r && (r.q || r.yazar ? aramaGoster() : trendGoster());
  else if (r.tip === "oneriler") oneriGoster();
  else if (r.tip === "kesif") { kesifTemizle(); kesifGoster(); }
});
window.addEventListener("storage", (e) => { if (e.key === S.ANAHTAR || e.key === null) S.disaridanYenile(); });

// =========================================================== klavye
document.addEventListener("keydown", (e) => {
  const hedef = e.target;
  const yazi = hedef instanceof HTMLElement && (hedef.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(hedef.tagName));
  if (e.key === "/" && !yazi && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector("dialog[open]")) { e.preventDefault(); girdi.focus(); girdi.select(); return; }
  if (sonSayfa?.tip === "kesif" && !yazi && !document.querySelector("dialog[open]") && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.key === "ArrowRight") { kesifGit(1); } else if (e.key === "ArrowLeft") { kesifGit(-1); }
  }
});

// =========================================================== servis çalışanı
async function swKaydet() {
  if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return;
  const eskiDenetci = navigator.serviceWorker.controller;
  try {
    const reg = await navigator.serviceWorker.register("sw.js");
    const hazir = (w) => toast("Yeni sürüm hazır.", { kalici: true, eylem: { etiket: "Yenile", fn: () => w.postMessage({ tur: "ATLA" }) } });
    if (reg.waiting && navigator.serviceWorker.controller) hazir(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const w = reg.installing;
      w?.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) hazir(w); });
    });
    let yenilendi = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!eskiDenetci || yenilendi) return; yenilendi = true; location.reload(); });
    setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
  } catch (e) { console.warn("Servis çalışanı kaydedilemedi", e); }
}

// =========================================================== başlangıç
bildirimKur($("#bildirimler"));
S.yukle();
temaUygula();
sayacGuncelle();
cevrimdisiGuncelle();
yonlendir();
swKaydet();
