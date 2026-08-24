const express = require('express');
const multer = require('multer');
const session = require('express-session');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Create uploads folder if it doesn't exist
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const metaFile = path.join(uploadDir, 'metadata.json');

// Middleware
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadDir));
app.use(express.json());
app.use(session({
  secret: '48g-secret-key-2026',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// Admin credentials (change these for security)
const ADMIN_EMAIL = 'mdjabirkhan4141@gmail.com';
const ADMIN_PASSWORD = 'admin123';

// Multer setup for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 10000);
    cb(null, unique + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB limit
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png/;
    if (allowed.test(path.extname(file.originalname).toLowerCase()) || 
        allowed.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, JPEG, PNG files are allowed!'));
    }
  }
});

// Helper functions for metadata
function readMeta() {
  if (!fs.existsSync(metaFile)) return [];
  try { return JSON.parse(fs.readFileSync(metaFile, 'utf8')); }
  catch (e) { return []; }
}

function writeMeta(data) {
  fs.writeFileSync(metaFile, JSON.stringify(data, null, 2));
}

// ====== API Routes ======

// Upload multiple photos
app.post('/api/upload', upload.array('photos', 10), (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'No files uploaded' });
  }
  
  const name = req.body.uploaderName?.trim() || 'Anonymous';
  const meta = readMeta();
  const saved = [];
  
  req.files.forEach(file => {
    const photo = {
      id: path.parse(file.filename).name,
      filename: file.filename,
      originalName: file.originalname,
      uploader: name,
      size: file.size,
      url: '/uploads/' + file.filename,
      uploadedAt: new Date().toISOString()
    };
    meta.push(photo);
    saved.push(photo);
  });
  
  writeMeta(meta);
  res.json({ success: true, count: saved.length, photos: saved });
});

// Get all photos
app.get('/api/photos', (req, res) => {
  res.json({ photos: readMeta() });
});

// Admin login
app.post('/api/admin/login', (req, res) => {
  const { email, password } = req.body;
  if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
    req.session.isAdmin = true;
    req.session.email = email;
    res.json({ success: true });
  } else {
    res.status(401).json({ error: 'Invalid email or password' });
  }
});

// Admin logout
app.post('/api/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// Admin status
app.get('/api/admin/status', (req, res) => {
  res.json({ isAdmin: req.session.isAdmin || false, email: req.session.email || null });
});

// Admin statistics
app.get('/api/admin/stats', (req, res) => {
  const photos = readMeta();
  const uploaders = new Set(photos.map(p => p.uploader));
  const totalSize = photos.reduce((s, p) => s + p.size, 0);
  res.json({ totalPhotos: photos.length, totalUploaders: uploaders.size, totalSize });
});

// Delete photo (admin only)
app.delete('/api/photos/:id', (req, res) => {
  if (!req.session.isAdmin) return res.status(401).json({ error: 'Unauthorized' });
  
  const meta = readMeta();
  const idx = meta.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Photo not found' });
  
  const filePath = path.join(uploadDir, meta[idx].filename);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  
  meta.splice(idx, 1);
  writeMeta(meta);
  res.json({ success: true });
});

// Serve main pages
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

app.listen(PORT, () => {
  console.log('==================================');
  console.log('✅ Photos of 48_G is running!');
  console.log(`🌐 User site: http://localhost:${PORT}`);
  console.log(`🔐 Admin panel: http://localhost:${PORT}/admin`);
  console.log(`📧 Admin: ${ADMIN_EMAIL}`);
  console.log(`🔑 Password: ${ADMIN_PASSWORD}`);
  console.log('==================================');
});