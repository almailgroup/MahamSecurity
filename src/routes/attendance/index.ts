import { Router } from "express";
import attendanceRoutes from "./attendanceRoutes";
import dailyAttendanceRoutes from "./dailyAttendanceRoutes";
import attendanceApprovalRoutes from "./attendanceApprovalRoutes";
const router = Router();

router.use("/", attendanceRoutes);
router.use("/approval", attendanceApprovalRoutes);
router.use("/daily-attendance", dailyAttendanceRoutes);

export default router;
