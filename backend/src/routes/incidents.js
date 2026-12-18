import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import Incident, { INCIDENT_CATEGORIES, INCIDENT_STATUSES } from '../models/Incident.js';
import AuditLog from '../models/AuditLog.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { env } from '../config/env.js';
import { notifyModerators, notifyNearbyCitizens, notifyUser } from '../services/notifications.js';

const router = Router();
const uploadRoot = path.resolve(env.UPLOAD_DIR);
if (!process.env.VERCEL) fs.mkdirSync(uploadRoot, { recursive: true });

const diskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadRoot),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
});
const upload = multer({
  storage: process.env.VERCEL ? multer.memoryStorage() : diskStorage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = new Map([['.jpg','image/jpeg'],['.jpeg','image/jpeg'],['.png','image/png'],['.webp','image/webp']]);
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.get(ext) !== file.mimetype) return cb(new Error('Only matching JPEG, PNG and WebP image files are accepted.'));
    cb(null, true);
  }
});

// Blob calls this endpoint again after an upload completes. That callback is
// authenticated by the Blob SDK signature, not by a citizen's JWT.
function authenticateClientUpload(req, res, next) {
  if (req.body?.type === 'blob.upload-completed') return next();
  return authenticate(req, res, next);
}

const isAllowedBlobUrl = value => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.endsWith('.public.blob.vercel-storage.com');
  } catch {
    return false;
  }
};

router.post('/upload-token', authenticateClientUpload, asyncHandler(async (req, res) => {
  if (!env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({ success: false, message: 'Image storage is not configured yet.' });
  }

  const { handleUpload } = await import('@vercel/blob/client');
  try {
    const host = req.get('x-forwarded-host') || req.get('host') || 'localhost';
    const protocol = req.get('x-forwarded-proto') || req.protocol || 'https';
    const requestHeaders = new Headers();
    for (const [name, rawValue] of Object.entries(req.headers)) {
      if (rawValue === undefined) continue;
      const values = Array.isArray(rawValue) ? rawValue : [rawValue];
      for (const value of values) requestHeaders.append(name, String(value));
    }
    const uploadRequest = new Request(new URL(req.originalUrl, `${protocol}://${host}`), {
      method: 'POST',
      headers: requestHeaders,
      body: JSON.stringify(req.body)
    });
    const response = await handleUpload({
      body: req.body,
      request: uploadRequest,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp'],
        maximumSizeInBytes: 5 * 1024 * 1024,
        addRandomSuffix: true,
        tokenPayload: JSON.stringify({ userId: String(req.user._id) })
      }),
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const uploadOwner = JSON.parse(tokenPayload || '{}').userId;
        if (!uploadOwner || !isAllowedBlobUrl(blob.url)) {
          throw new Error('Uploaded image could not be verified.');
        }
      }
    });
    res.status(200).json(response);
  } catch (error) {
    res.status(400).json({ success: false, message: error.message || 'Unable to authorize image upload.' });
  }
}));

const createSchema = z.object({
  title: z.string().trim().min(8).max(120),
  description: z.string().trim().min(20).max(2000),
  category: z.enum(INCIDENT_CATEGORIES),
  severity: z.enum(['low', 'moderate', 'high', 'critical']).default('moderate'),
  locationLabel: z.string().trim().min(3).max(180),
  city: z.string().trim().min(2).max(80),
  longitude: z.preprocess(value => value === '' || value == null ? undefined : value, z.coerce.number().min(-180).max(180).optional()),
  latitude: z.preprocess(value => value === '' || value == null ? undefined : value, z.coerce.number().min(-90).max(90).optional()),
  imageUrl: z.string().url().max(2048).refine(isAllowedBlobUrl, 'Image must be stored in UrbanSignal Vercel Blob storage.').optional()
});

