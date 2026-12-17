import mongoose from 'mongoose';

export const INCIDENT_CATEGORIES = [
  'Natural Disaster', 'Fire & Emergency', 'Transport', 'Power & Utilities',
  'Water & Flooding', 'Public Safety', 'Infrastructure', 'Environment', 'Other'
];
export const INCIDENT_STATUSES = ['reported', 'under_review', 'verified', 'resolved', 'rejected'];

const incidentSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, minlength: 8, maxlength: 120 },
  description: { type: String, required: true, trim: true, minlength: 20, maxlength: 2000 },
  category: { type: String, required: true, enum: INCIDENT_CATEGORIES, index: true },
  severity: { type: String, enum: ['low', 'moderate', 'high', 'critical'], default: 'moderate', index: true },
  status: { type: String, enum: INCIDENT_STATUSES, default: 'reported', index: true },
  verification: { type: String, enum: ['community', 'corroborated', 'official'], default: 'community', index: true },
  location: {
    label: { type: String, required: true, trim: true, maxlength: 180 },
    city: { type: String, required: true, trim: true, maxlength: 80, index: true },
    coordinates: { type: [Number], validate: { validator: v => v.length === 2 && v.every(Number.isFinite), message: 'Coordinates must be [longitude, latitude]' } }
  },
  imageUrl: { type: String, default: '' },
  reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  moderationHistory: [{ actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, action: String, note: { type: String, maxlength: 500 }, createdAt: { type: Date, default: Date.now } }],
  corroborationCount: { type: Number, default: 0, min: 0 },
  moderatorNote: { type: String, maxlength: 500, default: '' },
  assignedDueAt: { type: Date, default: null, index: true },
  assignmentHistory: [{ actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, assignee: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, note: { type: String, maxlength: 500 }, createdAt: { type: Date, default: Date.now } }],
  aiAssessment: { suggestedCategory: String, suggestedSeverity: String, confidence: Number, method: String, assessedAt: Date, reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' } },
  resolvedAt: { type: Date, default: null }
}, { timestamps: true });

incidentSchema.index({ 'location.coordinates': '2dsphere' }, { sparse: true });
incidentSchema.index({ createdAt: -1, status: 1 });
incidentSchema.index({ title: 'text', description: 'text', 'location.label': 'text' });
incidentSchema.set('toJSON', { transform: (_doc, ret) => { delete ret.__v; return ret; } });
export default mongoose.model('Incident', incidentSchema);
