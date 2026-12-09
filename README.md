# PS5 Local API

PlayStation hesabınla giriş yapıp PS5'ine **Remote Play** kaydı yapan, sonra yerel ağdan PS5'i **uyku modundan uyandırmanı** sağlayan küçük bir web panel + REST API.
Harici PlayStation kütüphanesi yok: PS5 ile tamamen kendi kodu üzerinden konuşur (`lib/ps5.js`).

## Nasıl çalışır?
1. Panelde **"PlayStation ile giriş yap"** dersin, Sony'nin resmi giriş sayfası açılır.
2. PSN hesabınla giriş yaparsın; sayfa "redirect" gösterince adres çubuğundaki linki panele yapıştırırsın. Sunucu PlayStation sunucularından hesap kimliğini alır.
3. PS5'te **Ayarlar → Sistem → Uzaktan Oynatma → Cihazı Bağla** ile çıkan 8 haneli kodu girersin. Panel PS5'e Remote Play cihazı olarak kaydolur.
4. Bundan sonra panelden tek dokunuşla PS5'i uyandırırsın, durumunu (açık / uyku / kapalı) canlı görürsün.

> Şifren bu uygulamaya hiç gelmez; giriş doğrudan Sony'nin sayfasında yapılır. Eşleştirme bilgisi bilgisayarında `data/credentials.json` içinde saklanır.

## PS5 ayarları (önemli)
- **Ayarlar → Sistem → Uzaktan Oynatma → Uzaktan Oynatmayı Etkinleştir:** Açık
- **Ayarlar → Sistem → Güç Tasarrufu → Dinlenme Modunda Kullanılabilen Özellikler:**
  - **İnternete Bağlı Kal:** Açık
  - **PS5'i Ağdan Açmayı Etkinleştir:** Açık

PS5 tamamen kapalıysa (fişten ya da tam kapatma) uyandırılamaz; **uyku (dinlenme) modunda** olmalı.

## Kurulum
Node.js 18+ gerekir. PS5 ve bilgisayar aynı ağda olmalı.
```bash
git clone https://github.com/furkaneryesil/ps5-local-api.git
cd ps5-local-api
npm install
cp .env.example .env     # Windows: copy .env.example .env
```
`.env` içinde `PS5_IP` değerini PS5'inin IP adresiyle değiştir (modemden sabit IP vermen önerilir).

## Çalıştırma
```bash
npm start
```
Tarayıcıdan `http://localhost:3005` adresini aç ve eşleştirme adımlarını izle. Sonra telefondan `http://BILGISAYAR_IP:3005` ile de kullanabilirsin.

## API
| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/api/setup` | Eşleştirme durumu + Sony giriş linki |
| POST | `/api/setup/login` | `{ "url": "https://remoteplay.dl.playstation.net/..." }` |
| POST | `/api/setup/pin` | `{ "pin": "12345678" }` |
| POST | `/api/setup/reset` | Eşleştirmeyi siler |
| GET | `/api/status` | `on` / `standby` / `off` |
| POST | `/api/wake` | PS5'i uyku modundan uyandırır |

```bash
curl -X POST http://192.168.1.20:3005/api/wake
```

### Siri Kısayolu
Kestirmeler → **URL içeriğini al** → URL: `http://BILGISAYAR_IP:3005/api/wake`, Yöntem: **POST**. Adını "PS5'i aç" koy, "Hey Siri, PS5'i aç" de.

## Teknik detay
- Durum ve uyandırma: PS5'in keşif protokolü (UDP 9302, `SRCH` / `WAKEUP`)
- Kayıt: Remote Play kayıt uç noktası (TCP 9295, AES-128-CFB şifreli istek)
- PSN girişi: Sony OAuth (Remote Play istemcisi)


## Sürekli çalışma (Windows)
```bash
npm i -g pm2 pm2-windows-startup
pm2 start server.js --name ps5-api && pm2 save && pm2-startup install
```

## Güvenlik
Sadece yerel ağda kullanın

## Lisans
MIT
