# 🎄 Tombala

Yılbaşı gecesi için çevrimiçi, çok oyunculu tombala. Linki açan nick'ini yazar, "Oyuna Gir!" der ve ortak masaya oturur. Herkes "Hazırım!" deyince oyun başlar.

## Coolify

1. **New Resource → Git repository** ile bu repoyu ve dalı seçin.
2. **Build Pack:** `Dockerfile`
3. **Ports Exposes:** `3000`
4. Alan adını `https://` ile yazıp **Deploy** deyin.

Ortam değişkeni, veritabanı ya da disk gerekmez. Odalar bellekte durur: yeniden deploy süren oyunu siler, bu yüzden oyun sırasında deploy etmeyin ve tek kopya (replica) çalıştırın.

## Cloudflare Workers

`worker.js` aynı oyunu Cloudflare'de çalıştırır (bütün odalar tek bir Durable Object'te).

1. Cloudflare paneli → **Workers & Pages → Create → Import a repository** → bu repo ve dal.
2. Proje adı `tombala`, deploy komutu `npx wrangler deploy`.

Adres `wrangler.jsonc` içindeki `routes` satırından gelir (`tombala.5rob.net`); alan adı aynı Cloudflare hesabında olmalı.

## Yerelde

```bash
npm install && npm start
```

Testler: `npm test`

## Kurallar

- Kağıt 3 satır × 9 sütun, her satırda 5 sayı. Çıkan taş kağıtlara kendiliğinden yerleşir.
- 1. Çinko 1 puan, 2. Çinko 2 puan, Tombala 5 puan. Aynı taşla birden çok kişi kazanabilir.
- Oyun başladıktan sonra gelen izler, sonraki elde oynar. En fazla 12 oyuncu.
