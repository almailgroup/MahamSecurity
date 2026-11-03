import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import {
  closePeerVerification,
  createPeerVerification,
  getPeerVerification,
  listAssignedPeerVerifications,
  listCheckedInGuards,
  listEligibleColleagues,
  listPeerVerificationSiteOptions,
  listPeerVerifications,
  reassignPeerVerification,
  submitPeerVerification,
} from "../../controllers/peerVerification/peerVerificationController";

const companyPermission = (names: string[], useOrLogic = false) =>
  checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: names }, useOrLogic);

const reviewerTypes = [
  UserType.COMPANY,
  UserType.COMPANY_ROLE,
  UserType.SITE_MANAGEMENT,
  UserType.SITE_SUPERVISOR,
];

const closerTypes = [
  UserType.COMPANY,
  UserType.COMPANY_ROLE,
  UserType.SITE_SUPERVISOR,
];

const assignerTypes = [
  UserType.COMPANY,
  UserType.COMPANY_ROLE,
  UserType.SITE_SUPERVISOR,
];

const peerVerificationRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/",
    handler: createPeerVerification,
    validation: validation("assignPeerVerificationValidator"),
    middleware: [JwtAuth(assignerTypes), companyPermission(["peer_verification_add"])],
  },
  {
    method: "get",
    path: "/sites",
    handler: listPeerVerificationSiteOptions,
    middleware: [JwtAuth(assignerTypes), companyPermission(["peer_verification_add"])],
  },
  {
    method: "get",
    path: "/checked-in-guards",
    handler: listCheckedInGuards,
    middleware: [JwtAuth(assignerTypes), companyPermission(["peer_verification_add"])],
  },
  {
    method: "get",
    path: "/colleagues",
    handler: listEligibleColleagues,
    middleware: [
      JwtAuth(assignerTypes),
      companyPermission(["peer_verification_add", "peer_verification_update"], true),
    ],
  },
  {
    method: "get",
    path: "/assigned",
    handler: listAssignedPeerVerifications,
    middleware: [JwtAuth([UserType.GUARD])],
  },
  {
    method: "post",
    path: "/submit",
    handler: submitPeerVerification,
    validation: validation("submitPeerVerificationValidator"),
    middleware: [JwtAuth([UserType.GUARD])],
  },
  {
    method: "get",
    path: "/",
    handler: listPeerVerifications,
    middleware: [JwtAuth(reviewerTypes), companyPermission(["peer_verification_list"])],
  },
  {
    method: "get",
    path: "/:id",
    handler: getPeerVerification,
    middleware: [JwtAuth(reviewerTypes), companyPermission(["peer_verification_view"])],
  },
  {
    method: "post",
    path: "/:id/close",
    handler: closePeerVerification,
    validation: validation("closePeerVerificationValidator"),
    middleware: [JwtAuth(closerTypes), companyPermission(["peer_verification_close"])],
  },
  {
    method: "post",
    path: "/:id/reassign",
    handler: reassignPeerVerification,
    validation: validation("reassignPeerVerificationValidator"),
    middleware: [JwtAuth(assignerTypes), companyPermission(["peer_verification_update"])],
  },
];

const router = Router();
export default apiRouteHandler(peerVerificationRoutesArray, router, false);
