# Rafine: Ürün ve Mimari

Rafine, kişisel okuma rafıdır: gerçek kitapları arar, okuduklarını ve okuyacaklarını tutar, rafına göre öneri verir. Sunucusu yoktur. Veriler kullanıcının tarayıcısında kalır. Kitap verisi [Open Library](https://openlibrary.org)'den gelir.

Görsel kurallar: [DESIGN.md](../DESIGN.md). Bu belge işlevi ve kodu tanımlar.

## 1. İlkeler

1. **İşe yarasın:** Her ekran gerçek veriyle çalışır; sahte veri, sahte işlem yok.
2. **Kullanıcının verisi kullanıcınındır:** Hesap yok, izleme yok, analitik yok. Raf tarayıcıda durur, tek tıkla JSON olarak indirilir ve geri yüklenir.
3. **Kırılmaz:** Ağ yoksa, API yavaşsa veya hata verirse uygulama açıklayıcı bir durum gösterir; raf her zaman çevrimdışı açılır.
4. **Güvenli:** API'den gelen her metin kaçışlanır (`textContent` veya `kac()`); `innerHTML`'e ham veri girmez. Sıkı CSP.
5. **Derleme adımı yok:** Saf HTML/CSS ve ES modülleri. GitHub Pages'te olduğu gibi yayınlanır.

## 2. Özellikler (v1.0)

| Alan | Ne yapar |
|------|----------|
| **Ara** | Open Library'de başlık, yazar, ISBN ile arama. 350 ms gecikmeli, önceki istek iptal edilir (`AbortController`). Sonuçta kapak, başlık, yazar, ilk yayın yılı, sayfa (medyan). "Sadece Türkçe baskısı olanlar" anahtarı (`language:tur`). Sonsuz kaydırma değil, "Daha fazla göster" düğmesi. |
| **Kitap ayrıntısı** | Pencere: büyük kapak, özet (`/works/{id}.json` → `description`), konular (en fazla 8 etiket, tıklanınca o konuda arama), yazar (tıklanınca yazarın kitapları), sayfa, yıl. Raf durumu düğmeleri, puan, not, okuma tarihleri, sayfa ilerlemesi. Open Library'de aç bağlantısı. |
| **Rafım** | Üç liste: *Okuyorum*, *Okuyacağım*, *Okudum*. Her listede sayı; sıralama (eklenme, başlık, yazar, puan); rafta metin araması (çevrimdışı çalışır). *Okuyorum* kartında ilerleme çubuğu (sayfa / toplam). |
| **Öneriler** | Rafın konularından ve yazarlarından üretilir: en çok geçen 3 konu (`/subjects/{slug}.json`) ve okuduğun/yüksek puan verdiğin yazarlar (`search.json?author=`). Rafta olan ve "İlgilenmiyorum" denenler çıkarılır. Her öneride neden metni: *"Distopya okuduğun için"*, *"Saramago'ya 5 yıldız verdiğin için"*. Raf boşsa: Open Library `trending/weekly.json` + "Rafına birkaç kitap ekle, öneriler kişiselleşsin" mesajı. |
| **Keşif** | Önerilerden tek tek kitap gösteren kuyruk (10 kitap): *Okuyacağım'a ekle*, *İlgilenmiyorum*, *Önceki*, *Sonraki*. |
| **Okuma hedefi ve istatistik** | Yıllık hedef (ör. 2026'da 12 kitap), bu yıl okunan, toplam sayfa, en çok okunan konular. Rafım sekmesinin üstünde küçük panel. |
| **Yedekleme** | Ayarlar penceresi: *Rafı indir* (`rafine-yedek-YYYY-AA-GG.json`), *Yedekten yükle* (birleştir veya değiştir, şema doğrulamalı), *Tüm verileri sil* (onay + geri al yok uyarısı). |
| **Tema** | Açık / koyu / sistem. |
| **PWA** | `manifest.webmanifest`, service worker: uygulama kabuğu önbellekte (çevrimdışı açılır), kapaklar ve API yanıtları için "stale-while-revalidate" çalışma zamanı önbelleği (sınırlı: kapak 300, API 200 kayıt). Yeni sürüm gelince "Yeni sürüm hazır, yenile" bildirimi. |
| **Çevrimdışı** | `navigator.onLine` + fetch hatası → üstte ince şerit: "Çevrimdışısın. Rafın ve önbellekteki kitaplar kullanılabilir." Arama alanı açıklama gösterir. |

**Kapsam dışı (v1):** Hesap, bulut eşitleme, sosyal özellikler, gerçek kütüphane ödünç sistemi, barkod tarama.

## 3. Ekranlar ve gezinme

Sekmeler: **Ara · Rafım · Öneriler · Keşif**. Adres çubuğu durumu tutar (`#/ara?q=...`, `#/raf/okudum`, `#/kitap/OL27420W`), böylece geri tuşu ve paylaşılan bağlantılar çalışır. Açılış sekmesi: raf boşsa *Ara* (karşılama + trend kitaplar), doluysa *Rafım*.

Telefonda sekmeler altta sabit çubuk (başparmak), masaüstünde başlığın altında.

## 4. Veri modeli (localStorage, anahtar `rafine.v1`)

```json
{
  "surum": 1,
  "raf": {
    "OL27420W": {
      "id": "OL27420W",
      "baslik": "Körlük",
      "yazarlar": ["José Saramago"],
      "yazarAnahtarlari": ["OL3112635A"],
      "kapakId": 10482411,
      "yil": 1995,
      "sayfa": 352,
      "konular": ["dystopian", "epidemics"],
      "durum": "okudum",            // "okuyacagim" | "okuyorum" | "okudum"
      "puan": 5,                    // 0–5, 0 = puansız
      "not": "",
      "okunanSayfa": 0,
      "eklenme": "2026-12-01T10:00:00.000Z",
      "baslama": "2026-11-02",
      "bitis": "2026-11-20"
    }
  },
  "ilgisiz": ["OL123W"],
  "hedef": { "2026": 12 },
  "tema": "sistem",
  "kesif": { "kuyruk": [], "konum": 0 }
}
```

Kitap kaydı, rafa eklenirken API verisinin **küçük bir kopyasıdır**; raf çevrimdışı ve API değişse bile çalışır. Yazma işlemleri tek bir `kaydet()` fonksiyonundan geçer; `QuotaExceededError` yakalanır ve kullanıcıya söylenir. Başka sekmede değişiklik olursa `storage` olayıyla güncellenir.

**Yedek dosyası** aynı şemadır + `"uygulama": "rafine"`, `"tarih"`. İçe aktarmada her alan tür ve uzunluk denetiminden geçer (başlık ≤ 300, not ≤ 5000 karakter, id `^OL\d+W$`); geçersiz kayıtlar atlanır ve sayısı bildirilir.

## 5. Kod yapısı

```
index.html               Kabuk, CSP meta, sekmeler, pencereler
manifest.webmanifest
sw.js                    Service worker (kök dizinde; kapsam = tüm site)
css/style.css            DESIGN.md token'ları ve bileşenler
js/main.js               Giriş: yönlendirme, olaylar, çizim döngüsü
js/api.js                Open Library istemcisi: arama, eser, konu, trend; zaman aşımı (8 sn), iptal, bellek önbelleği
js/store.js              Durum, kalıcılık, içe/dışa aktarma, doğrulama (DOM'a dokunmaz)
js/recommend.js          Öneri puanlama ve neden metinleri (saf fonksiyonlar)
js/ui.js                 HTML üreticileri, kaçışlama, bildirim, pencere
js/util.js               normallestir (Türkçe), kac, tarih biçimleri, debounce
tests/index.html         Tarayıcıda çalışan test sayfası (store, recommend, util, import doğrulama)
tests/tests.js
assets/                  logo, favicon, PWA ikonları (SVG + maskable)
docs/MIMARI.md           Bu belge
DESIGN.md
README.md, PRIVACY.md, LICENSE (MIT)
.github/workflows/       Pages yayını + güvenlik incelemesi
```

`store.js`, `recommend.js` ve `util.js` DOM kullanmaz; testler bunları doğrudan içe aktarır.

## 6. Open Library istemcisi

| İş | Uç nokta |
|----|----------|
| Arama | `https://openlibrary.org/search.json?q=…&fields=key,title,author_name,author_key,first_publish_year,number_of_pages_median,cover_i,subject,language,edition_count&limit=20&page=N` |
| Eser ayrıntısı | `https://openlibrary.org/works/{id}.json` (`description` string veya `{value}` olabilir) |
| Konu | `https://openlibrary.org/subjects/{slug}.json?limit=24` (`works[].cover_id`, `authors[].name`) |
| Trend | `https://openlibrary.org/trending/weekly.json?limit=24` |
| Kapak | `https://covers.openlibrary.org/b/id/{id}-M.jpg` (`-L` pencerede), `loading="lazy"`, `alt=""` ve görsel yoksa DESIGN.md'deki kitap görünümlü yedek kapak |

- Tüm alanlar isteğe bağlıdır; eksik alan çökertmez.
- Aynı URL için bellek önbelleği (oturum boyunca).
- Nazik kullanım: aynı anda en çok 4 istek; 429/5xx'te bir kez 1,5 sn sonra yeniden dener.
- Arayüzde altta: "Kitap verileri ve kapaklar: Open Library" bağlantısı.

## 7. Güvenlik

- CSP (`<meta http-equiv>`):
  `default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https://covers.openlibrary.org https://archive.org https://*.archive.org; connect-src 'self' https://openlibrary.org https://covers.openlibrary.org; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'`
- Satır içi `<script>` ve `on*=` öznitelikleri yok (tema betiği ayrı dosya: `js/theme-boot.js`).
- API'den ve yedek dosyasından gelen her metin kaçışlanır. URL'ler yalnızca kendi kurduğumuz kalıplardan üretilir; id'ler regex ile doğrulanır.
- Dış bağlantılar `rel="noopener noreferrer"`.
- Kişisel veri ağa gönderilmez; arama sorgusu yalnızca Open Library'ye gider (PRIVACY.md'de açıklanır).

## 8. Erişilebilirlik ve kalite

- Klavye ile tam kullanım, görünür odak, `aria-live` bildirimler, pencere odak tuzağı (`<dialog>`).
- Dokunmatik hedefler ≥ 44 px, 320 px'te yatay taşma yok, `prefers-reduced-motion`.
- Yükleniyor iskeletleri, boş durumlar, hata durumları + "Tekrar dene".
- Konsolda hata yok. Lighthouse hedefi: Performans ≥ 90, Erişilebilirlik ≥ 95, En iyi uygulamalar ≥ 95, PWA kurulabilir.
