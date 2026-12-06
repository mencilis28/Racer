Asfalt Kıvılcımı
Tarayıcıda çalışan, odalı çok oyunculu araba yarışı. Node.js + WebSocket sunucusu hem oyunu (public/) hem odaları hem de skor tablosunu sunar.
Render.com'a kurulum (GitHub bağlantılı)
Bu klasörü bir GitHub deposuna gönderin (`git init`, `git add .`, `git commit`, `git push`).
Render panelinde New → Blueprint deyip depoyu seçin. `render.yaml` her şeyi kendisi ayarlar.
Elle kurmak isterseniz New → Web Service seçin: Build `npm install`, Start `node server.js`, Health Check `/healthz`.
Her `git push` sonrası Render otomatik yeniden dağıtır.
Oda mantığı
Oda kur 5 haneli kod üretir; bağlantı `https://siteniz/?oda=KOD` biçiminde paylaşılır.
Oda en fazla 8 kişi. Başlatma yetkisi oda sahibinde; başlatınca herkeste 5 saniyelik sayaç çalışır.
Yarış sürerken odaya girilemez. Herkes menüye dönünce oda yeniden lobiye geçer.
Oda sahibi çıkarsa yetki sıradaki oyuncuya geçer. Oda boşalınca silinir.
Tek başına yarış sunucuya ihtiyaç duymadan bilgisayar rakiplerle oynanır.
Haritalar
Doğa Pisti: açık arazi, dört bölge (gündüz).
Şehir Merkezi: gün batımında şehir; yol kenarında apartmanlar, evler, dükkânlar, kuleler, PSX sokak lambaları, otobüs durakları, trafik ışıkları, çıkmaz yan sokaklar.
Menüden harita seçilir. Odada haritayı yalnızca oda sahibi seçer. Skor tablosu harita başına ayrı tutulur.
Şehir modelleri yalnızca şehir seçilince indirilir (`public/models/city_kit.glb`, `street_lamp.glb`).
Şehir yerleşimi `cityLayout()` içinde (public/index.html): `OPS` listesi yolu tanımlar (`S`=düz, `L`/`R`=viraj). Yeni parça dizilimi için orayı değiştirmek yeterli; yol, binalar ve minimap otomatik uyar.
Model katkıları (CC BY 4.0)
"Road Modular" — mortalityrexotable (https://sketchfab.com/3d-models/road-modular-74f74f8569ac410f80266d3f1603bffd)
"Low Poly PSX Street Lamp" — SaukrDev (https://sketchfab.com/3d-models/low-poly-psx-street-lamp-81a8d1861bbd4cef8ab1aed2986bf873)
Skor tablosu
Skorlar `DATA_DIR/scores.json` dosyasına yazılır. Render'ın ücretsiz planında disk geçicidir: servis yeniden başlayınca ya da uyuyup uyanınca skorlar silinir. Kalıcı olsun istiyorsanız ücretli plana geçip bir Disk ekleyin (mount path `/var/data`) ve `DATA_DIR=/var/data` ortam değişkenini tanımlayın.
Notlar
Ücretsiz planda servis 15 dakika trafik almazsa uyur; ilk açılış yaklaşık 1 dakika sürer ve odalar sıfırlanır.
Yerelde çalıştırma: `npm install && npm start`, ardından http://localhost:3000
Araç eklemek: `.glb` dosyasını `public/models/` altına koyup `public/index.html` içindeki `MODELS` ve `CARS` listelerine ekleyin. Araçlar yalnızca seçildiğinde indirilir; sunucudaki `ci` doğrulaması (server.js) araç sayısına göre güncellenmeli.
