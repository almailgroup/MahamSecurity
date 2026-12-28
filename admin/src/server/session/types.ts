/** The signed-in person, kept in the session so pages do not ask the backend every time. */
export type SessionUser = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  /** Storage key or URL of the profile photo, as the backend gives it; empty when none. */
  photo: string;
  /**
   * 1 platform owner (ADMIN), 2 sub admin (SUB_ADMIN): the Admin panel. 3 company owner (COMPANY),
   * 4 company staff (COMPANY_ROLE): the Company panel. 6 site management (SITE_MANAGEMENT): the Site
   * panel. Guards (5) and site supervisors (8) use the mobile app and never get a session here.
   */
  userType: number;
  /** The role of a sub admin (2) or company staff member (4); empty for the others. */
  roleId: string;
  /** Google Authenticator two-step sign-in is on. */
  twoFactor: boolean;
  /** The account's attendance time zone (`Asia/Kuwait`), as the backend gives it at sign-in; may be empty. */
  attendanceTimezone?: string;
  /**
   * The company a company owner (3) belongs to (their own account). Staff (4) and site management (6)
   * get no company from the backend yet; the Company panel then shows its own name.
   */
  company?: { id: string; name: string } | null;
};

export type SessionData = {
  accessToken: string;
  refreshToken: string;
  user: SessionUser;
  /**
   * Permission names of a sub admin's (2) or company staff member's (4) role, from GET
   * /role/permission-list; empty for everyone else and for an empty role.
   */
  permissions: string[];
};
