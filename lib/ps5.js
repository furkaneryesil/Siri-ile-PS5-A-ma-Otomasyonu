// PS5 ile doğrudan konuşan modül: durum sorgulama, uyandırma, PSN girişi ve Remote Play kaydı.
const dgram = require('dgram');
const http = require('http');
const crypto = require('crypto');

const DDP_PORT = 9302;          // PS5 keşif/uyandırma portu (UDP)
const RP_PORT = 9295;           // Remote Play kayıt portu
const DDP_VERSION = '00030010'; // PS5 keşif protokol sürümü

// ---------- Keşif (DDP) ----------
function ddpMessage(type, data = {}) {
  let body = `${type} * HTTP/1.1\n`;
  for (const [k, v] of Object.entries(data)) body += `${k}:${v}\n`;
  return Buffer.from(body + `device-discovery-protocol-version:${DDP_VERSION}\n`);
}

function parseDdp(buf) {
  const lines = buf.toString().split('\n');
  const res = { code: lines[0].split(' ')[1] };
  for (const l of lines.slice(1)) { const i = l.indexOf(':'); if (i > 0) res[l.slice(0, i)] = l.slice(i + 1).trim(); }
  return res;
}

// PS5 durumunu sorar: 'on' (200), 'standby' (620) ya da 'off' (cevap yok)
function getStatus(ip, timeout = 2500) {
  return new Promise((resolve) => {
    const sock = dgram.createSocket('udp4');
    const done = (r) => { clearTimeout(t); try { sock.close(); } catch {} resolve(r); };
    const t = setTimeout(() => done({ state: 'off' }), timeout);
    sock.on('message', (m) => {
      const r = parseDdp(m);
      done({ state: r.code === '620' ? 'standby' : 'on', name: r['host-name'], info: r });
    });
    sock.on('error', () => done({ state: 'off' }));
    sock.bind(() => sock.send(ddpMessage('SRCH'), DDP_PORT, ip));
  });
}

// Uyku modundaki PS5'i uyandırır (kayıtlı user-credential gerekir)
function wake(ip, credential) {
  return new Promise((resolve, reject) => {
    const sock = dgram.createSocket('udp4');
    const msg = ddpMessage('WAKEUP', {
      'client-type': 'vr', 'auth-type': 'R', model: 'w', 'app-type': 'r', 'user-credential': credential,
    });
    sock.bind(() => sock.send(msg, DDP_PORT, ip, (err) => { sock.close(); err ? reject(err) : resolve(); }));
  });
}

// ---------- PSN girişi (OAuth) ----------
// Sony'nin resmi Remote Play (Windows) istemci bilgileri
const CLIENT_ID = 'ba495a24-818c-472b-b12d-ff231c1b5745';
const CLIENT_SECRET = 'mvaiZkRsAsI1IBkY';
const REDIRECT_URI = 'https://remoteplay.dl.playstation.net/remoteplay/redirect';
const TOKEN_URL = 'https://auth.api.sonyentertainmentnetwork.com/2.0/oauth/token';
const LOGIN_URL = 'https://auth.api.sonyentertainmentnetwork.com/2.0/oauth/authorize?service_entity=urn:service-entity:psn'
  + `&response_type=code&client_id=${CLIENT_ID}&redirect_uri=${REDIRECT_URI}&scope=psn:clientapp&request_locale=tr_TR`
  + '&ui=pr&service_logo=ps&layout_type=popup&smcid=remoteplay&prompt=always&PlatformPrivacyWs1=minimal&';
const basic = 'Basic ' + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64');

// "redirect" sayfasının URL'sinden PSN hesap kimliğini çıkarır
async function accountIdFromRedirect(redirectUrl) {
  const code = new URL(redirectUrl).searchParams.get('code');
  if (!code) throw new Error('Linkte giriş kodu yok. Sayfada "redirect" yazısını görünce linki kopyalayın.');
  const tok = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { Authorization: basic, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, grant_type: 'authorization_code', redirect_uri: REDIRECT_URI }),
  }).then((r) => r.json());
  if (!tok.access_token) throw new Error('PSN girişi doğrulanamadı, tekrar deneyin. (Link tek kullanımlıktır)');
  const info = await fetch(`${TOKEN_URL}/${tok.access_token}`, { headers: { Authorization: basic } }).then((r) => r.json());
  if (!info.user_id) throw new Error('PSN hesap bilgisi alınamadı');
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(info.user_id));
  return { accountId: b.toString('base64'), onlineId: info.online_id };
}

