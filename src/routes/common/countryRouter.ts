import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import countriesController from "../../controllers/common/countriesController";
import apiRouteHandler from "../../utils/handler/routehandler";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";

const countryRoutesArray: RouteProps[] = [
    {
        method: 'get',
        path: '/list-countries',
        handler: countriesController.listCountries,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),]
    },
    {
        method: 'get',
        path: '/list-states',
        handler: countriesController.listStates,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),]

    },
    {
        method: 'get',
        path: '/list-cities',
        handler: countriesController.listCities,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),]
    },
];

const router = Router();
export default apiRouteHandler(countryRoutesArray, router, false);
