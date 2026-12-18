import nodemailer from 'nodemailer';
import { escapeHtml } from '../middleware/security';

/** Optional e-mail notifications. Silently skipped when SMTP is not configured. */
const transporter = () => {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
};

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const sendOrderEmails = async (order: any): Promise<void> => {
  const t = transporter();
  if (!t) return;
  const rows = order.items
    .map((i: { name: string; attributes: Map<string, string>; quantity: number; total: number }) => {
      const attrs = [...(i.attributes instanceof Map ? i.attributes.entries() : Object.entries(i.attributes || {}))]
        .map(([k, v]) => `${escapeHtml(k)}: ${escapeHtml(v)}`)
        .join(', ');
      return `<tr><td style="padding:6px 0">${escapeHtml(i.name)} × ${i.quantity}<br><small>${attrs}</small></td><td style="text-align:right">${inr(i.total)}</td></tr>`;
    })
    .join('');
  const html = `
    <div style="font-family:Montserrat,Arial,sans-serif;color:#333;max-width:560px">
      <h2 style="color:#6f482d">Thank you for your order!</h2>
      <p>Order <strong>#${order.orderNumber}</strong> — ${order.fulfilment === 'pickup' ? 'Store pickup' : 'Delivery'} on
      <strong>${escapeHtml(order.deliveryDate)}</strong>, ${escapeHtml(order.deliveryTime)}.</p>
      <table style="width:100%;border-collapse:collapse">${rows}
        <tr><td style="border-top:1px solid #ddd;padding-top:8px"><strong>Total</strong></td>
        <td style="border-top:1px solid #ddd;text-align:right"><strong>${inr(order.total)}</strong></td></tr></table>
      <p>Payment: ${order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Razorpay'}</p>
      <p style="color:#888">Call for Cake · orders@callforcake.com</p>
    </div>`;
  const from = process.env.MAIL_FROM || process.env.SMTP_USER;
  try {
    await t.sendMail({ from, to: order.email, subject: `Your Call for Cake order #${order.orderNumber}`, html });
    if (process.env.ORDERS_EMAIL) {
      await t.sendMail({ from, to: process.env.ORDERS_EMAIL, subject: `New order #${order.orderNumber}`, html });
    }
  } catch (err) {
    console.warn('Order e-mail failed:', (err as Error).message);
  }
};
