// Rafine testleri: kütüphanesiz, tarayıcıda çalışan küçük test koşucusu.
import * as U from "../js/util.js";
import * as S from "../js/store.js";
import * as R from "../js/recommend.js";

const sonuclar = [];
let grup = "";
const bolum = (ad) => { grup = ad; };
function test(ad, fn) {
  try { fn(); sonuclar.push({ grup, ad, ok: true }); }
  catch (e) { sonuclar.push({ grup, ad, ok: false, hata: e.message }); }
}
const goster = (v) => { try { return JSON.stringify(v); } catch { return String(v); } };
function esit(gelen, beklenen, not = "") {
  if (goster(gelen) !== goster(beklenen)) throw new Error(`${not} beklenen ${goster(beklenen)}, gelen ${goster(gelen)}`);
}
function dogru(kosul, not = "koşul sağlanmadı") { if (!kosul) throw new Error(not); }

/** Bellek içi depo (localStorage yerine). */
function bellekDeposu(sinir = Infinity) {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { if (String(v).length > sinir) { const e = new Error("dolu"); e.name = "QuotaExceededError"; throw e; } m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    _m: m,
  };
}
function sifirla(sinir) { const d = bellekDeposu(sinir); S.depoyuAyarla(d); S.tumunuSil(); return d; }

const kitapOrnek = (n, ek = {}) => ({
  id: `OL${n}W`, baslik: `Kitap ${n}`, yazarlar: ["Yazar A"], yazarAnahtarlari: ["OL1A"], kapakId: 100 + n, yil: 2000, sayfa: 200,
  konular: ["dystopian", "history"], durum: "okudum", puan: 0, not: "", okunanSayfa: 0, eklenme: "2026-01-01T00:00:00.000Z", baslama: "", bitis: "", ...ek,
});
const yedek = (raf, ek = {}) => JSON.stringify({ uygulama: "rafine", surum: 1, tarih: "2026-12-01T00:00:00.000Z", raf, ilgisiz: [], hedef: {}, tema: "sistem", ...ek });

// ------------------------------------------------------------------ util
bolum("Türkçe normalleştirme");
test("büyük İ ve I doğru küçülür", () => { esit(U.normallestir("İSTANBUL ŞİİRİ"), "istanbul siiri"); esit(U.normallestir("ILIK ISIRIK"), "ilik isirik"); });
test("ı, ğ, ü, ş, ö, ç sadeleşir", () => esit(U.normallestir("Iğdır çöğüş şımarık"), "igdir cogus simarik"));
test("fazla boşluk ve null güvenli", () => { esit(U.normallestir("  çok   boşluk "), "cok bosluk"); esit(U.normallestir(null), ""); esit(U.normallestir(undefined), ""); });
test("aksanlı yabancı harfler (José) sadeleşir", () => esit(U.normallestir("José Saramago"), "jose saramago"));
test("arama eşleşmesi: 'korluk' 'Körlük' ile eşleşir", () => dogru(U.normallestir("Körlük").includes(U.normallestir("KORLUK"))));

