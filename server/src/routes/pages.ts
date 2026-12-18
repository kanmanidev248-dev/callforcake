import { Router } from 'express';
import { Page } from '../models/Page';
import { protect, adminOnly } from '../middleware/auth';
import { asyncHandler, HttpError, slugify } from '../utils/http';
import { cleanStr } from '../middleware/security';
import { sanitizeHtml } from '../utils/sanitizeHtml';

const router = Router();

router.get(
  '/',
  protect,
  adminOnly,
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await Page.find().sort({ title: 1 }).lean() });
  })
);

router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const page = await Page.findOne({ slug: req.params.slug.toLowerCase() }).lean();
    if (!page) throw new HttpError(404, 'Page not found.');
    res.json({ success: true, data: page });
  })
);

router.put(
  '/:slug',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const slug = slugify(req.params.slug);
    const title = cleanStr(req.body.title, 150);
    if (!title) throw new HttpError(400, 'A page title is required.');
    const page = await Page.findOneAndUpdate(
      { slug },
      { $set: { title, content: sanitizeHtml(cleanStr(req.body.content, 100000)) } },
      { new: true, upsert: true }
    );
    res.json({ success: true, data: page });
  })
);

export default router;
