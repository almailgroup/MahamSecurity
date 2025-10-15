import { Router } from "express";
import attendanceRoutes from "./attendanceRoutes";
import dailyAttendanceRoutes from "./dailyAttendanceRoutes";
const router = Router();

router.use("/", attendanceRoutes);
router.use("/daily-attendance", dailyAttendanceRoutes);

export default router;
