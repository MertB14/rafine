<p align="center">
  <img src="assets/logo-yatay.svg" alt="Rafine" height="56">
</p>

**Kişisel okuma rafın: kitabını bul, sıradakini keşfet.**

Canlı: https://mertb14.github.io/rafine/

## Özellikler

- **Ara:** Open Library'de başlık, yazar veya ISBN ile arama; yalnızca Türkçe baskıları süzme.
- **Kitap ayrıntısı:** Kapak, özet, konular, sayfa ve yıl; rafa ekleme, puan, not, okuma tarihleri ve sayfa ilerlemesi.
- **Rafım:** *Okuyorum*, *Okuyacağım* ve *Okudum* listeleri; sıralama ve çevrimdışı çalışan raf içi arama.
- **Öneriler:** Rafındaki konulara ve yazarlara göre kitap önerileri, her önerinin neden önerildiğini gösteren notlarla.
- **Keşif:** Önerilerde tek tek gezin; *Okuyacağım'a ekle* veya *İlgilenmiyorum* de.
- **Okuma hedefi:** Yıllık hedef, bu yıl okunanlar ve toplam sayfa.
- **Yedekleme:** Rafını JSON olarak indir, yedekten yükle veya tüm verileri sil.
- **Tema:** Açık, koyu veya sistem teması.
- **Kurulabilir uygulama ve çevrimdışı kullanım:** Uygulama kabuğu ve önbellekteki kitaplar ağ olmadan da açılır.

## Gizlilik

- Rafın, notların ve tercihlerin yalnızca bu tarayıcıda (localStorage) tutulur.
- Arama sorguları ve kitap kimlikleri yalnızca Open Library'ye (ve kapaklar için covers.openlibrary.org / archive.org'a) gider.
- Hesap, çerez tabanlı izleme ve analitik yok.

Ayrıntılar için [PRIVACY.md](PRIVACY.md).

## Yerelde çalıştırma

Uygulama ES modülleri ve service worker kullanır; bunlar `file://` üzerinden çalışmaz, `http` gerekir:

```bash
python -m http.server 8000
```

Ardından tarayıcıda http://localhost:8000 adresini aç.

## Testler

Yerel sunucuyu başlattıktan sonra http://localhost:8000/tests/ adresini aç. Testler tarayıcıda çalışır.

## Proje yapısı

```
index.html               Kabuk, CSP meta, sekmeler, pencereler
manifest.webmanifest
sw.js                    Service worker (kök dizinde; kapsam = tüm site)
css/style.css            DESIGN.md token'ları ve bileşenler
js/main.js               Giriş: yönlendirme, olaylar, çizim döngüsü
js/api.js                Open Library istemcisi
js/store.js              Durum, kalıcılık, içe/dışa aktarma, doğrulama
js/recommend.js          Öneri puanlama ve neden metinleri
js/ui.js                 HTML üreticileri, kaçışlama, bildirim, pencere
js/util.js               Yardımcı fonksiyonlar
tests/index.html         Tarayıcıda çalışan test sayfası
tests/tests.js
assets/                  Logo, favicon, PWA ikonları
docs/MIMARI.md           Ürün ve mimari belgesi
DESIGN.md                Tasarım sistemi
README.md, PRIVACY.md, LICENSE
.github/workflows/       Pages yayını + güvenlik incelemesi
```

Mimari ayrıntıları için [docs/MIMARI.md](docs/MIMARI.md).

## Tasarım

Görsel kurallar ve renk/tipografi token'ları: [DESIGN.md](DESIGN.md).

## Teşekkür

- Kitap verileri ve kapaklar: [Open Library](https://openlibrary.org)

Bu uygulama BM 433 dersi için geliştirilen kütüphane prototipinden doğdu: https://github.com/MertB14/kitap-oneri-sistemi

## Lisans

[MIT](LICENSE)
