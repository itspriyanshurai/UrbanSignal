import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import User from '../models/User.js';
import { env } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import rateLimit from 'express-rate-limit';
const authLimiter = rateLimit({windowMs:15*60*1000,limit:12,standardHeaders:'draft-7',legacyHeaders:false,message:{success:false,message:'Too many authentication attempts. Try again later.'}});

const router = Router();
const registerSchema = z.object({ name: z.string().trim().min(2).max(80), email: z.string().email().max(160), password: z.string().min(10).max(72), homeCity: z.string().trim().min(2).max(80).optional() });
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const issue = (res, parsed) => res.status(400).json({ success: false, message: 'Please check the submitted fields.', errors: parsed.error.flatten().fieldErrors });
const makeToken = user => {
  if (!env.JWT_SECRET) throw Object.assign(new Error('Authentication is not configured.'), { statusCode: 503 });
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
};

router.post('/register', authLimiter, asyncHandler(async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return issue(res, parsed);
  const { name, email, password, homeCity } = parsed.data;
  const exists = await User.exists({ email: email.toLowerCase() });
  if (exists) return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
  // Public registration can only create a citizen. Privileged roles are provisioned out-of-band.
  const user = await User.create({ name, email, password, homeCity, role: 'citizen' });
  res.status(201).json({ success: true, token: makeToken(user), user });
}));

router.post('/login', authLimiter, asyncHandler(async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return issue(res, parsed);
  const user = await User.findOne({ email: parsed.data.email.toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(parsed.data.password))) return res.status(401).json({ success: false, message: 'Email or password is incorrect.' });
  if (user.active === false) return res.status(403).json({ success: false, message: 'This account is currently suspended. Contact an administrator.' });
  res.json({ success: true, token: makeToken(user), user });
}));

router.get('/me', authenticate, (req, res) => res.json({ success: true, user: req.user }));
export default router;
