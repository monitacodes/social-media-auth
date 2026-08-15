import { Router } from 'express'
import { authenticate } from '../middleware/authenticate.js'
import {
  listPosts,
  getFeed,
  getRandomPost,
  getPost,
  listRelatedPosts,
  createPost,
  updatePost,
  publishPost,
  unpublishPost,
  deletePost
} from '../controllers/post.controller.js'

const router = Router()

// Reading is open; writing needs a token, and the author comes from that token.
router.get('/', listPosts)
router.post('/', authenticate, createPost)

// '/feed' and '/random' must come before '/:id', or they would be read as ids.
router.get('/feed', getFeed)
router.get('/random', getRandomPost)

router.get('/:id/related', listRelatedPosts)
router.post('/:id/publish', authenticate, publishPost)
router.post('/:id/unpublish', authenticate, unpublishPost)

router.get('/:id', getPost)
router.patch('/:id', authenticate, updatePost)
router.delete('/:id', authenticate, deletePost)

export default router
