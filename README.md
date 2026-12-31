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

Bağlı dala her push otomatik yayınlanır (Production branch: `main`). Yayın süren eli siler.

Adres `wrangler.jsonc` içindeki `routes` satırından gelir (`tombala.5rob.net`); alan adı aynı Cloudflare hesabında olmalı.

## Yerelde

```bash
npm install && npm start
```

Testler: `npm test`

## Kurallar

- Torba sırayla dolaşır: sırası gelen "Taş çek!" der ya da torbaya dokunur.
- Çıkan taş kimde varsa kendi kağıdına kendisi koyar (sayıya dokunarak ya da taşı sürükleyerek). Sıradaki taş, herkes koyana ya da süre dolana kadar bekler. Kaçan taş kağıdın altında bekler ve hıza göre 60/40/25 saniye içinde geri alınabilir; torba bitince hepsi için 20 saniyelik son şans vardır.
- Satırını dolduran "Çinko!", kağıdını dolduran "Tombala!" düğmesine basar; ödülü ilk basan alır. 1. Çinko 1, 2. Çinko 2, Tombala 5 puan.
- Oyun başladıktan sonra gelen izler, sonraki elde oynar. En fazla 12 oyuncu.
