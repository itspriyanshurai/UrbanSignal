import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Incident from '../models/Incident.js';
import AuditLog from '../models/AuditLog.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticate, authorize('admin'));

async function audit(req, action, targetType, targetId, targetLabel, details = {}) {
  await AuditLog.create({ actor: req.user._id, action, targetType, targetId, targetLabel, details, ipAddress: req.ip || '' });
}

router.get('/summary', asyncHandler(async (_req, res) => {
  const [users, citizens, moderators, admins, authorities, suspended, incidents, unresolved, recentLogs, categoryStats, statusStats] = await Promise.all([
    User.countDocuments(), User.countDocuments({ role: 'citizen' }), User.countDocuments({ role: 'moderator' }), User.countDocuments({ role: 'admin' }), User.countDocuments({ role: 'authority' }), User.countDocuments({ active: false }),
    Incident.countDocuments(), Incident.countDocuments({ status: { $in: ['reported', 'under_review', 'verified'] } }),
    AuditLog.find().sort({ createdAt: -1 }).limit(8).populate('actor', 'name email role').lean(),
    Incident.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }, { $sort: { count: -1 } }])
  ]);
  res.json({ success: true, summary: { users, citizens, moderators, admins, authorities, suspended, incidents, unresolved, categoryStats, statusStats, recentLogs } });
}));

router.get('/users', asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const filter = {};
  if (['citizen', 'moderator', 'admin', 'authority'].includes(req.query.role)) filter.role = req.query.role;
  if (req.query.active === 'true') filter.active = true;
  if (req.query.active === 'false') filter.active = false;
  if (req.query.q) { const q = String(req.query.q).slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); filter.$or = [{ name: new RegExp(q, 'i') }, { email: new RegExp(q, 'i') }]; }
  const [items, total] = await Promise.all([User.find(filter).select('name email role homeCity active createdAt updatedAt').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), User.countDocuments(filter)]);
  res.json({ success: true, items: items.map(item => ({ ...item, active: item.active !== false })), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

router.patch('/users/:id', asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid user ID.' });
  const schema = z.object({ role: z.enum(['citizen', 'moderator', 'admin', 'authority']).optional(), active: z.boolean().optional() }).refine(v => Object.keys(v).length > 0);
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: 'Provide a valid role or active status.' });
  const target = await User.findById(req.params.id);
  if (!target) return res.status(404).json({ success: false, message: 'User not found.' });
  if (String(target._id) === String(req.user._id) && (parsed.data.role && parsed.data.role !== 'admin' || parsed.data.active === false)) return res.status(400).json({ success: false, message: 'You cannot remove your own administrator access or suspend your own account.' });
  if (target.role === 'admin' && (parsed.data.role && parsed.data.role !== 'admin' || parsed.data.active === false)) {
    const activeAdmins = await User.countDocuments({ role: 'admin', active: { $ne: false } });
    if (activeAdmins <= 1) return res.status(409).json({ success: false, message: 'The last active administrator cannot be demoted or suspended.' });
  }
  const before = { role: target.role, active: target.active };
  if (parsed.data.role) target.role = parsed.data.role;
  if (typeof parsed.data.active === 'boolean') target.active = parsed.data.active;
  await target.save();
  if (target.active === false || parsed.data.role) req.app.get('io')?.in(`user:${String(target._id)}`).disconnectSockets(true);
  await audit(req, 'user.updated', 'user', target._id, target.email, { before, after: { role: target.role, active: target.active } });
  res.json({ success: true, user: { _id: target._id, name: target.name, email: target.email, role: target.role, active: target.active, homeCity: target.homeCity, createdAt: target.createdAt } });
}));

router.get('/audit-logs', asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
  const [items, total] = await Promise.all([AuditLog.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('actor', 'name email role').lean(), AuditLog.countDocuments()]);
  res.json({ success: true, items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

router.get('/export/incidents.csv', asyncHandler(async (_req, res) => {
  const rows = await Incident.find().sort({ createdAt: -1 }).limit(10000).populate('reportedBy', 'name email').lean();
  const esc = value => `"${String(value ?? '').replace(/"/g, '""').replace(/[\r\n]+/g, ' ')}"`;
  const lines = [['ID','Title','Category','Severity','Status','Verification','Location','City','Reporter','Created At'], ...rows.map(x => [x._id,x.title,x.category,x.severity,x.status,x.verification,x.location?.label,x.location?.city,x.reportedBy?.email,x.createdAt].map(v => v))];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="urbansignal-incidents.csv"');
  res.send(lines.map(row => row.map(esc).join(',')).join('\r\n'));
  await audit(_req, 'incidents.exported', 'system', null, 'Incident CSV export', { count: rows.length });
}));

export default router;
