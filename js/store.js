// Rafine: durum, kalıcılık, yedek doğrulama. DOM kullanmaz.
import { idGecerli, yazarAnahtariGecerli, TARIH_KALIBI, kirp, bugun, temizKonular } from "./util.js";

export const ANAHTAR = "rafine.v1";
export const DURUMLAR = ["okuyorum", "okuyacagim", "okudum"];
export const DURUM_ADI = { okuyorum: "Okuyorum", okuyacagim: "Okuyacağım", okudum: "Okudum" };
export const SINIR = { baslik: 300, yazar: 200, not: 5000, konu: 80, raf: 5000, ilgisiz: 5000, yazarSayisi: 20, konuSayisi: 30, dosyaBayt: 5 * 1024 * 1024 };
const TEMALAR = ["acik", "koyu", "sistem"];

export function bosDurum() {
  return { surum: 1, raf: {}, ilgisiz: [], hedef: {}, tema: "sistem", kesif: { kuyruk: [], konum: 0 } };
}

// ---- depolama (testlerde değiştirilebilir) ----
let depo = null;
function varsayilanDepo() {
  try { return window.localStorage; } catch { return null; }
}
/** Testler için: getItem/setItem/removeItem içeren bir nesne verir. */
export function depoyuAyarla(d) { depo = d; }
function depoAl() { return depo ?? (depo = varsayilanDepo()); }

let durum = bosDurum();
const dinleyiciler = new Set();
let sonHata = null;

export const al = () => durum;
export const hataAl = () => sonHata;
export function abone(fn) { dinleyiciler.add(fn); return () => dinleyiciler.delete(fn); }
function duyur(kaynak = "yerel") { for (const fn of dinleyiciler) { try { fn(durum, kaynak); } catch (e) { console.error(e); } } }

/** Tek yazma noktası. Başarısızlıkta false döner ve hataAl() "dolu" | "erisim" verir. */
export function kaydet() {
  const d = depoAl();
  if (!d) { sonHata = "erisim"; return false; }
  try {
    d.setItem(ANAHTAR, JSON.stringify(durum));
    sonHata = null;
    return true;
  } catch (e) {
    sonHata = e && (e.name === "QuotaExceededError" || e.code === 22 || e.code === 1014) ? "dolu" : "erisim";
    return false;
  }
}

/** Depodan okur ve doğrular; bozuk veride boş durumla başlar. */
export function yukle() {
  const d = depoAl();
  let ham = null;
  try { ham = d ? d.getItem(ANAHTAR) : null; } catch { ham = null; }
  if (!ham) { durum = bosDurum(); return durum; }
  try {
    const sonuc = dogrulaYedek(JSON.parse(ham), { yerel: true });
    durum = sonuc.hata ? bosDurum() : sonuc.durum;
  } catch { durum = bosDurum(); }
  return durum;
}

/** Başka sekmede değişiklik olduysa yeniden okur. */
export function disaridanYenile() { yukle(); duyur("disari"); }

function degisti() { const ok = kaydet(); duyur(); return ok; }

// ---- doğrulama ----
const tamSayi = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const tarihGecerli = (v) => {
  if (!TARIH_KALIBI.test(v)) return false;
  const [y, m, g] = v.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, g));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === g;
};

