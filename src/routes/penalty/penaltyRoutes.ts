import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import {
  createPenalty,
  exportPenalties,
  getPenalties,
  getPenaltyById,
  getPenaltySalaryLimitByGuard,
  reviewPenalty,
  revokePenalty,
} from "../../controllers/penalty/penaltyController";

import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const penaltyRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/",
    handler: createPenalty,
    validation: validation("createPenaltyValidator"),
    middleware: [
      JwtAuth([
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
        UserType.COMPANY_ROLE,
        UserType.COMPANY,
      ]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["penalty_add"],
      }),
    ],
  },
  {
    method: "get",
    path: "/",
    handler: getPenalties,
    middleware: [
      JwtAuth([
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
        UserType.GUARD,
      ]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["penalty_list"],
      }),
    ],
  },
  {
    method: "get",
    path: "/export",
    handler: exportPenalties,
    middleware: [
      JwtAuth([
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
        UserType.GUARD,
      ]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["penalty_list"],
      }),
    ],
  },
  {
    method: "get",
    path: "/salary-limit/:guardId",
    handler: getPenaltySalaryLimitByGuard,
    middleware: [
      JwtAuth([
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.COMPANY_ROLE]: [
            "penalty_add",
            "penalty_review",
            "penalty_list",
            "penalty_view",
            "attendance_approval_list",
            "attendance_approval_add",
            "manual_entry_list",
            "manual_entry_add",
          ],
        },
        true
      ),
    ],
  },
  {
    method: "get",
    path: "/:id",
    handler: getPenaltyById,
    middleware: [
      JwtAuth([
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
        UserType.GUARD,
      ]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["penalty_view"],
      }),
    ],
  },
  {
    method: "patch",
    path: "/:id/review",
    handler: reviewPenalty,
    validation: validation("reviewPenaltyValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["penalty_review"],
      }),
    ],
  },
  {
    method: "patch",
    path: "/:id/revoke",
    handler: revokePenalty,
    validation: validation("revokePenaltyValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["penalty_review"],
      }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(penaltyRoutesArray, router, false);
