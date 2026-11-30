import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
// import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import taxSettingController from "../../controllers/tax/taxSettingController";

const taxRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-tax-setting",
        handler: taxSettingController.createOrUpdateTaxSetting,
        // validation: validation("taxSettingValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE])],
    },
    {
        method: "get",
        path: "/get-tax-setting",
        handler: taxSettingController.gettaxSetting,
        middleware: [JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.GUARD])],
    },
];

const router = Router();
export default apiRouteHandler(taxRoutesArray, router, false);
