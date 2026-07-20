import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import announcementController from "../../controllers/announcement/announcementController";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const announcementRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/add-update-announcement",
    handler: announcementController.addOrUpdateAnnouncement,
    validation: validation("announcementValidator"),
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.SUPERVISOR,
        UserType.SITES,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: ["admin_add_announcement", "admin_edit_announcement"],
          [UserType.SUPERVISOR]: ["add_announcement", "edit_announcement"],
        },
        true
      ),
    ],
  },

  {
    method: "get",
    path: "/get-announcements",
    handler: announcementController.getAnnouncementList,
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.SUPERVISOR,
        UserType.SITES,
        UserType.GUARD,
      ]),
    ],
  },

  {
    method: "delete",
    path: "/delete-announcement",
    handler: announcementController.deleteAnnouncement,
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.SUPERVISOR,
        UserType.SITES,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: ["admin_delete_announcement"],
          [UserType.SUPERVISOR]: ["delete_announcement"],
        },
        true
      ),
    ],
  },

  {
    method: "patch",
    path: "/announcement-status",
    handler: announcementController.toggleAnnouncementStatus,
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.SUPERVISOR,
        UserType.SITES,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: ["admin_status_announcement"],
          [UserType.SUPERVISOR]: ["status_announcement"],
        },
        true
      ),
    ],
  },
];

const router = Router();
export default apiRouteHandler(announcementRoutesArray, router, false);
