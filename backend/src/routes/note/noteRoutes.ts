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
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.COMPANY,
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY_ROLE,
            ]),
            // Staff need the same key the apps and the old portal ask for.
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_list_notes"] }),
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
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.COMPANY,
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY_ROLE,
            ]),
            // Staff need the same key the apps and the old portal ask for.
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_list_notes"] }),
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
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.COMPANY,
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY_ROLE,
            ]),
            // Staff need the same key the apps and the old portal ask for.
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_list_notes"] }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(noteRoutesArray, router, false);
