import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from './security';
import { User } from '../models/User';

export interface AuthUser {
  id: string;
  role: 'customer' | 'admin';
  email: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

export const signToken = (user: { _id: unknown; role: string }): string =>
  jwt.sign({ id: String(user._id), role: user.role }, getJwtSecret(), { algorithm: 'HS256', expiresIn: '7d' });

const readUser = async (req: Request): Promise<AuthUser | null> => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  try {
    const decoded = jwt.verify(header.slice(7).trim(), getJwtSecret(), { algorithms: ['HS256'] }) as { id: string };
    // The stored role is authoritative, and deleted users lose access immediately.
    const user = await User.findById(decoded.id).select('role email').lean();
    if (!user) return null;
    return { id: String(user._id), role: user.role as AuthUser['role'], email: user.email };
  } catch {
    return null;
  }
};

/** Attaches req.user when a valid token is present; never rejects. */
export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction): Promise<void> => {
  req.user = (await readUser(req)) || undefined;
  next();
};

export const protect = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const user = await readUser(req);
  if (!user) {
    res.status(401).json({ success: false, message: 'Please log in to continue.' });
    return;
  }
  req.user = user;
  next();
};

export const adminOnly = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ success: false, message: 'Only administrators can do this.' });
    return;
  }
  next();
};
