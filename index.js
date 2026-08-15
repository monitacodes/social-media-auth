// Imported first so process.env is populated before anything else reads it.
import 'dotenv/config'

import express from 'express'

import { connectToDatabase } from './config/database.js'
import { errorHandler, notFoundHandler } from './middleware/error-handler.js'
import userRoutes from './routes/user.routes.js'
import postRoutes from './routes/post.routes.js'
import searchRoutes from './routes/search.routes.js'
import statsRoutes from './routes/stats.routes.js'

const { PORT = 3000, MONGODB_URL } = process.env

export function createApp() {
  const app = express()

  // Body parsers, registered before the routers that read req.body.
  app.use(express.json())
  app.use(express.urlencoded({ extended: true }))

  app.get('/', (request, response) => {
    response.json({
      app: 'Social Media App',
      version: 1,
      now: new Date().toISOString()
    })
  })

  app.use('/users', userRoutes)
  app.use('/posts', postRoutes)

  // These two read across both collections, so they belong to neither.
  app.use('/search', searchRoutes)
  app.use('/stats', statsRoutes)

  // Last, and in this order: nothing matched, then the error handler that every
  // route above funnels into.
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}

// Only listen when this file is run directly, so createApp() stays importable.
if (import.meta.url === `file://${process.argv[1]}`) {
  await connectToDatabase(MONGODB_URL)

  createApp().listen(PORT, () => {
    console.log(`Social Media App is running on http://localhost:${PORT}`)
  })
}
