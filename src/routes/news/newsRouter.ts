import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import newsController from "../../controllers/news/newsController";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";

const newsRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/add-update-news",
    handler: newsController.addOrUpdateNews,
    validation: validation("newsValidator"),
    middleware: [JwtAuth([UserType.ADMIN, UserType.COMPANY])],
  },
  {
    method: "get",
    path: "/get-news",
    handler: newsController.getNewsList,
    middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.GUARD, UserType.SITES, UserType.SUPERVISOR, UserType.PATROLLING, UserType.MAINTENANCE])],
  },
  {
    method: "delete",
    path: "/delete-news",
    handler: newsController.deleteNews,
    middleware: [JwtAuth([UserType.ADMIN, UserType.COMPANY])],
  },
  {
    method: "patch",
    path: "/news-status",
    handler: newsController.toggleNewsStatus,
    middleware: [JwtAuth([UserType.ADMIN, UserType.COMPANY])],
  },
];

const router = Router();
export default apiRouteHandler(newsRoutesArray, router, false);
