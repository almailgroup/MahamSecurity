import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import {
  createIncidentType,
  getActiveIncidentTypes,
  getIncidentTypes,
  toggleIncidentTypeStatus,
  updateIncidentType,
} from "../../controllers/incidentType/incidentTypeController";

const adminUsers = [UserType.ADMIN, UserType.SUB_ADMIN];
const reportCreators = [
  UserType.COMPANY,
  UserType.COMPANY_ROLE,
  UserType.SITE_MANAGEMENT,
  UserType.SITE_SUPERVISOR,
  UserType.GUARD,
];

const incidentTypeRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/",
    handler: createIncidentType,
    validation: validation("createIncidentTypeValidator"),
    middleware: [
      JwtAuth(adminUsers),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_incident_type_add"] }),
    ],
  },
  {
    method: "get",
    path: "/",
    handler: getIncidentTypes,
    middleware: [
      JwtAuth(adminUsers),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_incident_type_list"] }),
    ],
  },
  {
    method: "get",
    path: "/active",
    handler: getActiveIncidentTypes,
    middleware: [JwtAuth(reportCreators)],
  },
  {
    method: "put",
    path: "/",
    handler: updateIncidentType,
    validation: validation("updateIncidentTypeValidator"),
    middleware: [
      JwtAuth(adminUsers),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_incident_type_update"] }),
    ],
  },
  {
    method: "patch",
    path: "/status",
    handler: toggleIncidentTypeStatus,
    middleware: [
      JwtAuth(adminUsers),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_incident_type_update"] }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(incidentTypeRoutesArray, router, false);
