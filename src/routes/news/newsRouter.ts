import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import newsController from "../../controllers/news/newsController";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const newsRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/add-update-news",
    handler: newsController.addOrUpdateNews,
    validation: validation("newsValidator"),
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: ["admin_add_news", "admin_edit_news"],
          [UserType.COMPANY_ROLE]: ["add_news", "edit_news"],
        },
        true // OR logic — either add or edit permission is enough
      ),
    ],
  },

  /**
   * Get News List (created + assigned)
   * Permission is checked conditionally inside the controller:
   *   type=created  → SUB_ADMIN: admin_news_create_list | SUPERVISOR: news_create_list
   *   type=assigned → no permission check (open to all authenticated users)
   */
  {
    method: "get",
    path: "/get-news",
    handler: newsController.getNewsList,
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
        UserType.GUARD
      ]),
    ],
  },

  /**
   * Delete News
   * SUB_ADMIN → admin_delete_news
   * SUPERVISOR → delete_news
   */
  {
    method: "delete",
    path: "/delete-news",
    handler: newsController.deleteNews,
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: ["admin_delete_news"],
          [UserType.COMPANY_ROLE]: ["delete_news"],
        },
        true
      ),
    ],
  },

  /**
   * Toggle News Status (activate / deactivate)
   * SUB_ADMIN → admin_edit_news
   * SUPERVISOR → edit_news
   */
  {
    method: "patch",
    path: "/news-status",
    handler: newsController.toggleNewsStatus,
    middleware: [
      JwtAuth([
        UserType.ADMIN,
        UserType.SUB_ADMIN,
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: ["admin_status_news"],
          [UserType.COMPANY_ROLE]: ["status_news"],
        },
        true
      ),
    ],
  },
];

const router = Router();
export default apiRouteHandler(newsRoutesArray, router, false);
