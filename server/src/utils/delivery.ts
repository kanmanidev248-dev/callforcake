/** Delivery rules: serviceable PIN codes and available date/time slots (IST). */

export interface DeliverySettings {
  serviceablePincodes?: string[];
  leadTimeHours?: number;
  maxDaysAhead?: number;
  timeSlots?: string[];
  pickupSlots?: string[];
  closedDates?: string[];
}

const IST_OFFSET_MIN = 330;

/** Current wall-clock time in India as a Date whose UTC fields hold IST values. */
export const nowInIST = (): Date => new Date(Date.now() + IST_OFFSET_MIN * 60_000);

export const todayIST = (): string => nowInIST().toISOString().slice(0, 10);

export const isServiceablePincode = (pincode: string, patterns: string[] = []): boolean => {
  const pin = String(pincode || '').trim();
  if (!/^\d{6}$/.test(pin)) return false;
  if (!patterns.length) return true;
  return patterns.some((p) => {
    const pat = p.trim();
    if (!pat) return false;
    return pat.endsWith('*') ? pin.startsWith(pat.slice(0, -1)) : pin === pat;
  });
};

/** Parses the start hour (0-24) of a slot label like "12:00 PM - 03:00 PM". */
export const slotStartMinutes = (slot: string): number | null => {
  const m = slot.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === 'PM') h += 12;
  return h * 60 + Number(m[2] || 0);
};

/** Slots that can still be fulfilled on `date` given the lead time. */
export const availableSlots = (date: string, slots: string[], leadTimeHours = 4): string[] => {
  const today = todayIST();
  if (date < today) return [];
  if (date > today) return slots;
  const now = nowInIST();
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  return slots.filter((s) => {
    const start = slotStartMinutes(s);
    return start === null || start >= nowMin + leadTimeHours * 60;
  });
};

export const validateDeliveryDate = (date: string, settings: DeliverySettings): string | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Please choose a delivery date.';
  const today = todayIST();
  if (date < today) return 'The delivery date cannot be in the past.';
  const max = new Date(`${today}T00:00:00Z`);
  max.setUTCDate(max.getUTCDate() + (settings.maxDaysAhead ?? 30));
  if (date > max.toISOString().slice(0, 10)) return `Orders can be placed up to ${settings.maxDaysAhead ?? 30} days ahead.`;
  if ((settings.closedDates || []).includes(date)) return 'We are closed on the selected date. Please choose another date.';
  return null;
};
