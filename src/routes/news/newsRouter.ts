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
        UserType.SUPERVISOR,
        UserType.PATROLLING,
        UserType.MAINTENANCE,
        UserType.GUARD,
        UserType.SITES,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: ["admin_add_news"],
          [UserType.SUPERVISOR]: ["add_news"],
        },
        true // OR logic — either add or edit permission is enough
      ),
    ],
  },

  /**
   * Get News List (created + assigned)
   * SUB_ADMIN → admin_news_create_list
   * SUPERVISOR → news_create_list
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
        UserType.SUPERVISOR,
        UserType.PATROLLING,
        UserType.MAINTENANCE,
        UserType.GUARD,
        UserType.SITES,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: ["admin_news_create_list"],
          [UserType.SUPERVISOR]: ["news_create_list"],
        },
        true // OR logic
      ),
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
        UserType.SUPERVISOR,
        UserType.PATROLLING,
        UserType.MAINTENANCE,
        UserType.GUARD,
        UserType.SITES,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: ["admin_delete_news"],
          [UserType.SUPERVISOR]: ["delete_news"],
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
        UserType.SUPERVISOR,
        UserType.PATROLLING,
        UserType.MAINTENANCE,
        UserType.GUARD,
        UserType.SITES,
      ]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: ["admin_edit_news"],
          [UserType.SUPERVISOR]: ["edit_news"],
        },
        true
      ),
    ],
  },
];

const router = Router();
export default apiRouteHandler(newsRoutesArray, router, false);
