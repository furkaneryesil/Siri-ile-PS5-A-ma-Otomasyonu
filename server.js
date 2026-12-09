require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const ps5 = require('./lib/ps5');

const PS5_IP = process.env.PS5_IP;
const PORT = process.env.PORT || 3005;
if (!PS5_IP) { console.error('PS5_IP .env içinde tanımlı değil'); process.exit(1); }

// Eşleştirme bilgileri burada saklanır (GitHub'a gitmez, .gitignore'da)
const DATA = path.join(__dirname, 'data', 'credentials.json');
const load = () => { try { return JSON.parse(fs.readFileSync(DATA)); } catch { return null; } };
const save = (o) => { fs.mkdirSync(path.dirname(DATA), { recursive: true }); fs.writeFileSync(DATA, JSON.stringify(o, null, 2)); };

let pending = null; // PSN girişi yapılmış, PIN bekleniyor

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => res.status(400).json({ error: e.message }));

// --- Kurulum ---
app.get('/api/setup', (_req, res) => {
  const c = load();
  res.json({ paired: !!c, step: c ? 'done' : pending ? 'pin' : 'login', loginUrl: ps5.LOGIN_URL,
    onlineId: (c || pending || {}).onlineId, nickname: c && c.nickname });
});

app.post('/api/setup/login', wrap(async (req, res) => {
  pending = await ps5.accountIdFromRedirect(String(req.body.url || ''));
  res.json({ ok: true, onlineId: pending.onlineId });
}));

app.post('/api/setup/pin', wrap(async (req, res) => {
  if (!pending) throw new Error('Önce PSN ile giriş yapın');
  const pin = String(req.body.pin || '').replace(/\s/g, '');
  if (!/^\d{8}$/.test(pin)) throw new Error('PIN 8 haneli olmalı');
  const reg = await ps5.register(PS5_IP, pending.accountId, pin);
  save({ ...reg, onlineId: pending.onlineId, ip: PS5_IP, date: new Date().toISOString() });
  pending = null;
  res.json({ ok: true, nickname: reg.nickname });
}));

app.post('/api/setup/reset', (_req, res) => { pending = null; fs.rmSync(DATA, { force: true }); res.json({ ok: true }); });

// --- Kontrol ---
app.get('/api/status', wrap(async (_req, res) => {
  const s = await ps5.getStatus(PS5_IP);
  res.json({ state: s.state, name: s.name });
}));

app.post('/api/wake', wrap(async (_req, res) => {
  const c = load();
  if (!c) return res.status(409).json({ error: 'Önce PSN ile eşleştirme yapın' });
  await ps5.wake(PS5_IP, c.credential);
  res.json({ ok: true });
}));

app.listen(PORT, '0.0.0.0', () => console.log(`PS5 panel: http://localhost:${PORT}  (PS5: ${PS5_IP})`));
