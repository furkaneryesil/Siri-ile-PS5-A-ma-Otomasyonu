require('dotenv').config();
const express = require('express');
const path = require('path');
const { execFile } = require('child_process');

const PS5_IP = process.env.PS5_IP;
const PORT = process.env.PORT || 3005;
const API_KEY = process.env.API_KEY || '';
if (!PS5_IP) { console.error('PS5_IP .env içinde tanımlı değil'); process.exit(1); }

const bin = path.join(__dirname, 'node_modules', '.bin', process.platform === 'win32' ? 'playactor.cmd' : 'playactor');

function run(args, timeout = 30000) {
  return new Promise((resolve) => {
    execFile(bin, [...args, '--ip', PS5_IP, '--no-open-urls'], { timeout, shell: process.platform === 'win32' },
      (err, stdout, stderr) => resolve({ ok: !err, code: err ? err.code : 0, out: (stdout + stderr).trim() }));
  });
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Basit anahtar kontrolü: header "x-api-key" veya ?key=
app.use('/api', (req, res, next) => {
  if (!API_KEY || req.get('x-api-key') === API_KEY || req.query.key === API_KEY) return next();
  res.status(401).json({ error: 'Yetkisiz' });
});

app.get('/api/status', async (_req, res) => {
  const r = await run(['check'], 10000);
  // playactor check: 0 = açık, 1 = kapalı/ulaşılamıyor, 2 = dinlenme modu
  const state = r.code === 0 ? 'on' : r.code === 2 ? 'standby' : 'off';
  res.json({ state, raw: r.out });
});

app.post('/api/on', async (_req, res) => res.json(await run(['wake'])));
app.post('/api/off', async (_req, res) => res.json(await run(['standby'])));

app.listen(PORT, '0.0.0.0', () => console.log(`PS5 API çalışıyor: http://localhost:${PORT}  (PS5: ${PS5_IP})`));
