import { Router } from 'express';
import { protect, adminOnly } from '../middleware/auth';
import { imageUpload } from '../middleware/upload';

const router = Router();

/** POST /api/uploads?folder=products|site  (multipart field "images") */
router.post('/', protect, adminOnly, imageUpload.array('images', 10), (req, res) => {
  const folder = req.query.folder === 'site' ? 'site' : 'products';
  const files = (req.files as Express.Multer.File[]) || [];
  res.status(201).json({
    success: true,
    data: files.map((f) => ({ url: `/uploads/${folder}/${f.filename}`, thumb: `/uploads/${folder}/${f.filename}`, alt: '' })),
  });
});

export default router;
