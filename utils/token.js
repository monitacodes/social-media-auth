import jwt from 'jsonwebtoken'

import { apiError } from './api-error.js'

const TOKEN_LIFETIME = '1h'

// The only place JWT_SECRET is read.
function readSecret() {
  const { JWT_SECRET } = process.env

  if (!JWT_SECRET) {
    throw new Error('JWT_SECRET is not set. Copy .env.example to .env and fill it in.')
  }

  return JWT_SECRET
}

// Builds the token a user carries after signing in.
// A JWT is signed, not encrypted, so it holds only identifying fields.
export function signToken(user) {
  return jwt.sign(
    { _id: user._id, name: user.name, email: user.email },
    readSecret(),
    { expiresIn: TOKEN_LIFETIME }
  )
}

// Checks a token and returns its contents. A bad or expired token is a 401.
export function verifyToken(token) {
  // Read the secret outside the try, so a missing JWT_SECRET stays a 500.
  const secret = readSecret()

  try {
    return jwt.verify(token, secret)
  } catch {
    throw apiError(401, 'Your session is invalid or has expired. Please log in again.')
  }
}
