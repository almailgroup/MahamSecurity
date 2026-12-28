/** /user/*: own profile, contact change with codes, account delete request. */
import { ALL_TYPES, fail, newCodeToken, publicUser, sameText, UserType } from "../lib/helpers.mjs";

const view = { [UserType.SUB_ADMIN]: ["admin_profile_view"], [UserType.COMPANY_ROLE]: ["company_profile_view"] };
const edit = {
  [UserType.SUB_ADMIN]: ["admin_profile_view", "admin_profile_update"],
  [UserType.COMPANY_ROLE]: ["company_profile_view", "company_profile_update"],
};

/** A verified "new contact" token (verifyType 3) for exactly this value. */
function consumeNewContactToken(ctx, token, type, value) {
  const entry = ctx.state.otpTokens.get(String(token ?? ""));
  if (!entry || !entry.verified || entry.verifyType !== 3 || entry.type !== type || entry.userId !== ctx.user._id) {
    fail(400, ctx.t("validation.creds_not_verified"));
  }
  if (type === 2 ? !sameText(entry.contact, value) : entry.contact !== value) fail(400, ctx.t("validation.creds_not_verified"));
  ctx.state.otpTokens.delete(String(token));
}

const routes = [
  {
    method: "GET",
    path: "/user/get-profile",
    auth: ALL_TYPES,
    permissions: view,
    handler(ctx) {
      // A company owner's answer carries their Company document (company name, time zone).
      const company = ctx.user.userType === UserType.COMPANY ? ctx.db.companyDetails?.[ctx.user._id] : null;
      return { data: { ...publicUser(ctx.user), ...(company ? { companyDetails: { _id: ctx.user._id, ...company } } : {}) } };
    },
  },
  {
    method: "PUT",
    path: "/user/update-personal-profile",
    auth: ALL_TYPES,
    permissions: edit,
    handler(ctx) {
      const { name, profileImage, language, email, emailToken, mobile, mobileToken } = ctx.body;
      if (name !== undefined) {
        const clean = String(name).trim();
        if (clean.length < 2 || clean.length > 50) fail(422, { name: "Name must be between 2 and 50 characters." });
        ctx.user.name = clean;
      }
      if (email !== undefined) {
        consumeNewContactToken(ctx, emailToken, 2, email);
        ctx.user.email = String(email).trim().toLowerCase();
      }
      if (mobile !== undefined) {
        consumeNewContactToken(ctx, mobileToken, 1, mobile);
        ctx.user.mobile = String(mobile).trim();
      }
      if (profileImage !== undefined) ctx.user.profileImage = String(profileImage);
      if (language === "en" || language === "ar") ctx.user.language = language;
      return { message: "user.profile_updated" };
    },
  },
  {
    method: "POST",
    path: "/user/send-otp-old-cred",
    auth: ALL_TYPES,
    permissions: edit,
    handler(ctx) {
      const type = Number(ctx.body.type);
      if (type !== 1 && type !== 2) fail(422, { type: ctx.t("validation.type_invalid") });
      const token = newCodeToken(ctx.state, {
        userId: ctx.user._id,
        type,
        verifyType: 2,
        contact: type === 1 ? ctx.user.mobile : ctx.user.email,
      });
      return { message: type === 1 ? "auth.mobile_otp_send" : "auth.email_otp_send", data: { token, verifyType: 2 } };
    },
  },
  {
    method: "POST",
    path: "/user/change-credential",
    auth: ALL_TYPES,
    handler(ctx) {
      const type = Number(ctx.body.type);
      const entry = ctx.state.otpTokens.get(String(ctx.body.token ?? ""));
      if (!entry) fail(404, ctx.t("auth.token_not_found"));
      if (entry.type !== type) fail(422, ctx.t("validation.type_invalid"));
      if (entry.verifyType !== 2 || !entry.verified || entry.userId !== ctx.user._id) fail(400, ctx.t("validation.creds_not_verified"));
      const value = type === 2 ? String(ctx.body.email ?? "").trim().toLowerCase() : String(ctx.body.mobile ?? "").trim();
      if (type === 2 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) fail(422, { email: ctx.t("validation.email_invalid") });
      if (type === 1 && !/^\+\d{1,4} \d{6,15}$/.test(value)) fail(422, { mobile: ctx.t("validation.mobile_invalid") });
      const taken = ctx.db.users.some(
        (user) => user._id !== ctx.user._id && user.isDeleted === 0 && (type === 2 ? sameText(user.email, value) : user.mobile === value),
      );
      if (taken) fail(422, ctx.t(type === 2 ? "validation.email_already_exist" : "validation.mobile_already_exist"));
      ctx.state.otpTokens.delete(String(ctx.body.token));
      const token = newCodeToken(ctx.state, { userId: ctx.user._id, type, verifyType: 3, contact: value });
      return { message: type === 1 ? "auth.mobile_otp_send" : "auth.email_otp_send", data: { token, verifyType: 3 } };
    },
  },
  {
    method: "POST",
    path: "/user/account-delete-request",
    auth: [UserType.GUARD, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SUB_ADMIN],
    handler(ctx) {
      if (ctx.db.pendingDeleteRequests.includes(ctx.user._id)) fail(400, ctx.t("user.account_delete_request_already_pending"));
      ctx.db.pendingDeleteRequests.push(ctx.user._id);
      if (ctx.user.userType === UserType.SUB_ADMIN) ctx.db.summary.pendingAccountDeleteRequestsSubAdmin += 1;
      return { message: "user.account_deleted_request" };
    },
  },
];

export default routes;
