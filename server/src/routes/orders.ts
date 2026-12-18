import { Router } from 'express';
import crypto from 'crypto';
import { Types } from 'mongoose';
import { Order, ORDER_STATUSES } from '../models/Order';
import { Product } from '../models/Product';
import { User } from '../models/User';
import { protect, adminOnly, optionalAuth, AuthRequest } from '../middleware/auth';
import { asyncHandler, HttpError, toInt } from '../utils/http';
import { cleanStr, isValidEmail, isValidPhone, escapeRegex } from '../middleware/security';
import { getSettings, getDeliveryConfig } from '../utils/settings';
import { availableSlots, isServiceablePincode, validateDeliveryDate } from '../utils/delivery';
import { nextSequence } from '../models/Counter';
import { razorpayEnabled, createRazorpayOrder, verifyRazorpaySignature } from '../utils/razorpay';
import { sendOrderEmails } from '../utils/email';

const router = Router();

const ADDRESS_FIELDS = ['firstName', 'lastName', 'company', 'address1', 'address2', 'city', 'state', 'postcode', 'country', 'phone'] as const;
const readAddress = (a: Record<string, unknown> = {}) =>
  Object.fromEntries(ADDRESS_FIELDS.map((k) => [k, cleanStr(a[k], 150)])) as Record<(typeof ADDRESS_FIELDS)[number], string>;

const requireAddress = (a: ReturnType<typeof readAddress>, label: string) => {
  if (!a.firstName || !a.lastName) throw new HttpError(400, `Please enter the ${label} first and last name.`);
  if (!a.address1) throw new HttpError(400, `Please enter the ${label} street address.`);
  if (!a.city) throw new HttpError(400, `Please enter the ${label} town / city.`);
  if (!a.state) throw new HttpError(400, `Please choose the ${label} state.`);
  if (!/^\d{6}$/.test(a.postcode)) throw new HttpError(400, `Please enter a valid 6-digit ${label} PIN code.`);
  if (!isValidPhone(a.phone)) throw new HttpError(400, `Please enter a valid ${label} phone number.`);
};