bolum("Kaçışlama");
test("kac etiketleri etkisiz hale getirir", () => {
  const s = U.kac('<img src=x onerror="alert(1)">');
  dogru(!s.includes("<") && !s.includes(">") && !s.includes('"'), s);
  esit(s, "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
});
test("kac tırnak, & ve null", () => { esit(U.kac("Tom & 'Jerry'"), "Tom &amp; &#39;Jerry&#39;"); esit(U.kac(null), ""); esit(U.kac(5), "5"); });
test("kaçışlanmış metin iki kez kaçışlanmaz bozulmaz (tek geçiş)", () => esit(U.kac("&lt;"), "&amp;lt;"));

bolum("Kimlik ve yardımcılar");
test("idGecerli yalnızca OL…W kabul eder", () => {
  dogru(U.idGecerli("OL27420W"));
  for (const k of ["OL27420A", "ol1W", "OL1", "OLW", "OL1W/../x", "<script>", "", null, 5, "OL1W ", "OL1234567890123W"]) dogru(!U.idGecerli(k), `${k} geçerli sayıldı`);
});
test("idCikar /works/ önekini kaldırır", () => { esit(U.idCikar("/works/OL1W"), "OL1W"); esit(U.idCikar("/authors/OL1A"), null); esit(U.idCikar("javascript:alert(1)"), null); });
test("yazar anahtarı doğrulaması", () => { dogru(U.yazarAnahtariGecerli("OL3112635A")); dogru(!U.yazarAnahtariGecerli("OL1W")); });
test("yonelme eki: Saramago'ya, Orwell'e, Murakami'ye, Camus'a", () => {
  esit(U.yonelme("José Saramago"), "Saramago'ya"); esit(U.yonelme("George Orwell"), "Orwell'e");
  esit(U.yonelme("Haruki Murakami"), "Murakami'ye"); esit(U.yonelme("Albert Camus"), "Camus'a");
});
test("temizKonular genel etiketleri atar, tekrarı kaldırır, küçültür", () => {
  esit(U.temizKonular(["Fiction", "Dystopian", "dystopian", "Protected DAISY", "Reading Level-Grade 9", "Science Fiction", "nyt:foo=bar", 5]), ["dystopian", "science fiction"]);
});
test("konuSlug güvenli yol parçası üretir", () => { esit(U.konuSlug("Science Fiction"), "science_fiction"); esit(U.konuSlug("../etc"), "etc"); esit(U.konuSlug("%%"), null); });
test("tarihBicimle tr-TR", () => { esit(U.tarihBicimle("2026-11-20"), "20 Kasım 2026"); esit(U.tarihBicimle("bozuk"), ""); });
test("konuAdi Türkçe karşılık ve yedek", () => { esit(U.konuAdi("dystopian"), "Distopya"); esit(U.konuAdi("zebras"), "Zebras"); });

// ------------------------------------------------------------------ Türkçe baskı ve öneri süzme
bolum("Türkçe baskı ve süzme");
const belge = (ed) => ({ key: "/works/OL27420W", title: "Ensaio Sobre a Cegueira", cover_i: 5, ...(ed ? { editions: { docs: [ed] } } : {}) });
test("Türkçe baskı: Türkçe başlık, özgün başlık korunur, kapak alınır", () => {
  esit(U.turkceBaski(belge({ title: "Körlük", language: ["tur"], cover_i: 77 })), { baslik: "Körlük", ozgunBaslik: "Ensaio Sobre a Cegueira", kapakId: 77 });
});
test("Türkçe olmayan baskı ya da baskı yok: null (başlık değişmez)", () => {
  esit(U.turkceBaski(belge({ title: "Blindness", language: ["eng"] })), null);
  esit(U.turkceBaski(belge(null)), null); esit(U.turkceBaski(null), null);
  esit(U.turkceBaski(belge({ title: " ", language: ["tur"] })), null);
});
test("Türkçe baskıda kapak yoksa kapakId null", () => esit(U.turkceBaski(belge({ title: "Körlük", language: ["tur"] })).kapakId, null));
test("ozgunBaslik geçerliyse saklanır, geçersizse düşer (kayıt atılmaz)", () => {
  const s = S.dogrulaYedek(JSON.parse(yedek({ OL1W: kitapOrnek(1, { ozgunBaslik: "Özgün" }), OL2W: kitapOrnek(2, { ozgunBaslik: 5 }), OL3W: kitapOrnek(3, { ozgunBaslik: "x".repeat(301) }), OL4W: kitapOrnek(4) })));
  esit(s.durum.raf.OL1W.ozgunBaslik, "Özgün"); esit(s.durum.raf.OL2W.ozgunBaslik, undefined); esit(s.durum.raf.OL3W.ozgunBaslik, undefined);
  esit(Object.keys(s.durum.raf).length, 4); esit(s.atlanan, 0);
});
test("rafa eklerken ozgunBaslik taşınır", () => esit(S.kayitOlustur({ id: "OL1W", baslik: "Körlük", ozgunBaslik: "Ensaio" }, "okuyacagim").ozgunBaslik, "Ensaio"));
test("raf araması özgün başlıkla da eşleşir (normalleştirme)", () => {
  const k = { baslik: "Körlük", ozgunBaslik: "Ensaio Sobre a Cegueira", yazarlar: [], konular: [] };
  const h = U.normallestir([k.baslik, k.ozgunBaslik].join(" "));
  dogru(h.includes(U.normallestir("cegueira"))); dogru(h.includes(U.normallestir("KÖRLÜK")));
});
test("geniş konular öneri konusundan elenir", () => {
  esit(U.oneriKonulari(["psychology", "history", "Classics", "dystopian", "epidemics", "in library"]), ["dystopian", "epidemics"]);
});
test("plan geniş konuyu seçmez", () => {
  const p = R.plan({ OL1W: kitapOrnek(1, { konular: ["psychology", "totalitarianism"], puan: 5 }) });
  esit(p.konular.map((x) => x.konu), ["totalitarianism"]);
});
test("kurumsal yazar tespiti", () => {
  dogru(U.kurumsalYazarMi(["Archdiocese of Paris"])); dogru(U.kurumsalYazarMi(["Ministry of Health"])); dogru(U.kurumsalYazarMi(["a".repeat(81)]));
  dogru(!U.kurumsalYazarMi(["José Saramago"]));
});
test("konu adayları: baskı<3 ve kurumsal elenir, baskı sayısına göre sıralanır", () => {
  const a = [{ id: "A", baski: 2, yazarlar: ["X"] }, { id: "B", baski: 10, yazarlar: ["Y"] }, { id: "C", baski: 50, yazarlar: ["Z"] }, { id: "D", baski: 99, yazarlar: ["Church of X"] }, { id: "E" }];
  esit(U.konuAdaylariniSuz(a).map((x) => x.id), ["C", "B"]);
});

// ------------------------------------------------------------------ store: doğrulama
bolum("Yedek doğrulama");
test("nesne olmayan, yanlış sürüm ve yanlış uygulama reddedilir", () => {
  dogru(S.dogrulaYedek(null).hata); dogru(S.dogrulaYedek([]).hata); dogru(S.dogrulaYedek({ surum: 2, raf: {} }).hata);
  dogru(S.dogrulaYedek({ surum: 1 }).hata); dogru(S.dogrulaYedek({ surum: 1, uygulama: "baska", raf: {} }).hata);
  dogru(S.dogrulaYedek({ surum: 1, raf: [] }).hata);
});
test("geçerli kayıt kabul edilir", () => {
  const s = S.dogrulaYedek(JSON.parse(yedek({ OL1W: kitapOrnek(1) })));
  esit(Object.keys(s.durum.raf), ["OL1W"]); esit(s.atlanan, 0);
});
test("kötü id'ler atlanır ve sayılır", () => {
  const raf = { OL1W: kitapOrnek(1), "OL2": { ...kitapOrnek(2), id: "OL2" }, "<b>": { ...kitapOrnek(3), id: "<b>" }, "OL4A": { ...kitapOrnek(4), id: "OL4A" }, "../x": kitapOrnek(5) };
  const s = S.dogrulaYedek(JSON.parse(yedek(raf)));
  esit(Object.keys(s.durum.raf), ["OL1W"]); esit(s.atlanan, 4);
});
test("anahtar ile id uyuşmazlığı reddedilir", () => esit(S.dogrulaYedek(JSON.parse(yedek({ OL9W: kitapOrnek(1) }))).atlanan, 1));
test("300 karakterden uzun başlık reddedilir, 300 kabul", () => {
  const s = S.dogrulaYedek(JSON.parse(yedek({ OL1W: kitapOrnek(1, { baslik: "a".repeat(301) }), OL2W: kitapOrnek(2, { baslik: "b".repeat(300) }) })));
  esit(Object.keys(s.durum.raf), ["OL2W"]); esit(s.atlanan, 1);
});
test("5000 karakterden uzun not reddedilir", () => {
  const s = S.dogrulaYedek(JSON.parse(yedek({ OL1W: kitapOrnek(1, { not: "x".repeat(5001) }), OL2W: kitapOrnek(2, { not: "x".repeat(5000) }) })));
  esit(Object.keys(s.durum.raf), ["OL2W"]);
});
test("tür hataları: durum, puan, sayfa, kapak, tarih", () => {
  const kotu = {
    OL1W: kitapOrnek(1, { durum: "bitti" }), OL2W: kitapOrnek(2, { puan: 9 }), OL3W: kitapOrnek(3, { sayfa: "çok" }),
    OL4W: kitapOrnek(4, { kapakId: "x" }), OL5W: kitapOrnek(5, { bitis: "2026-13-45" }), OL6W: kitapOrnek(6, { baslik: 42 }),
    OL7W: kitapOrnek(7, { puan: 2.5 }), OL8W: kitapOrnek(8, { okunanSayfa: -1 }), OL9W: "metin", OL10W: kitapOrnek(10),
  };
  const s = S.dogrulaYedek(JSON.parse(yedek(kotu)));
  esit(Object.keys(s.durum.raf), ["OL10W"]); esit(s.atlanan, 9);
});
test("geçersiz yazar anahtarları ve aşırı uzun yazar adı ayıklanır", () => {
  const s = S.dogrulaYedek(JSON.parse(yedek({ OL1W: kitapOrnek(1, { yazarAnahtarlari: ["OL1A", "<x>", "OL2W"], yazarlar: ["İyi", "z".repeat(201), 5] }) })));
  esit(s.durum.raf.OL1W.yazarAnahtarlari, ["OL1A"]); esit(s.durum.raf.OL1W.yazarlar, ["İyi"]);
});
test("ilgisiz listesi: geçersiz id sayılır, tekrar kaldırılır", () => {
  const s = S.dogrulaYedek(JSON.parse(yedek({}, { ilgisiz: ["OL1W", "OL1W", "kötü", 3, "OL2W"] })));
  esit(s.durum.ilgisiz, ["OL1W", "OL2W"]); esit(s.ilgisizAtlanan, 2);
});
test("hedef ve tema doğrulanır", () => {
  const s = S.dogrulaYedek(JSON.parse(yedek({}, { hedef: { 2026: 12, abc: 5, 2025: -3, 2024: 5000 }, tema: "mor" })));
  esit(s.durum.hedef, { 2026: 12 }); esit(s.durum.tema, "sistem");
});
test("prototip kirletme anahtarı etkisiz", () => {
  const s = S.dogrulaYedek(JSON.parse('{"surum":1,"raf":{"__proto__":{"id":"OL1W","baslik":"x","durum":"okudum"}}}'));
  esit(Object.keys(s.durum.raf).length, 0); dogru(({}).baslik === undefined);
});
test("XSS içeren başlık saklanır ama kac ile etkisizleşir", () => {
  const s = S.dogrulaYedek(JSON.parse(yedek({ OL1W: kitapOrnek(1, { baslik: "<img src=x onerror=alert(1)>" }) })));
  const b = s.durum.raf.OL1W.baslik;
  dogru(b.includes("<img")); dogru(!U.kac(b).includes("<"));
});

// ------------------------------------------------------------------ store: içe aktarma, birleştirme, değiştirme
bolum("İçe aktarma: birleştir / değiştir");
test("geçersiz JSON ve çok büyük dosya hata verir", () => {
  sifirla();
  dogru(S.iceAktar("{bozuk", "birlestir").hata); dogru(S.iceAktar("x".repeat(S.SINIR.dosyaBayt + 1), "birlestir").hata); dogru(S.iceAktar(null).hata);
});
test("birleştir: mevcut korunur, yeni eklenir, çakışan yedekle güncellenir", () => {
  sifirla();
  S.durumAyarla({ id: "OL1W", baslik: "Eski ad", yazarlar: [], konular: [] }, "okuyacagim");
  S.durumAyarla({ id: "OL5W", baslik: "Kalacak", yazarlar: [], konular: [] }, "okudum");
  const s = S.iceAktar(yedek({ OL1W: kitapOrnek(1, { baslik: "Yeni ad" }), OL2W: kitapOrnek(2), kotu: { id: "kotu" } }), "birlestir");
  esit([s.eklenen, s.guncellenen, s.atlanan], [1, 1, 1]);
  esit(Object.keys(S.al().raf).sort(), ["OL1W", "OL2W", "OL5W"]); esit(S.al().raf.OL1W.baslik, "Yeni ad");
});
test("değiştir: mevcut raf silinir, yalnızca yedek kalır", () => {
  sifirla();
  S.durumAyarla({ id: "OL5W", baslik: "Gidecek", yazarlar: [], konular: [] }, "okudum");
  const s = S.iceAktar(yedek({ OL2W: kitapOrnek(2) }, { hedef: { 2026: 7 }, tema: "koyu" }), "degistir");
  esit(Object.keys(S.al().raf), ["OL2W"]); esit(s.eklenen, 1); esit(S.al().hedef, { 2026: 7 }); esit(S.al().tema, "koyu");
});
test("birleştirmede ilgisiz birleşir; rafa giren kitap ilgisizden çıkar", () => {
  sifirla();
  S.ilgisizYap("OL7W"); S.ilgisizYap("OL2W");
  S.iceAktar(yedek({ OL2W: kitapOrnek(2) }, { ilgisiz: ["OL9W"] }), "birlestir");
  esit(S.al().ilgisiz.sort(), ["OL7W", "OL9W"]);
});
test("dışa aktar -> sil -> içe aktar (değiştir) birebir geri getirir", () => {
  sifirla();
  S.durumAyarla({ id: "OL1W", baslik: "Körlük", yazarlar: ["José Saramago"], yazarAnahtarlari: ["OL3112635A"], kapakId: 5, yil: 1995, sayfa: 352, konular: ["dystopian"] }, "okudum", "2026-05-01");
  S.guncelle("OL1W", { puan: 5, not: "Çok iyi" }); S.hedefAyarla(2026, 12); S.ilgisizYap("OL8W");
  const once = JSON.stringify(S.al().raf);
  const metin = S.yedekMetni();
  dogru(JSON.parse(metin).uygulama === "rafine");
  S.tumunuSil(); esit(Object.keys(S.al().raf).length, 0);
  const s = S.iceAktar(metin, "degistir");
  esit(s.atlanan, 0); esit(JSON.stringify(S.al().raf), once); esit(S.al().hedef, { 2026: 12 }); esit(S.al().ilgisiz, ["OL8W"]);
});

// ------------------------------------------------------------------ store: kalıcılık ve işlemler
bolum("Raf işlemleri ve kalıcılık");
test("durumAyarla: okuyorum başlama tarihi, okudum bitiş + sayfa", () => {
  sifirla();
  const k = { id: "OL1W", baslik: "A", yazarlar: [], konular: [], sayfa: 300 };
  esit(S.durumAyarla(k, "okuyorum", "2026-03-01").baslama, "2026-03-01");
  const b = S.durumAyarla(k, "okudum", "2026-03-20");
  esit([b.bitis, b.okunanSayfa, b.baslama], ["2026-03-20", 300, "2026-03-01"]);
  esit(S.durumAyarla(k, "okuyacagim", "2026-04-01").bitis, "");
});
test("durumAyarla geçersiz id/durumu reddeder", () => {
  sifirla();
  esit(S.durumAyarla({ id: "x", baslik: "A" }, "okudum"), null); esit(S.durumAyarla({ id: "OL1W", baslik: "A" }, "bitti"), null);
  esit(S.durumAyarla({ id: "OL1W", baslik: "a".repeat(400) }, "okudum"), null);
});
test("guncelle geçersiz değeri yok sayar", () => {
  sifirla();
  S.durumAyarla({ id: "OL1W", baslik: "A", yazarlar: [], konular: [] }, "okudum");
  esit(S.guncelle("OL1W", { puan: 7 }), null); esit(S.al().raf.OL1W.puan, 0); esit(S.guncelle("OL1W", { puan: 4 }).puan, 4);
  esit(S.guncelle("OL1W", { not: "x".repeat(5001) }), null); esit(S.guncelle("OL404W", { puan: 1 }), null);
});
test("kaldır + geri yükle", () => {
  sifirla();
  S.durumAyarla({ id: "OL1W", baslik: "A", yazarlar: [], konular: [] }, "okudum"); S.guncelle("OL1W", { puan: 3 });
  const k = S.rafaKaldir("OL1W"); esit(Object.keys(S.al().raf).length, 0);
  dogru(S.kaydiGeriYukle(k)); esit(S.al().raf.OL1W.puan, 3);
});
test("rafa eklenen kitap ilgisizden çıkar; ilgisiz geri alınır", () => {
  sifirla();
  S.ilgisizYap("OL1W"); S.ilgisizYap("OL1W"); esit(S.al().ilgisiz, ["OL1W"]);
  S.durumAyarla({ id: "OL1W", baslik: "A", yazarlar: [], konular: [] }, "okuyacagim"); esit(S.al().ilgisiz, []);
  S.ilgisizYap("OL2W"); S.ilgisizGeriAl("OL2W"); esit(S.al().ilgisiz, []);
});
test("kayıt kalıcıdır: yukle() aynı veriyi geri verir", () => {
  const d = sifirla();
  S.durumAyarla({ id: "OL1W", baslik: "Körlük", yazarlar: ["J"], konular: ["dystopian"] }, "okudum"); S.temaAyarla("koyu");
  dogru(d._m.has("rafine.v1"));
  S.yukle(); esit(S.al().raf.OL1W.baslik, "Körlük"); esit(S.al().tema, "koyu");
});
test("bozuk depolama verisi boş durumla başlatır", () => {
  const d = sifirla(); d.setItem("rafine.v1", "{bozuk"); S.yukle(); esit(Object.keys(S.al().raf).length, 0);
  d.setItem("rafine.v1", JSON.stringify({ surum: 99 })); S.yukle(); esit(S.al().tema, "sistem");
});
test("QuotaExceededError yakalanır, hata 'dolu' olur", () => {
  sifirla(10);
  S.durumAyarla({ id: "OL1W", baslik: "Uzun bir başlık", yazarlar: [], konular: [] }, "okudum");
  esit(S.hataAl(), "dolu"); esit(S.kaydet(), false);
  esit(S.al().raf.OL1W.baslik, "Uzun bir başlık"); // bellekteki durum korunur
});
test("depolama yoksa 'erisim' hatası, çökme yok", () => { S.depoyuAyarla({ getItem() { throw new Error("x"); }, setItem() { throw new Error("x"); }, removeItem() {} }); S.yukle(); esit(S.kaydet(), false); esit(S.hataAl(), "erisim"); });
test("hedefAyarla doğrular ve siler", () => {
  sifirla();
  esit(S.hedefAyarla(2026, 12), true); esit(S.hedefAyarla(2026, 0), true); esit(S.al().hedef, {});
  esit(S.hedefAyarla(2026, -1), false); esit(S.hedefAyarla("abc", 5), false);
});
test("metaTamamla yalnızca eksik alanları doldurur", () => {
  sifirla();
  S.durumAyarla({ id: "OL1W", baslik: "A", yazarlar: [], konular: [], sayfa: null, yil: 1999 }, "okudum");
  S.metaTamamla("OL1W", { baslik: "Başka", sayfa: 321, yil: 2020, konular: ["history"], yazarlar: ["X"] });
  const k = S.al().raf.OL1W; esit([k.baslik, k.sayfa, k.yil, k.konular, k.yazarlar], ["A", 321, 1999, ["history"], ["X"]]);
});

// ------------------------------------------------------------------ öneriler
bolum("Öneriler");
const rafOrnek = () => ({
  OL1W: kitapOrnek(1, { baslik: "Körlük", yazarlar: ["José Saramago"], yazarAnahtarlari: ["OL3112635A"], puan: 5, konular: ["dystopian", "epidemics", "fiction"] }),
  OL2W: kitapOrnek(2, { baslik: "1984", yazarlar: ["George Orwell"], yazarAnahtarlari: ["OL2A"], puan: 4, konular: ["dystopian", "totalitarianism"] }),
  OL3W: kitapOrnek(3, { baslik: "Tarih", yazarlar: ["Biri"], yazarAnahtarlari: ["OL3A"], puan: 2, konular: ["history"], durum: "okudum" }),
  OL4W: kitapOrnek(4, { baslik: "Sıradaki", yazarlar: ["Bir Başka"], yazarAnahtarlari: ["OL4A"], durum: "okuyacagim", konular: ["philosophy"] }),
});
test("ağırlık: sevilen > puansız > okuyacağım > beğenilmeyen", () => {
  esit(R.agirlik({ durum: "okudum", puan: 5 }), 3); esit(R.agirlik({ durum: "okudum", puan: 0 }), 1.5);
  esit(R.agirlik({ durum: "okuyacagim", puan: 0 }), 0.5); esit(R.agirlik({ durum: "okudum", puan: 1 }), 0.25);
});
test("plan: en çok geçen konu önde, genel etiket ('fiction') dışarıda", () => {
  const p = R.plan(rafOrnek());
  esit(p.konular[0].konu, "dystopian"); dogru(!p.konular.some((k) => k.konu === "fiction"));
  dogru(p.konular.length <= 3);
});
test("neden metinleri: konu ve 5 yıldız yazar", () => {
  const p = R.plan(rafOrnek());
  esit(p.konular[0].neden, "Distopya okuduğun için");
  const saramago = p.yazarlar.find((y) => y.ad === "José Saramago");
  esit(saramago.neden, "Saramago'ya 5 yıldız verdiğin için");
  esit(R.yazarNedeni("George Orwell", 4), "Orwell'e 4 yıldız verdiğin için");
  esit(R.yazarNedeni("Biri", 0), "Biri okuduğun için");
  esit(R.yazarNedeni("Bir Başka", 0, false), "Bir Başka okumak istediğin için");
});
test("plan: düşük puanlı yazar öneri kaynağı olmaz", () => esit(R.plan(rafOrnek()).yazarlar.some((y) => y.ad === "Biri"), false));
test("plan: boş raf boş plan verir", () => esit(R.plan({}), { konular: [], yazarlar: [] }));
test("plan en çok 3 konu ve 3 yazar verir", () => {
  const raf = {}; for (let i = 1; i <= 9; i++) raf[`OL${i}W`] = kitapOrnek(i, { yazarlar: [`Y${i}`], yazarAnahtarlari: [`OL${i}A`], konular: [`konu ${i}`] });
  const p = R.plan(raf); dogru(p.konular.length === 3 && p.yazarlar.length === 3);
});
const aday = (id, neden, skor, baslik = `K${id}`) => ({ kitap: { id: `OL${id}W`, baslik }, neden, skor });
test("öneriden rafta olanlar ve ilgisiz çıkarılır", () => {
  const sonuc = R.oneriSec([aday(1, "a", 3), aday(2, "a", 2), aday(3, "b", 2), aday(4, "b", 1)], { OL1W: {} }, ["OL3W"]);
  esit(sonuc.map((o) => o.kitap.id).sort(), ["OL2W", "OL4W"]);
});
test("aynı kitap tek kez ve en yüksek skorlu nedenle kalır", () => {
  const sonuc = R.oneriSec([aday(1, "düşük", 1), aday(1, "yüksek", 5), aday(2, "düşük", 2)], {}, []);
  esit(sonuc.length, 2); esit(sonuc.find((o) => o.kitap.id === "OL1W").neden, "yüksek");
});
test("nedenler dönüşümlü dizilir ve azami sayı uygulanır", () => {
  const l = [aday(1, "a", 9), aday(2, "a", 8), aday(3, "a", 7), aday(4, "b", 3), aday(5, "b", 2)];
  esit(R.oneriSec(l, {}, []).map((o) => o.neden), ["a", "b", "a", "b", "a"]);
  esit(R.oneriSec(l, {}, [], 2).length, 2);
});
test("aynı kitabın başka eser kaydı (aynı başlık+yazar) rafta sayılır ve tekilleştirilir", () => {
  const a = (id, baslik, yazar, skor) => ({ kitap: { id: `OL${id}W`, baslik, yazarlar: [yazar] }, neden: "n", skor });
  const raf = { OL1W: { baslik: "Kürk Mantolu Madonna", yazarlar: ["Sabahattin Ali"] } };
  const s = R.oneriSec([a(9, "KÜRK MANTOLU MADONNA", "sabahattin ali", 5), a(2, "Kuyucaklı Yusuf", "Sabahattin Ali", 3), a(3, "Kuyucakli Yusuf", "Sabahattin Ali", 4)], raf, []);
  esit(s.map((o) => o.kitap.id), ["OL3W"]);
});
test("bilinen tür konuları gürültülü etiketlerden önce seçilir", () => {
  const raf = { OL1W: kitapOrnek(1, { konular: ["blind", "dystopian", "allegories"], puan: 5 }) };
  esit(R.plan(raf).konular[0].konu, "dystopian");
});
test("başlıksız ve kimliksiz adaylar atılır", () => esit(R.oneriSec([{ kitap: { id: "OL1W", baslik: "" }, neden: "a", skor: 1 }, { kitap: null, neden: "a", skor: 1 }, aday(2, "a", 1)], {}, []).length, 1));
test("keşif kuyruğu 10 kitap ve neden içerir", () => {
  const l = []; for (let i = 1; i <= 15; i++) l.push(aday(i, "n", 20 - i));
  const q = R.kesifKuyrugu(R.oneriSec(l, {}, []), 10);
  esit(q.length, 10); esit(q[0].neden, "n"); esit(q[0].id, "OL1W");
});
test("her önerilen kitap rafa eklenince bir sonraki turda çıkmaz", () => {
  const l = [aday(1, "a", 3), aday(2, "a", 2)]; const raf = {};
  const ilk = R.oneriSec(l, raf, []); raf[ilk[0].kitap.id] = {};
  esit(R.oneriSec(l, raf, []).map((o) => o.kitap.id), ["OL2W"]);
});

// ------------------------------------------------------------------ istatistik
bolum("Okuma hedefi ve istatistik");
const istatRaf = () => ({
  OL1W: kitapOrnek(1, { bitis: "2026-02-01", sayfa: 300, konular: ["history", "war"] }),
  OL2W: kitapOrnek(2, { bitis: "2026-06-10", sayfa: 200, konular: ["history"] }),
  OL3W: kitapOrnek(3, { bitis: "2026-12-31", sayfa: 100, konular: ["poetry"] }),
  OL4W: kitapOrnek(4, { bitis: "2025-12-31", sayfa: 999, konular: ["history"] }),
  OL5W: kitapOrnek(5, { durum: "okuyorum", sayfa: 500 }),
  OL6W: kitapOrnek(6, { durum: "okuyacagim", sayfa: 500 }),
});
test("bu yıl okunan, sayfa ve yüzde", () => {
  const i = S.istatistik({ raf: istatRaf(), hedef: { 2026: 12 } }, 2026);
  esit([i.okunan, i.toplamSayfa, i.yuzde, i.kalan, i.hedef], [3, 600, 25, 9, 12]);
});
test("önceki yılın kitapları bu yıla sayılmaz; toplam okunan hepsi", () => {
  const i = S.istatistik({ raf: istatRaf(), hedef: {} }, 2026);
  esit(i.okunan, 3); esit(i.toplamOkunan, 4);
});
test("en çok okunan konular sıralı", () => {
  const i = S.istatistik({ raf: istatRaf(), hedef: {} }, 2026);
  esit(i.enCokKonu[0], { konu: "history", adet: 2 }); dogru(i.enCokKonu.length <= 20);
});
test("hedef yoksa yüzde 0; hedef aşılınca yüzde 100'de kalır, kalan 0", () => {
  esit(S.istatistik({ raf: istatRaf(), hedef: {} }, 2026).yuzde, 0);
  const i = S.istatistik({ raf: istatRaf(), hedef: { 2026: 2 } }, 2026); esit([i.yuzde, i.kalan], [100, 0]);
});
test("bitiş tarihi yoksa eklenme yılı kullanılır", () => esit(S.istatistik({ raf: { OL1W: kitapOrnek(1, { bitis: "", eklenme: "2026-03-03T00:00:00Z" }) }, hedef: {} }, 2026).okunan, 1));
test("boş raf istatistiği güvenli", () => { const i = S.istatistik({ raf: {}, hedef: {} }, 2026); esit([i.okunan, i.toplamSayfa, i.yuzde, i.enCokKonu.length], [0, 0, 0, 0]); });

// ------------------------------------------------------------------ sonuç
const hatali = sonuclar.filter((s) => !s.ok);
document.title = hatali.length ? `FAIL ${hatali.length}` : `PASS ${sonuclar.length}`;
const ozet = document.getElementById("ozet");
ozet.textContent = hatali.length ? `FAIL ${hatali.length} / ${sonuclar.length}` : `PASS ${sonuclar.length} / ${sonuclar.length}`;
ozet.className = hatali.length ? "kotu" : "iyi";
const liste = document.getElementById("liste");
let gecerliGrup = "";
for (const s of sonuclar) {
  if (s.grup !== gecerliGrup) { gecerliGrup = s.grup; const h = document.createElement("h2"); h.textContent = s.grup; liste.append(h); }
  const li = document.createElement("div");
  li.className = s.ok ? "ok" : "fail";
  li.textContent = `${s.ok ? "PASS" : "FAIL"}  ${s.ad}${s.ok ? "" : " — " + s.hata}`;
  liste.append(li);
}
window.__sonuclar = { toplam: sonuclar.length, hatali: hatali.map((h) => `${h.ad}: ${h.hata}`) };
