import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import { protect, signToken, AuthRequest } from '../middleware/auth';
import { asyncHandler, HttpError } from '../utils/http';
import { cleanStr, isValidEmail } from '../middleware/security';

const router = Router();

const publicUser = (u: { toJSON: () => unknown }) => u.toJSON();

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const email = cleanStr(req.body.email, 254).toLowerCase();
    const password = String(req.body.password || '');
    if (!isValidEmail(email)) throw new HttpError(400, 'Please provide a valid email address.');
    if (password.length < 8) throw new HttpError(400, 'Your password must be at least 8 characters long.');
    if (await User.exists({ email })) {
      throw new HttpError(409, 'An account is already registered with your email address. Please log in.');
    }
    const user = await User.create({
      email,
      password: await bcrypt.hash(password, 10),
      firstName: cleanStr(req.body.firstName, 60),
      lastName: cleanStr(req.body.lastName, 60),
      displayName: cleanStr(req.body.firstName, 60) || email.split('@')[0],
      role: 'customer',
    });
    res.status(201).json({ success: true, token: signToken(user), user: publicUser(user) });
  })
);

router.post(
  '/check-email',
  asyncHandler(async (req, res) => {
    const email = cleanStr(req.body.email, 254).toLowerCase();
    if (!isValidEmail(email)) {
      res.json({ success: true, valid: false, registered: false });
      return;
    }
    const exists = await User.exists({ email });
    res.json({ success: true, valid: true, registered: Boolean(exists) });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = cleanStr(req.body.email, 254).toLowerCase();
    const password = String(req.body.password || '');
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      throw new HttpError(401, 'This email is not registered yet. Please register first to enable login.');
    }
    if (!(await bcrypt.compare(password, user.password))) {
      throw new HttpError(401, 'Incorrect password. Please try again.');
    }
    res.json({ success: true, token: signToken(user), user: publicUser(user) });
  })
);

router.get(
  '/me',
  protect,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = await User.findById(req.user!.id);
    if (!user) throw new HttpError(404, 'Account not found.');
    res.json({ success: true, user: publicUser(user) });
  })
);

const ADDRESS_FIELDS = ['firstName', 'lastName', 'company', 'address1', 'address2', 'city', 'state', 'postcode', 'country', 'phone'] as const;
const readAddress = (a: Record<string, unknown> = {}) =>
  Object.fromEntries(ADDRESS_FIELDS.map((k) => [k, cleanStr(a[k], 120)]));

router.put(
  '/me',
  protect,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = await User.findById(req.user!.id).select('+password');
    if (!user) throw new HttpError(404, 'Account not found.');
    const b = req.body || {};
    if (b.firstName !== undefined) user.firstName = cleanStr(b.firstName, 60);
    if (b.lastName !== undefined) user.lastName = cleanStr(b.lastName, 60);
    if (b.displayName !== undefined) user.displayName = cleanStr(b.displayName, 60);
    if (b.phone !== undefined) user.phone = cleanStr(b.phone, 20);
    if (b.billing) user.set('billing', readAddress(b.billing));
    if (b.shipping) user.set('shipping', readAddress(b.shipping));
    if (b.email !== undefined) {
      const email = cleanStr(b.email, 254).toLowerCase();
      if (!isValidEmail(email)) throw new HttpError(400, 'Please provide a valid email address.');
      if (email !== user.email && (await User.exists({ email }))) throw new HttpError(409, 'This email address is already in use.');
      user.email = email;
    }
    if (b.newPassword) {
      if (!(await bcrypt.compare(String(b.currentPassword || ''), user.password))) {
        throw new HttpError(400, 'Your current password is incorrect.');
      }
      if (String(b.newPassword).length < 8) throw new HttpError(400, 'Your new password must be at least 8 characters long.');
      user.password = await bcrypt.hash(String(b.newPassword), 10);
    }
    await user.save();
    res.json({ success: true, user: publicUser(user), message: 'Account details changed successfully.' });
  })
);

export default router;
