import crypto from 'crypto';
import Razorpay from 'razorpay';

export const razorpayEnabled = (): boolean => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

let client: Razorpay | null = null;
const getClient = (): Razorpay => {
  if (!client) {
    client = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID!, key_secret: process.env.RAZORPAY_KEY_SECRET! });
  }
  return client;
};

export const createRazorpayOrder = async (amountRupees: number, receipt: string) => {
  const order = await getClient().orders.create({
    amount: Math.round(amountRupees * 100),
    currency: 'INR',
    receipt,
  });
  return order;
};

export const verifyRazorpaySignature = (orderId: string, paymentId: string, signature: string): boolean => {
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
