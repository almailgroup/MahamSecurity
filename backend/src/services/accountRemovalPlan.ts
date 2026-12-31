import { UserType } from "../utils/enum";

/*
 * Which delete steps the platform admin's Delete on All accounts runs for an account type
 * (accountRemovalService). Kept apart from the steps themselves so it can be tested without a
 * database. Company owners are deleted with their whole company (DELETE /company/delete-company),
 * and the platform admin account is never deleted.
 */
export type AdminRemovalPlan =
    | { kind: "guard" | "site" | "site-supervisor" | "role" }
    | { kind: "refuse"; message: string };

export function adminRemovalPlan(userType: number): AdminRemovalPlan {
    switch (userType) {
        case UserType.GUARD:
            return { kind: "guard" };
        case UserType.SITE_MANAGEMENT:
            return { kind: "site" };
        case UserType.SITE_SUPERVISOR:
            return { kind: "site-supervisor" };
        case UserType.SUB_ADMIN:
        case UserType.COMPANY_ROLE:
            return { kind: "role" };
        case UserType.COMPANY:
            return { kind: "refuse", message: "user.delete_company_from_companies" };
        default:
            return { kind: "refuse", message: "user.cannot_delete_platform_admin" };
    }
}

/** Account types that belong to a company: their delete needs the company's id. */
export function needsCompany(plan: AdminRemovalPlan): boolean {
    return plan.kind === "guard" || plan.kind === "site" || plan.kind === "site-supervisor";
}
