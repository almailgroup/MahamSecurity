/**
 * /role/* and /permission/list for sub admins and roles, like the backend's roleController,
 * roleValidator and permissionController: same paths, permissions, checks, answers and errors.
 * Mock roles keep permission NAMES (the sign-in check reads them); the answers use ids like the
 * backend, through the seeded catalogue.
 */
import { randomBytes } from "node:crypto";

import { fail, UserType } from "../lib/helpers.mjs";

import { withCompanyRoles } from "./company-people.mjs";

const ADMINS = [UserType.ADMIN, UserType.SUB_ADMIN];
const PERSON_NAME_PATTERN = /^(?=.*\p{L})[\p{L}\p{M}\s]+$/u;
const ROLE_NAME_PATTERN = /^[\p{L}\p{M}0-9\s]+$/u;
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,20}$/;

const newId = () => randomBytes(12).toString("hex");
const isObjectId = (value) => typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);
const newestFirst = (a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""));

/** The backend builds `new RegExp(search, "i")` from the text as it is; a broken pattern is a 500. */
function searchRegex(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  try {
    return new RegExp(text, "i");
  } catch {
    return fail(500, "Internal server error.");
  }
}

function paging(query, defaults) {
  const page = Number.parseInt(query.page, 10);
  const limit = Number.parseInt(query.limit, 10);
  return {
    page: Number.isFinite(page) && page > 0 ? page : defaults.page,
    limit: Number.isFinite(limit) && limit > 0 ? limit : defaults.limit,
  };
}

// Company roles (with a companyId) belong to the Company panel: company-people.mjs answers them.
const liveRoles = (db) => db.roles.filter((role) => role.isDeleted !== 1 && !role.companyId);
const adminPermissions = (db) => db.permissions.filter((permission) => permission.type === 1 && permission.isDeleted === 0);
const permissionByName = (db, name) => adminPermissions(db).find((permission) => permission.permissionName === name);
const permissionById = (db, id) => adminPermissions(db).find((permission) => permission._id === id);

/** Signs a person out everywhere (the backend's invalidateAllUserTokens). */
const signOut = (ctx, userId) => ctx.state.sessions.delete(userId);

function roleName(role) {
  return role.name ?? role.roleName ?? "";
}

/** createRoleValidator / updateRoleValidator: field errors as a 422 map. */
function checkRoleBody(ctx, body, { roleId } = {}) {
  const problems = {};
  if (body.roleName !== undefined || !roleId) {
    const name = typeof body.roleName === "string" ? body.roleName.trim() : "";
    if (!name) problems.roleName = ctx.t("role.roleName_required");
    else if (!ROLE_NAME_PATTERN.test(name)) problems.roleName = ctx.t("role.no_special_characters");
    else if (liveRoles(ctx.db).some((role) => roleName(role) === name && role._id !== roleId)) {
      problems.roleName = ctx.t("role.role_name_already_exists");
    }
  }
  if (body.permissionIds !== undefined) {
    if (!Array.isArray(body.permissionIds) || body.permissionIds.length === 0) {
      problems.permissionIds = ctx.t("role.permissionIds_required");
    }
  }
  if (Object.keys(problems).length > 0) fail(422, problems);
}

function permissionNames(ctx, ids, status) {
  const list = Array.isArray(ids) ? ids : [];
  const found = list.map((id) => permissionById(ctx.db, id));
  if (found.some((permission) => !permission)) fail(status, ctx.t("permission.Invalid_permission_ids"));
  return found.map((permission) => permission.permissionName);
}

