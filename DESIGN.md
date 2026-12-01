---
version: 1
name: Rafine
description: Kütüphane kataloğu için sakin, kâğıt dokulu, okumaya odaklı arayüz. Mürekkep mavisi vurgu, sıcak kâğıt zemin, editoryal serif başlıklar.
colors:
  light:
    canvas: "#F5F1E8"        # --zemin: sayfa zemini (sıcak kâğıt)
    surface-1: "#FBF8F2"     # --yuzey: kart, arama, pencere
    surface-2: "#F0EBE0"     # --yuzey-2: hover, meta kutuları
    surface-3: "#E6DFD1"     # --yuzey-3: sayaç, anahtar izi, ilerleme
    ink: "#2A2622"           # --metin
    ink-muted: "#5A534B"     # --metin-2
    ink-subtle: "#6B6359"    # --metin-3
    hairline: "#E3DCCD"      # --cizgi
    primary: "#2E4F8A"       # --vurgu: mürekkep mavisi
    on-primary: "#F7F4EC"    # --vurgu-uzeri
    primary-soft: "#E3E8F1"  # --vurgu-yumusak
    spark: "#E9A23B"         # --kivilcim: yalnızca süs (logo yıldızı, öneri ikonu); METİN İÇİN KULLANILMAZ
    available: "#2F6B45"     # --yesil (rafta)
    available-bg: "#E1EDDF"
    loaned: "#8A5A0B"        # --amber (ödünçte)
    loaned-bg: "#F5E8CF"
    favorite: "#B03A52"      # --kalp
    star: "#8A5A0B"          # --yildiz
  dark:
    canvas: "#171512"
    surface-1: "#1F1C18"
    surface-2: "#27231E"
    surface-3: "#302B25"
    ink: "#E9E3D8"
    ink-muted: "#B3AA9C"
    ink-subtle: "#9A9184"
    hairline: "#332E27"
    primary: "#9DB7E8"
    on-primary: "#121A2B"
    primary-soft: "#1F2738"
    spark: "#E9A23B"
    available: "#8CC49E"
    available-bg: "#1C2A20"
    loaned: "#DDB36A"
    loaned-bg: "#322919"
    favorite: "#E68C9E"
    star: "#E0B25E"
typography:
  display: { fontFamily: "Fraunces, Georgia, serif", weights: [500, 600], use: "logo, pencere/keşif kitap adı, kapak başlığı, boş durum başlığı" }
  ui: { fontFamily: "Inter, system-ui, sans-serif", weights: [400, 500, 600, 700], use: "her şey" }
  scale:
    wordmark: { size: 22px, weight: 600, family: display, letterSpacing: -0.01em }
    title-lg: { size: 28px, weight: 600, family: display, lineHeight: 1.2, mobile: 21px }
    title-md: { size: 19px, weight: 600, family: display }
    card-title: { size: 15px, weight: 600, lineHeight: 1.3, mobile: 15px }
    body: { size: 15px, lineHeight: 1.55, mobile: 14.5px }
    reading: { size: 16px, lineHeight: 1.7, maxWidth: 68ch, mobile: 15px }
    meta: { size: 13px, mobile: 14px }
    eyebrow: { size: 11.5px, weight: 600, letterSpacing: 0.08em, uppercase: true }
rounded: { sm: 8px, md: 12px, lg: 16px, xl: 22px, pill: 999px }
spacing: { base: 4px, scale: [4, 8, 12, 16, 20, 24, 32, 48, 64] }
elevation:
  level-0: "çizgi yok, canvas"
  level-1: "1px hairline kenarlık, gölge yok (kart, arama)"
  level-2: "0 1px 2px rgb(42 38 34 / .06), 0 8px 24px rgb(42 38 34 / .08) (kart hover, açık filtre paneli)"
  level-3: "0 24px 64px rgb(23 21 18 / .24) (detay penceresi)"
---

# Rafine Tasarım Sistemi

