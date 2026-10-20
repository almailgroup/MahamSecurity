import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import {
  createAsset,
  createAssignment,
  deleteAsset,
  getAssetById,
  getAssets,
  getHandoverGuards,
  reassignGuard,
  returnAssetById,
  updateAsset,
  updateAssetStatus,
} from "../../controllers/asset/assetController";
import {
  createAssetCategory,
  getAssetCategories,
  toggleAssetCategoryStatus,
  updateAssetCategory,
} from "../../controllers/asset/assetCategoryController";

const companySupervisor = [UserType.COMPANY, UserType.COMPANY_ROLE];
const companySupervisorSite = [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR];
/** List / detail / category read — site management is view-only */
const companySupervisorSiteRead = [
  ...companySupervisorSite,
  UserType.SITE_MANAGEMENT,
];
const assetReaders = [...companySupervisorSiteRead, UserType.GUARD];

const assetRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/categories",
    handler: createAssetCategory,
    validation: validation("createAssetCategoryValidator"),
    middleware: [
      JwtAuth(companySupervisor),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["asset_category_add"] }),
    ],
  },
  {
    method: "get",
    path: "/categories",
    handler: getAssetCategories,
    middleware: [
      JwtAuth(assetReaders),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["asset_category_list", "asset_list", "asset_add"] }, true),
    ],
  },
  {
    method: "put",
    path: "/categories",
    handler: updateAssetCategory,
    validation: validation("updateAssetCategoryValidator"),
    middleware: [
      JwtAuth(companySupervisor),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["asset_category_update"] }),
    ],
  },
  {
    method: "patch",
    path: "/categories/status",
    handler: toggleAssetCategoryStatus,
    middleware: [
      JwtAuth(companySupervisor),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["asset_category_update"] }),
    ],
  },
  {
    method: "post",
    path: "/",
    handler: createAsset,
    validation: validation("createAssetValidator"),
    middleware: [
      JwtAuth(companySupervisor),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["asset_add"] }),
    ],
  },
  {
    method: "get",
    path: "/",
    handler: getAssets,
    middleware: [
      JwtAuth(assetReaders),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["asset_list"] }),
    ],
  },
  {
    method: "get",
    path: "/handover-guards",
    handler: getHandoverGuards,
    middleware: [JwtAuth([UserType.GUARD])],
  },
  {
    method: "post",
    path: "/assignments",
    handler: createAssignment,
    validation: validation("createAssignmentValidator"),
    middleware: [
      JwtAuth(companySupervisorSite),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["asset_assign"] }),
    ],
  },
  {
    method: "post",
    path: "/:id/return",
    handler: returnAssetById,
    validation: validation("assignmentActionValidator"),
    middleware: [
      JwtAuth([...companySupervisorSite, UserType.GUARD]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["asset_assign"] }),
    ],
  },
  {
    method: "post",
    path: "/:id/reassign-guard",
    handler: reassignGuard,
    validation: validation("reassignGuardValidator"),
    middleware: [
      JwtAuth([...companySupervisorSite, UserType.GUARD]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["asset_assign"] }),
    ],
  },
  {
    method: "get",
    path: "/:id",
    handler: getAssetById,
    middleware: [
      JwtAuth(assetReaders),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["asset_view"] }),
    ],
  },
  {
    method: "put",
    path: "/:id",
    handler: updateAsset,
    validation: validation("updateAssetValidator"),
    middleware: [
      JwtAuth(companySupervisor),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["asset_update"] }),
    ],
  },
  {
    method: "patch",
    path: "/:id/status",
    handler: updateAssetStatus,
    validation: validation("assetStatusValidator"),
    middleware: [
      JwtAuth(companySupervisorSite),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["asset_update"] }),
    ],
  },
  {
    method: "delete",
    path: "/:id",
    handler: deleteAsset,
    middleware: [
      JwtAuth(companySupervisor),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["asset_delete"] }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(assetRoutesArray, router, false);
