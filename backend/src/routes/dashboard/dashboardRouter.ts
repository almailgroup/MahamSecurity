import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import dashboardController from "../../controllers/dashboard/dashboardController";

const dashboardRoutesArray: RouteProps[] = [
  {
    method: "get",
    path: "/get-dashboard",
    handler: dashboardController.getDashboard,
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY_ROLE,
        UserType.COMPANY,
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
      ]),
    ],
  },
  {
    // Returns today's attendance counts (guards + site supervisors): onTime, notIn, late, onLeave
    // Accessible by Company, Supervisor, and Site users
    method: "get",
    path: "/attendance-counts",
    handler: dashboardController.getAttendanceCounts,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR]),
    ],
  },
  {
    // Updated today attendance summary for dashboard cards + sidebar pending badges
    method: "get",
    path: "/today-attendance-summary",
    handler: dashboardController.getTodayAttendanceSummary,
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
      ]),
    ],
  },
  {
    method: "get",
    path: "/unassigned-site-managements",
    handler: dashboardController.getUnassignedSiteManagements,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT]),
    ],
  },
  {
    method: "get",
    path: "/sites-without-assigned-guard",
    handler: dashboardController.getSitesWithoutAssignedGuard,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT]),
    ],
  },
];

const router = Router();
export default apiRouteHandler(dashboardRoutesArray, router, false);