> Bu dosya [awesome-design-md](https://github.com/VoltAgent/awesome-design-md) koleksiyonundaki DESIGN.md yapısını izler: önce makinece okunabilir token'lar, sonra kurallar. Herhangi bir markanın görünümünü kopyalamaz; Rafine'ye özgüdür. Kod karşılığı `css/style.css` başındaki değişkenlerdir. Değişken adları Türkçe kalır (`--zemin`, `--vurgu`…); token adları ile eşleşmesi yukarıdaki yorumlardadır.

## 1. Genel bakış

**İsim:** Rafine. *Raf* (kitap rafı) ile *rafine* (arıtılmış, özenli) kelimelerinin birleşimi: kalabalık bir katalogdan okura uygun olanı süzmek.
**Slogan:** *Kitabını bul, sıradakini keşfet.*

**Atmosfer:** Sessiz bir okuma salonu. Sıcak kâğıt zemin, mürekkep mavisi vurgu, editoryal serif başlıklar. Ekran bir broşür değil, sakin bir araçtır.

**Temel özellikler**
- Saf beyaz ve saf siyah yok (göz yorgunluğu, K1). Zemin hafif sıcak, metin yumuşak siyah.
- Tek vurgu rengi: mürekkep mavisi. Durumlar (rafta, ödünçte, favori) kendi anlamsal renklerinde kalır, vurguyla karışmaz.
- Serif yalnızca *kitap dünyasına ait* yerlerde: logo, kitap adı, kapak. Arayüz metni Inter.
- Derinlik gölgeyle değil önce yüzey tonu ve ince çizgiyle; gölge yalnızca hover ve pencerede.
- Sadelik araştırmadan gelir (K2): kartta yalnızca karar için gereken bilgi.

## 2. Logo

- Dosyalar: `assets/logo.svg` (işaret), `assets/logo-yatay.svg` (işaret + yazı), `assets/favicon.svg`.
- İşaret: mürekkep mavisi yuvarlak kare içinde bir raf, üzerinde üç kitap sırtı. Üçüncü kitap öne eğilmiştir, yani "rafından çekilen kitap". Sağ üstteki amber kıvılcım akıllı öneriyi temsil eder.
- Koyu temada işaretin karosu `primary` değil sabit `#2E4F8A` kalır (marka rengi); yazı `ink` rengini alır.
- En küçük boyut: 16 px (favicon). İşaretin etrafında karonun ¼'ü kadar boşluk bırakılır.
- Yapılmaz: kitapları yeniden renklendirmek, kıvılcımı kaldırmak, işareti döndürmek veya gölge eklemek.

## 3. Renkler

Rol ve değerler yukarıdaki `colors` bölümündedir. Ölçülen kontrastlar (WCAG AA ≥ 4,5):

| Çift | Açık | Koyu |
|------|------|------|
| ink-subtle / canvas | 5,24 | 5,86 |
| ink-subtle / surface-2 (en düşük metin) | 4,97 | 5,02 |
| primary / surface-1 | 7,62 | 8,38 |
| on-primary / primary (dolu düğme) | 7,34 | 8,58 |
| available / available-bg | 5,25 | 7,50 |
| loaned / loaned-bg | 4,88 | 7,32 |
| favorite / surface-1 | 5,54 | 6,96 |
| ink / surface-1 | 14,16 | 13,29 |

`spark` metin rengi değildir; yalnızca süs öğelerinde kullanılır.

**Kapak tonları:** Her kategori bir HSL ton açısına sahiptir (`KATEGORI_TONU`, app.js). Kapak zemini açıkta `hsl(ton 28% 86%)`, koyuda `hsl(ton 18% 24%)`; sırt şeridi aynı tonun 10 puan koyusu.

## 4. Tipografi

Yukarıdaki `typography.scale` geçerlidir. Kurallar:
- Fraunces Google Fonts'tan `opsz,wght@9..144,500;9..144,600` ile yüklenir; Türkçe karakterleri destekler.
- Kitap adları pencere ve Keşif'te `title-lg`, kapakta Fraunces 600.
- Kart başlığı Inter kalır: ızgarada okunurluk serif'ten önce gelir.
- Telefonda kart yazıları masaüstünden küçük olmaz (K1: küçük yazı yoruyor).

## 5. Bileşenler

**Üst bölüm:** Solda işaret (32 px) + "Rafine" wordmark + altında slogan (12 px, ink-subtle; telefonda gizli). Ortada arama, sağda tema düğmesi. Zemin canvas %88 + bulanıklık, altta hairline.

**Arama:** 48 px yükseklik, `rounded.md`, surface-1, hairline kenarlık. Odakta primary kenarlık + 4 px primary-soft halka. Solda büyüteç, sağda `/` kısayol rozeti.

**Sekmeler:** Metin sekmeleri; etkin sekmede ink rengi ve altta 2 px primary çizgi. Sayaç rozeti etkin sekmede primary-soft zemin, primary metin.

**Kitap kartı (ızgara):** surface-1, 1 px hairline, `rounded.md`, solda 3 px kategori şeridi (kapak tonu). İçerik: başlık (card-title), yazar (meta, ink-subtle), varsa öneri nedeni (primary), altta durum rozeti + kalp. Hover: level-2 gölge ve 1 px yukarı kalkma (azaltılmış harekette yalnız gölge). Kapak ızgarada gösterilmez (sadelik kararı korunur).

**Kapak (pencere, Keşif, benzer kitaplar):** 2:3 oran, `rounded.sm`. Solda %8 genişlikte koyu sırt şeridi, üstte ince açık parlama (linear-gradient), başlık Fraunces, altta yazar adı (11–12 px, %70 opaklık) ve kapak altında ince çizgi. Yani düz bir renk kutusu değil, bir kitap gibi görünür.

**Düğmeler:** Birincil: primary dolu, on-primary metin, 40 px (dokunmatikte 44), `rounded.md`, 600 ağırlık. İkincil: şeffaf zemin, hairline kenarlık, primary metin; hover'da primary-soft. Devre dışı: %45 opaklık.

**Cipler (kategori):** pill, 32 px (dokunmatikte 44), surface-1, hairline. Seçili: primary dolu.

**Durum kutusu:** available-bg / loaned-bg / primary-soft zemin, `rounded.md`; başlık durum renginde.

**Detay penceresi:** surface-1, `rounded.xl`, level-3. Telefonda alttan açılan sayfa, üst köşeler `rounded.xl`, üstte 36×4 px tutamaç çizgisi.

**Boş durum:** Kesikli hairline çerçeve, ortada primary-soft daire içinde ikon, başlık Fraunces `title-md`.

**Bildirim:** ink zemin, canvas metin, `rounded.md`, level-2.

## 6. Düzen

- En geniş içerik 1320 px, kenar boşluğu 16 px (telefonda da).
- ≥ 901 px: 240 px filtre paneli + ızgara. 641–900 px: filtreler düğmeyle açılır. ≤ 640 px: iki sütun, sekmeler yapışkan, pencere alttan açılır, Keşif düğmeleri altta sabit.
- Izgara: `minmax(176px, 1fr)`, telefonda `minmax(128px, 1fr)`, aralık 12 / 10 px.

## 7. Derinlik

Yukarıdaki `elevation` geçerlidir. Koyu temada gölgeler `rgb(0 0 0 / .3–.5)`; yüzey ayrımı esas olarak surface-1/2/3 tonlarıyla yapılır.

## 8. Yapılır / Yapılmaz

**Yapılır**
- Her yeni renk için kontrastı ölç ve tabloya ekle.
- Durumu renkle birlikte metinle ver ("Rafta", "Ödünçte").
- Serif'i yalnızca kitap ve marka için kullan.

**Yapılmaz**
- Saf `#fff` veya `#000` kullanma.
- `spark` rengini metinde veya düğmede kullanma.
- Karta kapak, puan, sayfa gibi ek bilgi yığma (K2: sadelik).
- Vurgu rengini durum rengi yerine kullanma.
- Herhangi bir gerçek markanın renk/yazı kombinasyonunu birebir taklit etme.

## 9. Duyarlı davranış

- Kesme noktaları: 900, 640, 430, 359 px; yatay telefon için `max-height: 500px`.
- Dokunmatikte (`pointer: coarse`) tüm hedefler en az 44 px.
- `prefers-reduced-motion`: animasyon ve geçiş yok.
- 320 px genişlikte yatay taşma olmaz.

## 10. Ajan için kısa yönerge

> "Rafine DESIGN.md'ye uy: sıcak kâğıt zemin `#F5F1E8`, mürekkep mavisi vurgu `#2E4F8A`, metin `#2A2622`; kitap adları Fraunces, arayüz Inter; kartlar ince çizgili, gölgesiz, hover'da hafif gölge; saf beyaz/siyah yok; tüm metin ≥ 4,5:1."
