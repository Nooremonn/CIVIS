const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

let memoryServer = null;

const connect = (uri) =>
  mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });

// A throwaway MongoDB that keeps its files on disk, so accounts and reports survive
// restarts while you demo. Set MONGO_URI to use a real database instead.
const startInMemory = async () => {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const dataDir = process.env.MONGO_DATA_DIR || path.join(__dirname, '..', '..', '.data', 'mongo');
  fs.mkdirSync(dataDir, { recursive: true });

  memoryServer = await MongoMemoryServer.create({
    instance: { dbPath: dataDir, storageEngine: 'wiredTiger' },
  });
  const mongoUri = memoryServer.getUri();
  await connect(mongoUri);
  console.log(`Local MongoDB started (data kept in ${dataDir})`);
  console.log(`MongoDB connection string (open in MongoDB Compass): ${mongoUri}`);
};

const connectDB = async () => {
  const uri = process.env.MONGO_URI;

  if (uri) {
    try {
      await connect(uri);
      console.log('MongoDB connected');
      console.log(`MongoDB connection string (open in MongoDB Compass): ${uri}`);
      return;
    } catch (err) {
      console.error('MongoDB connection failed:', err.message);
      if (process.env.IN_MEMORY_DB === 'false') process.exit(1);
      console.warn('Falling back to the local database.');
    }
  } else {
    console.warn('MONGO_URI is not set - using the local on-disk database.');
  }

  try {
    await startInMemory();
  } catch (err) {
    console.error('Could not start the local database:', err.message);
    console.error('Set MONGO_URI in backend/.env to a real MongoDB (local install or Atlas) and restart.');
    process.exit(1);
  }
};

connectDB.stop = async () => {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
};

module.exports = connectDB;
