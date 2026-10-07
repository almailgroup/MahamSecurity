import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import uploadController from "../../utils/helper/uploadHelper";
import apiRouteHandler from "../../utils/handler/routehandler";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";

const uploadRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/get-upload-signed-url",
        handler: uploadController.getUploadSignedUrl,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY_ROLE, UserType.COMPANY, UserType.GUARD, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR])
        ],
    },
    {
        method: "post",
        path: "/delete-s3-file",
        handler: uploadController.deleteS3File,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY_ROLE, UserType.COMPANY, UserType.GUARD, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR])
        ],
    },
    {
        method: "post",
        path: "/generate-s3-thumbnail",
        handler: uploadController.generateS3Thumbnail,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY_ROLE, UserType.COMPANY, UserType.GUARD, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR])
        ],
    },
];

const router = Router();
export default apiRouteHandler(uploadRoutesArray, router, false);
