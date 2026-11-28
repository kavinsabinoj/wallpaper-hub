// WALLPAPER HUB - backend (Express + JSON file database)
const express = require('express'), multer = require('multer'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json')));
const DB = path.join(__dirname, 'data', 'db.json'), UP = path.join(__dirname, 'uploads');
fs.mkdirSync(UP, { recursive: true }); fs.mkdirSync(path.dirname(DB), { recursive: true });
let db = fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB)) : { wallpapers: [], messages: [] };
const save = () => fs.writeFileSync(DB, JSON.stringify(db, null, 1));
const RES = { fhd: 'Full HD', '2k': '2K', '4k': '4K', '8k': '8K' }, KEYS = Object.keys(RES);
const CATS = ['Cars', 'BMW', 'Lamborghini', 'Ferrari', 'Mercedes-Benz', 'Nature', 'Mountains', 'Anime', 'Gaming', 'Space', 'Technology', 'Abstract', 'Minimalist', '4K Wallpapers', '8K Wallpapers'];
const VIRTUAL = { '4K Wallpapers': '4k', '8K Wallpapers': '8k' };
const inCat = (w, c) => VIRTUAL[c] ? !!w.files[VIRTUAL[c]] : w.category === c;
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'wallpaper';

// Read pixel size from JPG / PNG files
function dims(f) {
  const b = fs.readFileSync(f);
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xff || b[i + 1] === 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}
const pub = w => {
  const res = KEYS.filter(k => w.files[k]).map(k => ({ key: k, label: RES[k], ...w.files[k] }));
  return { id: w.id, title: w.title, description: w.description, category: w.category, featured: w.featured, likes: w.likes, downloads: w.downloads, created: w.created, thumb: '/uploads/' + res[0].file, res };
};
const find = id => db.wallpapers.find(w => w.id === id);

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UP));

// ---------- Public API ----------
app.get('/api/categories', (q, r) => r.json(CATS.map(name => ({ name, virtual: !!VIRTUAL[name], count: db.wallpapers.filter(w => inCat(w, name)).length }))));
app.get('/api/wallpapers', (req, res) => {
  const { cat = '', res: rs = '', sort = 'latest', featured, limit } = req.query, q = (req.query.q || '').toLowerCase();
  let l = db.wallpapers.filter(w => (!q || (w.title + ' ' + w.category + ' ' + w.description).toLowerCase().includes(q)) && (!cat || inCat(w, cat)) && (!rs || w.files[rs]) && (!featured || w.featured));
  const score = { latest: w => w.created, popular: w => w.likes * 2 + w.downloads, trending: w => w.downloads }[sort] || (w => w.created);
  l.sort((a, b) => score(b) - score(a));
  res.json(l.slice(0, +limit || 200).map(pub));
});
app.get('/api/wallpapers/:id', (req, res) => { const w = find(req.params.id); w ? res.json(pub(w)) : res.status(404).json({ error: 'Not found' }); });
app.post('/api/wallpapers/:id/like', (req, res) => {
  const w = find(req.params.id); if (!w) return res.status(404).json({ error: 'Not found' });
  w.likes = Math.max(0, w.likes + (req.body.on ? 1 : -1)); save(); res.json({ likes: w.likes });
});
app.get('/api/wallpapers/:id/download/:key', (req, res) => {
  const w = find(req.params.id), f = w && w.files[req.params.key];
  if (!f) return res.status(404).send('This resolution is not available.');
  w.downloads++; save();
  res.download(path.join(UP, f.file), `${slug(w.title)}-${req.params.key}${path.extname(f.file)}`);
});
app.post('/api/contact', (req, res) => {
  const { name, email, message } = req.body;
  if (!name || !email || !message) return res.status(400).json({ error: 'Please fill in every field.' });
  db.messages.unshift({ name: String(name).slice(0, 100), email: String(email).slice(0, 150), message: String(message).slice(0, 3000), date: Date.now() }); save(); res.json({ ok: true });
});

// ---------- Admin API ----------
const tokens = new Set();
app.post('/api/login', (req, res) => {
  if (req.body.password !== cfg.adminPassword) return res.status(401).json({ error: 'Wrong password' });
  const t = crypto.randomBytes(24).toString('hex'); tokens.add(t); res.json({ token: t });
});
const auth = (req, res, next) => tokens.has(req.get('x-token')) ? next() : res.status(401).json({ error: 'Please log in again' });
const upload = multer({
  storage: multer.diskStorage({ destination: UP, filename: (q, f, cb) => cb(null, crypto.randomBytes(8).toString('hex') + path.extname(f.originalname).toLowerCase()) }),
  limits: { fileSize: 150 * 1024 * 1024 }, fileFilter: (q, f, cb) => cb(null, /\.(jpe?g|png)$/i.test(f.originalname))
}).fields(KEYS.map(name => ({ name, maxCount: 1 })));
const removeFile = f => fs.rmSync(path.join(UP, f.file), { force: true });
function apply(w, req) {
  const b = req.body;
  w.title = (b.title || w.title || '').trim(); w.description = b.description ?? w.description ?? '';
  w.category = b.category || w.category; w.featured = b.featured === 'on';
  for (const k of KEYS) {
    const f = (req.files[k] || [])[0]; if (!f) continue;
    const d = dims(f.path); if (!d) { fs.rmSync(f.path, { force: true }); continue; }
    if (w.files[k]) removeFile(w.files[k]);
    w.files[k] = { file: f.filename, w: d[0], h: d[1], size: f.size };
  }
}
app.post('/api/admin/wallpapers', auth, upload, (req, res) => {
  const w = { id: crypto.randomBytes(5).toString('hex'), likes: 0, downloads: 0, created: Date.now(), files: {} };
  apply(w, req);
  if (!w.title || !w.category || !Object.keys(w.files).length) { Object.values(w.files).forEach(removeFile); return res.status(400).json({ error: 'Add a title, a category and at least one valid JPG or PNG image.' }); }
  db.wallpapers.push(w); save(); res.json(pub(w));
});
app.put('/api/admin/wallpapers/:id', auth, upload, (req, res) => {
  const w = find(req.params.id); if (!w) return res.status(404).json({ error: 'Not found' });
  apply(w, req); save(); res.json(pub(w));
});
app.delete('/api/admin/wallpapers/:id', auth, (req, res) => {
  const w = find(req.params.id); if (!w) return res.status(404).json({ error: 'Not found' });
  Object.values(w.files).forEach(removeFile); db.wallpapers = db.wallpapers.filter(x => x !== w); save(); res.json({ ok: true });
});
app.get('/api/admin/messages', auth, (q, r) => r.json(db.messages));

app.listen(cfg.port, () => console.log(`Wallora is running:  http://localhost:${cfg.port}   (admin: /admin.html)`));
