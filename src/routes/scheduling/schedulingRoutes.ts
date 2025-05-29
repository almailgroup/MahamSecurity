import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import schedulingController from "../../controllers/scheduling/schedulingController";

const schedulingRoutesArray: RouteProps[] = [
    {
  method: "post",
  path: "/add-scheduling",
  handler: schedulingController.createScheduling,
  validation: validation("schedulingValidator"),
  middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])]
},
{
  method: "get",
  path: "/scheduling-list",
  handler: schedulingController.getAllScheduling,
  middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])]
},
{
  method: "get",
  path: "/assigned-schedules",
  handler: schedulingController.getSchedules,
  middleware: [JwtAuth([UserType.GUARD, UserType.SITES])]
},
{
  method: "get",
  path: "/running-schedule",
  handler: schedulingController.getRunningScheduleDetails,
  middleware: [JwtAuth([UserType.GUARD])]
},
{
  method: "put",
  path: "/update-scheduling",
  handler: schedulingController.updateScheduling,
  validation: validation("updateSchedulingValidator"),
  middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])]
},
{
  method: "patch",
  path: "/cancel-scheduling",
  handler: schedulingController.cancelScheduling,
  middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])]
},
{
  method: "delete",
  path: "/delete-scheduling",
  handler: schedulingController.deleteScheduling,
  middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])]
},
];

const router = Router();
export default apiRouteHandler(schedulingRoutesArray, router, false);