/** Public view of an order (what the customer may see). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const view = (o: any) => {
  const obj = typeof o.toJSON === 'function' ? o.toJSON({ flattenMaps: true }) : o;
  delete obj.razorpayOrderId;
  delete obj.__v;
  return obj;
};

/** Marks an order as paid/placed: bumps product sales and sends e-mails once. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const finalisePlacedOrder = async (order: any) => {
  await Promise.all(
    order.items.map((i: { product: Types.ObjectId; quantity: number }) =>
      Product.updateOne({ _id: i.product }, { $inc: { totalSales: i.quantity } })
    )
  );
  sendOrderEmails(order).catch(() => undefined);
};

/* ── Create order (guest or logged-in) ───────────────────── */
router.post(
  '/',
  optionalAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const b = req.body || {};
    const settings = await getSettings();
    const delivery = getDeliveryConfig(settings);

    // 1. Items — prices always come from the database.
    const rawItems: { productId?: string; variationId?: string; quantity?: number }[] = Array.isArray(b.items) ? b.items : [];
    if (!rawItems.length) throw new HttpError(400, 'Your cart is empty.');
    if (rawItems.length > 50) throw new HttpError(400, 'Too many items in one order.');
    const ids = rawItems.map((i) => i.productId).filter((id): id is string => !!id && Types.ObjectId.isValid(id));
    const products = await Product.find({ _id: { $in: ids }, status: 'published' });
    const byId = new Map(products.map((p) => [String(p._id), p]));

    const items = rawItems.map((ri) => {
      const p = byId.get(String(ri.productId));
      if (!p) throw new HttpError(400, 'A product in your cart is no longer available. Please review your cart.');
      const qty = toInt(ri.quantity, 1, 1, 99);
      let price: number;
      let attributes: Record<string, string> = {};
      let variationId: string | undefined;
      if (p.variations.length) {
        const v = p.variations.find((x) => String(x._id) === String(ri.variationId));
        if (!v) throw new HttpError(400, `Please choose the options for “${p.name}”.`);
        if (v.inStock === false) throw new HttpError(400, `Sorry, “${p.name}” in this option is out of stock.`);
        price = v.price;
        attributes = Object.fromEntries(v.attributes as unknown as Map<string, string>);
        variationId = String(v._id);
      } else {
        if (p.basePrice == null || !p.inStock) throw new HttpError(400, `Sorry, “${p.name}” is not available.`);
        price = p.basePrice;
      }
      return {
        product: p._id,
        name: p.name,
        slug: p.slug,
        image: p.images[0]?.thumb || p.images[0]?.url || '',
        variationId,
        attributes,
        price,
        quantity: qty,
        total: Math.round(price * qty * 100) / 100,
      };
    });

    // 2. Contact details.
    const email = cleanStr(b.email, 254).toLowerCase();
    if (!isValidEmail(email)) throw new HttpError(400, 'Please enter a valid email address.');

    // 3. Fulfilment: delivery (Coimbatore only) or store pickup.
    const fulfilment = b.fulfilment === 'pickup' ? 'pickup' : 'delivery';
    let shippingAddress: ReturnType<typeof readAddress> | undefined;
    let pickupLocation: { name: string; address: string; phone: string } | undefined;
    const billingAddress = readAddress(b.billingAddress || b.shippingAddress);

    if (fulfilment === 'delivery') {
      shippingAddress = readAddress(b.shippingAddress);
      shippingAddress.country = 'IN';
      requireAddress(shippingAddress, 'delivery');
      if (!isServiceablePincode(shippingAddress.postcode, delivery.serviceablePincodes)) {
        throw new HttpError(400, 'Sorry, we currently deliver only within Coimbatore. Please choose store pickup or another PIN code.');
      }
    } else {
      const store = settings.stores.find((s) => String(s._id) === String(b.pickupStoreId) && s.pickup !== false);
      if (!store) throw new HttpError(400, 'Please choose a pickup location.');
      pickupLocation = { name: store.name, address: store.address, phone: store.phone };
      if (!billingAddress.firstName || !billingAddress.lastName) throw new HttpError(400, 'Please enter your first and last name.');
      if (!isValidPhone(billingAddress.phone)) throw new HttpError(400, 'Please enter a valid phone number.');
    }

    // 4. Date & time slot.
    const deliveryDate = cleanStr(b.deliveryDate, 10);
    const dateError = validateDeliveryDate(deliveryDate, delivery);
    if (dateError) throw new HttpError(400, dateError);
    const slots = (fulfilment === 'pickup' ? delivery.pickupSlots : delivery.timeSlots) || [];
    const deliveryTime = cleanStr(b.deliveryTime, 40);
    if (!availableSlots(deliveryDate, slots, delivery.leadTimeHours ?? 4).includes(deliveryTime)) {
      throw new HttpError(400, 'The chosen time slot is no longer available. Please pick another slot.');
    }

    // 5. Totals.
    const subtotal = Math.round(items.reduce((s, i) => s + i.total, 0) * 100) / 100;
    const free = (delivery.freeDeliveryAbove ?? 0) > 0 && subtotal >= (delivery.freeDeliveryAbove ?? 0);
    const shippingTotal = fulfilment === 'delivery' && !free ? delivery.deliveryCharge ?? 0 : 0;
    const total = subtotal + shippingTotal;

    // 6. Payment.
    const paymentMethod = b.paymentMethod === 'razorpay' ? 'razorpay' : 'cod';
    if (paymentMethod === 'razorpay' && !razorpayEnabled()) throw new HttpError(400, 'Online payment is not available right now.');

    const order = new Order({
      orderNumber: await nextSequence('order', 6200),
      orderKey: `wc_order_${crypto.randomBytes(12).toString('hex')}`,
      user: req.user?.id,
      email,
      items,
      fulfilment,
      shippingAddress,
      billingAddress,
      pickupLocation,
      deliveryDate,
      deliveryTime,
      note: cleanStr(b.note, 1000),
      subtotal,
      shippingTotal,
      total,
      paymentMethod,
      status: paymentMethod === 'cod' ? 'processing' : 'pending',
      statusHistory: [{ status: paymentMethod === 'cod' ? 'processing' : 'pending', note: 'Order placed' }],
    });

    let razorpay: Record<string, unknown> | undefined;
    if (paymentMethod === 'razorpay') {
      const rp = await createRazorpayOrder(total, `order_${order.orderNumber}`);
      order.razorpayOrderId = rp.id;
      razorpay = { keyId: process.env.RAZORPAY_KEY_ID, orderId: rp.id, amount: rp.amount, currency: rp.currency };
    }
    await order.save();

    // Remember addresses for logged-in customers.
    if (req.user) {
      const update: Record<string, unknown> = { billing: billingAddress };
      if (shippingAddress) update.shipping = shippingAddress;
      await User.updateOne({ _id: req.user.id }, { $set: update });
    }
    if (paymentMethod === 'cod') await finalisePlacedOrder(order);

    res.status(201).json({ success: true, data: view(order), razorpay });
  })
);

