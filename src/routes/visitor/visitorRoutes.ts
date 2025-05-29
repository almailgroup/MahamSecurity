import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import instructionController from "../../controllers/instruction/instructionController";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import visitorController from "../../controllers/visitor/visitorController";

const visitorRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-visitor",
        handler: visitorController.createVisitor,
        validation: validation("visitorValidator"),
        middleware: [JwtAuth([UserType.GUARD])],
    },
    {
        method: "get",
        path: "/get-visitors",
        handler: visitorController.getVisitor,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES])]
    },
     {
        method: "get",
        path: "/visitor-details",
        handler: visitorController.getVisitorDetails,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES])]
    },
    {
        method: "put",
        path: "/update-visitor",
        handler: visitorController.updateVisitor,
        validation: validation("visitorUpdateValidator"), 
        middleware: [JwtAuth([UserType.GUARD])] 
    },
    {
        method: "delete",
        path: "/delete-visitor",
        handler: visitorController.deleteVisitor,
        middleware: [JwtAuth([UserType.GUARD,UserType.SUPERVISOR, UserType.COMPANY,UserType.SITES])],
    }
]


const router = Router();
export default apiRouteHandler(visitorRoutesArray, router,false);
