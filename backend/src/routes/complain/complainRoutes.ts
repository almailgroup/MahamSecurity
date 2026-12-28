import { Router } from "express";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { validation } from "../../utils/validations/validateRequest";
import complainController from "../../controllers/complain/complainController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const complainRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-complain",
        handler: complainController.createComplain,
        validation: validation("complainValidator"),
        middleware: [JwtAuth([UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR, UserType.GUARD])],
    },
    {
        method: "get",
        path: "/get-complain",
        handler: complainController.getComplain,
        middleware: [
            JwtAuth([
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.GUARD,
            ]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["complaint_list"] }),
        ],
    },
    {
        method: "put",
        path: "/update-complain",
        handler: complainController.updateComplain,
        validation: validation("updateComplainValidator"),
        middleware: [JwtAuth([UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR, UserType.GUARD])],
    },
    {
        method: "delete",
        path: "/delete-complain",
        handler: complainController.deleteComplain,
        middleware: [
            JwtAuth([
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.GUARD,
            ]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["complaint_list", "complaint_delete"] }),
        ],
    },
    {
        method: "put",
        path: "/update-complain-status",
        handler: complainController.statusUpdateComplain,
        validation: validation("statusUpdateComplainValidator"),
        middleware: [
            JwtAuth([
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["complaint_list", "complaint_reply"] }),
        ],
    },
    {
        method: "get",
        path: "/get-complain-one-details",
        handler: complainController.getComplainOneDetails,
        middleware: [
            JwtAuth([
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.GUARD,
            ]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["complaint_list", "complaint_view_details"] }),
        ],
    },
    {
        method: "put",
        path: "/approve-complain",
        handler: complainController.approveComplain,
        validation: validation("approveComplainValidator"),
        middleware: [JwtAuth([UserType.COMPANY])],
    },
    {
        method: "put",
        path: "/reassign-complain",
        handler: complainController.reassignComplain,
        validation: validation("reassignComplainValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["complaint_list", "complaint_reply"] }),
        ],
    },
    {
        method: "get",
        path: "/export-complain",
        handler: complainController.exportComplain,
        middleware: [
            // Uses the same list rule as /get-complain, so site management exports only its own.
            JwtAuth([
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["complaint_list"] }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(complainRoutesArray, router, false);
