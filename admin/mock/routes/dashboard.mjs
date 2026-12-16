/** /dashboard/*: the pending counts behind the menu badges. */
import { UserType } from "../lib/helpers.mjs";

const routes = [
  {
    method: "GET",
    path: "/dashboard/today-attendance-summary",
    auth: [UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE],
    handler(ctx) {
      const summary = ctx.db.summary;
      const owner = ctx.user.userType === UserType.ADMIN;
      // The owner's number counts company and sub admin requests; a sub admin's counts companies only.
      const pendingAccountDeleteRequests =
        summary.pendingAccountDeleteRequestsCompany + (owner ? summary.pendingAccountDeleteRequestsSubAdmin : 0);
      return {
        data: {
          ...summary,
          pendingAccountDeleteRequests,
          pendingAccountDeleteRequestsSubAdmin: owner ? summary.pendingAccountDeleteRequestsSubAdmin : 0,
        },
      };
    },
  },
];

export default routes;
