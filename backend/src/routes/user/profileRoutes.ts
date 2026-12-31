import { Router } from "express";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import profileController from "../../controllers/user/profileController";
import allAccountsController from "../../controllers/user/allAccountsController";
import { validation } from "../../utils/validations/validateRequest";
import uploadHelper from "../../utils/helper/uploadHelper";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import { createRateLimiter } from "../../utils/helper/rateLimiter";

const profileRoutesArray: RouteProps[] = [
    {
        // Every account on the platform with its type, role and company (Admin portal → All accounts).
        // Platform admin only: it lists people from every company.
        method: "get",
        path: "/all-accounts",
        handler: allAccountsController.listAllAccounts,
        middleware: [JwtAuth([UserType.ADMIN])],
    },
    {
        // Platform admin only: deletes one account from All accounts (not company owners or admins).
        method: "delete",
        path: "/all-accounts/delete",
        handler: allAccountsController.deleteAccountAsAdmin,
        middleware: [JwtAuth([UserType.ADMIN])],
    },
    {
        method: "get",
        path: "/get-profile",
        handler: profileController.getProfile,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY_ROLE, UserType.COMPANY, UserType.GUARD, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_profile_view"], [UserType.COMPANY_ROLE]: ["company_profile_view"] }),
        ],
    },
    {
        method: "put",
        path: "/update-personal-profile",
        handler: profileController.updatePersonalDetails,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY_ROLE, UserType.COMPANY, UserType.GUARD, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_profile_view", "admin_profile_update"], [UserType.COMPANY_ROLE]: ["company_profile_view", "company_profile_update"] }),
        ],
    },
    {
        method: "post",
        path: "/send-otp-old-cred",
        handler: profileController.sendOtpToOldCredential,
        validation: validation("sendOtpToOldCredentialValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY_ROLE, UserType.COMPANY, UserType.GUARD, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_profile_view", "admin_profile_update"], [UserType.COMPANY_ROLE]: ["company_profile_view", "company_profile_update"] }),
            createRateLimiter("verifyOldCreds"),
        ],
    },
    {
        method: "post",
        path: "/change-credential",
        handler: profileController.changeCredential,
        validation: validation("changeCredentialValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY_ROLE, UserType.COMPANY, UserType.GUARD, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR]),
            createRateLimiter("verifyNewCreds"),
        ],
    },
    {
        method: "delete",
        path: "/delete-account",
        handler: profileController.deleteAccount,
        middleware: [
            JwtAuth([
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.SUB_ADMIN,
            ]),
        ],
    },
    {
        method: "post",
        path: "/account-delete-request",
        handler: profileController.accountDeleteRequest,
        middleware: [
            JwtAuth([
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.SUB_ADMIN,
            ]),
        ],
    },
    {
        method: "get",
        path: "/account-delete-request-list",
        handler: profileController.getAccountDeleteRequestList,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
            // Company staff only see the company's delete-request inbox with the list right, the
            // same key the apps and both portals check before showing the page.
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["account_delete_req_list"],
            }),
        ],
    },
    {
        method: "post",
        path: "/account-delete-request-approval-reject",
        handler: profileController.accountDeleteRequestApprovalReject,
        validation: validation("accountDeleteRequestApprovalRejectValidator"),
        // Company Role: Guard/SM/SS only — Company Role self-delete is Company-only
        // Site management: view-only (no approve / reject)
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.SITE_SUPERVISOR,
            ]),
            // Company staff need both names, the same as every app's approve and reject buttons.
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["account_delete_req_list", "account_delete_req_approve_reject"],
            }),
        ],
    },
    {
        method: "delete",
        path: "/delete-account-request",
        handler: profileController.deleteAccountRequest,
        middleware: [
            JwtAuth([
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.SUB_ADMIN,
            ]),
        ],
    },
    {
        method: "delete",
        path: "/remove-file",
        handler: uploadHelper.removeFile,
        // Signed-in accounts only; uploadHelper keeps the name inside the uploads folder.
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY_ROLE, UserType.COMPANY, UserType.GUARD, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR]),
        ],
    },
];

const router = Router();
export default apiRouteHandler(profileRoutesArray, router, false);
