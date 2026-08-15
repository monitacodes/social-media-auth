import { apiError } from '../utils/api-error.js'
import { verifyToken } from '../utils/token.js'

// Works out who is asking, and nothing more. Whether they may touch a given
// record is a separate check — see utils/require-owner.js.
export function authenticate(req, res, next) {
  const header = req.headers.authorization ?? ''
  const [scheme, token] = header.split(' ')

  if (scheme !== 'Bearer' || !token) {
    throw apiError(401, 'Sign in first: send an Authorization: Bearer <token> header')
  }

  // Safe to trust downstream: it came from a signature only this server can make.
  req.user = verifyToken(token)

  next()
}
