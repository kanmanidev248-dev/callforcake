import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import multer from 'multer';

export const UPLOAD_ROOT = path.join(__dirname, '../../uploads');

const ALLOWED = /^image\/(jpe?g|png|webp|gif)$/i;

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const folder = req.query.folder === 'site' ? 'site' : 'products';
    const dir = path.join(UPLOAD_ROOT, folder);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.jpg';
    const base = path
      .basename(file.originalname, path.extname(file.originalname))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    cb(null, `${base || 'image'}-${crypto.randomBytes(4).toString('hex')}${ext}`);
  },
});

export const imageUpload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED.test(file.mimetype)) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  },
});
