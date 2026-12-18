import { Router } from 'express';
import { protect, adminOnly } from '../middleware/auth';
import { asyncHandler, toInt } from '../utils/http';
import { Order } from '../models/Order';
import { Product } from '../models/Product';
import { User } from '../models/User';
import { cleanStr, escapeRegex } from '../middleware/security';
import { todayIST } from '../utils/delivery';

const router = Router();
router.use(protect, adminOnly);

router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const today = todayIST();
    const [products, customers, orders, revenueAgg, byStatus, todaysDeliveries, recent] = await Promise.all([
      Product.countDocuments(),
      User.countDocuments({ role: 'customer' }),
      Order.countDocuments(),
      Order.aggregate([
        { $match: { status: { $in: ['processing', 'out-for-delivery', 'ready-for-pickup', 'completed'] } } },
        { $group: { _id: null, total: { $sum: '$total' } } },
      ]),
      Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      Order.countDocuments({ deliveryDate: today, status: { $nin: ['cancelled', 'failed', 'refunded'] } }),
      Order.find().sort({ createdAt: -1 }).limit(8).lean({ flattenMaps: true }),
    ]);
    res.json({
      success: true,
      data: {
        products,
        customers,
        orders,
        revenue: revenueAgg[0]?.total || 0,
        byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.n])),
        todaysDeliveries,
        recent,
      },
    });
  })
);

router.get(
  '/customers',
  asyncHandler(async (req, res) => {
    const search = cleanStr(req.query.search, 80);
    const filter: Record<string, unknown> = { role: 'customer' };
    if (search) {
      const re = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ email: re }, { firstName: re }, { lastName: re }, { phone: re }];
    }
    const limit = toInt(req.query.limit, 50, 1, 200);
    const users = await User.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
    const counts = await Order.aggregate([
      { $match: { user: { $in: users.map((u) => u._id) } } },
      { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: '$total' } } },
    ]);
    const map = new Map(counts.map((c) => [String(c._id), c]));
    res.json({
      success: true,
      data: users.map((u) => ({ ...u, orders: map.get(String(u._id))?.orders || 0, spent: map.get(String(u._id))?.spent || 0 })),
    });
  })
);

export default router;
