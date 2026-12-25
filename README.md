# RecTV otomatik M3U

Bu paket, `2026rec.py` toplayıcısını özel GitHub deposunda üç saatte bir çalıştırır,
M3U'yu depoya `RECTV/rectv.m3u` olarak yükler ve aynı içeriği mevcut bir GitHub Gist'e
günceller.

## GitHub kurulumu

1. Dosyaları özel depona yükle.
2. `Settings > Secrets and variables > Actions` bölümünde şu repository secrets değerlerini ekle:
   - `GIST_TOKEN`: Gist oluşturma/güncelleme yetkili fine-grained veya classic token.
   - `GIST_ID`: Önceden oluşturduğun Gist'in ID'si.
3. `Actions` sekmesinden `RecTV M3U refresh` iş akışını bir kez `Run workflow` ile çalıştır.
4. Zamanlama UTC saatine göre her 3 saatte bir çalışır (`0 */3 * * *`).

`GITHUB_TOKEN`, GitHub Actions tarafından otomatik sağlanır; ayrıca secret olarak eklenmez.
İş akışının `permissions: contents: write` izni, özel depodaki M3U dosyasını günceller.

## Sabit Gist bağlantısı

Gist'i **Secret (unlisted)** olarak oluştur. Bu, bağlantıyı bilenlerin erişebilmesini sağlar;
oynatıcı uygulamalarının kimlik doğrulaması olmadan okuyabilmesi için normalde gereken seçenektir.
Gist ID sabit kalır ve dosya adı `rectv.m3u` olarak korunursa raw adres de sabit kalır:

`https://gist.githubusercontent.com/KULLANICI/GIST_ID/raw/rectv.m3u`

Secret Gist, parola korumalı özel depoyla aynı şey değildir; URL'yi bilen herkes içeriği okuyabilir.
M3U içinde kişisel/özel yayın adresleri varsa bunu dikkate al.

## 89 / 86 kanal farkını teşhis

Çalışma günlüğünde şu sayıları karşılaştır:
- `Canlı kanal kartı (API)`: API'den listelenen kanal kartı sayısı.
- `M3U kanal kaydı`: çözümlenebilir açık kaynak URL'leri M3U'ya yazılan kayıt sayısı.
- `Kaynak bulunamayan canlı`: URL'si bulunamayan kanal sayısı.

API 89 döndürür ama M3U 86 yazarsa üç kanalın kaynak alanı eksik, erişime kapalı veya çözümlenemiyor demektir.
API zaten 86 döndürürse sayfalama/kategori/API tarafında eksik vardır. Logdaki `channel cat=... sayfa=...`
satırları hangi kategoride kaç kayıt geldiğini gösterir.

Bu toplayıcı kilitli/reklam karşılığı kaynakların erişim kontrolünü atlatmaz; yalnızca normal şekilde
erişilebilir kaynakları dışa aktarır. Kaynak erişim izni olan hesap/kanallarla kullan.


## ÜmitTV Ezan ve Kur'an-ı Kerim modülü

`source/tv-izle.html` içindeki ÜmitTV menüsüne Ezan & Kur'an girişi eklenmiştir.
Modülün web kaynakları `source/ezan-kuran/` altında tutulur. Pages deploy iş akışı
`source` içeriğini yayın köküne kopyalıyorsa uygulama `./ezan-kuran/mobile/index.html`
adresinden açılır. HTML dosyası ve `ezan-kuran/` klasörü aynı yayın kökünde kalmalıdır.
Android TV kumandası için yön tuşu odağı, OK seçimi ve Geri dönüşü eklenmiştir.
