import '../src/config/env.js';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/db.js';
import User from '../src/models/User.js';
import Incident from '../src/models/Incident.js';

await connectDatabase();
const email = 'demo@urbansignal.local';
let user = await User.findOne({ email });
if (!user) user = await User.create({ name: 'UrbanSignal Demo', email, password: 'DemoPass!2026', role: 'citizen', homeCity: 'Pune' });
await Incident.deleteMany({ reportedBy: user._id });
const samples = [
  ['Heavy waterlogging reported near FC Road', 'Residents have reported significant waterlogging after heavy rainfall. Please use alternate routes and follow official advisories.', 'Water & Flooding', 'high', 'reported', 'Deccan Gymkhana', 'Pune', [73.841,18.519]],
  ['Traffic disruption near University Circle', 'Slow-moving traffic and a temporary road obstruction have been reported by commuters.', 'Transport', 'moderate', 'under_review', 'University Circle', 'Pune', [73.827,18.552]],
  ['Power interruption in Aundh locality', 'Multiple residents report a local electricity interruption. Restoration timing has not been confirmed.', 'Power & Utilities', 'moderate', 'reported', 'Aundh', 'Pune', [73.807,18.56]],
  ['Tree branch blocking a service lane', 'A fallen branch is partially obstructing the service lane. Avoid the immediate area where possible.', 'Infrastructure', 'low', 'verified', 'Koregaon Park', 'Pune', [73.898,18.536]],
  ['Smoke visible near an industrial area', 'A community member has reported visible smoke. The cause and severity are not independently confirmed.', 'Fire & Emergency', 'high', 'reported', 'Hadapsar', 'Pune', [73.926,18.508]],
  ['Water supply disruption reported', 'Residents report reduced water supply. No official restoration update has been received yet.', 'Water & Flooding', 'low', 'resolved', 'Kothrud', 'Pune', [73.807,18.507]]
];
await Incident.insertMany(samples.map(([title, description, category, severity, status, label, city, coordinates]) => ({ title, description, category, severity, status, location: { label, city, coordinates }, reportedBy: user._id, verification: status === 'verified' ? 'corroborated' : 'community' })));
console.log('Seeded synthetic demo incidents. Demo account: demo@urbansignal.local / DemoPass!2026');
await mongoose.disconnect();
