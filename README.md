# 🎄 Tombala

Yılbaşı gecesi için çevrimiçi, çok oyunculu tombala. Linki açan nick'ini yazar, "Oyuna Gir!" der ve ortak masaya oturur. Herkes "Hazırım!" deyince oyun başlar.

## Coolify

1. **New Resource → Git repository** ile bu repoyu ve dalı seçin.
2. **Build Pack:** `Dockerfile`
3. **Ports Exposes:** `3000`
4. Alan adını `https://` ile yazıp **Deploy** deyin.

Ortam değişkeni, veritabanı ya da disk gerekmez. Odalar bellekte durur: yeniden deploy süren oyunu siler, bu yüzden oyun sırasında deploy etmeyin ve tek kopya (replica) çalıştırın.

## Yerelde

```bash
npm install && npm start
```

Testler: `npm test`

## Kurallar

- Kağıt 3 satır × 9 sütun, her satırda 5 sayı. Çıkan taş kağıtlara kendiliğinden yerleşir.
- 1. Çinko 1 puan, 2. Çinko 2 puan, Tombala 5 puan. Aynı taşla birden çok kişi kazanabilir.
- Oyun başladıktan sonra gelen izler, sonraki elde oynar. En fazla 12 oyuncu.
