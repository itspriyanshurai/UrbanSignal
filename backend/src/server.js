import http from 'node:http';
import { Server } from 'socket.io';
import app from './app.js';
import { connectDatabase } from './config/db.js';
import jwt from 'jsonwebtoken';
import { env } from './config/env.js';
import User from './models/User.js';

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: env.CLIENT_ORIGIN.split(',').map(v => v.trim()), methods: ['GET', 'POST'] } });
app.set('io', io);
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next();
    const payload = jwt.verify(token, env.JWT_SECRET);
    const user = await User.findById(payload.sub).select('_id active');
    if (!user || user.active === false) return next(new Error('Account unavailable'));
    socket.data.userId = String(user._id);
    next();
  } catch { next(new Error('Invalid socket session')); }
});
io.on('connection', socket => {
  if (socket.data.userId) socket.join(`user:${socket.data.userId}`);
  socket.on('city:join', city => {
    if (typeof city === 'string' && city.length <= 80) socket.join(`city:${city.toLowerCase()}`);
  });
});

try {
  await connectDatabase();
  server.listen(env.PORT, () => console.log(`UrbanSignal API listening on http://localhost:${env.PORT}`));
} catch (error) {
  console.error('Unable to start UrbanSignal API:', error.message);
  process.exit(1);
}

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => {
  server.close();
  const mongoose = await import('mongoose');
  await mongoose.default.disconnect();
  process.exit(0);
});
