import { Router } from 'express';
import Incident from '../models/Incident.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
const router = Router();
router.use(authenticate, authorize('admin','moderator','authority'));
router.get('/city', asyncHandler(async (req,res) => {
  const city = String(req.query.city || 'Pune').slice(0,80);
  const since = new Date(Date.now()-30*24*60*60*1000);
  const [categories,statuses,daily,points] = await Promise.all([
    Incident.aggregate([{$match:{'location.city':new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g,'\\\\$&')}$`,'i')}},{$group:{_id:'$category',count:{$sum:1}}},{$sort:{count:-1}}]),
    Incident.aggregate([{$match:{'location.city':new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g,'\\\\$&')}$`,'i')}},{$group:{_id:'$status',count:{$sum:1}}}]),
    Incident.aggregate([{$match:{'location.city':new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g,'\\\\$&')}$`,'i'),createdAt:{$gte:since}}},{$group:{_id:{$dateToString:{format:'%Y-%m-%d',date:'$createdAt'}},count:{$sum:1}}},{$sort:{_id:1}}]),
    Incident.find({'location.city':new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g,'\\\\$&')}$`,'i'),'location.coordinates.0':{$exists:true}}).select('title category severity status location createdAt').limit(1000).lean()
  ]);
  const hotspotMap = new Map();
  for (const point of points) { const [lon,lat] = point.location.coordinates || []; if (!Number.isFinite(lon)||!Number.isFinite(lat)) continue; const key = `${lat.toFixed(2)},${lon.toFixed(2)}`; const current = hotspotMap.get(key) || {key,latitude:Number(lat.toFixed(2)),longitude:Number(lon.toFixed(2)),count:0,riskScore:0,categories:{}}; current.count += 1; current.riskScore += ({critical:4,high:3,moderate:2,low:1}[point.severity]||1); current.categories[point.category]=(current.categories[point.category]||0)+1; hotspotMap.set(key,current); }
  const hotspots = [...hotspotMap.values()].sort((a,b)=>b.riskScore-a.riskScore).slice(0,12);
  const recent = daily.slice(-7).reduce((n,x)=>n+x.count,0); const prior = daily.slice(-14,-7).reduce((n,x)=>n+x.count,0);
  const trend = prior===0 ? (recent===0?'stable':'insufficient_baseline') : recent>prior?'increasing':recent<prior?'decreasing':'stable';
  const dailyValues=daily.slice(-14).map(x=>x.count); const baseline=dailyValues.length?dailyValues.reduce((a,b)=>a+b,0)/dailyValues.length:0; const slope=dailyValues.length>1?(dailyValues[dailyValues.length-1]-dailyValues[0])/(dailyValues.length-1):0; const projectedDaily=Math.max(0,Number((baseline+slope*7).toFixed(1)));
  const forecast={next7DayDailyBaseline:projectedDaily,projectedReportsNext7Days:Math.max(0,Math.round(projectedDaily*7)),uncertainty:dailyValues.length<7?'very high':dailyValues.length<14?'high':'high',method:'simple-linear-baseline',disclaimer:'Exploratory statistical projection from recent report counts only. Not a validated forecast, causal model, or prediction of emergencies.'};
  res.json({success:true,city,categories,statuses,daily,points,hotspots,trend:{label:trend,recent7Days:recent,previous7Days:prior,disclaimer:'Descriptive trend only; not a validated forecast.'},forecast});
}));
export default router;
