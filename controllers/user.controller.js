import User from '../models/user.model.js'
import Post from '../models/post.model.js'
import { apiError } from '../utils/api-error.js'
import { findOrFail } from '../utils/find-or-fail.js'
import { requireOwner } from '../utils/require-owner.js'
import { signToken } from '../utils/token.js'
import {
  readPageOptions,
  buildPageInfo,
  readSortOption,
  buildSearchFilter
} from '../utils/query-options.js'

// The orders a caller may ask for. Listing them stops anyone sorting by any field.
const USER_SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  name: { name: 1 }
}

// GET /users — everyone, newest first, with optional ?q= search and paging.
export const listUsers = async (req, res) => {
  const { page, limit, skip } = readPageOptions(req.query)
  const sort = readSortOption(req.query, USER_SORTS, 'newest')
  const filter = buildSearchFilter(req.query.q, ['name', 'email']) ?? {}

  const [users, total] = await Promise.all([
    User.find(filter).sort(sort).skip(skip).limit(limit),
    User.countDocuments(filter)
  ])

  res.json({
    data: users,
    pageInfo: buildPageInfo({ page, limit, total })
  })
}

// GET /users/top — authors ranked by published posts.
//
// The ranking lives in the posts collection, so this needs an aggregation:
//   $match/$group  count published posts per author
//   $sort/$skip/$limit  rank and page before the join, so it runs for few rows
//   $lookup/$unwind/$project  attach each author and pick the fields to return
export const listTopUsers = async (req, res) => {
  const { page, limit, skip } = readPageOptions(req.query)

  const ranking = Post.aggregate([
    { $match: { status: 'published' } },
    {
      $group: {
        _id: '$author',
        publishedPosts: { $sum: 1 },
        lastPublishedAt: { $max: '$publishedAt' }
      }
    },
    { $sort: { publishedPosts: -1, lastPublishedAt: -1, _id: 1 } },
    { $skip: skip },
    { $limit: limit },
    {
      $lookup: {
        from: User.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'author'
      }
    },
    { $unwind: '$author' },
    {
      $project: {
        _id: 0,
        userId: '$_id',
        name: '$author.name',
        email: '$author.email',
        publishedPosts: 1,
        lastPublishedAt: 1
      }
    }
  ])

  // How many authors are in the ranking altogether, for pageInfo.
  const counting = Post.aggregate([
    { $match: { status: 'published' } },
    { $group: { _id: '$author' } },
    { $count: 'total' }
  ])

  const [authors, totals] = await Promise.all([ranking, counting])

  res.json({
    data: authors,
    // $count emits no row at all when nothing matched.
    pageInfo: buildPageInfo({ page, limit, total: totals[0]?.total ?? 0 })
  })
}

// GET /users/:id — one user, or a 404.
export const getUser = async (req, res) => {
  const user = await findOrFail(User, req.params.id, 'User')

  res.json({ data: user })
}

// GET /users/:id/posts — everything this person has written, for a profile page.
// Drafts appear only when asked for with ?status=draft.
export const listUserPosts = async (req, res) => {
  const user = await findOrFail(User, req.params.id, 'User')
  const { page, limit, skip } = readPageOptions(req.query)

  const filter = { author: user._id }
  if (req.query.status) {
    filter.status = req.query.status
  }

  const [posts, total] = await Promise.all([
    Post.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Post.countDocuments(filter)
  ])

  res.json({
    data: { author: { id: user._id, name: user.name }, posts },
    pageInfo: buildPageInfo({ page, limit, total })
  })
}

// GET /users/:id/stats — counts the database works out itself.
export const getUserStats = async (req, res) => {
  const user = await findOrFail(User, req.params.id, 'User')

  const [publishedPosts, draftPosts] = await Promise.all([
    Post.countDocuments({ author: user._id, status: 'published' }),
    Post.countDocuments({ author: user._id, status: 'draft' })
  ])

  res.json({
    data: {
      userId: user._id,
      name: user.name,
      memberSince: user.createdAt,
      publishedPosts,
      draftPosts,
      totalPosts: publishedPosts + draftPosts
    }
  })
}

// POST /users — register.
// Returns a token too, so registering also signs you in. The model hashes the
// password and keeps it out of the response.
export const createUser = async (req, res) => {
  const { name, email, bio, password } = req.body

  const user = await User.create({ name, email, bio, password })

  res.status(201).json({
    message: 'New user created',
    token: signToken(user),
    data: user
  })
}

// POST /users/login — email and password in, token out.
// Every failure gives the same message, so nobody can discover which addresses
// are registered.
export const loginUser = async (req, res) => {
  const { email, password } = req.body

  if (!email || !password) {
    throw apiError(400, 'An email address and a password are required')
  }

  // password is select: false in the schema, so it has to be asked for.
  const user = await User.findOne({ email }).select('+password')

  if (!user || !(await user.hasPassword(password))) {
    throw apiError(401, 'Invalid email or password')
  }

  res.json({
    message: `Signed in as ${user.name}`,
    token: signToken(user),
    data: user
  })
}

// PATCH /users/:id — change a name or bio. Email has its own endpoint below.
export const updateUser = async (req, res) => {
  // Checked before the query: the id in the URL is all it needs.
  requireOwner(req.params.id, req.user, 'You can only edit your own profile')

  const { name, bio } = req.body

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { name, bio },
    // Return the updated document, and re-apply the schema rules an update skips.
    { returnDocument: 'after', runValidators: true }
  )

  if (!user) {
    throw apiError(404, 'User not found')
  }

  res.json({
    message: 'User updated',
    data: user
  })
}

// PATCH /users/:id/email — separate from the general update, so "somebody
// already has this address" is its own clear outcome.
export const updateUserEmail = async (req, res) => {
  requireOwner(req.params.id, req.user, 'You can only change your own email address')

  const { email } = req.body

  if (!email) {
    throw apiError(400, 'An email address is required')
  }

  const user = await findOrFail(User, req.params.id, 'User')

  user.email = email
  // save() runs the validators; a duplicate still fails at the unique index.
  await user.save()

  res.json({
    message: 'Email updated',
    data: user
  })
}

// DELETE /users/:id — remove a person and everything they wrote, so no post is
// left pointing at an author that no longer exists.
export const deleteUser = async (req, res) => {
  requireOwner(req.params.id, req.user, 'You can only delete your own account')

  const user = await findOrFail(User, req.params.id, 'User')

  const removedPosts = await Post.deleteMany({ author: user._id })
  await user.deleteOne()

  res.json({
    message: 'User deleted',
    data: {
      deletedPosts: removedPosts.deletedCount
    }
  })
}
