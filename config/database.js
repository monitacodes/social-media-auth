import mongoose from 'mongoose'

// Opens the connection before the server starts accepting requests, so a bad
// URL stops startup instead of failing one request at a time.
export async function connectToDatabase(connectionUrl) {
  if (!connectionUrl) {
    throw new Error('MONGODB_URL is not set. Copy .env.example to .env and fill it in.')
  }

  await mongoose.connect(connectionUrl)

  console.log('Database connection established ✅')
}

// Closes it again, so the seed script can exit instead of hanging.
export async function disconnectFromDatabase() {
  await mongoose.disconnect()
}
