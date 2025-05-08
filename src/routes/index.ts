import { Router } from "express";
import userRoutes from "./user";
import guardRoutes from "./guard/guardRoutes";
import companyRouter from "./company/companyRouter";
import commonController from "../utils/helper/commonController";
import { use } from "../utils/common";

const router = Router();
router.post('/upload-file', use(commonController.uploadFile))
router.post('/upload-multi-file', use(commonController.uploadMultipleFile))

router.use("/user", userRoutes);
router.use('/gaurd', guardRoutes)
router.use('/company', companyRouter)

export default router;
