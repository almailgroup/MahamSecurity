/** /role/*: the signed-in sub admin's permission names. */
import { fail, UserType } from "../lib/helpers.mjs";

const routes = [
  {
    method: "GET",
    path: "/role/permission-list",
    auth: [UserType.SUB_ADMIN, UserType.COMPANY_ROLE],
    handler(ctx) {
      const role = ctx.db.roles.find((entry) => entry._id === ctx.user.roleId);
      // The backend answers 500 when the person has no role; the mock does the same.
      if (!role) fail(500, "Internal server error");
      return { message: "role.Role_detail", data: [...role.permissions] };
    },
  },
];

export default routes;
