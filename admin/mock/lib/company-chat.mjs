/**
 * Who a company owner (3), company staff member (4) or site management account (6) may chat
 * with, which support tickets they may see, and their active SOS alerts: shared by the C6 routes
 * (mock/routes/company-comms.mjs) and the practice socket (mock/sockets/realtime.mjs).
 */
import { allPeople, UserType } from "./helpers.mjs";

const { ADMIN, SUB_ADMIN, COMPANY, COMPANY_ROLE, GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR } = UserType;
export const COMPANY_TYPES = [COMPANY, COMPANY_ROLE, SITE_MANAGEMENT];
export const MANAGED_TYPES = [GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR];
const ACTIVE_SOS_MS = 10 * 60_000;

export const isCompanyType = (user) => COMPANY_TYPES.includes(user?.userType);
export const companyOf = (user) => (user?.userType === COMPANY ? user._id : (user?.companyId ?? null));

export function comms(db) {
  db.companyComms ??= {};
  for (const key of ["tickets", "ticketMessages", "ticketHistory", "sos", "news", "announcements", "sentNotifications", "sentEmails"]) db.companyComms[key] ??= [];
  db.companyComms.cms ??= {};
  return db.companyComms;
}

/** The role permissions of a staff member (everything for the others). */
export function hasKeys(db, user, ...names) {
  if (user.userType !== COMPANY_ROLE) return true;
  const role = db.roles.find((entry) => entry._id === user.roleId && entry.status === 1);
  return Boolean(role) && names.every((name) => role.permissions.includes(name));
}

/** The site an employee or site supervisor works at. */
export function siteOfPerson(person) {
  if (!person) return null;
  if (person.userType === SITE_MANAGEMENT) return person._id;
  return person.siteDetails?._id ?? person.siteManagementId ?? person.supervisor?.siteManagementIds?.[0] ?? null;
}

/** lib/chat writable types: owner → admins and its people; staff → admins, owner, staff and people; site → owner, staff, its employees, supervisors. */
export function companyContacts(db, me) {
  const company = companyOf(me);
  const active = (entry) => entry._id !== me._id && entry.isActive === 1 && entry.isDeleted === 0;
  const people = allPeople(db).filter(active);
  const admins = people.filter((entry) => [ADMIN, SUB_ADMIN].includes(entry.userType));
  const ours = people.filter((entry) => (entry.userType === COMPANY ? entry._id === company : entry.companyId === company));
  if (me.userType === COMPANY) return [...admins, ...ours.filter((entry) => [COMPANY_ROLE, GUARD, SITE_MANAGEMENT, SITE_SUPERVISOR].includes(entry.userType))];
  if (me.userType === COMPANY_ROLE) return [...admins, ...ours];
  if (me.userType === SITE_MANAGEMENT) {
    return ours.filter(
      (entry) =>
        [COMPANY, COMPANY_ROLE, SITE_SUPERVISOR].includes(entry.userType) || (entry.userType === GUARD && siteOfPerson(entry) === me._id),
    );
  }
  return [];
}

/** Support tickets a company owner, staff member or site management account may see (listOfTicket). */
export function visibleCompanyTickets(db, user) {
  const company = companyOf(user);
  const rows = comms(db).tickets.filter((ticket) => ticket.isDeleted === 0 && ticket.companyId === company);
  if (user.userType === COMPANY) return rows;
  if (user.userType === COMPANY_ROLE) {
    // Their own tickets, and tickets given to their role (buildSupervisorTicketAccessFilter, not a CEO role).
    const managed = hasKeys(db, user, "supervisor_support_ticket_list");
    const forMe = (ticket) => (ticket.assignToUserIds.length > 0 ? ticket.assignToUserIds.includes(user._id) : ticket.assignToRoleId === user.roleId);
    return rows.filter(
      (ticket) => ticket.userId === user._id || (managed && MANAGED_TYPES.includes(ticket.userType) && ticket.assignType === 4 && ticket.reviewStatus === 1 && forMe(ticket)),
    );
  }
  if (user.userType === SITE_MANAGEMENT) {
    return rows.filter(
      (ticket) =>
        (ticket.userId === user._id && ticket.userType === SITE_MANAGEMENT) ||
        (ticket.assignToSiteManagementId === user._id && ticket.assignType === 6 && [1, 2].includes(ticket.reviewStatus)),
    );
  }
  return [];
}

/** SOS alerts a company owner, staff member with `sos_list` or site management account sees. */
export function visibleCompanySos(db, user) {
  const company = companyOf(user);
  const rows = comms(db).sos.filter((row) => row.isDeleted === 0 && row.companyId === company);
  if (user.userType === SITE_MANAGEMENT) return rows.filter((row) => row.siteManagementId === user._id);
  if (user.userType === COMPANY_ROLE && !hasKeys(db, user, "sos_list")) return [];
  return rows;
}

export const activeCompanySos = (db, user) => visibleCompanySos(db, user).filter((row) => Date.now() - Date.parse(row.createdAt) <= ACTIVE_SOS_MS);

/** Who gets a company's new SOS live and in the bell: the owner, staff with `sos_list`, the site. */
export function sosReceivers(db, companyId, siteId) {
  return allPeople(db)
    .filter((entry) => entry.isDeleted === 0 && entry.isActive === 1)
    .filter(
      (entry) =>
        (entry.userType === COMPANY && entry._id === companyId) ||
        (entry.userType === COMPANY_ROLE && entry.companyId === companyId && hasKeys(db, entry, "sos_list")) ||
        (entry.userType === SITE_MANAGEMENT && entry._id === siteId),
    )
    .map((entry) => entry._id);
}
