import { Router } from "express";
import authRoutes from "./authRoutes";
import profileRoutes from "./profileRoutes";

const router = Router();

router.use("/", profileRoutes);
router.use("/auth", authRoutes);

export default router;