/** subAdminRoleValidator / updatedsubAdminRoleValidator. */
function checkSubAdminBody(ctx, body, { id } = {}) {
  const problems = {};
  const others = ctx.db.users.filter((user) => user.isDeleted === 0 && user._id !== id);
  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!email) problems.email = ctx.t("role.email_required");
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problems.email = ctx.t("role.email_invalid");
  else if (others.some((user) => String(user.email ?? "").toLowerCase() === email.toLowerCase())) {
    problems.email = ctx.t("role.email_already_exists");
  }
  const mobile = typeof body.mobile === "string" ? body.mobile : "";
  if (!mobile) problems.mobile = ctx.t("role.mobile_required");
  else if (mobile.length < 8) problems.mobile = ctx.t("role.mobile_min");
  else if (mobile.length > 20) problems.mobile = ctx.t("role.mobile_max");
  else if (others.some((user) => String(user.mobile ?? "").toLowerCase() === mobile.toLowerCase())) {
    problems.mobile = ctx.t("role.mobile_already_exists");
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) problems.name = ctx.t("role.name_required");
  else if (name.length < 2) problems.name = ctx.t("role.name_min");
  else if (name.length > 50) problems.name = ctx.t("role.name_max");
  else if (!PERSON_NAME_PATTERN.test(name)) problems.name = ctx.t("role.name_only_letters");
  if (!id && body.password !== undefined) {
    const password = String(body.password);
    if (password.length < 8) problems.password = ctx.t("validation.password_min");
    else if (password.length > 20) problems.password = ctx.t("validation.password_max");
    else if (!PASSWORD_PATTERN.test(password)) problems.password = ctx.t("validation.password_complexity");
  }
  if (Object.keys(problems).length > 0) fail(422, problems);
  return { email, mobile, name };
}

/** The role given, or a new empty one when none is given (as the backend does). */
function roleFor(ctx, roleId) {
  if (roleId) {
    const role = liveRoles(ctx.db).find((entry) => entry._id === roleId);
    if (!role) fail(403, ctx.t("role.Role_not_found_or_not_owned"));
    return role;
  }
  const role = { _id: newId(), name: "", status: 1, permissions: [], createdAt: new Date().toISOString() };
  ctx.db.roles.push(role);
  return role;
}

function subAdminView(ctx, user) {
  const role = ctx.db.roles.find((entry) => entry._id === user.roleId);
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    profileImage: user.profileImage ?? "",
    isActive: user.isActive,
    companyId: "65f0a1b2c3d4e5f607182901",
    hasSubAdmin: false,
    roleId: role ? { _id: role._id, roleName: roleName(role) } : null,
  };
}

function findSubAdmin(ctx, id, { deleted = false } = {}) {
  return ctx.db.users.find((user) => user._id === id && user.userType === UserType.SUB_ADMIN && (deleted || user.isDeleted === 0));
}