/** Tek kitap kaydını doğrular. Geçerliyse temizlenmiş kayıt, değilse null. */
export function dogrulaKayit(h, anahtar) {
  if (!h || typeof h !== "object" || Array.isArray(h)) return null;
  const id = h.id ?? anahtar;
  if (!idGecerli(id) || (anahtar !== undefined && h.id !== undefined && h.id !== anahtar)) return null;
  if (typeof h.baslik !== "string") return null;
  const baslik = h.baslik.trim();
  if (!baslik || baslik.length > SINIR.baslik) return null;
  const ozgunBaslik = typeof h.ozgunBaslik === "string" && h.ozgunBaslik.trim().length <= SINIR.baslik ? h.ozgunBaslik.trim() : "";
  if (!DURUMLAR.includes(h.durum)) return null;
  let not = "";
  if (h.not !== undefined && h.not !== null) {
    if (typeof h.not !== "string" || h.not.length > SINIR.not) return null;
    not = h.not;
  }
  const puan = h.puan === undefined ? 0 : h.puan;
  if (!tamSayi(puan, 0, 5)) return null;
  const okunan = h.okunanSayfa === undefined ? 0 : h.okunanSayfa;
  if (!tamSayi(okunan, 0, 100000)) return null;
  const yilV = h.yil ?? null, sayfaV = h.sayfa ?? null, kapakV = h.kapakId ?? null;
  if (yilV !== null && !tamSayi(yilV, 0, 2200)) return null;
  if (sayfaV !== null && !tamSayi(sayfaV, 1, 100000)) return null;
  if (kapakV !== null && !tamSayi(kapakV, 1, 9999999999)) return null;
  if (h.yazarlar !== undefined && !Array.isArray(h.yazarlar)) return null;
  if (h.yazarAnahtarlari !== undefined && !Array.isArray(h.yazarAnahtarlari)) return null;
  if (h.konular !== undefined && !Array.isArray(h.konular)) return null;
  const yazarlar = (h.yazarlar ?? []).filter((a) => typeof a === "string" && a.trim() && a.length <= SINIR.yazar).map((a) => a.trim()).slice(0, SINIR.yazarSayisi);
  const yazarAnahtarlari = (h.yazarAnahtarlari ?? []).filter(yazarAnahtariGecerli).slice(0, SINIR.yazarSayisi);
  const konular = (h.konular ?? []).filter((k) => typeof k === "string" && k.trim() && k.length <= SINIR.konu).map((k) => k.trim().toLowerCase()).slice(0, SINIR.konuSayisi);
  let eklenme = h.eklenme;
  if (eklenme === undefined) eklenme = new Date().toISOString();
  else if (typeof eklenme !== "string" || Number.isNaN(Date.parse(eklenme))) return null;
  const tarih = (v) => {
    if (v === undefined || v === null || v === "") return "";
    return typeof v === "string" && tarihGecerli(v) ? v : null;
  };
  const baslama = tarih(h.baslama), bitis = tarih(h.bitis);
  if (baslama === null || bitis === null) return null;
  return { id, baslik, ...(ozgunBaslik ? { ozgunBaslik } : {}), yazarlar, yazarAnahtarlari, kapakId: kapakV, yil: yilV, sayfa: sayfaV, konular, durum: h.durum, puan, not, okunanSayfa: okunan, eklenme, baslama, bitis };
}

/**
 * Yedek/yerel veri doğrulaması. Dönüş: {hata} ya da {durum, atlanan, ilgisizAtlanan}.
 * Geçersiz kayıtlar atlanır ve sayılır; yapı bozuksa hata döner.
 */
export function dogrulaYedek(veri, { yerel = false } = {}) {
  if (!veri || typeof veri !== "object" || Array.isArray(veri)) return { hata: "Dosya bir Rafine yedeği gibi görünmüyor." };
  if (!yerel && veri.uygulama !== undefined && veri.uygulama !== "rafine") return { hata: "Bu dosya Rafine yedeği değil." };
  if (veri.surum !== 1) return { hata: "Desteklenmeyen yedek sürümü." };
  if (!veri.raf || typeof veri.raf !== "object" || Array.isArray(veri.raf)) return { hata: "Yedekte raf bulunamadı." };
  const d = bosDurum();
  let atlanan = 0;
  const girdiler = Object.entries(veri.raf);
  if (girdiler.length > SINIR.raf) return { hata: "Yedek çok büyük." };
  for (const [k, v] of girdiler) {
    const kayit = dogrulaKayit(v, k);
    if (kayit) d.raf[kayit.id] = kayit; else atlanan++;
  }
  let ilgisizAtlanan = 0;
  if (Array.isArray(veri.ilgisiz)) {
    const kume = new Set();
    for (const id of veri.ilgisiz.slice(0, SINIR.ilgisiz)) { if (idGecerli(id)) kume.add(id); else ilgisizAtlanan++; }
    d.ilgisiz = [...kume];
  }
  if (veri.hedef && typeof veri.hedef === "object" && !Array.isArray(veri.hedef)) {
    for (const [y, n] of Object.entries(veri.hedef)) if (/^\d{4}$/.test(y) && tamSayi(n, 1, 1000)) d.hedef[y] = n;
  }
  if (TEMALAR.includes(veri.tema)) d.tema = veri.tema;
  if (yerel && veri.kesif && typeof veri.kesif === "object") {
    const kuyruk = [];
    for (const k of Array.isArray(veri.kesif.kuyruk) ? veri.kesif.kuyruk.slice(0, 30) : []) {
      const n = kuyrukKaydi(k);
      if (n) kuyruk.push(n);
    }
    d.kesif = { kuyruk, konum: tamSayi(veri.kesif.konum, 0, 30) ? Math.min(veri.kesif.konum, kuyruk.length) : 0 };
  }
  return { durum: d, atlanan, ilgisizAtlanan };
}

