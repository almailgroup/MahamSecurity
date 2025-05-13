import { Router } from "express";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import profileController from "../../controllers/user/profileController";
import { validation } from "../../utils/validations/validateRequest";

const profileRoutesArray: RouteProps[] = [
    {
        method: 'post',
        path: '/create-user',
        handler: profileController.createUser,
        validation: validation("createUserValidator"),
        middleware: [JwtAuth([UserType.ADMIN, UserType.COMPANY])]
    },
    {
        method: 'get',
        path: '/get-profile',
        handler: profileController.getProfile,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),]
    },
    {
        method: 'put',
        path: '/update-personal-profile',
        handler: profileController.updatePersonalDetails,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),]
    },
    {
        method: 'post',
        path: '/send-otp-old-cred',
        handler: profileController.sendOtpToOldCredential,
        validation: validation("sendOtpToOldCredentialValidator"),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),]
    },
    {
        method: 'post',
        path: '/change-credential',
        handler: profileController.changeCredential,
        validation: validation("changeCredentialValidator"),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),]
    },
];

const router = Router();
export default apiRouteHandler(profileRoutesArray, router, true);
