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
  reviewPenalty,
} from "../../controllers/penalty/penaltyController";

import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const penaltyRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/",
    handler: createPenalty,
    validation: validation("createPenaltyValidator"),
    middleware: [
      JwtAuth([UserType.SITES, UserType.SUPERVISOR, UserType.COMPANY]),
      checkUserPermissionMiddleware({
        [UserType.SUPERVISOR]: ["penalty_add"],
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
        UserType.SUPERVISOR,
        UserType.SITES,
        UserType.GUARD,
      ]),
      checkUserPermissionMiddleware({
        [UserType.SUPERVISOR]: ["penalty_list"],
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
        UserType.SUPERVISOR,
        UserType.SITES,
        UserType.GUARD,
      ]),
      checkUserPermissionMiddleware({
        [UserType.SUPERVISOR]: ["penalty_list"],
      }),
    ],
  },
  {
    method: "get",
    path: "/:id",
    handler: getPenaltyById,
    middleware: [
      JwtAuth([
        UserType.COMPANY,
        UserType.SUPERVISOR,
        UserType.SITES,
        UserType.GUARD,
      ]),
      checkUserPermissionMiddleware({
        [UserType.SUPERVISOR]: ["penalty_view"],
      }),
    ],
  },
  {
    method: "patch",
    path: "/:id/review",
    handler: reviewPenalty,
    validation: validation("reviewPenaltyValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({
        [UserType.SUPERVISOR]: ["penalty_review"],
      }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(penaltyRoutesArray, router, false);
