import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  password: { type: String, required: true, minlength: 10, select: false },
  role: { type: String, enum: ['citizen', 'moderator', 'admin', 'authority'], default: 'citizen', index: true },
  active: { type: Boolean, default: true, index: true },
  homeCity: { type: String, trim: true, maxlength: 80, default: 'Pune' },
  notificationPreferences: { inApp: { type: Boolean, default: true }, nearby: { type: Boolean, default: true }, email: { type: Boolean, default: false } },
  emailVerifiedAt: { type: Date, default: null }
}, { timestamps: true });

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});
userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};
userSchema.set('toJSON', { transform: (_doc, ret) => { delete ret.password; delete ret.__v; return ret; } });
export default mongoose.model('User', userSchema);
