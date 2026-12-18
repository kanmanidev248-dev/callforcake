import { Router } from 'express';
import { asyncHandler } from '../utils/http';
import { getSettings, getDeliveryConfig } from '../utils/settings';
import { availableSlots, isServiceablePincode, todayIST, validateDeliveryDate } from '../utils/delivery';
import { cleanStr } from '../middleware/security';

const router = Router();

/** GET /api/delivery/pincode/641012 → is delivery available? */
router.get(
  '/pincode/:pin',
  asyncHandler(async (req, res) => {
    const pin = cleanStr(req.params.pin, 10);
    const settings = await getSettings();
    const ok = isServiceablePincode(pin, getDeliveryConfig(settings).serviceablePincodes);
    res.json({
      success: true,
      available: ok,
      pincode: pin,
      city: ok ? 'Coimbatore' : '',
      state: ok ? 'Tamil Nadu' : '',
      message: ok
        ? 'Delivery is available to this PIN code.'
        : /^\d{6}$/.test(pin)
          ? 'Sorry, we currently deliver only within Coimbatore.'
          : 'Please enter a valid 6-digit PIN code.',
    });
  })
);

/** GET /api/delivery/slots?date=YYYY-MM-DD&type=delivery|pickup */
router.get(
  '/slots',
  asyncHandler(async (req, res) => {
    const settings = await getSettings();
    const d = getDeliveryConfig(settings);
    const date = cleanStr(req.query.date, 10) || todayIST();
    const type = req.query.type === 'pickup' ? 'pickup' : 'delivery';
    const error = validateDeliveryDate(date, d);
    const all = (type === 'pickup' ? d.pickupSlots : d.timeSlots) || [];
    res.json({
      success: true,
      date,
      today: todayIST(),
      maxDaysAhead: d.maxDaysAhead ?? 30,
      closedDates: d.closedDates || [],
      slots: error ? [] : availableSlots(date, all, d.leadTimeHours ?? 4),
      message: error || '',
    });
  })
);

export default router;
