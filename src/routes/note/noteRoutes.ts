import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import noteController from "../../controllers/note/noteController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const noteRoutesArray: RouteProps[] = [
    /**
     * Add / Update Note
     * SUB_ADMIN → admin_add_notes
     * SUPERVISOR → add_notes
     */
    {
        method: "post",
        path: "/note-add-update",
        handler: noteController.createAndUpdateNote,
        validation: validation("noteValidator"),
        middleware: [
            JwtAuth([
                UserType.GUARD,
                UserType.SITES,
                UserType.COMPANY,
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.SUPERVISOR,
            ]),
            checkUserPermissionMiddleware(
                {
                    [UserType.SUB_ADMIN]: ["admin_add_notes"],
                    [UserType.SUPERVISOR]: ["add_notes"],
                },
                true
            ),
        ],
    },

    /**
     * Get Notes (own / personal)
     * SUB_ADMIN → admin_employee_list_notes
     * SUPERVISOR → add_notes (list access tied to add permission)
     */
    {
        method: "get",
        path: "/get-notes",
        handler: noteController.getNotes,
        middleware: [
            JwtAuth([
                UserType.GUARD,
                UserType.SITES,
                UserType.COMPANY,
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.SUPERVISOR,
            ]),
            checkUserPermissionMiddleware(
                {
                    [UserType.SUB_ADMIN]: ["admin_employee_list_notes"],
                    [UserType.SUPERVISOR]: ["add_notes"],
                },
                true
            ),
        ],
    },

    /**
     * Delete Note
     * SUB_ADMIN → admin_delete_notes
     * SUPERVISOR → delete_notes
     */
    {
        method: "delete",
        path: "/delete-note",
        handler: noteController.deleteNote,
        middleware: [
            JwtAuth([
                UserType.GUARD,
                UserType.SITES,
                UserType.COMPANY,
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.SUPERVISOR,
            ]),
            checkUserPermissionMiddleware(
                {
                    [UserType.SUB_ADMIN]: ["admin_delete_notes"],
                    [UserType.SUPERVISOR]: ["delete_notes"],
                },
                true
            ),
        ],
    },

    /**
     * Company / Admin — get all notes of employees
     * SUB_ADMIN → admin_employee_list_notes
     * SUPERVISOR → employee_list_notes
     */
    {
        method: "get",
        path: "/company-get-notes",
        handler: noteController.companyGetNotes,
        middleware: [
            JwtAuth([
                UserType.COMPANY,
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.SUPERVISOR,
            ]),
            checkUserPermissionMiddleware(
                {
                    [UserType.SUB_ADMIN]: ["admin_employee_list_notes"],
                    [UserType.SUPERVISOR]: ["employee_list_notes"],
                },
                true
            ),
        ],
    },
];

const router = Router();
export default apiRouteHandler(noteRoutesArray, router, false);