router.get('/', asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const filter = {};
  if (req.query.status && INCIDENT_STATUSES.includes(req.query.status)) filter.status = req.query.status;
  if (req.query.category && INCIDENT_CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
  if (req.query.severity && ['low', 'moderate', 'high', 'critical'].includes(req.query.severity)) filter.severity = req.query.severity;
  if (req.query.city) filter['location.city'] = new RegExp(String(req.query.city).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (req.query.q) filter.$text = { $search: String(req.query.q).slice(0, 100) };
  const [items, total] = await Promise.all([
    Incident.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('reportedBy', 'name role').populate('assignedTo','name role'),
    Incident.countDocuments(filter)
  ]);
  res.json({ success: true, items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

router.get('/stats/overview', asyncHandler(async (_req, res) => {
  const [total, active, verified, resolved, byCategory] = await Promise.all([
    Incident.countDocuments(), Incident.countDocuments({ status: { $in: ['reported', 'under_review', 'verified'] } }),
    Incident.countDocuments({ verification: { $in: ['corroborated', 'official'] } }), Incident.countDocuments({ status: 'resolved' }),
    Incident.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }])
  ]);
  res.json({ success: true, stats: { total, active, verified, resolved, byCategory } });
}));

router.get('/mine', authenticate, asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const filter = { reportedBy: req.user._id };
  if (req.query.status && INCIDENT_STATUSES.includes(req.query.status)) filter.status = req.query.status;
  const [items, total] = await Promise.all([Incident.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('reportedBy', 'name role').populate('assignedTo', 'name role'), Incident.countDocuments(filter)]);
  res.json({ success: true, items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const item = await Incident.findById(req.params.id).populate('reportedBy', 'name role');
  if (!item) return res.status(404).json({ success: false, message: 'Incident not found.' });
  res.json({ success: true, item });
}));

router.post('/', authenticate, upload.single('image'), asyncHandler(async (req, res) => {
  if (process.env.VERCEL && req.file) {
    return res.status(400).json({ success: false, message: 'Upload the photo directly to Blob storage before submitting the report.' });
  }
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: 'Please check the submitted fields.', errors: parsed.error.flatten().fieldErrors });
  const data = parsed.data;
  const coordinates = data.longitude !== undefined && data.latitude !== undefined ? [data.longitude, data.latitude] : undefined;
  const item = await Incident.create({
    title: data.title,
    description: data.description,
    category: data.category,
    severity: data.severity,
    location: { label: data.locationLabel, city: data.city, ...(coordinates ? { coordinates } : {}) },
    imageUrl: data.imageUrl || (req.file ? `/uploads/${req.file.filename}` : ''),
    reportedBy: req.user.id
  });
  const populated = await item.populate('reportedBy', 'name role');
  req.app.get('io')?.emit('incident:created', populated);
  await notifyModerators(req.app, data.city, { type:'incident_created', title:'New community incident', message:`${item.title} was reported in ${data.city}.`, incident:item._id, metadata:{city:data.city} });
  await notifyNearbyCitizens(req.app, data.city, req.user._id, { type:'nearby_incident', title:'New incident in your city', message:`${item.title} was reported in ${data.city}.`, incident:item._id, metadata:{city:data.city} });
  res.status(201).json({ success: true, item: populated });
}));

router.patch('/:id/status', authenticate, authorize('moderator', 'authority', 'admin'), asyncHandler(async (req, res) => {
  const schema = z.object({ status: z.enum(INCIDENT_STATUSES), verification: z.enum(['community', 'corroborated', 'official']).optional(), moderatorNote: z.string().max(500).optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: 'Invalid moderation update.', errors: parsed.error.flatten().fieldErrors });
  if (parsed.data.verification === 'official' && req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Only an administrator can mark a report as officially confirmed.' });
  }
  const item = await Incident.findById(req.params.id);
  if (!item) return res.status(404).json({ success: false, message: 'Incident not found.' });
  const before = { status: item.status, verification: item.verification };
  Object.assign(item, parsed.data);
  if (parsed.data.status === 'resolved' && !item.resolvedAt) item.resolvedAt = new Date();
  if (parsed.data.status !== 'resolved') item.resolvedAt = null;
  item.moderationHistory.push({ actor: req.user._id, action: `status:${parsed.data.status}`, note: parsed.data.moderatorNote || '', createdAt: new Date() });
  await item.save();
  await AuditLog.create({ actor: req.user._id, action: 'incident.moderated', targetType: 'incident', targetId: item._id, targetLabel: item.title, details: { before, after: { status: item.status, verification: item.verification }, note: parsed.data.moderatorNote || '' }, ipAddress: req.ip || '' });
  await item.populate('reportedBy', 'name role');
  req.app.get('io')?.emit('incident:updated', item);
  await notifyUser(req.app, item.reportedBy?._id || item.reportedBy, { type:'incident_updated', title:'Your report was updated', message:`${item.title}: status is now ${item.status.replace('_',' ')}.`, incident:item._id });
  res.json({ success: true, item });
}));

export default router;
