import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import noteController from "../../controllers/note/noteController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const noteRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/note-add-update",
        handler: noteController.createAndUpdateNote,
        validation: validation("noteValidator"),
        middleware: [JwtAuth([UserType.GUARD, UserType.SITES, UserType.COMPANY, UserType.ADMIN, UserType.SUPERVISOR, UserType.SUB_ADMIN])],
    },
    {
        method: "get",
        path: "/get-notes",
        handler: noteController.getNotes,
        middleware: [JwtAuth([UserType.GUARD, UserType.SITES, UserType.COMPANY, UserType.ADMIN, UserType.SUPERVISOR, UserType.SUB_ADMIN])],
    },
    {
        method: "delete",
        path: "/delete-note",
        handler: noteController.deleteNote,
        middleware: [JwtAuth([UserType.GUARD, UserType.SITES, UserType.COMPANY, UserType.ADMIN, UserType.SUPERVISOR, UserType.SUB_ADMIN])],
    },
    {
        method: "get",
        path: "/company-get-notes",
        handler: noteController.companyGetNotes,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["employee_list_notes"] }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(noteRoutesArray, router, false);
