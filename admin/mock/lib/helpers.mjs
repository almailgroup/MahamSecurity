import { randomBytes } from "node:crypto";

import { HttpError } from "./server.mjs";
import { signToken } from "./jwt.mjs";

export const UserType = { ADMIN: 1, SUB_ADMIN: 2, COMPANY: 3, COMPANY_ROLE: 4, GUARD: 5, SITE_MANAGEMENT: 6, SITE_SUPERVISOR: 8 };
export const ALL_TYPES = Object.values(UserType);

/** The practice server's one-time code for email and SMS codes (the backend uses 1111 outside production). */
export const MOCK_CONTACT_CODE = "1111";

export const fail = (status, error) => {
  throw new HttpError(status, error);
};

export const sameText = (a, b) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

/**
 * Everyone who could sign in. The backend keeps all of them in its users collection; the practice
 * server keeps employees, sites and site supervisors in their own lists.
 */
export const allPeople = (db) => [
  ...db.users,
  ...(db.guards ?? []),
  ...(db.sites ?? []),
  ...(db.siteSupervisors ?? []),
  ...(db.companyShell?.siteSupervisors ?? []),
  // Company staff from mock/data/company-people.mjs, kept out of the Admin practice lists.
  ...(db.companyShell?.staff ?? []),
];

/** A signed-in person by id, in any list. */
export const findPerson = (db, id) => allPeople(db).find((entry) => entry._id === id && entry.isDeleted === 0) ?? null;

/** type 2 = email, type 1 = mobile (as the backend's login and forgot-password bodies). */
export function findByContact(db, body) {
  const type = Number(body.type);
  return allPeople(db).find(
    (user) =>
      user.isDeleted === 0 &&
      (type === 2 ? sameText(user.email, body.email) : type === 1 ? user.mobile === String(body.mobile ?? "").trim() : false),
  );
}

/** checkLoginUserType in the backend: the admin sign-in accepts ADMIN and SUB_ADMIN only. */
export function checkLoginUserType(ctx, user, loginUserType) {
  if (!loginUserType) return;
  const allowed = { 1: [1, 2], 3: [3, 4], 6: [6], 8: [8] }[Number(loginUserType)];
  if (!allowed || !allowed.includes(user.userType)) fail(404, ctx.t("user.user_not_found"));
}

/** The checks the backend makes before a password or authenticator code is looked at. */
export function checkCanSignIn(ctx, user) {
  const agent = String(ctx.headers["user-agent"] ?? "");
  // Employees sign in with the app only; a browser is refused before the password is looked at.
  if (user.userType === UserType.GUARD && /Mozilla|Chrome|Safari/.test(agent)) fail(403, ctx.t("user.user_not_login_web"));
  if ([1, 2].includes(user.userType) && /okhttp|ReactNative|Dart/.test(agent)) fail(403, ctx.t("user.user_not_login_app"));
  if (user.isActive !== 1) fail(403, ctx.t("user.inactive_account"));
  if (user.userType === UserType.SUB_ADMIN || user.userType === UserType.COMPANY_ROLE) {
    const role = ctx.db.roles.find((entry) => entry._id === user.roleId);
    if (role?.status === 2) fail(404, ctx.t("role.role_inactive"));
  }
}

/** checkCompanyPackageWithoutAuth: the company is on and its package has not ended (after the password). */
export function checkCompanyPackage(ctx, user) {
  if (![3, 4, 5, 6, 8].includes(user.userType)) return;
  const companyId = user.userType === UserType.COMPANY ? user._id : user.companyId;
  if (!companyId) fail(403, ctx.t("company.Company_not_found"));
  const company = ctx.db.users.find((entry) => entry._id === companyId && entry.userType === UserType.COMPANY && entry.isDeleted === 0);
  if (company?.isActive !== 1) fail(401, ctx.t("user.inactive_account"));
  const endOfDay = (value) => new Date(value).setHours(23, 59, 59, 999);
  if (company.expiryDate && endOfDay(Date.now()) > endOfDay(company.expiryDate)) {
    fail(403, ctx.t([3, 4].includes(user.userType) ? "error.expiry_date_in_past" : "error.Contact_company_expire_package"));
  }
}

/** A new token pair stored in the user's session list (the backend's Redis list per user id). */
export function issueTokens(ctx, user, deviceId, claims = { id: user._id, userType: user.userType, deviceId: deviceId ?? null }) {
  const { env, state } = ctx;
  const accessToken = signToken(claims, env.MOCK_JWT_ACCESS_SECRET, Number(env.MOCK_ACCESS_TTL || 900));
  const refreshToken = signToken(claims, env.MOCK_JWT_REFRESH_SECRET, Number(env.MOCK_REFRESH_TTL || 604800));
  const list = state.sessions.get(user._id) ?? [];
  list.unshift({ accessToken, refreshToken, deviceId: deviceId ?? null });
  state.sessions.set(user._id, list);
  return { accessToken, refreshToken };
}

export function signInAnswer(ctx, user, deviceId) {
  ctx.state.stats.logins += 1;
  return {
    message: "auth.login",
    data: {
      ...issueTokens(ctx, user, deviceId),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        profileImage: user.profileImage,
        userType: user.userType,
        roleId: user.roleId,
        google2faStatus: user.google2faStatus,
        attendanceTimezone: user.attendanceTimezone ?? ctx.db.companyDetails?.[user.companyId ?? user._id]?.attendanceTimezone,
      },
    },
  };
}

/** Like the backend's validators: 8–20 characters with a lower, an upper, a digit and a special. */
export function passwordProblems(ctx, password, confirm, field, confirmField) {
  const problems = {};
  if (typeof password !== "string" || password.length < 8 || password.length > 20 || !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,20}$/.test(password)) {
    problems[field] = ctx.t("validation.password_complexity");
  } else if (password !== confirm) {
    problems[confirmField] = ctx.t("validation.confirm_password_mismatch");
  }
  if (Object.keys(problems).length > 0) fail(422, problems);
}

const OTP_TTL_MS = () => Number(process.env.MOCK_OTP_TTL || 60) * 1000;

/** A one-time code token, like the backend's Redis entry (verifyType 1 reset, 2 old contact, 3 new contact). */
export function newCodeToken(state, fields) {
  const token = randomBytes(24).toString("hex");
  state.otpTokens.set(token, { ...fields, code: fields.verified ? null : MOCK_CONTACT_CODE, createdAt: Date.now() });
  return token;
}

export function checkCodeToken(ctx, { otp, token, type, verifyType }) {
  const entry = ctx.state.otpTokens.get(String(token ?? ""));
  if (!entry) fail(422, ctx.t("auth.fail_otp_verification"));
  if (entry.type !== Number(type)) fail(422, ctx.t("validation.type_invalid"));
  if (entry.verifyType !== Number(verifyType)) fail(422, ctx.t("auth.invalid_verify_type"));
  if (Date.now() - entry.createdAt > OTP_TTL_MS()) fail(422, ctx.t("auth.otp_expired"));
  if (String(otp) !== entry.code) fail(422, ctx.t("validation.invalid_otp"));
  ctx.state.otpTokens.delete(String(token));
  return newCodeToken(ctx.state, { ...entry, verified: true });
}

export function publicUser(user) {
  const rest = { ...user };
  for (const hidden of ["password", "google2faSecret", "isDeleted"]) delete rest[hidden];
  return {
    ...rest,
    has2faSecret: Boolean(user.google2faSecret),
    is2faInconsistent: user.google2faStatus === 1 && !user.google2faSecret,
  };
}
