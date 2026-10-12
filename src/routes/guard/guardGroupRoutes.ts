import { Router } from "express";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import guardGroupController from "../../controllers/guard/guardGroupController";

const guardGroupRoutesArray: RouteProps[] = [
  {
    method: "get",
    path: "/",
    handler: guardGroupController.getGuardGroups,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware(
        { [UserType.COMPANY_ROLE]: ["guard_list", "common_setting_view"] },
        true
      ),
    ],
  },
  {
    method: "get",
    path: "/assignments",
    handler: guardGroupController.getGroupAssignments,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware(
        { [UserType.COMPANY_ROLE]: ["guard_list", "common_setting_view"] },
        true
      ),
    ],
  },
  {
    method: "post",
    path: "/",
    handler: guardGroupController.createGuardGroup,
    validation: validation("createGuardGroupValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["common_setting_update"],
      }),
    ],
  },
  {
    method: "get",
    path: "/:id",
    handler: guardGroupController.getGuardGroupById,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware(
        { [UserType.COMPANY_ROLE]: ["guard_list", "common_setting_view"] },
        true
      ),
    ],
  },
  {
    method: "put",
    path: "/:id",
    handler: guardGroupController.updateGuardGroup,
    validation: validation("updateGuardGroupValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["common_setting_update"],
      }),
    ],
  },
  {
    method: "delete",
    path: "/:id",
    handler: guardGroupController.deleteGuardGroup,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["common_setting_update"],
      }),
    ],
  },
  {
    method: "put",
    path: "/:id/members",
    handler: guardGroupController.updateGroupMembers,
    validation: validation("updateGuardGroupMembersValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["common_setting_update"],
      }),
    ],
  },
  {
    method: "post",
    path: "/:id/members",
    handler: guardGroupController.addGroupMember,
    validation: validation("addGuardGroupMemberValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["common_setting_update"],
      }),
    ],
  },
  {
    method: "delete",
    path: "/:id/members/:guardId",
    handler: guardGroupController.removeGroupMember,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["common_setting_update"],
      }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(guardGroupRoutesArray, router, false);
