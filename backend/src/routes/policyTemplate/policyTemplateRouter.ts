import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import policyTemplateController from "../../controllers/policyTemplate/policyTemplateController";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";

const policyTemplateRoutesArray: RouteProps[] = [
  //policyTemplet add update
  {
    method: "post",
    path: "/add-update-policy",
    handler: policyTemplateController.addOrUpdatePolicyTemplate,
    validation: validation("policyTemplateValidator"),
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN]),
    ],
  },
  //policyTemplet get
  {
    method: "get",
    path: "/get-policies",
    handler: policyTemplateController.getPolicyTemplates,
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.GUARD,
        UserType.SITE_SUPERVISOR,
      ]),
    ],
  },
  //policyTemplet delete
  {
    method: "delete",
    path: "/delete-policy",
    handler: policyTemplateController.deletePolicyTemplate,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN]),
    ],
  },
];

const router = Router();
export default apiRouteHandler(policyTemplateRoutesArray, router, false);
