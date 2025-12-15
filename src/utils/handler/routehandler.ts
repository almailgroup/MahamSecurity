import decryptedData from "../../middlewares/secure/decryptData";
import { use } from "./errorHandler";

const apiRouteHandler = (routes: any, prefix: any, isAdmin: boolean) => {
    routes.forEach((route: any) => {
        const method = route.method as "get" | "post" | "put" | "delete" | "patch";
        const path = route.path;
        const controller = route.handler;
        const validation = route.validation ?? [];
        const isEncrypt = route.isEncrypt === undefined ? true : route.isEncrypt;
        let middlewares: any[] = [];
        if (isEncrypt && !isAdmin) {
            middlewares.push(decryptedData.DecryptedData);
        }
        let routeMiddlewares: any[] = route.middleware;
        routeMiddlewares?.length > 0 && routeMiddlewares.map((midd: any) => middlewares.push(use(midd)));
        if (validation.length > 0) middlewares.push(use(validation));
        middlewares?.push(use(controller));
        prefix[method] && prefix[method](path, ...middlewares);
    });

    return prefix;
};

export default apiRouteHandler;
