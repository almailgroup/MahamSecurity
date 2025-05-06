import { Router } from "express"
import guardTypeRoutes from "./guardTypeRoutes"

const router = Router()

router.use('/gaurd', guardTypeRoutes)

export default router