import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  action: { type: String, required: true, trim: true, maxlength: 80, index: true },
  targetType: { type: String, enum: ['user', 'incident', 'system'], required: true, index: true },
  targetId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  targetLabel: { type: String, maxlength: 180, default: '' },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  ipAddress: { type: String, maxlength: 80, default: '' }
}, { timestamps: true });

auditLogSchema.index({ createdAt: -1 });
export default mongoose.model('AuditLog', auditLogSchema);
