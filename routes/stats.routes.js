import { Router } from 'express'
import { getPlatformStats } from '../controllers/stats.controller.js'

const router = Router()

// Mounted at /stats, so '/' below is GET /stats.
router.get('/', getPlatformStats)

export default router
