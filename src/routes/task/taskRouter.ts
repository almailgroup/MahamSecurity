import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import noteController from "../../controllers/note/noteController";
import taskController from "../../controllers/task/taskController";


const taskRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/task-add-update",
        handler: taskController.createAndUpdateTask,
        validation: validation("taskCreteAndUpdateValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
    {
        method: "get",
        path: "/get-task",
        handler: taskController.getTask,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES])]
    },
    {
        method: "get",
        path: "/get-task-details",
        handler: taskController.getTaskDetails,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR,UserType.SITES])]
    },
    {
        method: "get",
        path: "/guard/get-scheduled-task",
        handler: taskController.getScheduledTask,
        middleware: [JwtAuth([UserType.GUARD])]
    },
    {
        method: "put",
        path: "/guard/update-task-status",
        handler: taskController.updateTaskStatus,
        validation: validation("updateTaskStatusValidator"),
        middleware: [JwtAuth([UserType.GUARD])]
    },
    {
        method: "delete",
        path: "/delete-task",
        handler: taskController.deletetask,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])]
    }
]


const router = Router();
export default apiRouteHandler(taskRoutesArray, router, false);
