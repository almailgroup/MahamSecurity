import { Router } from "express";
import userRoutes from "./user";
import attendanceRoutes from "./attendance";
import guardRoutes from "./guard/guardRoutes";
import companyRouter from "./company/companyRouter";
import { use } from "../utils/common";
import uploadHelper from "../utils/helper/uploadHelper";
import emailSmtpRouter from "./company/emailSmtpRouter";
import instructionRouter from "./instruction/instructionRouter";
import siteRouter from "./site/siteRouter";
import visitorRoutes from "./visitor/visitorRoutes";
import packageRouter from "./package/packageRouter";
import shiftingRouter from "./shifting/shiftingRoutes";
import schedulingRouter from "./scheduling/schedulingRoutes";
import countryRouter from "./common/countryRouter";
import leavePolicyRouter from "./leavePolicy/leavePolicyRouter";
import leaveSettingRouter from "./leaveSetting/leaveSettingRouter";
import leaveRoutes from "./attendance/leaveRoutes";
import holidaySettingRouter from "./holiday/holidaySettingRouter";
import availabilitySettingRouter from "./availability/availabilitySettingRouter";
import sosRoutes from "./sos/sosRoutes";
import payrollRouter from "./payroll";
import noteRoutes from "./note/noteRoutes";
import taxSettingRouter from "./tax/taxSettingRouter";
import taskRouter from "./task/taskRouter";
import supportTicketRoutes from "./supportTicket/supportTicketRoutes";
import permissionRoutes from "./permission/permissionRoutes";
import roleRoutes from "./role/roleRoutes";
import dashboardRouter from "./dashboard/dashboardRouter";
import notificationRoutes from "./notification/notificationRoutes";
import complainRoutes from "./complain/complainRoutes";
import cmsRouter from "./cms/cmsRouter";
import settingRouter from "./setting/settingRouter";
import JwtAuth from "../middlewares/jwtAuth";
import { UserType } from "../utils/enum";
import decryptedData from "../middlewares/secure/decryptData";

const router = Router();
router.post("/upload-file", use(uploadHelper.uploadFiles));
router.post(
    "/get-upload-signed-url",
    decryptedData.DecryptedData,
    JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),
    use(uploadHelper.getUploadSignedUrl),
);
router.post(
    "/delete-s3-file",
    decryptedData.DecryptedData,
    JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),
    use(uploadHelper.deleteS3File)
);
// router.delete('/remove-file', use(uploadHelper.removeFile))

router.use("/user", userRoutes);
router.use("/gaurd", guardRoutes);
router.use("/company", companyRouter);
router.use("/email-smtp", emailSmtpRouter);
router.use("/instruction", instructionRouter);
router.use("/site", siteRouter);
router.use("/visitor", visitorRoutes);
router.use("/package", packageRouter);
router.use("/shifting", shiftingRouter);
router.use("/scheduling", schedulingRouter);
router.use("/countries", countryRouter);
router.use("/leave-policy", leavePolicyRouter);
router.use("/leave-setting", leaveSettingRouter);
router.use("/attendance", attendanceRoutes);
router.use("/leave", leaveRoutes);
router.use("/holiday-setting", holidaySettingRouter);
router.use("/sos", sosRoutes);
router.use("/availability-setting", availabilitySettingRouter);
router.use("/note", noteRoutes);
router.use("/support", supportTicketRoutes);
router.use("/payroll", payrollRouter);
router.use("/tax", taxSettingRouter);
router.use("/task", taskRouter);
router.use("/permission", permissionRoutes);
router.use("/role", roleRoutes);
router.use("/dashboard", dashboardRouter);
router.use("/notification", notificationRoutes);
router.use("/complain", complainRoutes);
router.use("/cms", cmsRouter);
router.use("/setting", settingRouter);

export default router;
