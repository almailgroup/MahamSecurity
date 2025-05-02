import { Router } from "express"
import authRoutes from "./authRoutes"

const router = Router()

// Middleware for adding environment-based logic

// Apply the middleware globally
router.use('/auth', authRoutes)

export default router