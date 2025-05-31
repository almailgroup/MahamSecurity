import { Router } from "express";
import payrollRoutes from "./payrollRoutes";
import payrollSettingRoutes from "./payrollSettingRoutes";
const router = Router();

router.use("/", payrollRoutes);
router.use("/payroll-setting", payrollSettingRoutes);

export default router;
