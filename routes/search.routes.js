import { Router } from 'express'
import { search } from '../controllers/search.controller.js'

const router = Router()

// Mounted at /search, so '/' below is GET /search.
router.get('/', search)

export default router
