import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Incident from '../models/Incident.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { classifyIncident, similarityScore, semanticSimilarityBatch } from '../services/classifier.js';
import { notifyUser } from '../services/notifications.js';
import path from 'node:path';
import fs from 'node:fs/promises';
import rateLimit from 'express-rate-limit';
const analysisLimiter = rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:'draft-7',legacyHeaders:false,message:{success:false,message:'Analysis limit reached. Please try again later.'}});
const router = Router();
router.use(authenticate, authorize('admin','moderator','authority'));
router.get('/queue', asyncHandler(async (req,res) => {
  const filter = {status:{$in:['reported','under_review']}};
  const city = String(req.query.city || req.user.homeCity || '').slice(0,80);
  if (city) filter['location.city'] = new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}$`,'i');
  const items = await Incident.find(filter).sort({severity:-1,createdAt:1}).limit(100).populate('reportedBy','name email role').populate('assignedTo','name email role').populate('assignmentHistory.actor','name role').populate('assignmentHistory.assignee','name role').populate('moderationHistory.actor','name role').lean();
  const moderators = await User.find({role:{$in:['moderator','authority']},active:{$ne:false}}).select('name email role homeCity').lean();
  const assignments = await Incident.aggregate([{$match:{assignedTo:{$ne:null},status:{$nin:['resolved','rejected']}}},{$group:{_id:'$assignedTo',count:{$sum:1},overdue:{$sum:{$cond:[{$and:[{$ne:['$assignedDueAt',null]},{$lt:['$assignedDueAt',new Date()]}]},1,0]}}}}]);
  const load = new Map(assignments.map(x=>[String(x._id),x]));
  res.json({success:true,items,moderators:moderators.map(m=>({...m,activeAssignments:load.get(String(m._id))?.count||0,overdue:load.get(String(m._id))?.overdue||0}))});
}));
router.post('/:id/analyze', analysisLimiter, asyncHandler(async (req,res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({success:false,message:'Invalid incident ID.'});
  const item = await Incident.findById(req.params.id);
  if (!item) return res.status(404).json({success:false,message:'Incident not found.'});
  let imageDataUrl;
  if (item.imageUrl) { try { const safeName = path.basename(item.imageUrl); const file = await fs.readFile(path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads', safeName)); const ext = path.extname(safeName).toLowerCase(); const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg'; imageDataUrl = `data:${mime};base64,${file.toString('base64')}`; } catch { /* image is optional; text analysis continues */ } }
  const assessment = await classifyIncident({...item.toObject(), imageDataUrl});
  const since = new Date(Date.now()-72*60*60*1000);
  const candidates = await Incident.find({_id:{$ne:item._id},createdAt:{$gte:since},'location.city':new RegExp(`^${String(item.location.city).replace(/[.*+?^${}()|[\]\\]/g,'\\\\$&')}$`,'i')}).limit(100).lean();
  const semanticScores = await semanticSimilarityBatch(item,candidates);
  const duplicates = candidates.map((candidate,index)=>({incident:candidate,similarity:semanticScores?.[index] ?? similarityScore(item,candidate),similarityMethod:semanticScores?'embedding-cosine':'token-overlap'})).filter(x=>x.similarity>=25 || x.incident.category===item.category && x.incident.location.label.toLowerCase()===item.location.label.toLowerCase()).sort((a,b)=>b.similarity-a.similarity).slice(0,8);
  item.aiAssessment = {...assessment,assessedAt:new Date(),reviewedBy:req.user._id};
  await item.save();
  await AuditLog.create({actor:req.user._id,action:'incident.ai_assessed',targetType:'incident',targetId:item._id,targetLabel:item.title,details:{assessment,duplicateCandidates:duplicates.length},ipAddress:req.ip||''});
  res.json({success:true,assessment,duplicates});
}));
router.post('/:id/assign', asyncHandler(async (req,res) => {
  const parsed = z.object({assigneeId:z.string().min(1),note:z.string().max(500).optional().default(''),dueAt:z.string().datetime().optional()}).safeParse(req.body);
  if (!parsed.success || !mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(parsed.data?.assigneeId)) return res.status(400).json({success:false,message:'Provide a valid incident and assignee.'});
  const [incident,assignee] = await Promise.all([Incident.findById(req.params.id),User.findOne({_id:parsed.data.assigneeId,role:{$in:['moderator','authority']},active:{$ne:false}})]);
  if (!incident) return res.status(404).json({success:false,message:'Incident not found.'});
  if (!assignee) return res.status(400).json({success:false,message:'Assignee must be an active moderator or authority account.'});
  if (req.user.role !== 'admin' && req.user.role !== 'authority' && String(incident.assignedTo||'') !== String(req.user._id)) return res.status(403).json({success:false,message:'Only administrators, authorities or the current assignee can reassign this report.'});
  incident.assignedTo = assignee._id;
  incident.assignedDueAt = parsed.data.dueAt ? new Date(parsed.data.dueAt) : null;
  incident.assignmentHistory.push({actor:req.user._id,assignee:assignee._id,note:parsed.data.note});
  await incident.save();
  await AuditLog.create({actor:req.user._id,action:'incident.assigned',targetType:'incident',targetId:incident._id,targetLabel:incident.title,details:{assignee:assignee.email,note:parsed.data.note,dueAt:incident.assignedDueAt},ipAddress:req.ip||''});
  await notifyUser(req.app,assignee._id,{type:'incident_assigned',title:'Incident assigned to you',message:`${incident.title} requires review${incident.assignedDueAt?` by ${incident.assignedDueAt.toLocaleString()}`:''}.`,incident:incident._id,metadata:{city:incident.location.city,dueAt:incident.assignedDueAt}});
  req.app.get('io')?.to(`user:${String(assignee._id)}`).emit('assignment:updated',{incidentId:String(incident._id)});
  await incident.populate('assignedTo','name email role');
  res.json({success:true,item:incident});
}));
router.get('/workload', asyncHandler(async (_req,res) => {
  const users = await User.find({role:{$in:['moderator','authority']},active:{$ne:false}}).select('name email role homeCity').lean();
  const counts = await Incident.aggregate([{$match:{assignedTo:{$ne:null},status:{$nin:['resolved','rejected']}}},{$group:{_id:'$assignedTo',active:{$sum:1},oldest:{$min:'$createdAt'},overdue:{$sum:{$cond:[{$and:[{$ne:['$assignedDueAt',null]},{$lt:['$assignedDueAt',new Date()]}]},1,0]}}}}]);
  const map = new Map(counts.map(x=>[String(x._id),x]));
  res.json({success:true,items:users.map(u=>({ ...u, ...(map.get(String(u._id))||{active:0,oldest:null}) }))});
}));
router.get('/performance', asyncHandler(async (_req,res)=>{
 const rows=await Incident.aggregate([{$match:{assignedTo:{$ne:null}}},{$group:{_id:'$assignedTo',assigned:{$sum:1},resolved:{$sum:{$cond:[{$eq:['$status','resolved']},1,0]}},overdue:{$sum:{$cond:[{$and:[{$ne:['$assignedDueAt',null]},{$lt:['$assignedDueAt',new Date()]},{$not:[{$in:['$status',['resolved','rejected']]}]}]},1,0]}}}},{$sort:{assigned:-1}}]);
 const ids=rows.map(x=>x._id); const users=await User.find({_id:{$in:ids}}).select('name email role').lean(); const byId=new Map(users.map(u=>[String(u._id),u])); res.json({success:true,items:rows.map(x=>({...x,user:byId.get(String(x._id))||null}))});
}));
router.post('/:id/escalate', asyncHandler(async(req,res)=>{
 if(!['admin','authority'].includes(req.user.role))return res.status(403).json({success:false,message:'Only administrators or authorities can escalate incidents.'});
 const item=await Incident.findById(req.params.id);if(!item)return res.status(404).json({success:false,message:'Incident not found.'});
 item.severity='critical';item.moderationHistory.push({actor:req.user._id,action:'escalated:critical',note:String(req.body.note||'').slice(0,500)});await item.save();
 await AuditLog.create({actor:req.user._id,action:'incident.escalated',targetType:'incident',targetId:item._id,targetLabel:item.title,details:{note:String(req.body.note||'').slice(0,500)},ipAddress:req.ip||''});
 await notifyUser(req.app,item.reportedBy,{type:'incident_updated',title:'Your report was escalated',message:`${item.title} has been escalated for urgent review.`,incident:item._id});if(item.assignedTo)await notifyUser(req.app,item.assignedTo,{type:'incident_updated',title:'Assigned incident escalated',message:`${item.title} requires urgent review.`,incident:item._id});req.app.get('io')?.emit('incident:updated',item);res.json({success:true,item});
}));
export default router;
