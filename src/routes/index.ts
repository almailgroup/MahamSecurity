import { Router } from "express";
import userRoutes from "./user";
import guardRoutes from "./guard/guardRoutes";

const router = Router();

router.use("/user", userRoutes);
router.use('/gaurd',guardRoutes)

export default router;
