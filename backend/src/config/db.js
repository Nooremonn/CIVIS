const mongoose = require('mongoose');

let memoryServer = null;

const connect = (uri) =>
  mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });

// Starts a throwaway MongoDB in this process so the demo runs with zero setup.
// Data lives only while the server is running. Set MONGO_URI to use a real database.
const startInMemory = async () => {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create();
  await connect(memoryServer.getUri());
  console.log('In-memory MongoDB started (demo mode - data resets when the server stops)');
};

const connectDB = async () => {
  const uri = process.env.MONGO_URI;

  if (uri) {
    try {
      await connect(uri);
      console.log('MongoDB connected');
      return;
    } catch (err) {
      console.error('MongoDB connection failed:', err.message);
      if (process.env.IN_MEMORY_DB === 'false') process.exit(1);
      console.warn('Falling back to an in-memory database (demo mode).');
    }
  } else {
    console.warn('MONGO_URI is not set - starting an in-memory database (demo mode).');
  }

  try {
    await startInMemory();
  } catch (err) {
    console.error('Could not start the in-memory database:', err.message);
    console.error('Set MONGO_URI in backend/.env to a real MongoDB (local install or Atlas) and restart.');
    process.exit(1);
  }
};

connectDB.stop = async () => {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
};

module.exports = connectDB;
