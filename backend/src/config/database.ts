import mongoose from "mongoose";

let connectionPromise: Promise<typeof mongoose> | null = null;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) return mongoose;
  if (mongoose.connection.readyState === 0) connectionPromise = null;
  if (mongoose.connection.readyState === 2 && connectionPromise) return connectionPromise;
  if (!connectionPromise) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not configured");
    connectionPromise = mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 }).catch((error) => {
      connectionPromise = null;
      throw error;
    });
  }
  return connectionPromise;
}
