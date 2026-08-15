import User from '../models/user.model.js'
import Post from '../models/post.model.js'
import { apiError } from '../utils/api-error.js'
import { buildSearchFilter } from '../utils/query-options.js'

const DEFAULT_LIMIT = 5
const MAX_LIMIT = 25

const AUTHOR_FIELDS = 'name email'

// GET /search?q= — people and posts in one call.
// A preview rather than a paged list: a few of each plus the totals, so it
// takes ?limit= but no ?page=.
export const search = async (req, res) => {
  const searchTerm = req.query.q?.trim()

  if (!searchTerm) {
    throw apiError(400, 'A search term is required — try /search?q=ada')
  }

  const requestedLimit = Number.parseInt(req.query.limit, 10)
  const limit = Number.isNaN(requestedLimit)
    ? DEFAULT_LIMIT
    : Math.min(MAX_LIMIT, Math.max(1, requestedLimit))

  const userFilter = buildSearchFilter(searchTerm, ['name', 'email'])

  // Only published posts are searchable — a draft is private to its author.
  const postFilter = {
    status: 'published',
    ...buildSearchFilter(searchTerm, ['content'])
  }

  const [users, totalUsers, posts, totalPosts] = await Promise.all([
    User.find(userFilter).sort({ name: 1 }).limit(limit),
    User.countDocuments(userFilter),
    Post.find(postFilter).populate('author', AUTHOR_FIELDS).sort({ publishedAt: -1 }).limit(limit),
    Post.countDocuments(postFilter)
  ])

  res.json({
    data: {
      query: searchTerm,
      users,
      posts
    },
    counts: {
      users: totalUsers,
      posts: totalPosts,
      // Lets a client tell "all of them" apart from "the first few".
      returned: { users: users.length, posts: posts.length },
      limit
    }
  })
}
