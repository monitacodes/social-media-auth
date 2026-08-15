import { apiError } from './api-error.js'

// Loads one document by id, or throws a 404 like "User not found".
export async function findOrFail(Model, id, label) {
  const document = await Model.findById(id)

  if (!document) {
    throw apiError(404, `${label} not found`)
  }

  return document
}
