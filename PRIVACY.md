# Gizlilik

Son güncelleme: 1 Aralık 2026

Rafine kişisel bir okuma rafıdır. Hesap açmanı istemez, seni izlemez, reklam ya da analitik kullanmaz.

## Neyi saklarız ve nerede?

Rafına eklediğin kitaplar ve kişisel bilgiler yalnızca kullandığın tarayıcıda, **localStorage** içinde tutulur:

- Raf: kitapların, hangi listede olduğu (*Okuyorum*, *Okuyacağım*, *Okudum*)
- Puanlar, notlar ve okuma tarihleri
- Sayfa ilerlemesi
- Yıllık okuma hedefi
- Tema tercihi
- İlgisiz bulduğun kitaplar ve keşif sırası

Ayrıca bir **service worker önbelleği** uygulama dosyalarını, kapakları ve Open Library yanıtlarını cihazında saklar; böylece uygulama çevrimdışı açılabilir. Bu önbellek de yalnızca bu cihazda durur.

Bu veriler hiçbir sunucuya yüklenmez.

## Cihazın dışına neler çıkar?

- **Arama sorguların ve kitap kimlikleri** Open Library (`openlibrary.org`) adresine gönderilir. Kitap ayrıntısı, konu ve öneri istekleri de aynı şekilde gider.
- **Kapak görselleri** `covers.openlibrary.org` ve gerektiğinde `archive.org` üzerinden yüklenir.
- **Yazı tipleri** Google Fonts üzerinden yüklenir (`fonts.googleapis.com`, `fonts.gstatic.com`). Bu sunucular, yazı tipini indiren cihazın IP adresini görebilir.

Rafındaki notlar, puanlar ve listeler bu isteklerle gönderilmez.

## Ne yapmıyoruz?

- Hesap, şifre ya da e-posta istemiyoruz.
- Çerez kullanmıyoruz.
- Analitik, izleme ya da reklam aracı kullanmıyoruz.

## Verilerini dışa aktar veya sil

- **Dışa aktarma:** Ayarlar → *Rafı indir* ile tüm rafını JSON dosyası olarak indirebilirsin. *Yedekten yükle* ile geri alabilirsin.
- **Silme:** Ayarlar → *Tüm verileri sil* ile rafındaki tüm veriler bu tarayıcıdan silinir. Bu işlem geri alınamaz.
- Ayrıca tarayıcının sitesi için "site verilerini temizle" seçeneğiyle localStorage ve önbellek tamamen silinebilir.

## Değişiklikler

Bu gizlilik metni değişirse yeni tarih bu sayfada güncellenir.