// ---------- Remote Play kaydı (PIN ile eşleştirme) ----------
const KEYS = {"INIT":"24d8c2694c677871ee31bd2b83b21d61c9a78eed9ad36a6b5cc83579a724e21706602edff4db271055d9ea164e900cbf406f54a531702d5d1e27df3740ba9d5dffe1057080d4b7c2967f2f42eb5a08dec1b55215f6b5f2d969a5c7c47f4664a4fd4698a7e12a8e6faf654228b9c26f3ee3e44ee45b9d6010b85ab07d040c4c2478bdb8badb8fe3a0756d28c2335b3283dd51b0a58d0966e45cb8700be68214b6d2b0c2e055f384ad9d3af877f59d9aa97df1451b9b5525d8c1ff03a5480b1b190cbde0cd48f32c9919d6b8bbd635436f71e3ef3e97b8e940a847e0e001169da7e5944b1dd280a27ff29810380db856c37a4b4c85ec2f2389afd5ba9aadb0619c51b46d024926a43484203530230a4714321a960ee80f9696d4ba683a671574e0d6604c685073142f1159acc832d1db4c8a94753361d1d4fdaa6a6168d8ae314fb8077b270ff90bb0c264b372ea8b874009b482b4ad76f936056089c820eba5f1510b27a7f0768496ebb12ec28528bc4834d4018d5b2554e0c44fa0fa998d6d7a64b1a95da4f9f522eb9af4a87a784b7fe28b0450437d262d1998386a4f2d30152e4fcdb9ce9e8d12c9fe338b84ce5b40e37f726d6c8a6a9e54f1e3645d6e7fac1ae7f7fa0022ed2b23fa58c5eb44925dccaa829f23fba6c9652ae07912652c34c52316c9cc0530f3960b90671aa7694c3e43249d4e68bd8b756e9d076f1a6aba","AERO":"794d7830fe10524ca8905b9a7e5fd3e113e0f10fa3e7bb457fdc8ed5f1045c7851eff8655903398437ae59df23b66034e64be2f54c13c6daf9fdb36584d645ec2c00f2eddccb936e6146e5d60194ee78850e685eb55bcdd36341fc81431c6f7cbae8bd8631d5707fb54a903e84e171e00299f471e702ed36afde56c290e0aec2f9af53c6d862163227fb6e9b48c6eaff6f780222982c1fbfb08ea939bcdf17ded70ee17a010ec387fcaae46b0f5b0af118198ae52c369b403099249448d747b2af6b8c409e4d6d3407c1262fbb14f7bc3652bd84fe4a9af48adb3489aaf10d940b92f41ce46c792d6ec0190ad55594140513c26223b3d426c444567acd1cead474b936409f08fb4962059298ad1d9f8a768bd40f214076b61691459366cc12ea4df409e2ac33d06f4351073ed7952c1e1f0c24b30e3aef95f5eb77dd20f23598f2aea966e613ef5d3a2d66ede21ee9324a40bf37c67029d98ca1614a293dc7559c949ec911451028a727d1d3d08479c7a9b0f6af458c3cd4df3bf70da24f13977827f048c0a5ab830105d012d71e123a4e9877aebab14eb53b59ca6da51180919c0769595a53707c9597116d668da3bdbb2db0bf9b10cbc70f5b7e67e2b04bba1012b9bc97fd48e48ac10fa1309d5620241a7d5ba0b4be9d384fb456a84d137c44e88497eb782c5285e4a2f6f3d9719eeeb81147fba91bc740c6e1196d50a12a"};
const INIT_KEY = Buffer.from(KEYS.INIT, 'hex');
const AERO_KEY = Buffer.from(KEYS.AERO, 'hex');
const HMAC_KEY = Buffer.from('464687b349ca8ce859c5270f5d7a69d6', 'hex');

