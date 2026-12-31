// Torbadan çıkan sayıya tombalacı lafları.
const LINES = {
  1: 'Bir numara, tek geçerim!',
  2: 'İkimiz bir fidanın…',
  3: 'Üç dilek hakkın var!',
  4: 'Dört yapraklı yonca!',
  5: 'Beş çayı demlendi!',
  6: 'Ankara! Ayaz geldi!',
  7: 'Yedi cüceler burada!',
  8: 'Tek kardan adam!',
  9: 'Dokuz doğurduk beklerken!',
  10: 'On numara, beş yıldız!',
  11: 'İki baston yan yana!',
  12: 'On ikiye az kaldı!',
  13: 'Uğursuz mu? Hadi canım!',
  14: 'Sevgililere selam olsun!',
  15: 'Mahallenin delikanlısı!',
  16: 'Bursa! İskender söyleyin!',
  17: 'Çanakkale geçilmez!',
  18: 'Ehliyeti kaptı!',
  19: 'Bir bitse yirmi!',
  20: 'Yirmilik diş gibi çıktı!',
  21: 'Blöf yok, yirmi bir!',
  22: 'İki ördek, vak vak!',
  24: 'Yirmi dört ayar taş!',
  25: 'Çeyrek altın değerinde!',
  26: 'Eskişehir! Çibörekler gelsin!',
  27: 'Antep! Baklavayı açın!',
  30: 'Otuz iki dişe iki kala!',
  31: 'Yılın son günü!',
  32: 'Otuz iki diş gülümse!',
  33: 'Derin nefes al, de otuz üç!',
  34: 'İstanbul! Trafik yoktur inşallah!',
  35: 'İzmir! Boyozlar sıcak!',
  38: 'Kayseri! Pazarlık başlasın!',
  40: 'Bir kahvenin kırk yıl hatırı!',
  41: 'Kırk bir kere maşallah!',
  42: 'Konya! Etliekmek uzun olsun!',
  44: 'Malatya! Kayısı tabağı nerede?',
  45: 'Manisa! Mesir macunu saçılıyor!',
  48: 'Muğla! Yaz gelse de gitsek!',
  50: 'Yarım asırlık taş!',
  52: 'Ordu! Fındıklar gelsin!',
  53: 'Rize! Bir çay daha koy!',
  55: 'Samsun! Pide kapalı mı, açık mı?',
  58: 'Sivas! Kangalı uyandırma!',
  60: 'Dakikalar doldu, bir saat!',
  61: 'Trabzon! Horon tepelim!',
  63: 'Urfa! Biraz acı olsun!',
  65: 'Van! Kahvaltıya buyurun!',
  66: 'İşi altmış altıya bağladık!',
  67: 'Zonguldak! Kömürler sobaya!',
  70: 'Yaş yetmiş, neşe bitmemiş!',
  77: 'Yetmiş yedi, son mandalinayı kim yedi?',
  80: 'Seksen günde devriâlem!',
  81: 'Düzce! Plakalar burada bitti!',
  88: 'İki kardan adam, el ele!',
  89: 'Dedeye bir kala!',
  90: 'Dede doksan, torba tamam!',
};

const POOL = [
  'Kimin kağıdında var?',
  'Torbanın dibinden geldi!',
  'Kestaneler patladı, taş çıktı!',
  'Çayını iç, kağıdına bak!',
  'Noel Baba bunu gönderdi!',
  'Mandalinayı bırak, kağıda bak!',
  'Kuruyemiş gibi çıtır taş!',
  'Şans kapıyı çaldı!',
  'Ay ne güzel sayı!',
  'Kar gibi yağdı, bu çıktı!',
  'Bunu kim istemişti?',
  'Sabreden derviş muradına ermiş!',
  'Halının altından çıktı!',
  'Torba bugün cömert!',
];

export const saying = (n) => LINES[n] || POOL[(n * 5) % POOL.length];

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
