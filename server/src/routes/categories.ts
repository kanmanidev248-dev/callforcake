import { Router } from 'express';
import { Types } from 'mongoose';
import { Category } from '../models/Category';
import { Product } from '../models/Product';
import { protect, adminOnly } from '../middleware/auth';
import { asyncHandler, HttpError, slugify } from '../utils/http';
import { cleanStr } from '../middleware/security';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const [cats, counts] = await Promise.all([
      Category.find().sort({ sortOrder: 1, name: 1 }).lean(),
      Product.aggregate([{ $match: { status: 'published' } }, { $unwind: '$categories' }, { $group: { _id: '$categories', n: { $sum: 1 } } }]),
    ]);
    const map = new Map(counts.map((c) => [c._id, c.n]));
    res.json({ success: true, data: cats.map((c) => ({ ...c, count: map.get(c.slug) || 0 })) });
  })
);

router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const cat = await Category.findOne({ slug: req.params.slug.toLowerCase() }).lean();
    if (!cat) throw new HttpError(404, 'Category not found.');
    res.json({ success: true, data: cat });
  })
);

const readBody = (b: { name?: string; slug?: string; description?: string; sortOrder?: number }) => {
  const name = cleanStr(b.name, 80);
  if (!name) throw new HttpError(400, 'Category name is required.');
  return { name, slug: slugify(b.slug || name), description: cleanStr(b.description, 1000), sortOrder: Number(b.sortOrder) || 0 };
};

router.post(
  '/',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const data = readBody(req.body);
    if (await Category.exists({ slug: data.slug })) throw new HttpError(409, 'A category with this slug already exists.');
    res.status(201).json({ success: true, data: await Category.create(data) });
  })
);

router.put(
  '/:id',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw new HttpError(404, 'Category not found.');
    const cat = await Category.findById(req.params.id);
    if (!cat) throw new HttpError(404, 'Category not found.');
    const data = readBody(req.body);
    if (data.slug !== cat.slug) {
      if (await Category.exists({ slug: data.slug })) throw new HttpError(409, 'A category with this slug already exists.');
      // Keep product links intact when a slug changes.
      await Product.updateMany({ categories: cat.slug }, { $set: { 'categories.$': data.slug } });
    }
    cat.set(data);
    await cat.save();
    res.json({ success: true, data: cat });
  })
);

router.delete(
  '/:id',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw new HttpError(404, 'Category not found.');
    const cat = await Category.findByIdAndDelete(req.params.id);
    if (!cat) throw new HttpError(404, 'Category not found.');
    await Product.updateMany({ categories: cat.slug }, { $pull: { categories: cat.slug } });
    res.json({ success: true, message: 'Category deleted.' });
  })
);

export default router;
