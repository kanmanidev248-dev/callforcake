import { Schema, model, Types } from 'mongoose';

export const ORDER_STATUSES = [
  'pending', // awaiting payment (Razorpay started, not completed)
  'processing', // paid / COD placed, being prepared
  'out-for-delivery',
  'ready-for-pickup',
  'completed',
  'cancelled',
  'refunded',
  'failed',
] as const;

const itemSchema = new Schema(
  {
    product: { type: Types.ObjectId, ref: 'Product' },
    name: { type: String, required: true },
    slug: String,
    image: String,
    variationId: String,
    attributes: { type: Map, of: String, default: {} },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    total: { type: Number, required: true },
  },
  { _id: false }
);

const addressSchema = new Schema(
  {
    firstName: String,
    lastName: String,
    company: String,
    address1: String,
    address2: String,
    city: String,
    state: String,
    postcode: String,
    country: { type: String, default: 'IN' },
    phone: String,
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    orderNumber: { type: Number, required: true, unique: true },
    /** Secret used to view the order-received page without logging in. */
    orderKey: { type: String, required: true, index: true },
    user: { type: Types.ObjectId, ref: 'User', index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    items: [itemSchema],
    fulfilment: { type: String, enum: ['delivery', 'pickup'], default: 'delivery' },
    shippingAddress: addressSchema,
    billingAddress: addressSchema,
    pickupLocation: { name: String, address: String, phone: String },
    deliveryDate: { type: String, required: true }, // YYYY-MM-DD (IST)
    deliveryTime: { type: String, required: true },
    note: { type: String, default: '' },
    subtotal: { type: Number, required: true },
    shippingTotal: { type: Number, default: 0 },
    total: { type: Number, required: true },
    paymentMethod: { type: String, enum: ['cod', 'razorpay'], required: true },
    paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refunded', 'failed'], default: 'unpaid' },
    razorpayOrderId: String,
    razorpayPaymentId: String,
    status: { type: String, enum: ORDER_STATUSES, default: 'processing', index: true },
    statusHistory: [
      {
        status: String,
        note: String,
        at: { type: Date, default: Date.now },
        _id: false,
      },
    ],
  },
  { timestamps: true }
);

export const Order = model('Order', orderSchema);
