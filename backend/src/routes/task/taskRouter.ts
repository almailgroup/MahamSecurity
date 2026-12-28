import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import taskController from "../../controllers/task/taskController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const companyTaskActors = [
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
] as const;

const taskRoutesArray: RouteProps[] = [
    {
        method: "get",
        path: "/active-schedules",
        handler: taskController.getActiveSchedulesForGuard,
        middleware: [JwtAuth([...companyTaskActors]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["task_main_list"] }),
        ],
    },
    {
        method: "post",
        path: "/task-add-update",
        handler: taskController.createAndUpdateTask,
        validation: validation("taskCreteAndUpdateValidator"),
        middleware: [JwtAuth([...companyTaskActors])],
    },
    {
        method: "get",
        path: "/get-task",
        handler: taskController.getTask,
        middleware: [
            JwtAuth([...companyTaskActors]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["task_main_list"] }),
        ],
    },
    {
        method: "get",
        path: "/get-task-details",
        handler: taskController.getTaskDetails,
        middleware: [
            JwtAuth([...companyTaskActors]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["task_main_list", "task_scheduled_list"] }),
        ],
    },
    {
        method: "get",
        path: "/get-scheduled-task",
        handler: taskController.getScheduledTask,
        middleware: [JwtAuth([UserType.GUARD, UserType.SITE_SUPERVISOR])],
    },
    {
        method: "get",
        path: "/schedule-task-details",
        handler: taskController.getScheduleTaskDetails,
        middleware: [
            JwtAuth([ UserType.GUARD, UserType.SITE_SUPERVISOR]),
        ],
    },
    {
        method: "put",
        path: "/guard/update-task",
        handler: taskController.updateTask,
        validation: validation("updateTaskStatusValidator"),
        middleware: [JwtAuth([UserType.GUARD, UserType.SITE_SUPERVISOR])],
    },
    {
        method: "delete",
        path: "/delete-task",
        handler: taskController.deletetask,
        middleware: [
            JwtAuth([...companyTaskActors]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["task_main_list", "task_main_delete"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete-scheduled-task",
        handler: taskController.deleteScheduledTask,
        middleware: [
            JwtAuth([...companyTaskActors]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["task_main_list", "task_scheduled_list", "task_scheduled_delete"] }),
        ],
    },
    {
        method: "put",
        path: "/approve-scheduled-task",
        handler: taskController.approveScheduledTask,
        validation: validation("approveScheduledTaskValidator"),
        middleware: [JwtAuth([...companyTaskActors]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["task_main_list", "task_scheduled_list"] }),
        ],
    },
    {
        method: "put",
        path: "/update-task-status",
        handler: taskController.updateTaskActiveStatus,
        validation: validation("updateTaskActiveStatusValidator"),
        middleware: [JwtAuth([...companyTaskActors]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["task_main_list", "task_main_update"] }),
        ],
    },
    {
        method: "get",
        path: "/export-task-summary",
        handler: taskController.exportTaskSummary,
        middleware: [JwtAuth([...companyTaskActors]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["task_main_list"] }),
        ],
    },
    {
        method: "get",
        path: "/export-scheduled-task-detail",
        handler: taskController.exportScheduledTaskDetail,
        middleware: [JwtAuth([...companyTaskActors]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["task_main_list", "task_scheduled_list"] }),
        ],
    },
    {
        method: "get",
        path: "/incomplete-task-penalties",
        handler: taskController.getIncompleteTaskPenaltyList,
        middleware: [
            JwtAuth([...companyTaskActors, UserType.GUARD]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["penalty_list"] }),
        ],
    },
    {
        method: "post",
        path: "/incomplete-task-penalties/revoke",
        handler: taskController.revokeIncompleteTaskPenalty,
        validation: validation("revokeIncompleteTaskPenaltyValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["penalty_review"] }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(taskRoutesArray, router, false);
