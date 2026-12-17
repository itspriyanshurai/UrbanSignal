import { Router } from 'express';
import { z } from 'zod';
import Notification from '../models/Notification.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
const router = Router();
router.use(authenticate);
router.get('/', asyncHandler(async (req,res) => {
  const page = Math.max(1, Number.parseInt(req.query.page,10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit,10) || 20));
  const filter = { recipient: req.user._id };
  if (req.query.unread === 'true') filter.readAt = null;
  const [items,total,unread] = await Promise.all([Notification.find(filter).sort({createdAt:-1}).skip((page-1)*limit).limit(limit).populate('incident','title status').lean(),Notification.countDocuments(filter),Notification.countDocuments({recipient:req.user._id,readAt:null})]);
  res.json({success:true,items,unread,pagination:{page,limit,total,pages:Math.ceil(total/limit)}});
}));
router.patch('/:id/read', asyncHandler(async (req,res) => {
  const item = await Notification.findOneAndUpdate({_id:req.params.id,recipient:req.user._id,readAt:null},{readAt:new Date()},{new:true});
  if (!item) return res.status(404).json({success:false,message:'Unread notification not found.'});
  res.json({success:true,item});
}));
router.patch('/read-all', asyncHandler(async (req,res) => {
  const result = await Notification.updateMany({recipient:req.user._id,readAt:null},{$set:{readAt:new Date()}});
  res.json({success:true,modified:result.modifiedCount});
}));
router.patch('/preferences', asyncHandler(async (req,res) => {
  const parsed = z.object({inApp:z.boolean().optional(),nearby:z.boolean().optional(),email:z.boolean().optional()}).safeParse(req.body);
  if (!parsed.success || !Object.keys(parsed.data || {}).length) return res.status(400).json({success:false,message:'Provide at least one notification preference.'});
  req.user.notificationPreferences ||= {};
  for (const [key,value] of Object.entries(parsed.data)) req.user.notificationPreferences[key] = value;
  await req.user.save();
  res.json({success:true,preferences:req.user.notificationPreferences});
}));
export default router;
