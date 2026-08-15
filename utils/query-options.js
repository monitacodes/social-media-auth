// Helpers shared by the list endpoints: paging, sorting, and text search.

const DEFAULT_LIMIT = 20
const MAX_LIMIT = 100

// Reads ?page= and ?limit=. Nonsense values are clamped, not rejected.
export function readPageOptions(query) {
  const requestedPage = Number.parseInt(query.page, 10)
  const requestedLimit = Number.parseInt(query.limit, 10)

  const page = Number.isNaN(requestedPage) ? 1 : Math.max(1, requestedPage)
  const limit = Number.isNaN(requestedLimit)
    ? DEFAULT_LIMIT
    : Math.min(MAX_LIMIT, Math.max(1, requestedLimit))

  return { page, limit, skip: (page - 1) * limit }
}

// Describes the page that was returned.
export function buildPageInfo({ page, limit, total }) {
  const totalPages = Math.max(1, Math.ceil(total / limit))

  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1
  }
}

// Turns ?sort= into a Mongoose sort object, limited to the values a controller allows.
export function readSortOption(query, allowedSorts, fallbackKey) {
  return allowedSorts[query.sort] ?? allowedSorts[fallbackKey]
}

// Escapes regex characters so a search for "a.b" looks for that literal text.
export function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Case-insensitive "contains" filter across one or more fields. Null when there
// is nothing to search for.
export function buildSearchFilter(searchTerm, fields) {
  if (!searchTerm || !searchTerm.trim()) {
    return null
  }

  const pattern = new RegExp(escapeRegex(searchTerm.trim()), 'i')

  return { $or: fields.map((field) => ({ [field]: pattern })) }
}
