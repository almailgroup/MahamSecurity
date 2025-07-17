import { Router } from "express";
import payrollRoutes from "./payrollRoutes";
import payrollSettingRoutes from "./payrollSettingRoutes";
import newPayrollRoutes from "./newPayrollRoutes";
const router = Router();

router.use("/", newPayrollRoutes);
router.use("/payroll-setting", payrollSettingRoutes);

export default router;
