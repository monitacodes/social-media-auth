import mongoose from 'mongoose'

// Kept in one place so the schema, controllers, and filters agree on the spelling.
export const POST_STATUSES = ['draft', 'published']

// A piece of writing by one user. New posts start as drafts and reach the feed
// only once they are published.
const postSchema = new mongoose.Schema(
  {
    content: {
      type: String,
      required: [true, 'Post content is required'],
      trim: true,
      minlength: [30, 'A post must be at least 30 characters long'],
      maxlength: [1000, 'A post must be at most 1000 characters long']
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A post needs an author'],
      // Posts are looked up by author often enough to be worth an index.
      index: true
    },
    status: {
      type: String,
      enum: {
        values: POST_STATUSES,
        message: 'Status must be either draft or published'
      },
      default: 'draft'
    },
    // Null until published, since a post can be written long before it goes live.
    publishedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
)

const Post = mongoose.model('Post', postSchema)

export default Post
