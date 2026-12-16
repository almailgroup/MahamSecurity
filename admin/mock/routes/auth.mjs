/** /user/auth/*: sign-in, two-step sign-in, refresh, sign-out, forgot password, passwords, authenticator. */
import { verifyToken } from "../lib/jwt.mjs";
import { checkAuthenticatorCode, fakeSetup } from "../lib/totp.mjs";
import {
  ALL_TYPES,
  checkCanSignIn,
  checkCodeToken,
  checkLoginUserType,
  fail,
  findByContact,
  newCodeToken,
  passwordProblems,
  signInAnswer,
  UserType,
} from "../lib/helpers.mjs";

const base = "/user/auth";

export default [
  {
    method: "POST",
    path: `${base}/login`,
    handler(ctx) {
      const { password, deviceId, loginUserType } = ctx.body;
      const user = findByContact(ctx.db, ctx.body);
      if (!user) fail(404, ctx.t("user.user_not_found"));
      checkLoginUserType(ctx, user, loginUserType);
      checkCanSignIn(ctx, user);
      if (password !== user.password) fail(404, ctx.t("validation.password_miss_match"));
      // Two-step accounts get no tokens yet: the app asks for the authenticator code next.
      if (user.google2faStatus === 1) return { message: "2fa_enable" };
      return signInAnswer(ctx, user, deviceId);
    },
  },
  {
    method: "POST",
    path: `${base}/google2fa-login`,
    handler(ctx) {
      const { otp, deviceId, loginUserType } = ctx.body;
      const user = findByContact(ctx.db, ctx.body);
      if (!user) fail(404, ctx.t("user.user_not_found"));
      checkLoginUserType(ctx, user, loginUserType);
      checkCanSignIn(ctx, user);
      if (!checkAuthenticatorCode(otp)) fail(400, ctx.t("auth.invalid_g2a_otp"));
      return signInAnswer(ctx, user, deviceId);
    },
  },
  {
    method: "GET",
    path: `${base}/refresh-token`,
    handler(ctx) {
      const { state, env } = ctx;
      const header = String(ctx.headers.authorization ?? "");
      const token = header.startsWith("Bearer ") ? header.slice(7) : "";
      const payload = verifyToken(token, env.MOCK_JWT_REFRESH_SECRET);
      const refuse = (key) => {
        state.stats.refreshFailures += 1;
        fail(401, ctx.t(key));
      };
      if (!payload?.id) refuse("auth.refresh_token_expired");
      const list = state.sessions.get(payload.id) ?? [];
      const index = list.findIndex((entry) => entry.refreshToken === token);
      if (index === -1) refuse("auth.token_not_found");
      const user = ctx.db.users.find((entry) => entry._id === payload.id && entry.isDeleted === 0);
      if (!user) refuse("user.user_not_found");
      // Single use, like the backend: the old pair is removed and a new pair is stored.
      const [old] = list.splice(index, 1);
      state.sessions.set(payload.id, list);
      const tokens = { accessToken: "", refreshToken: "" };
      const fresh = signInTokens(ctx, user, old.deviceId);
      tokens.accessToken = fresh.accessToken;
      tokens.refreshToken = fresh.refreshToken;
      state.stats.refreshes += 1;
      return { message: "auth.generate_refresh_token", data: tokens };
    },
  },
  {
    method: "PATCH",
    path: `${base}/log-out`,
    auth: ALL_TYPES,
    handler(ctx) {
      const list = ctx.state.sessions.get(ctx.user._id) ?? [];
      ctx.state.sessions.set(
        ctx.user._id,
        list.filter((entry) => entry.accessToken !== ctx.token),
      );
      ctx.state.stats.logouts += 1;
      return { message: "auth.logout" };
    },
  },
  {
    method: "POST",
    path: `${base}/forgot-password`,
    handler(ctx) {
      const type = Number(ctx.body.type);
      const user = findByContact(ctx.db, ctx.body);
      if (!user || user.isActive !== 1) fail(400, ctx.t(type === 1 ? "validation.mobile_invalid" : "validation.email_invalid"));
      checkLoginUserType(ctx, user, ctx.body.loginUserType);
      const token = newCodeToken(ctx.state, {
        userId: user._id,
        type,
        verifyType: 1,
        contact: type === 1 ? user.mobile : user.email,
      });
      return {
        message: type === 1 ? "auth.mobile_otp_send" : "auth.email_otp_send",
        data: { token, verifyType: 1, type },
      };
    },
  },
  {
    method: "POST",
    path: `${base}/verify-otp`,
    handler(ctx) {
      return { message: "auth.otp_verified", data: { token: checkCodeToken(ctx, ctx.body) } };
    },
  },
  {
    method: "POST",
    path: `${base}/resend-otp`,
    handler(ctx) {
      const entry = ctx.state.otpTokens.get(String(ctx.body.preToken ?? ""));
      if (!entry) fail(404, ctx.t("auth.token_not_found"));
      ctx.state.otpTokens.delete(String(ctx.body.preToken));
      const token = newCodeToken(ctx.state, { ...entry, createdAt: Date.now(), verified: false, code: undefined });
      ctx.state.otpTokens.get(token).code = "1111";
      return {
        message: Number(ctx.body.type) === 1 ? "auth.mobile_otp_send" : "auth.email_otp_send",
        data: { token, verifyType: entry.verifyType },
      };
    },
  },
  {
    method: "POST",
    path: `${base}/reset-password`,
    handler(ctx) {
      const { password, confirmPassword, token, type } = ctx.body;
      passwordProblems(ctx, password, confirmPassword, "password", "confirmPassword");
      const entry = ctx.state.otpTokens.get(String(token ?? ""));
      if (!entry) fail(404, ctx.t("auth.token_not_found"));
      if (entry.type !== Number(type)) fail(400, ctx.t("auth.invalid_type"));
      if (entry.verifyType !== 1 || !entry.verified) fail(400, ctx.t("auth.invalid_token"));
      const user = ctx.db.users.find((item) => item._id === entry.userId);
      if (!user) fail(404, ctx.t("user.user_not_found"));
      if (user.password === password) fail(409, ctx.t("validation.same_password"));
      user.password = password;
      ctx.state.otpTokens.delete(String(token));
      ctx.state.sessions.delete(user._id);
      return { message: "auth.password_updated" };
    },
  },
  {
    method: "POST",
    path: `${base}/change-password`,
    auth: ALL_TYPES,
    permissions: { [UserType.SUB_ADMIN]: ["admin_changes_password"], [UserType.COMPANY_ROLE]: ["company_changes_password"] },
    handler(ctx) {
      const { currentPassword, newPassword, confirmPassword } = ctx.body;
      passwordProblems(ctx, newPassword, confirmPassword, "newPassword", "confirmPassword");
      if (currentPassword !== ctx.user.password) fail(400, ctx.t("validation.current_password_wrong"));
      if (newPassword === ctx.user.password) fail(409, ctx.t("validation.same_password"));
      ctx.user.password = newPassword;
      // Other devices are signed out; this one stays signed in.
      const list = ctx.state.sessions.get(ctx.user._id) ?? [];
      ctx.state.sessions.set(
        ctx.user._id,
        list.filter((entry) => entry.accessToken === ctx.token),
      );
      return { message: "auth.password_updated" };
    },
  },
  {
    method: "PUT",
    path: `${base}/generate-google-2fa`,
    auth: ALL_TYPES,
    handler(ctx) {
      const setup = fakeSetup();
      ctx.user.google2faSecret = setup.secret;
      return { message: "auth.generate_google_2fa", data: setup };
    },
  },
  {
    method: "PUT",
    path: `${base}/google-2fa-check`,
    auth: ALL_TYPES,
    handler(ctx) {
      if (!ctx.user.google2faSecret) fail(400, ctx.t("auth.2fa_secret_not_found"));
      if (!checkAuthenticatorCode(ctx.body.otp)) fail(400, ctx.t("auth.invalid_g2a_otp"));
      ctx.user.google2faStatus = ctx.user.google2faStatus === 2 ? 1 : 2;
      return { message: ctx.user.google2faStatus === 2 ? "auth.google_2fa_disable" : "auth.google_2fa_enable" };
    },
  },
  {
    method: "POST",
    path: `${base}/google-2fa-verify`,
    auth: ALL_TYPES,
    handler(ctx) {
      if (ctx.user.google2faStatus !== 1) fail(400, ctx.t("auth.2fa_not_enabled"));
      if (!ctx.user.google2faSecret) fail(400, ctx.t("auth.2fa_secret_not_found"));
      if (!checkAuthenticatorCode(ctx.body.otp)) fail(400, ctx.t("auth.invalid_g2a_otp"));
      return { message: "auth.otp_verified" };
    },
  },
  {
    method: "POST",
    path: `${base}/reset-user-password`,
    auth: [UserType.ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SUB_ADMIN],
    anyPermission: true,
    permissions: { [UserType.SUB_ADMIN]: ["company_changes_password", "subadmin_changes_password"] },
    handler(ctx) {
      const { userId, newPassword, confirmPassword } = ctx.body;
      passwordProblems(ctx, newPassword, confirmPassword, "newPassword", "confirmPassword");
      if (!/^[a-f0-9]{24}$/i.test(String(userId ?? ""))) fail(400, ctx.t("user.invalid_user_id"));
      const me = ctx.user;
      if (me.google2faStatus !== 1) fail(403, ctx.t("auth.2fa_required_for_password_reset"));
      const target = ctx.db.users.find((user) => user._id === userId && user.isDeleted === 0);
      if (!target) fail(404, ctx.t("user.user_not_found"));
      if (target.isActive !== 1) fail(403, ctx.t("user.inactive_account"));
      const fieldTypes = [UserType.GUARD, UserType.SITE_SUPERVISOR, UserType.COMPANY_ROLE];
      if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(me.userType) && fieldTypes.includes(target.userType)) {
        fail(403, ctx.t("auth.admin_cannot_reset_guard_site_password"));
      }
      if (me.userType === UserType.SUB_ADMIN) {
        const needed = { [UserType.COMPANY]: "company_changes_password", [UserType.SUB_ADMIN]: "subadmin_changes_password" }[target.userType];
        const role = ctx.db.roles.find((entry) => entry._id === me.roleId);
        if (!needed || !role?.permissions.includes(needed)) fail(403, ctx.t("auth.no_permission_to_reset_password"));
      }
      if (target._id === me._id) fail(403, ctx.t("auth.cannot_change_own_password"));
      target.password = newPassword;
      // The person is signed out everywhere (the backend also sends them a forceLogout event).
      ctx.state.sessions.delete(target._id);
      return { message: "auth.guard_password_reset_success" };
    },
  },
];

function signInTokens(ctx, user, deviceId) {
  return signInAnswer(ctx, user, deviceId).data;
}
