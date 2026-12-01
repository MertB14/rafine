// Rafine: yardımcı fonksiyonlar. DOM kullanmaz; testler doğrudan içe aktarır.

/** Türkçe duyarlı arama normalleştirmesi: "İSTANBUL ŞİİRİ" ve "istanbul siiri" aynı çıkar. */
export function normallestir(metin) {
  return String(metin ?? "")
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i")
    .replace(/\s+/g, " ")
    .trim();
}

const KACIS = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" };
/** HTML kaçışlama. Çoğu yerde textContent kullanılır; dize birleştirmesi gerekirse bu kullanılır. */
export function kac(metin) {
  return String(metin ?? "").replace(/[&<>"'`]/g, (c) => KACIS[c]);
}

export const ID_KALIBI = /^OL\d{1,12}W$/;
export const YAZAR_KALIBI = /^OL\d{1,12}A$/;
export const TARIH_KALIBI = /^\d{4}-\d{2}-\d{2}$/;

export const idGecerli = (id) => typeof id === "string" && ID_KALIBI.test(id);
export const yazarAnahtariGecerli = (k) => typeof k === "string" && YAZAR_KALIBI.test(k);

/** "/works/OL123W" -> "OL123W"; geçersizse null. */
export function idCikar(anahtar) {
  const m = /^(?:\/works\/)?(OL\d{1,12}W)$/.exec(String(anahtar ?? ""));
  return m ? m[1] : null;
}

export function debounce(fn, ms = 350) {
  let t = 0;
  const sarmal = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  sarmal.iptal = () => clearTimeout(t);
  return sarmal;
}

/** Yerel saatle YYYY-AA-GG. */
export function bugun(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** "2026-11-20" -> "20 Kasım 2026" */
export function tarihBicimle(iso) {
  if (typeof iso !== "string" || !TARIH_KALIBI.test(iso)) return "";
  const [y, a, g] = iso.split("-").map(Number);
  return new Date(y, a - 1, g).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

export function sayiBicimle(n) {
  return Number(n || 0).toLocaleString("tr-TR");
}

/** Sınırlı, kırpılmış metin (tür denetimi dahil). */
export function kirp(v, azami) {
  return typeof v === "string" ? v.trim().slice(0, azami) : "";
}

/** Çok genel / gürültülü Open Library konuları; öneri ve etiketlerde kullanılmaz. */
const GENEL = new Set([
  "fiction", "nonfiction", "non-fiction", "accessible book", "protected daisy", "in library", "large type books",
  "open library staff picks", "overdrive", "internet archive wishlist", "lending library", "juvenile fiction",
  "general", "history and criticism", "novela", "romans", "roman", "ficción", "fiction, general", "reading level-grade 9",
  "new york times bestseller", "new york times reviewed", "bestsellers", "translations", "literature", "english language",
  "english fiction", "american fiction", "textbooks", "collections", "biography", "biographies",
]);
/** Öneri konusu seçerken ayrıca elenen çok geniş konular (etiket olarak gösterilebilir). */
const GENIS = new Set([
  "psychology", "psychological fiction", "history", "philosophy", "classics", "classic literature", "english literature",
  "american literature", "french literature", "russian literature", "literature, general", "fiction in english", "english language",
  "juvenile literature", "young adult fiction", "children's fiction", "novels", "drama", "poetry", "essays", "short stories",
  "politics and government", "social life and customs", "biography & autobiography", "religion", "science", "education", "reference",
  "art", "music", "business", "self-help", "love", "family", "death", "war", "life", "men", "women", "human behavior",
]);
export const genisKonuMu = (k) => GENIS.has(String(k ?? "").toLowerCase().trim());
/** Öneri için konu listesi: genel ve çok geniş konular atılır. */
export const oneriKonulari = (liste, azami = 10) => temizKonular(liste, 50).filter((k) => !genisKonuMu(k)).slice(0, azami);

/** Yazar dizgesi kurum/kuruluş gibi mi (öneri adayı olarak elenir). */
export function kurumsalYazarMi(yazarlar) {
  const s = (Array.isArray(yazarlar) ? yazarlar : [yazarlar]).filter((x) => typeof x === "string").join(", ");
  return s.length > 80 || /\b(church|archdiocese|ministry|department|committee|commission)\b/i.test(s);
}
/** Konu sonuçlarını süzer: baskı sayısı < 3 ve kurumsal yazarlılar çıkar, kalanlar baskı sayısına göre sıralanır. */
export function konuAdaylariniSuz(kitaplar) {
  return (kitaplar || []).filter((k) => k && Number.isInteger(k.baski) && k.baski >= 3 && !kurumsalYazarMi(k.yazarlar))
    .map((k, i) => [k, i]).sort((a, b) => b[0].baski - a[0].baski || a[1] - b[1]).map(([k]) => k);
}
export function genelKonuMu(k) {
  const s = String(k ?? "").toLowerCase().trim();
  return !s || GENEL.has(s) || /^(reading level|nyt:|lexile|series:|place:|time:|person:)/.test(s) || /[:;]/.test(s) || s.length > 60 || s.length < 3;
}
/** Konu listesini küçük harfe çevirir, genel/gürültülü olanları atar, tekrarı kaldırır. */
export function temizKonular(liste, azami = 10) {
  const cikti = [];
  for (const k of Array.isArray(liste) ? liste : []) {
    if (typeof k !== "string") continue;
    const s = k.toLowerCase().trim();
    if (genelKonuMu(s) || cikti.includes(s)) continue;
    cikti.push(s);
    if (cikti.length >= azami) break;
  }
  return cikti;
}

/** Konu adından API yol parçası: "Science Fiction" -> "science_fiction"; kalıba uymazsa null. */
export function konuSlug(k) {
  const s = String(k ?? "").toLowerCase().trim().replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "");
  return /^[a-z0-9_]{2,60}$/.test(s) ? s : null;
}

const KONU_TR = {
  dystopian: "Distopya", dystopias: "Distopya", "science fiction": "Bilim kurgu", fantasy: "Fantastik", history: "Tarih",
  philosophy: "Felsefe", romance: "Romantik", mystery: "Gizem", thriller: "Gerilim", poetry: "Şiir", psychology: "Psikoloji",
  "love stories": "Aşk hikâyeleri", "short stories": "Öykü", essays: "Deneme", war: "Savaş", politics: "Siyaset", "political fiction": "Siyasi kurgu",
  horror: "Korku", adventure: "Macera", classics: "Klasikler", "historical fiction": "Tarihî kurgu", "magic realism": "Büyülü gerçekçilik",
  "coming of age": "Büyüme", religion: "Din", economics: "Ekonomi", science: "Bilim", sociology: "Sosyoloji", "self-help": "Kişisel gelişim",
  "detective and mystery stories": "Polisiye", "crime": "Suç", family: "Aile", friendship: "Arkadaşlık", death: "Ölüm", love: "Aşk",
  totalitarianism: "Totalitarizm", epidemics: "Salgınlar", blindness: "Körlük", "social problems": "Toplumsal sorunlar",
  "turkish fiction": "Türk edebiyatı", "turkish literature": "Türk edebiyatı", "russian fiction": "Rus edebiyatı", "french fiction": "Fransız edebiyatı",
};
/** Yalnızca görünen ad için çeviriler: tür sayılmaz, öneri konusu seçiminde öncelik almaz. */
const KONU_ETIKET = { allegories: "Alegori", blind: "Körler", "blind in literature": "Edebiyatta körlük" };
/** Tür/tema niteliğinde bilinen bir konu mu (öneri konusu seçerken önceliklidir). */
export const konuBilinenMi = (k) => Object.prototype.hasOwnProperty.call(KONU_TR, String(k ?? "").toLowerCase().trim());

/** Konunun Türkçe görünen adı; bilinmiyorsa baş harfi büyütülmüş özgün ad. */
export function konuAdi(k) {
  const s = String(k ?? "").toLowerCase().trim();
  if (KONU_TR[s]) return KONU_TR[s];
  if (KONU_ETIKET[s]) return KONU_ETIKET[s];
  return s ? s.charAt(0).toLocaleUpperCase("tr") + s.slice(1) : "";
}

/** İsmin yönelme eki: "Saramago" -> "Saramago'ya", "Orwell" -> "Orwell'e". */
export function yonelme(isim) {
  const ad = String(isim ?? "").trim();
  if (!ad) return "";
  const kelime = ad.split(/\s+/).pop();
  const kucuk = kelime.toLocaleLowerCase("tr");
  const unluler = "aeıioöuü";
  let son = "";
  for (const c of kucuk) if (unluler.includes(c)) son = c;
  const kalin = "aıou".includes(son);
  const unluyleBiter = unluler.includes(kucuk.slice(-1));
  const ek = (unluyleBiter ? "y" : "") + (kalin ? "a" : "e");
  return `${kelime}'${ek}`;
}

/** Başlıktan kararlı bir renk tonu (0-359); fallback kapak için. */
export function tonHesapla(metin) {
  let h = 0;
  const s = String(metin ?? "");
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 360;
}

/**
 * Arama belgesindeki ilk baskı Türkçe ise (language içinde "tur" ve başlık var) Türkçe başlığı döndürür.
 * Dönüş: {baslik, ozgunBaslik, kapakId}; Türkçe baskı yoksa null.
 */
export function turkceBaski(doc) {
  const e = doc?.editions?.docs?.[0];
  if (!e || !Array.isArray(e.language) || !e.language.includes("tur")) return null;
  const baslik = kirp(e.title, 300);
  if (!baslik) return null;
  const kapak = Number.isInteger(e.cover_i) && e.cover_i >= 1 && e.cover_i <= 9999999999 ? e.cover_i : null;
  const ozgun = kirp(doc.title, 300);
  return { baslik, ozgunBaslik: ozgun && ozgun !== baslik ? ozgun : "", kapakId: kapak };
}
