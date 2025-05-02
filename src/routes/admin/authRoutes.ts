import { Router } from "express";
import apiRouteHandler from "../../utils/routehandler";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest"
import JwtAuth from "../../middlewares/jwtAuth"
// import { checkPermission } from "../../utils/commonUtils";

// =============================== ADMIN AUTH ROUTES =============================== //

const authRoutesArray: RouteProps[] = [
    // {
    //     method: "get",
    //     path: "/ping",
    //     handler: authController.ping,
    // },
];

const router = Router();
export default apiRouteHandler(authRoutesArray, router, true);
