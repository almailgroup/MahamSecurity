import { Router } from "express"

import adminRoutes from './admin'
import guardTypeRoutes from "./admin/guardTypeRoutes"

const router = Router()

router.use('/admin', adminRoutes)
router.use('/user', guardTypeRoutes)

export default router