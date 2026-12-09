# PS5 Local API

Yerel ağdaki bilgisayarınızdan PS5'i **açıp kapatmanızı** sağlayan küçük bir REST API ve mobil uyumlu web panel.
Altyapıda [playactor](https://github.com/dhleong/playactor) (PS Remote Play protokolü) kullanılır.

## Gereksinimler
- Node.js 18+
- PS5 ve bilgisayar aynı ağda
- PS5'te: **Ayarlar → Sistem → Uzaktan Oynatma → Uzaktan Oynatmayı Etkinleştir** açık
- PS5'te: **Ayarlar → Sistem → Güç Tasarrufu → Dinlenme Modunda Kullanılabilen Özellikler → İnternete Bağlı Kal** ve **PS5'i Ağdan Açmayı Etkinleştir** açık

## Kurulum
```bash
git clone https://github.com/KULLANICI_ADIN/ps5-local-api.git
cd ps5-local-api
npm install
cp .env.example .env     # Windows: copy .env.example .env
```
`.env` içinde `PS5_IP` ve `API_KEY` değerlerini düzenleyin.

### İlk eşleştirme (bir kez)
```bash
npx playactor login --ip 192.168.1.50
```
Tarayıcıda PSN girişi açılır; giriş sonrası yönlendirilen URL'yi terminale yapıştırın, ardından PS5 ekranında çıkan eşleştirme kodunu girin.

## Çalıştırma
```bash
npm start
```
Panel: `http://BILGISAYAR_IP:3005/?key=API_KEY` (telefondan da açılır)

## API
Tüm isteklerde `x-api-key: API_KEY` header'ı veya `?key=API_KEY` gerekir.

| Metot | Yol | Açıklama |
|---|---|---|
| GET | `/api/status` | `on` / `standby` / `off` |
| POST | `/api/on` | PS5'i açar |
| POST | `/api/off` | Dinlenme moduna alır |

```bash
curl -X POST http://192.168.1.20:3005/api/on -H "x-api-key: degistir-beni"
```

### Siri Kısayolu
Kestirmeler → "URL içeriğini al" → URL: `http://BILGISAYAR_IP:3005/api/on`, Yöntem: POST, Header: `x-api-key`. Adını "PS5'i aç" koyun.

## Sürekli çalışma (Windows)
```bash
npm i -g pm2 pm2-windows-startup
pm2 start server.js --name ps5-api && pm2 save && pm2-startup install
```

## Güvenlik
Sadece yerel ağda kullanın, portu modemden dışarı açmayın. `.env` dosyasını asla GitHub'a yüklemeyin (`.gitignore` içinde).

## Lisans
MIT
