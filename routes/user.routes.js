import { Router } from 'express'
import { authenticate } from '../middleware/authenticate.js'
import {
  listUsers,
  listTopUsers,
  getUser,
  listUserPosts,
  getUserStats,
  createUser,
  loginUser,
  updateUser,
  updateUserEmail,
  deleteUser
} from '../controllers/user.controller.js'

const router = Router()

// Mounted at /users, so '/' below is GET /users. Routes with `authenticate`
// need a token; the rest are open.
router.get('/', listUsers)

// The two ways in, both public — you cannot show a token before you have one.
router.post('/', createUser)
router.post('/login', loginUser)

// Literal paths come before '/:id', or '/top' would be read as an id.
router.get('/top', listTopUsers)

router.get('/:id/posts', listUserPosts)
router.get('/:id/stats', getUserStats)
router.patch('/:id/email', authenticate, updateUserEmail)

router.get('/:id', getUser)
router.patch('/:id', authenticate, updateUser)
router.delete('/:id', authenticate, deleteUser)

export default router
