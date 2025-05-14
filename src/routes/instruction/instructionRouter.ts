import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import instructionController from "../../controllers/instruction/instructionController";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";

const instructionRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-instruction",
        handler: instructionController.createInstruction,
        validation: validation("instructionValidator"),
         middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
        ],
    }
]

const router = Router();
export default apiRouteHandler(instructionRoutesArray, router, true);
