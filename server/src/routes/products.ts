import { Router } from 'express';
import { Types } from 'mongoose';
import { Product } from '../models/Product';
import { protect, adminOnly } from '../middleware/auth';
import { asyncHandler, HttpError, slugify, toInt } from '../utils/http';
import { cleanStr, escapeRegex } from '../middleware/security';
import { sanitizeHtml } from '../utils/sanitizeHtml';

const router = Router();

const SORTS: Record<string, Record<string, 1 | -1>> = {
  default: { menuOrder: 1, name: 1 },
  popularity: { totalSales: -1, menuOrder: 1 },
  latest: { createdAt: -1 },
  'price-asc': { minPrice: 1, name: 1 },
  'price-desc': { minPrice: -1, name: 1 },
  title: { name: 1 },
};

/* ── Public: list products ─────────────────────────────────
 * ?category=slug&sort=popularity|latest|price-asc|price-desc&page=1&limit=12&search=&featured=1
 */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = { status: 'published' };
    const category = cleanStr(req.query.category, 80);
    if (category) filter.categories = category;
    const search = cleanStr(req.query.search, 80);
    if (search) {
      const re = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: re }, { shortDescription: re }];
    }
    let sortKey = cleanStr(req.query.sort, 20) || 'default';
    if (req.query.featured === '1') {
      filter.featuredOrder = { $ne: null };
      sortKey = 'featured';
    }
    const sort = sortKey === 'featured' ? { featuredOrder: 1 as const } : SORTS[sortKey] || SORTS.default;
    const limit = toInt(req.query.limit, 12, 1, 100);
    const page = toInt(req.query.page, 1, 1, 1000);

    const [items, total] = await Promise.all([
      Product.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .select('name slug shortDescription images categories minPrice maxPrice inStock attributes createdAt')
        .lean(),
      Product.countDocuments(filter),
    ]);
    res.json({ success: true, data: items, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit });
  })
);

/* ── Admin: list all (incl. drafts) ─────────────────────── */
router.get(
  '/admin/all',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const search = cleanStr(req.query.search, 80);
    const filter = search ? { name: new RegExp(escapeRegex(search), 'i') } : {};
    const items = await Product.find(filter).sort({ menuOrder: 1, name: 1 }).lean({ flattenMaps: true });
    res.json({ success: true, data: items });
  })
);

router.get(
  '/admin/:id',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw new HttpError(404, 'Product not found.');
    const product = await Product.findById(req.params.id).lean({ flattenMaps: true });
    if (!product) throw new HttpError(404, 'Product not found.');
    res.json({ success: true, data: product });
  })
);

/* ── Public: single product + related ───────────────────── */
router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({ slug: req.params.slug.toLowerCase(), status: 'published' }).lean({
      flattenMaps: true,
    });
    if (!product) throw new HttpError(404, 'Product not found.');
    const related = await Product.aggregate([
      { $match: { status: 'published', _id: { $ne: product._id }, categories: { $in: product.categories } } },
      { $sample: { size: 4 } },
      { $project: { name: 1, slug: 1, images: 1, categories: 1, minPrice: 1, maxPrice: 1, attributes: 1 } },
    ]);
    res.json({ success: true, data: product, related });
  })
);

/* ── Admin: create / update / delete ────────────────────── */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const readBody = (b: any) => {
  const name = cleanStr(b.name, 120);
  if (!name) throw new HttpError(400, 'Product name is required.');
  const attributes = (Array.isArray(b.attributes) ? b.attributes : [])
    .map((a: { name?: string; options?: string[] }) => ({
      name: cleanStr(a.name, 60),
      options: (Array.isArray(a.options) ? a.options : []).map((o) => cleanStr(o, 60)).filter(Boolean),
    }))
    .filter((a: { name: string; options: string[] }) => a.name && a.options.length);

  const variations = (Array.isArray(b.variations) ? b.variations : []).map(
    (v: { _id?: string; attributes?: Record<string, string>; price?: number; regularPrice?: number; salePrice?: number; sku?: string; inStock?: boolean }) => {
      const price = Number(v.price);
      if (!Number.isFinite(price) || price < 0) throw new HttpError(400, 'Every variation needs a valid price.');
      const attrs: Record<string, string> = {};
      for (const [k, val] of Object.entries(v.attributes || {})) attrs[cleanStr(k, 60)] = cleanStr(val, 60);
      return {
        ...(v._id && Types.ObjectId.isValid(v._id) ? { _id: v._id } : {}),
        attributes: attrs,
        price,
        regularPrice: Number(v.regularPrice) || price,
        salePrice: v.salePrice != null && v.salePrice !== ('' as unknown) ? Number(v.salePrice) : undefined,
        sku: cleanStr(v.sku, 60),
        inStock: v.inStock !== false,
      };
    }
  );

  const basePrice = b.basePrice === '' || b.basePrice == null ? undefined : Number(b.basePrice);
  if (!variations.length && (basePrice == null || !Number.isFinite(basePrice))) {
    throw new HttpError(400, 'Add a price, or at least one variation with a price.');
  }

  return {
    name,
    slug: slugify(b.slug || name),
    shortDescription: cleanStr(b.shortDescription, 1000),
    description: sanitizeHtml(cleanStr(b.description, 20000)),
    images: (Array.isArray(b.images) ? b.images : [])
      .map((i: { url?: string; thumb?: string; alt?: string }) => ({
        url: cleanStr(i.url, 500),
        thumb: cleanStr(i.thumb, 500),
        alt: cleanStr(i.alt, 200),
      }))
      .filter((i: { url: string }) => /^(\/uploads\/|https?:\/\/)/.test(i.url)),
    categories: (Array.isArray(b.categories) ? b.categories : []).map((c: string) => cleanStr(c, 80)).filter(Boolean),
    attributes,
    variations,
    basePrice,
    inStock: b.inStock !== false,
    menuOrder: Number(b.menuOrder) || 0,
    featuredOrder: b.featuredOrder === '' || b.featuredOrder == null ? null : Number(b.featuredOrder),
    status: b.status === 'draft' ? 'draft' : 'published',
  };
};

router.post(
  '/',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const data = readBody(req.body);
    if (await Product.exists({ slug: data.slug })) throw new HttpError(409, 'Another product already uses this URL slug.');
    const product = await Product.create(data);
    res.status(201).json({ success: true, data: product });
  })
);

router.put(
  '/:id',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw new HttpError(404, 'Product not found.');
    const product = await Product.findById(req.params.id);
    if (!product) throw new HttpError(404, 'Product not found.');
    const data = readBody(req.body);
    if (await Product.exists({ slug: data.slug, _id: { $ne: product._id } })) {
      throw new HttpError(409, 'Another product already uses this URL slug.');
    }
    product.set(data);
    await product.save();
    res.json({ success: true, data: product });
  })
);

router.delete(
  '/:id',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw new HttpError(404, 'Product not found.');
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) throw new HttpError(404, 'Product not found.');
    res.json({ success: true, message: 'Product deleted.' });
  })
);

export default router;
