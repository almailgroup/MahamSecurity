import { Router } from "express";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import {
    createProfileUpdateRequest,
    getProfileUpdateRequests,
    getProfileUpdateRequestById,
    actionProfileUpdateRequest,
} from "../../controllers/profileUpdateRequest/profileUpdateRequestController";

const profileUpdateRequestRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/",
        handler: createProfileUpdateRequest,
        validation: validation("createProfileUpdateRequestValidator"),
        middleware: [JwtAuth([UserType.GUARD])],
    },
    {
        method: "get",
        path: "/",
        handler: getProfileUpdateRequests,
        middleware: [
            JwtAuth([
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.COMPANY_ROLE,
                UserType.COMPANY,
            ]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["view_request_profile_list"],
            }),
        ],
    },
    {
        method: "get",
        path: "/:requestId",
        handler: getProfileUpdateRequestById,
        middleware: [
            JwtAuth([
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.COMPANY_ROLE,
                UserType.COMPANY,
            ]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["view_request_profile_list"],
            }),
        ],
    },
    {
        method: "put",
        path: "/:requestId/action",
        handler: actionProfileUpdateRequest,
        validation: validation("actionProfileUpdateRequestValidator"),
        middleware: [
            // Site management: view-only (no approve / reject)
            JwtAuth([
                UserType.SITE_SUPERVISOR,
                UserType.COMPANY_ROLE,
                UserType.COMPANY,
            ]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["request_profile_status_action"],
            }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(profileUpdateRequestRoutesArray, router, false);
