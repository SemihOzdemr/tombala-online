// El sonunda herkese bir yeni yıl falı, sonuncuya da tatlı bir ceza.
const FORTUNES = [
  'Kumandayı hep ilk sen bulacaksın.',
  'Çorapların bu yıl hiç tek kalmayacak.',
  'Bir arkadaşın sana sürpriz tatlı ısmarlayacak.',
  'Girdiğin her kuyruk hızlı ilerleyecek.',
  'Telefonunun şarjı en lazım anda yetecek.',
  'Eski montunun cebinden para çıkacak.',
  'Yanlışlıkla çok güzel bir yemek icat edeceksin.',
  'Alarmı duymayacaksın ama o gün tatil çıkacak.',
  'Üç vakte kadar uzun bir tatil görünüyor.',
  'Diyet pazartesi başlayacak. Hangi pazartesi, belli değil.',
  'Trafikte bütün ışıklar sana yeşil yanacak.',
  'Bir kedi seni sahiplenecek, itiraz edemeyeceksin.',
  'Fotoğraflarda gözün hep açık çıkacak.',
  'Çaydaki son dem hep sana kalacak.',
  'Bir şarkı diline takılacak, Mart\'a kadar gitmeyecek.',
  'Aradığın anahtar hep ilk baktığın cepte olacak.',
  'Yeni bir hobi edinecek, malzemesini alıp bırakacaksın.',
  'Hesabı ödemeye davrandığında biri senden hızlı çıkacak.',
  'Dolaptaki son dilim pasta sana ayrılmış olacak.',
  'Çok güleceğin bir gece var, belki de bu gece!',
  'Uzaktan bir haber gelecek: Kargon yola çıktı!',
  'Bu yıl halı sahada efsane bir gol atacaksın.',
  'Saksıdaki çiçeğin nihayet hayatta kalacak.',
  'Tuttuğun dileklerden biri baharda gerçekleşecek.',
];
const PENALTIES = [
  'Bulaşıklar sende!',
  'Geri sayımı sen yapacaksın!',
  'Bir sonraki çayları sen dolduruyorsun!',
  'Herkese birer iltifat borcun var!',
  'On saniye penguen gibi yürü!',
  'Masaya mandalina soyma görevi senin!',
  'Yılın ilk selfie\'sini sen çekiyorsun!',
  'Bir yılbaşı şarkısının nakaratını söyle!',
  'Gelecek eli tek ayak üstünde bekle!',
  'Kardan adam taklidi yap, eriyene kadar!',
  'En komik kahkahanı at, herkes duysun!',
  'Yarınki kahvaltının ekmeği senden!',
];
function hash(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return h >>> 0;
}
export const fortunesFor = (ids, round) => {
  // Aynı elde iki kişiye aynı fal düşmesin.
  const used = new Set(), out = {};
  for (const id of [...ids].sort()) {
    let i = hash(`${id}:${round}`) % FORTUNES.length;
    while (used.has(i) && used.size < FORTUNES.length) i = (i + 1) % FORTUNES.length;
    used.add(i); out[id] = FORTUNES[i];
  }
  return out;
};
export const penaltyFor = (id, round) => PENALTIES[hash(`ceza:${id}:${round}`) % PENALTIES.length];
export const pickOne = (ids, round) => [...ids].sort((a, b) => hash(`${a}:${round}`) - hash(`${b}:${round}`))[0];
