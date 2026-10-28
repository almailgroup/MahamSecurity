import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import {
  exportMissedSelfieReminders,
  getSelfieReminderActionHistoryHandler,
  listCheckedInGuardsForReminder,
  listMissedSelfieReminders,
  reviewSelfieReminderHandler,
  revokeSelfieReminderHandler,
  sendManualSelfieReminder,
  uploadSelfieReminderImage,
} from "../../controllers/selfieReminder/selfieReminderController";
const supervisorMissedSelfiePermissionMiddleware = checkUserPermissionMiddleware(
  {
    [UserType.COMPANY_ROLE]: ["missed_selfie_list"],
  },
  true
);

const companyPenaltyReviewPermissionMiddleware = checkUserPermissionMiddleware(
  {
    [UserType.COMPANY_ROLE]: ["penalty_review"],
  },
  true
);

const supervisorSendSelfieReminderPermissionMiddleware = checkUserPermissionMiddleware(
  {
    [UserType.COMPANY_ROLE]: ["missed_selfie_send"],
  },
  true
);

const selfieReminderRoutesArray: RouteProps[] = [
  {
    method: "get",
    path: "/checked-in-guards",
    handler: listCheckedInGuardsForReminder,
    middleware: [
      JwtAuth([
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_SUPERVISOR,
      ]),
      supervisorSendSelfieReminderPermissionMiddleware,
    ],
  },
  {
    method: "post",
    path: "/send",
    handler: sendManualSelfieReminder,
    validation: validation("sendSelfieReminderValidator"),
    middleware: [
      JwtAuth([
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_SUPERVISOR,
      ]),
      supervisorSendSelfieReminderPermissionMiddleware,
    ],
  },
  {
    method: "post",
    path: "/upload",
    handler: uploadSelfieReminderImage,
    validation: validation("uploadSelfieReminderValidator"),
    middleware: [JwtAuth([UserType.GUARD])],
  },
  {
    method: "post",
    path: "/:id/review",
    handler: reviewSelfieReminderHandler,
    validation: validation("reviewSelfieReminderValidator"),
    middleware: [
      JwtAuth([
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_SUPERVISOR,
      ]),
      supervisorMissedSelfiePermissionMiddleware,
    ],
  },
  {
    method: "post",
    path: "/:id/revoke",
    handler: revokeSelfieReminderHandler,
    validation: validation("revokeSelfieReminderValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      companyPenaltyReviewPermissionMiddleware,
    ],
  },
  {
    method: "get",
    path: "/:id/action-history",
    handler: getSelfieReminderActionHistoryHandler,
    middleware: [
      JwtAuth([
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
      ]),
      supervisorMissedSelfiePermissionMiddleware,
    ],
  },
  {
    method: "get",
    path: "/missed/export",
    handler: exportMissedSelfieReminders,
    middleware: [
      JwtAuth([
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_SUPERVISOR,
        UserType.SITE_MANAGEMENT,
      ]),
      supervisorMissedSelfiePermissionMiddleware,
    ],
  },
  {
    method: "get",
    path: "/missed",
    handler: listMissedSelfieReminders,
    middleware: [
      JwtAuth([
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_SUPERVISOR,
        UserType.SITE_MANAGEMENT,
      ]),
      supervisorMissedSelfiePermissionMiddleware,
    ],
  },
];

const router = Router();
export default apiRouteHandler(selfieReminderRoutesArray, router, false);
