import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import policyController from "../../controllers/policy/policyController";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const policyRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/add-update-policy",
    handler: policyController.addOrUpdatePolicy,
    validation: validation("policyValidator"),
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: ["admin_add_policy", "admin_edit_policy"],
          [UserType.COMPANY_ROLE]: ["add_policy", "edit_policy"],
        },
        true
      ),
    ],
  },

  {
    method: "get",
    path: "/get-policies",
    handler: policyController.getPolicyList,
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
        UserType.GUARD,
      ]),
    ],
  },

  {
    method: "delete",
    path: "/delete-policy",
    handler: policyController.deletePolicy,
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: ["admin_delete_policy"],
          [UserType.COMPANY_ROLE]: ["delete_policy"],
        },
        true
      ),
    ],
  },

  {
    method: "patch",
    path: "/policy-status",
    handler: policyController.togglePolicyStatus,
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: ["admin_policy_status", "admin_status_policy"],
          [UserType.COMPANY_ROLE]: ["policy_status", "status_policy"],
        },
        true
      ),
    ],
  },
];

const router = Router();
export default apiRouteHandler(policyRoutesArray, router, false);
