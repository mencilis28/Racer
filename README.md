# Asfalt Kıvılcımı

Tarayıcıda çalışan, odalı çok oyunculu araba yarışı. Node.js + WebSocket sunucusu hem oyunu (public/) hem odaları hem de skor tablosunu sunar.

## Render.com'a kurulum (GitHub bağlantılı)

1. Bu klasörü bir GitHub deposuna gönderin (`git init`, `git add .`, `git commit`, `git push`).
2. Render panelinde **New → Blueprint** deyip depoyu seçin. `render.yaml` her şeyi kendisi ayarlar.
   Elle kurmak isterseniz **New → Web Service** seçin: Build `npm install`, Start `node server.js`, Health Check `/healthz`.
3. Her `git push` sonrası Render otomatik yeniden dağıtır.

## Oda mantığı
- **Oda kur** 5 haneli kod üretir; bağlantı `https://siteniz/?oda=KOD` biçiminde paylaşılır.
- Oda en fazla 8 kişi. Başlatma yetkisi oda sahibinde; başlatınca herkeste 5 saniyelik sayaç çalışır.
- Yarış sürerken odaya girilemez. Herkes menüye dönünce oda yeniden lobiye geçer.
- Oda sahibi çıkarsa yetki sıradaki oyuncuya geçer. Oda boşalınca silinir.
- **Tek başına yarış** sunucuya ihtiyaç duymadan bilgisayar rakiplerle oynanır.

## Skor tablosu
Skorlar `DATA_DIR/scores.json` dosyasına yazılır. **Render'ın ücretsiz planında disk geçicidir**: servis yeniden başlayınca ya da uyuyup uyanınca skorlar silinir. Kalıcı olsun istiyorsanız ücretli plana geçip bir Disk ekleyin (mount path `/var/data`) ve `DATA_DIR=/var/data` ortam değişkenini tanımlayın.

## Notlar
- Ücretsiz planda servis 15 dakika trafik almazsa uyur; ilk açılış yaklaşık 1 dakika sürer ve odalar sıfırlanır.
- Yerelde çalıştırma: `npm install && npm start`, ardından http://localhost:3000
- Araç eklemek: `.glb` dosyasını `public/models/` altına koyup `public/index.html` içindeki `MODELS` ve `CARS` listelerine ekleyin. Araçlar yalnızca seçildiğinde indirilir; sunucudaki `ci` doğrulaması (server.js) araç sayısına göre güncellenmeli.
