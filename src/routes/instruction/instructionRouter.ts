import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import instructionController from "../../controllers/instruction/instructionController";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const instructionRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/create-instruction",
        handler: instructionController.createInstruction,
        validation: validation("instructionValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["instruction_list", "instruction_add"] }),
        ],
    },
    {
        method: "get",
        path: "/get-instruction",
        handler: instructionController.getInstructions,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["instruction_list"] }),
        ],
    },
    {
        method: "put",
        path: "/update-instruction",
        handler: instructionController.updateInstruction,
        validation: validation("updateInstructionValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["instruction_list", "instruction_update"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete-instruction",
        handler: instructionController.deleteInstruction,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["instruction_list", "instruction_delete"] }),
        ],
    },
    {
        method: "patch",
        path: "/update-instruction-status",
        handler: instructionController.updateInstructionStatus,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["instruction_list", "instruction_update"] }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(instructionRoutesArray, router, false);
