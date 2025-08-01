import { Router } from "express";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import profileController from "../../controllers/user/profileController";
import { validation } from "../../utils/validations/validateRequest";
import uploadHelper from "../../utils/helper/uploadHelper";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import { createRateLimiter } from "../../utils/helper/rateLimiter";

const profileRoutesArray: RouteProps[] = [
    {
        method: 'get',
        path: '/get-profile',
        handler: profileController.getProfile,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_profile_view"], [UserType.SUPERVISOR]: ["company_profile_view"] }),
            createRateLimiter({ max: 5, windowMs: 1 * 60 * 60 * 1000, keyPrefix: "get_profile_", message: "Too many OTP requests. Please try again after some time." })
        ]
    },
    {
        method: 'put',
        path: '/update-personal-profile',
        handler: profileController.updatePersonalDetails,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_profile_view", "admin_profile_update"], [UserType.SUPERVISOR]: ["company_profile_view", "company_profile_update"] }),
        ]
    },
    {
        method: 'post',
        path: '/send-otp-old-cred',
        handler: profileController.sendOtpToOldCredential,
        validation: validation("sendOtpToOldCredentialValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]), checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_profile_view", "admin_profile_update"], [UserType.SUPERVISOR]: ["company_profile_view", "company_profile_update"] }),
            createRateLimiter({ max: 5, windowMs: 1 * 60 * 60 * 1000, keyPrefix: "verify_old_creds_", message: "Too many OTP requests. Please try again after some time." })
        ]
    },
    {
        method: 'post',
        path: '/change-credential',
        handler: profileController.changeCredential,
        validation: validation("changeCredentialValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),
            createRateLimiter({ max: 5, windowMs: 1 * 60 * 60 * 1000, keyPrefix: "verify_new_creds_", message: "Too many OTP requests. Please try again after some time." })
        ]
    },
    {
        method: 'delete',
        path: '/delete-account',
        handler: profileController.deleteAccount,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])]
    },
    {
        method: 'delete',
        path: '/remove-file',
        handler: uploadHelper.removeFile,
    },
];

const router = Router();
export default apiRouteHandler(profileRoutesArray, router, false);