/** Keşif kuyruğu öğesi: kitap özeti + neden metni. */
function kuyrukKaydi(k) {
  if (!k || typeof k !== "object") return null;
  const r = dogrulaKayit({ ...k, durum: "okuyacagim" }, k.id);
  if (!r) return null;
  return {
    id: r.id, baslik: r.baslik, ozgunBaslik: r.ozgunBaslik, yazarlar: r.yazarlar, yazarAnahtarlari: r.yazarAnahtarlari, kapakId: r.kapakId,
    yil: r.yil, sayfa: r.sayfa, konular: r.konular, neden: kirp(k.neden, 200),
  };
}

// ---- yedek ----
export function yedekNesnesi() {
  return { uygulama: "rafine", surum: 1, tarih: new Date().toISOString(), raf: durum.raf, ilgisiz: durum.ilgisiz, hedef: durum.hedef, tema: durum.tema };
}
export function yedekMetni() { return JSON.stringify(yedekNesnesi(), null, 2); }

/**
 * Yedek içe aktarır. mod: "birlestir" | "degistir".
 * Birleştirmede aynı kitap yedektekiyle güncellenir. Dönüş: {hata} ya da {eklenen, guncellenen, atlanan}.
 */
export function iceAktar(metin, mod = "birlestir") {
  if (typeof metin !== "string" || metin.length > SINIR.dosyaBayt) return { hata: "Dosya çok büyük ya da okunamadı." };
  let veri;
  try { veri = JSON.parse(metin); } catch { return { hata: "Dosya geçerli bir JSON değil." }; }
  const s = dogrulaYedek(veri);
  if (s.hata) return { hata: s.hata };
  const g = s.durum;
  let eklenen = 0, guncellenen = 0;
  if (mod === "degistir") {
    durum = { ...bosDurum(), raf: g.raf, ilgisiz: g.ilgisiz, hedef: g.hedef, tema: g.tema };
    eklenen = Object.keys(g.raf).length;
  } else {
    for (const [id, k] of Object.entries(g.raf)) { if (durum.raf[id]) guncellenen++; else eklenen++; durum.raf[id] = k; }
    durum.ilgisiz = [...new Set([...durum.ilgisiz, ...g.ilgisiz])];
    Object.assign(durum.hedef, g.hedef);
  }
  // Rafa giren kitap ilgisiz listesinde kalmasın.
  durum.ilgisiz = durum.ilgisiz.filter((id) => !durum.raf[id]);
  const ok = degisti();
  return { eklenen, guncellenen, atlanan: s.atlanan + s.ilgisizAtlanan, kaydedildi: ok };
}

export function tumunuSil() {
  durum = bosDurum();
  const d = depoAl();
  try { d?.removeItem(ANAHTAR); sonHata = null; } catch { sonHata = "erisim"; }
  duyur();
}

// ---- raf işlemleri ----
const META_ALANLARI = ["baslik", "ozgunBaslik", "yazarlar", "yazarAnahtarlari", "kapakId", "yil", "sayfa", "konular"];

/** API'den gelen kitap özetinden raf kaydı oluşturur (doğrulanır). */
export function kayitOlustur(kitap, dur) {
  return dogrulaKayit({
    id: kitap.id, baslik: kitap.baslik, ozgunBaslik: kitap.ozgunBaslik, yazarlar: kitap.yazarlar ?? [], yazarAnahtarlari: kitap.yazarAnahtarlari ?? [],
    kapakId: kitap.kapakId ?? null, yil: kitap.yil ?? null, sayfa: kitap.sayfa ?? null,
    konular: temizKonular(kitap.konular ?? [], 10), durum: dur, puan: 0, not: "", okunanSayfa: 0,
    eklenme: new Date().toISOString(), baslama: "", bitis: "",
  });
}

/** Durum geçişinin yan etkileri (tarihler, sayfa). */
function gecisUygula(k, dur, bugunTarih = bugun()) {
  k.durum = dur;
  if (dur === "okuyorum") { if (!k.baslama) k.baslama = bugunTarih; k.bitis = ""; }
  if (dur === "okudum") {
    if (!k.bitis) k.bitis = bugunTarih;
    if (k.sayfa) k.okunanSayfa = k.sayfa;
  }
  if (dur === "okuyacagim") { k.bitis = ""; }
}

/** Kitabı rafa ekler ya da durumunu değiştirir. Dönüş: yeni kayıt ya da null. */
export function durumAyarla(kitap, dur, bugunTarih) {
  if (!DURUMLAR.includes(dur) || !idGecerli(kitap?.id)) return null;
  let k = durum.raf[kitap.id];
  if (!k) {
    if (Object.keys(durum.raf).length >= SINIR.raf) return null;
    k = kayitOlustur(kitap, dur);
    if (!k) return null;
    durum.raf[k.id] = k;
  }
  gecisUygula(k, dur, bugunTarih);
  durum.ilgisiz = durum.ilgisiz.filter((i) => i !== k.id);
  degisti();
  return k;
}

