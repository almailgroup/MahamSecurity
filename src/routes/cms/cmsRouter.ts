import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import cmsController from "../../controllers/cms/cmsController";


const cmsRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-cms",
        handler: cmsController.createcms,
        validation: validation("cmsValidator"),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR])],
    },
    {
        method: "get",
        path: "/get-cms",
        handler: cmsController.getcms,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES,UserType.GUARD])],
    }
]


const router = Router();
export default apiRouteHandler(cmsRoutesArray, router, false);