function makeCipher(pin, nonce) {
  const padding = Buffer.alloc(480, 'A');
  const iv = crypto.createHmac('sha256', HMAC_KEY).update(nonce).update(Buffer.alloc(8)).digest().subarray(0, 16);
  const off = padding[0x18d] & 0x1f;
  const seed = Buffer.alloc(16);
  for (let i = 0; i < 16; i++) seed[i] = INIT_KEY[(i * 0x20 + off) % INIT_KEY.length];
  seed[0xc] ^= (pin >>> 24) & 0xff; seed[0xd] ^= (pin >>> 16) & 0xff;
  seed[0xe] ^= (pin >>> 8) & 0xff;  seed[0xf] ^= pin & 0xff;
  const aeroOff = padding[0] >> 3;
  const aero = Buffer.alloc(16);
  for (let i = 0; i < 16; i++) aero[i] = (nonce[i] ^ AERO_KEY[i * 0x20 + aeroOff]) + 0xd3 + i;
  aero.copy(padding, 0xc7, 8, 16);
  aero.copy(padding, 0x191, 0, 8);
  return {
    padding,
    encrypt: (b) => crypto.createCipheriv('aes-128-cfb', seed, iv).update(b),
    decrypt: (b) => crypto.createDecipheriv('aes-128-cfb', seed, iv).update(b),
  };
}

// PS5'e "kayıt olacağım" sinyali verir (yapılmazsa kayıt reddedilir)
function announce(ip) {
  return new Promise((resolve, reject) => {
    const sock = dgram.createSocket('udp4');
    const t = setTimeout(() => { sock.close(); reject(new Error('PS5 cevap vermedi. Açık ve aynı ağda mı?')); }, 15000);
    sock.on('message', (m) => { if (m.toString().startsWith('RES3')) { clearTimeout(t); sock.close(); setTimeout(resolve, 100); } });
    sock.on('error', (e) => { clearTimeout(t); reject(e); });
    sock.bind(RP_PORT, () => sock.send(Buffer.from('SRC3'), RP_PORT, ip));
  });
}

function post(ip, path, body) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: ip, port: RP_PORT, path, method: 'POST', timeout: 15000,
      headers: { 'User-Agent': 'remoteplay Windows', 'RP-Version': '1.0', 'Content-Length': body.length } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Zaman aşımı')));
    req.end(body);
  });
}

async function register(ip, accountId, pinText) {
  const pin = parseInt(pinText, 10);
  await announce(ip);
  const nonce = crypto.randomBytes(16);
  const c = makeCipher(pin, nonce);
  const payload = Buffer.from(
    'Client-Type: dabfa2ec873de5839bee8d3f4c0239c4282c07c25c6077a2931afcf0adc0d34f\r\n'
    + `Np-AccountId: ${accountId}\r\n`);
  const res = await post(ip, '/sie/ps5/rp/sess/rgst', Buffer.concat([c.padding, c.encrypt(payload)]));
  if (res.status !== 200) throw new Error('PS5 kaydı reddetti. PIN yanlış ya da süresi dolmuş olabilir.');
  const reg = {};
  for (const line of c.decrypt(res.body).toString().split('\r\n')) {
    const i = line.indexOf(':'); if (i > 0) reg[line.slice(0, i)] = line.slice(i + 1).trim();
  }
  const key = reg['PS5-RegistKey'];
  if (!key) throw new Error('PS5 kayıt anahtarı göndermedi');
  // RegistKey -> uyandırma için kullanılan user-credential
  const credential = BigInt('0x' + Buffer.from(key, 'hex').toString('utf8')).toString();
  return { credential, mac: reg['PS5-Mac'], nickname: reg['PS5-Nickname'] };
}

module.exports = { LOGIN_URL, getStatus, wake, accountIdFromRedirect, register };