const routes = [
  /* ---------------------------------------------- roles ---------------------------------------------- */
  {
    method: "GET",
    path: "/role/list",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["admin_role_list"] },
    handler(ctx) {
      const roles = liveRoles(ctx.db).sort(newestFirst);
      if (Number.parseInt(ctx.query.isAll, 10) === 1) {
        return {
          message: "role.Roles_retrieved",
          data: roles.filter((role) => role.status === 1).map((role) => ({ _id: role._id, roleName: roleName(role) })),
        };
      }
      let rows = roles;
      const regex = searchRegex(ctx.query.search);
      if (regex) rows = rows.filter((role) => regex.test(roleName(role)));
      if (ctx.query.status) rows = rows.filter((role) => role.status === Number.parseInt(ctx.query.status, 10));
      const page = Number.parseInt(ctx.query.page, 10);
      const limit = Number.parseInt(ctx.query.limit, 10);
      const total = rows.length;
      if (page && limit) rows = rows.slice((page - 1) * limit, page * limit);
      return {
        data: rows.map((role) => ({ _id: role._id, roleName: roleName(role), status: role.status })),
        meta: { total, page: page || 1, limit: limit || total },
      };
    },
  },
  {
    method: "GET",
    path: "/role/details",
    auth: ADMINS,
    handler(ctx) {
      const roleId = ctx.query.id || ctx.user.roleId;
      const role = liveRoles(ctx.db).find((entry) => entry._id === roleId);
      if (!role) return { message: "role.Role_not_found", data: { hasSubAdmin: false, allPermission: [] } };
      const permissions = role.permissions
        .map((name) => permissionByName(ctx.db, name))
        .filter(Boolean)
        .map((permission) => ({ _id: permission._id, permissionName: permission.permissionName }));
      return {
        message: "role.Role_detail",
        data: { hasSubAdmin: false, allPermission: { _id: role._id, roleName: roleName(role), status: role.status, permissions } },
      };
    },
  },
  {
    method: "POST",
    path: "/role/add",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["admin_role_list", "admin_role_add"] },
    handler(ctx) {
      checkRoleBody(ctx, ctx.body);
      if (!Array.isArray(ctx.body.permissionIds)) fail(500, ctx.t("error.internal_server_error"));
      const names = permissionNames(ctx, ctx.body.permissionIds, 400);
      ctx.db.roles.push({ _id: newId(), name: ctx.body.roleName.trim(), status: 1, permissions: names, createdAt: new Date().toISOString() });
      return { message: "role.role_created" };
    },
  },
  {
    method: "PUT",
    path: "/role/edit",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["admin_role_list", "admin_role_update"] },
    handler(ctx) {
      const roleId = ctx.body.roleId;
      const role = liveRoles(ctx.db).find((entry) => entry._id === roleId && entry.status === 1);
      if (!isObjectId(roleId) || !role) fail(422, { roleId: ctx.t("role.role_not_found") });
      checkRoleBody(ctx, ctx.body, { roleId });
      if (typeof ctx.body.roleName === "string") role.name = ctx.body.roleName.trim();
      if (Array.isArray(ctx.body.permissionIds) && ctx.body.permissionIds.length > 0) {
        role.permissions = permissionNames(ctx, ctx.body.permissionIds, 404);
      }
      return { message: "role.role_updated" };
    },
  },
  {
    method: "PUT",
    path: "/role/update-status",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["admin_role_list", "admin_role_update"] },
    handler(ctx) {
      const id = ctx.query.id;
      if (!isObjectId(id)) fail(400, ctx.t("role.roleId_required"));
      const role = liveRoles(ctx.db).find((entry) => entry._id === id);
      if (!role) fail(404, ctx.t("role.Role_not_found"));
      // Everyone with the role is signed out, whether it goes off or on.
      for (const user of ctx.db.users) {
        if (user.roleId === id && user.isDeleted === 0 && user.isActive === 1) signOut(ctx, user._id);
      }
      role.status = role.status === 1 ? 2 : 1;
      return { message: role.status === 1 ? "role.role_activated_successfully" : "role.role_deactivated_successfully" };
    },
  },
  {
    method: "DELETE",
    path: "/role/delete",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["admin_role_list", "admin_role_delete"] },
    handler(ctx) {
      const id = ctx.query.id;
      if (!isObjectId(id)) fail(400, ctx.t("role.roleId_required"));
      if (ctx.db.users.some((user) => user.roleId === id && user.isDeleted === 0)) fail(422, ctx.t("role.role_already_assign"));
      const role = ctx.db.roles.find((entry) => entry._id === id);
      if (!role) fail(404, ctx.t("role.Role_not_found"));
      role.isDeleted = 1;
      return { message: "role.role_deleted" };
    },
  },

  /* -------------------------------------------- sub admins -------------------------------------------- */
  {
    method: "GET",
    path: "/role/get-sub-admin",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["sub_admin_list"] },
    handler(ctx) {
      const { page, limit } = paging(ctx.query, { page: 1, limit: 10 });
      let rows = ctx.db.users.filter((user) => user.userType === UserType.SUB_ADMIN && user.isDeleted === 0);
      const regex = searchRegex(ctx.query.search);
      if (regex) rows = rows.filter((user) => [user.name, user.email, user.mobile].some((value) => regex.test(String(value ?? ""))));
      if (ctx.query.isActive === "1" || ctx.query.isActive === "2") rows = rows.filter((user) => user.isActive === Number(ctx.query.isActive));
      rows = [...rows].sort(newestFirst);
      return {
        data: rows.slice((page - 1) * limit, page * limit).map((user) => subAdminView(ctx, user)),
        meta: { total: rows.length, page, limit },
      };
    },
  },
  {
    method: "POST",
    path: "/role/add-sub-admin",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["sub_admin_list", "sub_admin_add"] },
    handler(ctx) {
      const { email, mobile, name } = checkSubAdminBody(ctx, ctx.body);
      const role = roleFor(ctx, ctx.body.roleId);
      // The backend hashes the password with bcrypt: without one it fails with a server error.
      if (typeof ctx.body.password !== "string") fail(500, ctx.t("error.internal_server_error"));
      ctx.db.users.push({
        _id: newId(),
        name,
        email,
        mobile,
        password: ctx.body.password,
        profileImage: "",
        userType: UserType.SUB_ADMIN,
        roleId: role._id,
        isActive: 1,
        isDeleted: 0,
        google2faStatus: 2,
        google2faSecret: "",
        language: "en",
        notificationCount: 0,
        createdAt: new Date().toISOString(),
      });
      return { message: "role.sub_admin_created" };
    },
  },
  {
    method: "PUT",
    path: "/role/update-sub-admin",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["sub_admin_list", "sub_admin_update"] },
    handler(ctx) {
      const id = ctx.body.id;
      if (!isObjectId(id)) fail(422, { id: ctx.t("role.id_required") });
      const { email, mobile, name } = checkSubAdminBody(ctx, ctx.body, { id });
      const user = findSubAdmin(ctx, id);
      if (!user) fail(404, ctx.t("role.sub_admin_not_found"));
      const role = roleFor(ctx, ctx.body.roleId);
      Object.assign(user, { name, email, mobile, roleId: role._id });
      return { message: "role.sub_admin_updated" };
    },
  },
  {
    method: "DELETE",
    path: "/role/delete-sub-admin",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["sub_admin_list", "sub_admin_delete"] },
    handler(ctx) {
      const id = ctx.query.id;
      if (!isObjectId(id)) fail(400, ctx.t("role.roleId_required"));
      const user = findSubAdmin(ctx, id, { deleted: true });
      if (!user) fail(404, ctx.t("role.sub_admin_not_found"));
      if (user.isDeleted === 1) fail(422, ctx.t("role.id_already_deleted"));
      user.isDeleted = 1;
      signOut(ctx, id);
      return { message: "role.sub_admin_deleted" };
    },
  },
  {
    method: "PATCH",
    path: "/role/update-sub-admin-status",
    auth: ADMINS,
    permissions: { [UserType.SUB_ADMIN]: ["sub_admin_list", "sub_admin_update"] },
    handler(ctx) {
      const id = ctx.query.id;
      if (!isObjectId(id)) fail(400, ctx.t("role.roleId_required"));
      const user = findSubAdmin(ctx, id);
      if (!user) fail(404, ctx.t("role.sub_admin_not_found"));
      user.isActive = user.isActive === 1 ? 2 : 1;
      if (user.isActive === 2) signOut(ctx, id);
      return { message: user.isActive === 1 ? "role.role_activated" : "role.role_deactivated" };
    },
  },

  /* ------------------------------------------ permissions ------------------------------------------ */
  {
    method: "GET",
    path: "/permission/list",
    auth: ADMINS,
    handler(ctx) {
      const grouped = {};
      for (const permission of adminPermissions(ctx.db).filter((entry) => entry.status === 1)) {
        const names = permission[ctx.lang] ?? permission.en;
        const row = { _id: permission._id, permissionName: permission.permissionName, showName: names.showName, moduleName: names.moduleName };
        (grouped[names.moduleName] ??= []).push(row);
      }
      return { message: "permission.Permission_list", data: grouped };
    },
  },
];

export default withCompanyRoles(routes);
