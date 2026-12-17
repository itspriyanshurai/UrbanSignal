import Notification from '../models/Notification.js';

export async function notifyUser(app, recipient, payload) {
  const User = (await import('../models/User.js')).default;
  const user = await User.findById(recipient).select('email notificationPreferences').lean();
  if (!user) return null;
  let notification = null;
  if (user.notificationPreferences?.inApp !== false) {
    notification = await Notification.create({ recipient, ...payload });
    app.get('io')?.to(`user:${String(recipient)}`).emit('notification:new', notification);
  }
  if (user.notificationPreferences?.email && process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
    try {
      await fetch('https://api.resend.com/emails', { method:'POST', headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json'}, body:JSON.stringify({from:process.env.EMAIL_FROM,to:[user.email],subject:payload.title,text:payload.message}) });
    } catch (error) { console.error('Email notification delivery failed:', error.message); }
  }
  return notification;
}

export async function notifyModerators(app, city, payload) {
  const User = (await import('../models/User.js')).default;
  const moderators = await User.find({ role: { $in: ['moderator', 'admin', 'authority'] }, active: { $ne: false }, ...(city ? { homeCity: new RegExp(`^${String(city).replace(/[.*+?^${}()|[\]\\]/g, '\\\\$&')}$`, 'i') } : {}) }).select('_id').lean();
  await Promise.all(moderators.map(u => notifyUser(app, u._id, payload)));
}

export async function notifyNearbyCitizens(app, city, reporterId, payload) {
  const User = (await import('../models/User.js')).default;
  const users = await User.find({ _id: { $ne: reporterId }, role: 'citizen', active: { $ne: false }, homeCity: new RegExp(`^${String(city).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), 'notificationPreferences.nearby': { $ne: false } }).select('_id').lean();
  await Promise.all(users.map(user => notifyUser(app, user._id, payload)));
}
