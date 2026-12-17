import '../src/config/env.js';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/db.js';
import User from '../src/models/User.js';

const [email, role] = process.argv.slice(2);
if (!email || !['moderator', 'admin', 'authority'].includes(role)) {
  console.error('Usage: npm run promote -- user@example.com moderator|admin');
  process.exit(1);
}
await connectDatabase();
const user = await User.findOneAndUpdate({ email: email.toLowerCase() }, { role }, { new: true });
if (!user) {
  console.error('No user found with that email. Register the account first.');
  await mongoose.disconnect();
  process.exit(1);
}
console.log(`Updated ${user.email} to role ${user.role}.`);
await mongoose.disconnect();
