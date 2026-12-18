import { Setting } from '../models/Setting';
import { DEFAULT_SETTINGS } from '../data/defaults';

/** Returns the single settings document, creating it from defaults if missing. */
export const getSettings = async () => {
  let doc = await Setting.findOne({ key: 'site' });
  if (!doc) doc = await Setting.create({ key: 'site', ...DEFAULT_SETTINGS });
  return doc;
};

export interface DeliveryConfig {
  serviceablePincodes: string[];
  deliveryCharge: number;
  freeDeliveryAbove: number;
  leadTimeHours: number;
  maxDaysAhead: number;
  timeSlots: string[];
  pickupSlots: string[];
  closedDates: string[];
}

/** Delivery settings as a plain, fully-populated object. */
export const getDeliveryConfig = (doc: Awaited<ReturnType<typeof getSettings>>): DeliveryConfig => {
  const d = (doc.toObject().delivery || {}) as Partial<DeliveryConfig>;
  const def = DEFAULT_SETTINGS.delivery;
  return {
    serviceablePincodes: d.serviceablePincodes ?? def.serviceablePincodes,
    deliveryCharge: d.deliveryCharge ?? def.deliveryCharge,
    freeDeliveryAbove: d.freeDeliveryAbove ?? def.freeDeliveryAbove,
    leadTimeHours: d.leadTimeHours ?? def.leadTimeHours,
    maxDaysAhead: d.maxDaysAhead ?? def.maxDaysAhead,
    timeSlots: d.timeSlots?.length ? d.timeSlots : def.timeSlots,
    pickupSlots: d.pickupSlots?.length ? d.pickupSlots : def.pickupSlots,
    closedDates: d.closedDates ?? [],
  };
};
