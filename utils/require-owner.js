import { apiError } from './api-error.js'

// Throws a 403 unless the record belongs to the signed-in user.
// Both ids are stringified: one is an ObjectId, the other a string from the token.
export function requireOwner(ownerId, user, message = 'That is not yours to change') {
  if (String(ownerId) !== String(user._id)) {
    throw apiError(403, message)
  }
}
