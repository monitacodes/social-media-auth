import 'dotenv/config'

import { connectToDatabase, disconnectFromDatabase } from '../config/database.js'
import User from '../models/user.model.js'
import Post from '../models/post.model.js'

// Both sample users share this, so you can log in straight away.
const SEED_PASSWORD = 'password123'

// Fills the database with a few records. Safe to re-run: it clears both
// collections first.
export async function seedDatabase() {
  await Promise.all([User.deleteMany({}), Post.deleteMany({})])

  const [ada, alan] = await User.create([
    {
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      bio: 'Writes about machines.',
      password: SEED_PASSWORD
    },
    {
      name: 'Alan Turing',
      email: 'alan@example.com',
      bio: 'Asks whether machines can think.',
      password: SEED_PASSWORD
    }
  ])

  const publishedPost = await Post.create({
    content: 'Spent the morning tracing a request through every layer of this API.',
    author: ada._id,
    status: 'published',
    publishedAt: new Date()
  })

  const draftPost = await Post.create({
    content: 'A half-finished thought about pagination that is not ready to share yet.',
    author: alan._id,
    status: 'draft'
  })

  return {
    users: 2,
    posts: 2,
    publishedPostId: publishedPost._id.toString(),
    draftPostId: draftPost._id.toString(),
    adaId: ada._id.toString(),
    signIn: { email: ada.email, password: SEED_PASSWORD }
  }
}

// Run on its own with `npm run seed`.
if (import.meta.url === `file://${process.argv[1]}`) {
  await connectToDatabase(process.env.MONGODB_URL)
  const summary = await seedDatabase()
  console.log('Seeded:', summary)
  await disconnectFromDatabase()
}
