/** The signed-in person, kept in the session so pages do not ask the backend every time. */
export type SessionUser = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  /** Storage key or URL of the profile photo, as the backend gives it; empty when none. */
  photo: string;
  /** 1 platform owner (ADMIN), 2 sub admin (SUB_ADMIN). */
  userType: number;
  roleId: string;
  /** Google Authenticator two-step sign-in is on. */
  twoFactor: boolean;
};

export type SessionData = {
  accessToken: string;
  refreshToken: string;
  user: SessionUser;
  /** Permission names of a sub admin's role (empty for the platform owner and for an empty role). */
  permissions: string[];
};
