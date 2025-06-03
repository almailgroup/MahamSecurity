import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import taxSettingController from "../../controllers/tax/taxSettingController";

const taxRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-tax-setting",
        handler: taxSettingController.createtaxSetting,
        validation: validation("taxSettingValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
    {
        method: "get",
        path: "/get-tax-setting",
        handler: taxSettingController.gettaxSetting,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR,UserType.GUARD])],
    },
    {
        method: "put",
        path: "/update-tax-setting",
        handler: taxSettingController.updatetaxSetting,
        validation: validation("updatetaxSettingValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    }
];

const router = Router();
export default apiRouteHandler(taxRoutesArray, router, false);
