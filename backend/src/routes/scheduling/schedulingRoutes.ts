import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import schedulingController from "../../controllers/scheduling/schedulingController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const schedulingRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/add-scheduling",
    handler: schedulingController.createScheduling,
    validation: validation("schedulingValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["scheduling_list", "scheduling_add"] }),
    ],
  },
  {
    method: "get",
    path: "/scheduling-list",
    handler: schedulingController.getAllScheduling,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE,  UserType.SITE_SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["scheduling_list"] }),
    ],
  },
  {
    method: "get",
    path: "/employee-availability",
    handler: schedulingController.getEmployeeAvailability,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_availability_list"] }),
    ],
  },
  {
    method: "get",
    path: "/assigned-schedules",
    handler: schedulingController.getSchedules,
    middleware: [JwtAuth([UserType.GUARD, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR])],
  },
  {
    method: "get",
    path: "/running-schedule",
    handler: schedulingController.getRunningScheduleDetails,
    middleware: [JwtAuth([UserType.GUARD, UserType.SITE_SUPERVISOR])],
  },
  {
    method: "put",
    path: "/update-scheduling",
    handler: schedulingController.updateScheduling,
    validation: validation("updateSchedulingValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["scheduling_list", "scheduling_update"] }),
    ],
  },
  {
    method: "post",
    path: "/change-period",
    handler: schedulingController.changePeriodScheduling,
    validation: validation("changePeriodSchedulingValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["scheduling_list", "scheduling_update"],
      }),
    ],
  },
  {
    method: "patch",
    path: "/cancel-scheduling",
    handler: schedulingController.cancelScheduling,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["scheduling_list", "scheduling_update"] }),
    ],
  },
  {
    method: "delete",
    path: "/delete-scheduling",
    handler: schedulingController.deleteScheduling,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["scheduling_list", "scheduling_delete"] }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(schedulingRoutesArray, router, false);
