import { Schema, model } from 'mongoose';

/** Editable content pages (About us, Privacy Policy, Terms, Shipping, Refund). */
const pageSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    content: { type: String, default: '' }, // sanitised HTML
  },
  { timestamps: true }
);

export const Page = model('Page', pageSchema);
