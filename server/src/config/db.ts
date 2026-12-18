import path from 'path';
import fs from 'fs';
import mongoose from 'mongoose';

/**
 * Connects Mongoose.
 *  - MONGO_URI set  → connect to that server (local MongoDB, Atlas, …).
 *  - MONGO_URI empty and not production → start an embedded MongoDB
 *    (mongodb-memory-server) that stores its data on disk in server/.mongo-data,
 *    so the project runs out of the box without installing MongoDB.
 */
let embedded: { stop: () => Promise<boolean> } | null = null;

export const connectDB = async (): Promise<string> => {
  mongoose.set('strictQuery', true);
  let uri = process.env.MONGO_URI?.trim();

  if (!uri) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MONGO_URI is required in production.');
    }
    const dbPath = path.join(__dirname, '../../.mongo-data');
    fs.mkdirSync(dbPath, { recursive: true });
    // Loaded lazily: it is an optional dependency used only for local development.
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    console.log('🧪 MONGO_URI not set — starting embedded MongoDB (data in server/.mongo-data)…');
    const server = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: 'wiredTiger', port: Number(process.env.EMBEDDED_MONGO_PORT) || 27027 },
    });
    embedded = server;
    uri = server.getUri('callforcake');
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const safeUri = uri.replace(/\/\/[^@/]+@/, '//***@');
  console.log(`✅ MongoDB connected (${safeUri})`);
  return uri;
};

export const disconnectDB = async (): Promise<void> => {
  await mongoose.disconnect();
  if (embedded) await embedded.stop();
};
