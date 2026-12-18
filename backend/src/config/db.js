import mongoose from 'mongoose';
import { env } from './env.js';

let connectionPromise;

export async function connectDatabase() {
  if (!env.MONGODB_URI) throw new Error('MONGODB_URI is not configured for this deployment.');
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  if (!connectionPromise || mongoose.connection.readyState === 0) {
    mongoose.set('strictQuery', true);
    connectionPromise = mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10,
      minPoolSize: 0
    }).catch(error => {
      connectionPromise = undefined;
      throw error;
    });
  }

  return connectionPromise;
}
