import { Router } from "express";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { validation } from "../../utils/validations/validateRequest";
import complainController from "../../controllers/complain/complainController";

const complainRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-complain",
        handler: complainController.createComplain,
        validation: validation("complainValidator"),
         middleware: [JwtAuth([UserType.SITES])],
    },
    {
        method: "get",
        path: "/get-complain",
        handler: complainController.getComplain,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES])],
    },
    {
        method: "put",
        path: "/update-complain",
        handler: complainController.updateComplain,
        validation: validation("updateComplainValidator"),
        middleware: [JwtAuth([UserType.SITES])],
    },
    {
        method: "delete",
        path: "/delete-complain",
        handler: complainController.deleteComplain,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES])],
    },
    {
        method: "put",
        path: "/update-complain-status",
        handler: complainController.statusUpdateComplain,
        validation: validation("statusUpdateComplainValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
    {
        method: "get",
        path: "/get-complain-one-details",
        handler: complainController.getComplainOneDetails,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES])],
    }
];

const router = Router();
export default apiRouteHandler(complainRoutesArray, router, false);
