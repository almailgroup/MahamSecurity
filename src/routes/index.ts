import { Router } from "express";
import userRoutes from "./user";
import guardRoutes from "./guard/guardRoutes";
import companyRouter from "./company/companyRouter";
import { use } from "../utils/common";
import uploadHelper from "../utils/helper/uploadHelper";
import emailSmtpRouter from "./company/emailSmtpRouter";
import instructionRouter from "./instruction/instructionRouter";
import siteRouter from "./site/siteRouter";

const router = Router();
router.post('/upload-file', use(uploadHelper.uploadFiles))
router.delete('/remove-file', use(uploadHelper.removeFile))

router.use("/user", userRoutes);
router.use('/gaurd', guardRoutes)
router.use('/company', companyRouter)
router.use('/email-smtp', emailSmtpRouter)
router.use('/instruction',instructionRouter)
router.use('/site', siteRouter)

export default router;
