import { Schema, model } from 'mongoose';

const storeSchema = new Schema(
  {
    name: { type: String, required: true },
    address: { type: String, default: '' },
    phone: { type: String, default: '' },
    mapUrl: { type: String, default: '' },
    pickup: { type: Boolean, default: true },
  },
  { _id: true }
);

const slideSchema = new Schema(
  {
    image: { type: String, required: true },
    subtitle: { type: String, default: '' },
    title: { type: String, default: '' },
    link: { type: String, default: '' },
  },
  { _id: true }
);

/** Single document holding site-wide, admin-editable settings. */
const settingSchema = new Schema(
  {
    key: { type: String, default: 'site', unique: true },
    topBarMessage: { type: String, default: '' },
    email: { type: String, default: '' },
    phones: [{ type: String }],
    facebook: { type: String, default: '' },
    instagram: { type: String, default: '' },
    copyright: { type: String, default: '' },
    slides: [slideSchema],
    stores: [storeSchema],
    homeSections: {
      seasonal: {
        enabled: { type: Boolean, default: true },
        title: { type: String, default: '' },
        text: { type: String, default: '' },
        category: { type: String, default: '' },
        linkLabel: { type: String, default: '' },
      },
      featured: {
        title: { type: String, default: '' },
        text: { type: String, default: '' },
      },
      tabs: {
        title: { type: String, default: '' },
        text: { type: String, default: '' },
      },
    },
    delivery: {
      /** PIN codes may be exact ("641012") or prefixes ending in * ("641*"). */
      serviceablePincodes: [{ type: String }],
      deliveryCharge: { type: Number, default: 0 },
      freeDeliveryAbove: { type: Number, default: 0 },
      leadTimeHours: { type: Number, default: 4 },
      maxDaysAhead: { type: Number, default: 30 },
      timeSlots: [{ type: String }],
      pickupSlots: [{ type: String }],
      closedDates: [{ type: String }],
    },
  },
  { timestamps: true, minimize: false }
);

export const Setting = model('Setting', settingSchema);