/** Kullanıcı alanlarını günceller (puan, not, tarihler, sayfa). Geçersiz değer yok sayılır. */
export function guncelle(id, alanlar) {
  const k = durum.raf[id];
  if (!k) return null;
  const aday = dogrulaKayit({ ...k, ...alanlar }, id);
  if (!aday) return null;
  durum.raf[id] = aday;
  degisti();
  return aday;
}

/** Eksik meta alanlarını (sayfa, yıl, konu…) sessizce tamamlar. */
export function metaTamamla(id, kitap) {
  const k = durum.raf[id];
  if (!k) return;
  let d = false;
  const yeniKayit = { ...k };
  for (const a of META_ALANLARI) {
    const bos = k[a] == null || (Array.isArray(k[a]) && !k[a].length);
    const yeni = kitap[a];
    if (bos && yeni != null && !(Array.isArray(yeni) && !yeni.length)) { yeniKayit[a] = a === "konular" ? temizKonular(yeni, 10) : yeni; d = true; }
  }
  if (!d) return;
  const a = dogrulaKayit(yeniKayit, id);
  if (a) { durum.raf[id] = a; degisti(); }
}

export function rafaKaldir(id) {
  const k = durum.raf[id];
  if (!k) return null;
  delete durum.raf[id];
  degisti();
  return k;
}
/** Geri al için: kaydı olduğu gibi geri koyar. */
export function kaydiGeriYukle(k) {
  const a = dogrulaKayit(k, k?.id);
  if (!a) return false;
  durum.raf[a.id] = a;
  durum.ilgisiz = durum.ilgisiz.filter((i) => i !== a.id);
  degisti();
  return true;
}

export function ilgisizYap(id) {
  if (!idGecerli(id) || durum.ilgisiz.includes(id)) return;
  if (durum.ilgisiz.length >= SINIR.ilgisiz) durum.ilgisiz.shift();
  durum.ilgisiz.push(id);
  degisti();
}
export function ilgisizGeriAl(id) {
  durum.ilgisiz = durum.ilgisiz.filter((i) => i !== id);
  degisti();
}

export function hedefAyarla(yil, n) {
  const y = String(yil);
  if (!/^\d{4}$/.test(y)) return false;
  if (n === 0 || n === null) delete durum.hedef[y];
  else if (tamSayi(n, 1, 1000)) durum.hedef[y] = n;
  else return false;
  degisti();
  return true;
}
export function temaAyarla(t) {
  if (!TEMALAR.includes(t)) return;
  durum.tema = t;
  degisti();
}
export function kesifAyarla(kuyruk, konum) {
  const k = kuyruk.map(kuyrukKaydi).filter(Boolean).slice(0, 30);
  durum.kesif = { kuyruk: k, konum: Math.min(Math.max(0, konum | 0), k.length) };
  degisti();
}

// ---- türetilmiş veri ----
export function rafListesi(dur) {
  return Object.values(durum.raf).filter((k) => !dur || k.durum === dur);
}
export function sayilar() {
  const s = { okuyorum: 0, okuyacagim: 0, okudum: 0, toplam: 0 };
  for (const k of Object.values(durum.raf)) { s[k.durum]++; s.toplam++; }
  return s;
}

const bitisYili = (k) => Number((k.bitis || k.eklenme || "").slice(0, 4));

/** Okuma hedefi ve istatistikleri: yıl içinde "okudum" olanlar (bitiş tarihine göre). */
export function istatistik(d = durum, yil = new Date().getFullYear()) {
  const okunanlar = Object.values(d.raf).filter((k) => k.durum === "okudum" && bitisYili(k) === yil);
  const konuSayac = new Map();
  let sayfa = 0;
  for (const k of okunanlar) {
    sayfa += k.sayfa || 0;
    for (const t of k.konular) konuSayac.set(t, (konuSayac.get(t) || 0) + 1);
  }
  const hedef = d.hedef[String(yil)] || 0;
  const enCok = [...konuSayac].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 20).map(([konu, adet]) => ({ konu, adet }));
  return {
    yil, hedef, okunan: okunanlar.length, kalan: Math.max(0, hedef - okunanlar.length),
    yuzde: hedef ? Math.min(100, Math.round((okunanlar.length / hedef) * 100)) : 0,
    toplamSayfa: sayfa, enCokKonu: enCok,
    toplamOkunan: Object.values(d.raf).filter((k) => k.durum === "okudum").length,
  };
}
