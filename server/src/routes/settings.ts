import { Router } from 'express';
import { protect, adminOnly } from '../middleware/auth';
import { asyncHandler } from '../utils/http';
import { getSettings } from '../utils/settings';
import { cleanStr } from '../middleware/security';
import { razorpayEnabled } from '../utils/razorpay';

const router = Router();

/** Public site settings (header, footer, slider, stores, checkout options). */
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const s = (await getSettings()).toJSON();
    res.json({
      success: true,
      data: {
        ...s,
        payments: { cod: true, razorpay: razorpayEnabled() },
      },
    });
  })
);

const strList = (v: unknown, max = 40, each = 80): string[] =>
  (Array.isArray(v) ? v : String(v || '').split(/\r?\n|,/))
    .map((x) => cleanStr(x, each))
    .filter(Boolean)
    .slice(0, max);

router.put(
  '/',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const doc = await getSettings();
    const b = req.body || {};
    if (b.topBarMessage !== undefined) doc.topBarMessage = cleanStr(b.topBarMessage, 300);
    if (b.email !== undefined) doc.email = cleanStr(b.email, 120);
    if (b.phones !== undefined) doc.set('phones', strList(b.phones, 5, 30));
    if (b.facebook !== undefined) doc.facebook = cleanStr(b.facebook, 300);
    if (b.instagram !== undefined) doc.instagram = cleanStr(b.instagram, 300);
    if (b.copyright !== undefined) doc.copyright = cleanStr(b.copyright, 200);
    if (Array.isArray(b.slides)) {
      doc.set(
        'slides',
        b.slides
          .map((s: Record<string, unknown>) => ({
            ...(s._id ? { _id: s._id } : {}),
            image: cleanStr(s.image, 500),
            subtitle: cleanStr(s.subtitle, 120),
            title: cleanStr(s.title, 160),
            link: cleanStr(s.link, 300),
          }))
          .filter((s: { image: string }) => s.image)
          .slice(0, 10)
      );
    }
    if (Array.isArray(b.stores)) {
      doc.set(
        'stores',
        b.stores
          .map((s: Record<string, unknown>) => ({
            ...(s._id ? { _id: s._id } : {}),
            name: cleanStr(s.name, 80),
            address: cleanStr(s.address, 300),
            phone: cleanStr(s.phone, 40),
            mapUrl: cleanStr(s.mapUrl, 300),
            pickup: s.pickup !== false,
          }))
          .filter((s: { name: string }) => s.name)
          .slice(0, 30)
      );
    }
    if (b.homeSections) {
      const h = b.homeSections;
      doc.set('homeSections', {
        seasonal: {
          enabled: h.seasonal?.enabled !== false,
          title: cleanStr(h.seasonal?.title, 120),
          text: cleanStr(h.seasonal?.text, 400),
          category: cleanStr(h.seasonal?.category, 80),
          linkLabel: cleanStr(h.seasonal?.linkLabel, 80),
        },
        featured: { title: cleanStr(h.featured?.title, 120), text: cleanStr(h.featured?.text, 400) },
        tabs: { title: cleanStr(h.tabs?.title, 120), text: cleanStr(h.tabs?.text, 400) },
      });
    }
    if (b.delivery) {
      const d = b.delivery;
      doc.set('delivery', {
        serviceablePincodes: strList(d.serviceablePincodes, 500, 10),
        deliveryCharge: Math.max(0, Number(d.deliveryCharge) || 0),
        freeDeliveryAbove: Math.max(0, Number(d.freeDeliveryAbove) || 0),
        leadTimeHours: Math.min(72, Math.max(0, Number(d.leadTimeHours) || 0)),
        maxDaysAhead: Math.min(365, Math.max(1, Number(d.maxDaysAhead) || 30)),
        timeSlots: strList(d.timeSlots, 24, 40),
        pickupSlots: strList(d.pickupSlots, 24, 40),
        closedDates: strList(d.closedDates, 100, 10).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)),
      });
    }
    await doc.save();
    res.json({ success: true, data: doc.toJSON(), message: 'Settings saved.' });
  })
);

export default router;
