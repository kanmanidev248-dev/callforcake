import { Schema, model, InferSchemaType } from 'mongoose';

const imageSchema = new Schema(
  {
    url: { type: String, required: true },
    thumb: { type: String, default: '' },
    alt: { type: String, default: '' },
  },
  { _id: false }
);

const attributeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    options: [{ type: String, trim: true }],
  },
  { _id: false }
);

const variationSchema = new Schema({
  /** e.g. { "Weight": "500 gm", "Egg/Eggless": "Eggless" } */
  attributes: { type: Map, of: String, default: {} },
  price: { type: Number, required: true, min: 0 },
  regularPrice: { type: Number, min: 0 },
  salePrice: { type: Number, min: 0 },
  sku: { type: String, default: '' },
  inStock: { type: Boolean, default: true },
});

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    shortDescription: { type: String, default: '' },
    description: { type: String, default: '' },
    images: [imageSchema],
    categories: [{ type: String, index: true }],
    attributes: [attributeSchema],
    variations: [variationSchema],
    /** Simple (non-variable) products use this price. */
    basePrice: { type: Number, min: 0 },
    minPrice: { type: Number, default: 0, index: true },
    maxPrice: { type: Number, default: 0 },
    inStock: { type: Boolean, default: true },
    menuOrder: { type: Number, default: 0 },
    totalSales: { type: Number, default: 0, index: true },
    /** Position in the homepage "Fresh Cake Delivery" section (null = not shown). */
    featuredOrder: { type: Number, default: null },
    status: { type: String, enum: ['published', 'draft'], default: 'published', index: true },
    wcId: { type: Number },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', shortDescription: 'text' });

// Keep the denormalised price range / stock flag in sync with the variations.
productSchema.pre('save', function (next) {
  const prices = this.variations.length
    ? this.variations.filter((v) => v.inStock !== false).map((v) => v.price)
    : this.basePrice != null
      ? [this.basePrice]
      : [];
  const all = prices.length ? prices : this.variations.map((v) => v.price);
  this.minPrice = all.length ? Math.min(...all) : 0;
  this.maxPrice = all.length ? Math.max(...all) : 0;
  this.inStock = this.variations.length ? this.variations.some((v) => v.inStock !== false) : this.inStock;
  next();
});

export type ProductDoc = InferSchemaType<typeof productSchema>;
export const Product = model('Product', productSchema);
