import { Router } from "express";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import JwtAuth from "../../middlewares/jwtAuth";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import { UserType } from "../../utils/enum";
import { validation } from "../../utils/validations/validateRequest";
import deliveryController from "../../controllers/delivery/deliveryController";
import {
    createDeliveryType,
    getDeliveryTypes,
    toggleDeliveryTypeStatus,
    updateDeliveryType,
} from "../../controllers/delivery/deliveryTypeController";

const readers = [
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
    UserType.GUARD,
] as const;

const managers = [UserType.COMPANY, UserType.COMPANY_ROLE] as const;

const deliveryRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/types",
        handler: createDeliveryType,
        validation: validation("createDeliveryTypeValidator"),
        middleware: [
            JwtAuth([...managers]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["delivery_type_add"] }),
        ],
    },
    {
        method: "get",
        path: "/types",
        handler: getDeliveryTypes,
        middleware: [
            JwtAuth([...readers]),
            checkUserPermissionMiddleware(
                { [UserType.COMPANY_ROLE]: ["delivery_type_list", "delivery_list", "delivery_type_add"] },
                true
            ),
        ],
    },
    {
        method: "put",
        path: "/types",
        handler: updateDeliveryType,
        validation: validation("updateDeliveryTypeValidator"),
        middleware: [
            JwtAuth([...managers]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["delivery_type_update"] }),
        ],
    },
    {
        method: "patch",
        path: "/types/status",
        handler: toggleDeliveryTypeStatus,
        validation: validation("toggleDeliveryTypeStatusValidator"),
        middleware: [
            JwtAuth([...managers]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["delivery_type_update"] }),
        ],
    },
    {
        method: "post",
        path: "/create",
        handler: deliveryController.createDelivery,
        validation: validation("createDeliveryValidator"),
        middleware: [JwtAuth([UserType.GUARD, UserType.SITE_MANAGEMENT])],
    },
    {
        method: "get",
        path: "/list",
        handler: deliveryController.listDeliveries,
        middleware: [
            JwtAuth([...readers]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["delivery_list"] }),
        ],
    },
    {
        method: "get",
        path: "/details",
        handler: deliveryController.getDeliveryDetails,
        middleware: [
            JwtAuth([...readers]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["delivery_view"] }),
        ],
    },
    {
        method: "post",
        path: "/accept",
        handler: deliveryController.acceptDelivery,
        validation: validation("acceptDeliveryValidator"),
        middleware: [JwtAuth([UserType.GUARD])],
    },
    {
        method: "post",
        path: "/received",
        handler: deliveryController.markReceived,
        validation: validation("receivedDeliveryValidator"),
        middleware: [JwtAuth([UserType.GUARD])],
    },
    {
        method: "post",
        path: "/review",
        handler: deliveryController.reviewDelivery,
        validation: validation("reviewDeliveryValidator"),
        middleware: [JwtAuth([UserType.SITE_MANAGEMENT])],
    },
    {
        method: "post",
        path: "/close",
        handler: deliveryController.closeDelivery,
        validation: validation("closeDeliveryValidator"),
        middleware: [JwtAuth([UserType.SITE_MANAGEMENT])],
    },
    {
        method: "post",
        path: "/assign",
        handler: deliveryController.assignDelivery,
        validation: validation("assignDeliveryValidator"),
        middleware: [JwtAuth([UserType.GUARD])],
    },
];

const router = Router();
export default apiRouteHandler(deliveryRoutesArray, router, false);
