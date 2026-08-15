import Post, { POST_STATUSES } from '../models/post.model.js'
import User from '../models/user.model.js'
import { apiError } from '../utils/api-error.js'
import { findOrFail } from '../utils/find-or-fail.js'
import { requireOwner } from '../utils/require-owner.js'
import {
  readPageOptions,
  buildPageInfo,
  readSortOption,
  buildSearchFilter
} from '../utils/query-options.js'

const POST_SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  recentlyPublished: { publishedAt: -1 }
}

// Which author fields are safe to embed. Without this, populate would attach
// the whole user document.
const AUTHOR_FIELDS = 'name email'

// GET /posts — every post. ?userId=, ?status=, and ?q= are optional and combine.
export const listPosts = async (req, res) => {
  const { page, limit, skip } = readPageOptions(req.query)
  const sort = readSortOption(req.query, POST_SORTS, 'newest')

  const filter = {}

  if (req.query.userId) {
    filter.author = req.query.userId
  }

  if (req.query.status) {
    if (!POST_STATUSES.includes(req.query.status)) {
      throw apiError(400, `Status must be one of: ${POST_STATUSES.join(', ')}`)
    }
    filter.status = req.query.status
  }

  const searchFilter = buildSearchFilter(req.query.q, ['content'])
  if (searchFilter) {
    Object.assign(filter, searchFilter)
  }

  const [posts, total] = await Promise.all([
    Post.find(filter).populate('author', AUTHOR_FIELDS).sort(sort).skip(skip).limit(limit),
    Post.countDocuments(filter)
  ])

  res.json({
    data: posts,
    pageInfo: buildPageInfo({ page, limit, total })
  })
}

// GET /posts/feed — published posts only, newest first.
export const getFeed = async (req, res) => {
  const { page, limit, skip } = readPageOptions(req.query)

  const filter = { status: 'published' }

  const [posts, total] = await Promise.all([
    Post.find(filter)
      .populate('author', AUTHOR_FIELDS)
      .sort({ publishedAt: -1 })
      .skip(skip)
      .limit(limit),
    Post.countDocuments(filter)
  ])

  res.json({
    data: posts,
    pageInfo: buildPageInfo({ page, limit, total })
  })
}

// GET /posts/random — one published post. $sample lets the database pick the row.
export const getRandomPost = async (req, res) => {
  const [post] = await Post.aggregate([
    { $match: { status: 'published' } },
    { $sample: { size: 1 } }
  ])

  if (!post) {
    throw apiError(404, 'There are no published posts yet')
  }

  // An aggregation returns plain objects, so populate() is not on the result.
  await Post.populate(post, { path: 'author', select: AUTHOR_FIELDS })

  res.json({ data: post })
}

// GET /posts/:id — one post with its author expanded.
export const getPost = async (req, res) => {
  const post = await Post.findById(req.params.id).populate('author', AUTHOR_FIELDS)

  if (!post) {
    throw apiError(404, 'Post not found')
  }

  res.json({ data: post })
}

// GET /posts/:id/related — more from the same author, published, excluding this one.
export const listRelatedPosts = async (req, res) => {
  const post = await findOrFail(Post, req.params.id, 'Post')
  const { page, limit, skip } = readPageOptions(req.query)

  const filter = {
    author: post.author,
    status: 'published',
    _id: { $ne: post._id }
  }

  const [posts, total] = await Promise.all([
    Post.find(filter)
      .populate('author', AUTHOR_FIELDS)
      .sort({ publishedAt: -1 })
      .skip(skip)
      .limit(limit),
    Post.countDocuments(filter)
  ])

  res.json({
    data: posts,
    pageInfo: buildPageInfo({ page, limit, total })
  })
}

// POST /posts — write a post.
// The author is whoever the token says is asking; the body cannot choose one.
// The user is still loaded because a token outlives the account it was made for.
export const createPost = async (req, res) => {
  const { content, status } = req.body

  const existingAuthor = await findOrFail(User, req.user._id, 'User')

  const post = await Post.create({
    content,
    author: existingAuthor._id,
    status: status ?? 'draft',
    publishedAt: status === 'published' ? new Date() : null
  })

  res.status(201).json({
    message: `Post created by ${existingAuthor.name}`,
    data: post
  })
}

// PATCH /posts/:id — edit the text. The author cannot be reassigned.
// The post is read before it is written, since ownership has to be checked.
export const updatePost = async (req, res) => {
  const { content } = req.body

  const post = await findOrFail(Post, req.params.id, 'Post')

  requireOwner(post.author, req.user, 'You can only edit your own posts')

  post.content = content
  await post.save()
  await post.populate('author', AUTHOR_FIELDS)

  res.json({
    message: 'Post updated',
    data: post
  })
}

// POST /posts/:id/publish — make a draft visible in the feed.
// Publishing something already published is a 409, not a silent no-op.
export const publishPost = async (req, res) => {
  const post = await findOrFail(Post, req.params.id, 'Post')

  requireOwner(post.author, req.user, 'You can only publish your own posts')

  if (post.status === 'published') {
    throw apiError(409, 'That post is already published')
  }

  post.status = 'published'
  post.publishedAt = new Date()
  await post.save()

  res.json({
    message: 'Post published',
    data: post
  })
}

// POST /posts/:id/unpublish — pull a post back to draft.
export const unpublishPost = async (req, res) => {
  const post = await findOrFail(Post, req.params.id, 'Post')

  requireOwner(post.author, req.user, 'You can only unpublish your own posts')

  if (post.status === 'draft') {
    throw apiError(409, 'That post is already a draft')
  }

  post.status = 'draft'
  post.publishedAt = null
  await post.save()

  res.json({
    message: 'Post unpublished',
    data: post
  })
}

// DELETE /posts/:id — remove a post.
export const deletePost = async (req, res) => {
  const post = await findOrFail(Post, req.params.id, 'Post')

  requireOwner(post.author, req.user, 'You can only delete your own posts')

  await post.deleteOne()

  res.json({
    message: 'Post deleted',
    data: { deletedPostId: post._id }
  })
}
