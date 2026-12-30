import mongoose from 'mongoose'

export async function connectToDatabase() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/ai-chat-app'
  mongoose.set('strictQuery', true)
  await mongoose.connect(mongoUri, {
    // builds missing indexes at boot (set MONGO_AUTO_INDEX=false to turn off once indexes exist)
    autoIndex: process.env.MONGO_AUTO_INDEX !== 'false',
    // connections per server instance (driver default is 100; 3 instances x 100 can exhaust a small Atlas tier)
    maxPoolSize: Number(process.env.MONGO_MAX_POOL || 50),
    // fail fast when the database is unreachable instead of hanging for 30s
    serverSelectionTimeoutMS: 10000
  })
  console.log('Connected to MongoDB')
}