/* ── Razorpay: verify payment ────────────────────────────── */
router.post(
  '/:id/verify-payment',
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw new HttpError(404, 'Order not found.');
    const order = await Order.findOne({ _id: req.params.id, orderKey: cleanStr(req.body.orderKey, 80) });
    if (!order || order.paymentMethod !== 'razorpay') throw new HttpError(404, 'Order not found.');
    if (order.paymentStatus === 'paid') {
      res.json({ success: true, data: view(order) });
      return;
    }
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (razorpay_order_id !== order.razorpayOrderId || !verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      order.paymentStatus = 'failed';
      order.status = 'failed';
      order.statusHistory.push({ status: 'failed', note: 'Payment verification failed' });
      await order.save();
      throw new HttpError(400, 'We could not verify your payment. If money was deducted, please contact us.');
    }
    order.paymentStatus = 'paid';
    order.razorpayPaymentId = cleanStr(razorpay_payment_id, 80);
    order.status = 'processing';
    order.statusHistory.push({ status: 'processing', note: `Paid via Razorpay (${order.razorpayPaymentId})` });
    await order.save();
    await finalisePlacedOrder(order);
    res.json({ success: true, data: view(order) });
  })
);

/* ── Customer: my orders ─────────────────────────────────── */
router.get(
  '/my',
  protect,
  asyncHandler(async (req: AuthRequest, res) => {
    const orders = await Order.find({ user: req.user!.id }).sort({ createdAt: -1 }).lean({ flattenMaps: true });
    res.json({ success: true, data: orders.map(view) });
  })
);

/* ── Admin ───────────────────────────────────────────────── */
router.get(
  '/admin/all',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = {};
    const status = cleanStr(req.query.status, 30);
    if (status && (ORDER_STATUSES as readonly string[]).includes(status)) filter.status = status;
    const search = cleanStr(req.query.search, 80);
    if (search) {
      const re = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { email: re },
        { 'shippingAddress.firstName': re },
        { 'shippingAddress.lastName': re },
        { 'billingAddress.firstName': re },
        { 'billingAddress.phone': re },
        ...(Number.isFinite(Number(search)) ? [{ orderNumber: Number(search) }] : []),
      ];
    }
    const limit = toInt(req.query.limit, 20, 1, 100);
    const page = toInt(req.query.page, 1, 1, 10000);
    const [data, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean({ flattenMaps: true }),
      Order.countDocuments(filter),
    ]);
    res.json({ success: true, data, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

router.get(
  '/admin/:id',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw new HttpError(404, 'Order not found.');
    const order = await Order.findById(req.params.id).populate('user', 'email firstName lastName').lean({ flattenMaps: true });
    if (!order) throw new HttpError(404, 'Order not found.');
    res.json({ success: true, data: order });
  })
);

router.patch(
  '/admin/:id',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw new HttpError(404, 'Order not found.');
    const order = await Order.findById(req.params.id);
    if (!order) throw new HttpError(404, 'Order not found.');
    const status = cleanStr(req.body.status, 30);
    if (status) {
      if (!(ORDER_STATUSES as readonly string[]).includes(status)) throw new HttpError(400, 'Unknown order status.');
      if (status !== order.status) {
        order.status = status as (typeof ORDER_STATUSES)[number];
        order.statusHistory.push({ status, note: cleanStr(req.body.note, 300) || 'Status changed by admin' });
      }
    }
    if (req.body.paymentStatus && ['unpaid', 'paid', 'refunded', 'failed'].includes(req.body.paymentStatus)) {
      order.paymentStatus = req.body.paymentStatus;
    }
    await order.save();
    res.json({ success: true, data: order.toJSON({ flattenMaps: true }) });
  })
);

/* ── Order received / view (owner, admin or matching key) ── */
router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) throw new HttpError(404, 'Order not found.');
    const order = await Order.findById(req.params.id);
    if (!order) throw new HttpError(404, 'Order not found.');
    const key = cleanStr(req.query.key, 80);
    const allowed =
      (key && key === order.orderKey) || (req.user && (req.user.role === 'admin' || String(order.user) === req.user.id));
    if (!allowed) throw new HttpError(404, 'Order not found.');
    res.json({ success: true, data: view(order) });
  })
);

export default router;
