// The single place where an error becomes an HTTP response.

// Runs when no route matched, so the answer is JSON rather than Express's HTML page.
export function notFoundHandler(req, res) {
  res.status(404).json({
    message: `No route matches ${req.method} ${req.originalUrl}`
  })
}

// Must be registered last and must take four arguments — that is how Express
// recognises an error handler.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  // A schema rule was broken. Report every offending field at once.
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      message: 'Invalid input',
      errors: Object.values(error.errors).map((fieldError) => fieldError.message)
    })
  }

  // A unique index rejected the write. Comes from MongoDB, not from Mongoose.
  if (error.code === 11000) {
    const fields = Object.keys(error.keyPattern ?? {})

    return res.status(400).json({
      message: 'Invalid input',
      errors: [`A record with that ${fields.join(' and ')} already exists`]
    })
  }

  // Usually an id that is not a valid ObjectId — the caller's mistake, so a 400.
  if (error.name === 'CastError') {
    return res.status(400).json({
      message: `'${error.value}' is not a valid ${error.path === '_id' ? 'id' : error.path}`
    })
  }

  // Raised on purpose by apiError(): 401, 403, 404, 409.
  if (error.status) {
    return res.status(error.status).json({ message: error.message })
  }

  // Anything else is a real fault: log it, but tell the client nothing.
  console.error(error)

  res.status(500).json({ message: 'Something went wrong' })
}
