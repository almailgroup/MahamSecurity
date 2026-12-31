/**
 * Extra data for All accounts (batch W6, GET /user/all-accounts). The list is built from the
 * accounts the other areas already have (the admins and sub admins of auth.mjs and team.mjs, the
 * companies, employees, sites and supervisors of companies.mjs, the company staff of comms.mjs),
 * so its numbers match the other pages. Added here, under `accountExtras` so no other list
 * changes: more company staff with their company's roles, names and contact details for the site
 * supervisors (companies.mjs keeps only their ids), and the last sign-in of some accounts.
 * Fictional Kuwait people; times are counted from the practice server's start.
 */
import { companyIds } from "./companies.mjs";

const MINUTE = 60_000;
const now = Date.now();
const ago = (minutes) => new Date(now - minutes * MINUTE).toISOString();
const oid = (prefix, n) => `${prefix}${n.toString(16).padStart(24 - prefix.length, "0")}`;

/** Roles a company made for its own staff (the backend's Role documents with the company as owner). */
const companyRoles = [
  ["Chief executive", 0],
  ["Operations manager", 0],
  ["HR and payroll", 0],
  ["مدير العمليات", 1],
  ["المحاسبة والرواتب", 1],
  ["Operations manager", 2],
  ["Site coordinator for the Ahmadi and Fahaheel industrial areas", 5],
].map(([roleName, companyIndex], index) => ({
  _id: oid("66b7", index + 1),
  roleName,
  userId: companyIds[companyIndex],
  status: 1,
  isDeleted: 0,
}));

const role = (n) => companyRoles[n - 1]._id;

// [name, company index, role number or null, active?, created days ago]
const staffRows = [
  ["Abdulaziz Mohammed Abdulrahman Al-Abdulmohsen Al-Ibrahim", 0, 1, true, 400],
  ["Sara Khalid Al Mutawa", 0, 3, true, 210],
  ["Yacoub Hassan Marafie", 0, 2, false, 120],
  ["عبدالعزيز بن محمد بن عبدالرحمن آل إبراهيم الكندري", 1, 4, true, 330],
  ["نور الهدى عبدالله الصباح", 1, 5, true, 95],
  ["Rania Adel Haddad", 2, 6, true, 60],
  ["Mohammed Jasem Al Kandari", 5, 7, true, 45],
  ["Fatma Ali Ashkanani", 5, null, true, 12],
];

const companyStaff = staffRows.map(([name, companyIndex, roleNumber, active, days], index) => ({
  _id: oid("66b8", index + 1),
  name,
  email: `team${index + 1}@company${companyIndex + 1}.example`,
  mobile: `+965 9${8 - (index % 3)}44${String(2000 + index * 53).padStart(4, "0")}`,
  profileImage: "",
  userType: 4,
  companyId: companyIds[companyIndex],
  roleId: roleNumber ? role(roleNumber) : null,
  isActive: active ? 1 : 2,
  isDeleted: 0,
  createdAt: ago(days * 24 * 60),
}));

/** Name and contact details of the site supervisors in companies.mjs (same ids as comms.mjs uses). */
const supervisorProfiles = {
  [oid("66a1", 1)]: { name: "Waleed Al Saleh", email: "waleed.saleh@company1.example", mobile: "+965 66120001" },
  [oid("66a1", 2)]: { name: "Mahmoud Saeed El Masry", email: "mahmoud.masry@company1.example", mobile: "+965 66120002" },
  [oid("66a1", 3)]: { name: "Joseph Antony Fernandes", email: "joseph.fernandes@company1.example", mobile: "+965 66120003" },
  [oid("66a1", 4)]: { name: "Bader Nasser Al Khaldi", email: "bader.khaldi@company1.example", mobile: "+965 66120004" },
  [oid("66a2", 1)]: { name: "عبدالله فهد العتيبي", email: "abdullah.otaibi@company2.example", mobile: "+965 66220001" },
  [oid("66a3", 1)]: { name: "Ahmad Khalil Darwish", email: "ahmad.darwish@company3.example", mobile: "+965 66320001" },
};

const HOUR = 60;
const DAY = 24 * HOUR;

/** The last sign-in of some accounts, by account id (the others have none recorded). */
const lastLogins = {
  "65f0a1b2c3d4e5f607182901": ago(2 * HOUR),
  "65f0a1b2c3d4e5f607182902": ago(DAY + 3 * HOUR),
  "65f0a1b2c3d4e5f607182903": ago(9 * DAY),
  "65f1c0de0000000000000001": ago(4 * DAY),
  "65f1c0de0000000000000003": ago(30 * DAY),
  "65f1c0de0000000000000005": ago(5 * HOUR),
  "65f1c0de0000000000000009": ago(70 * DAY),
  "65f0a1b2c3d4e5f607182907": ago(12 * DAY),
  [companyIds[0]]: ago(40),
  [companyIds[1]]: ago(3 * DAY),
  [companyIds[2]]: ago(18 * DAY),
  [companyIds[5]]: ago(200 * DAY),
  [oid("66b8", 1)]: ago(6 * HOUR),
  [oid("66b8", 4)]: ago(2 * DAY),
  [oid("66a1", 1)]: ago(8 * HOUR),
  [oid("66f1", 1)]: ago(DAY),
  ...Object.fromEntries(Array.from({ length: 12 }, (_, index) => [oid("6691", index + 1), ago((index * 7 + 1) * HOUR)])),
};

const data = {
  accountExtras: { companyRoles, companyStaff, supervisorProfiles, lastLogins },
  // The backend's words (backend/src/i18n/locales) for DELETE /user/all-accounts/delete.
  messages: {
    en: {
      "user.admin_account_deleted": "The account has been deleted.",
      "user.cannot_delete_platform_admin": "The platform admin account can't be deleted.",
      "user.delete_company_from_companies":
        "A company owner is deleted together with their company, from the company's page under Companies.",
      "guard.Cannot_delete_guard_with_active_schedules": "Cannot delete guard with active schedules",
      "site.Cannot_delete_site_with_active_schedules": "Cannot delete site with active schedules",
      "site.Cannot_delete_site_assigned_to_guard": "Cannot delete site assigned to guard",
    },
    ar: {
      "user.admin_account_deleted": "تم حذف الحساب.",
      "user.cannot_delete_platform_admin": "لا يمكن حذف حساب مدير المنصة.",
      "user.delete_company_from_companies": "يُحذف مالك الشركة مع شركته، من صفحة الشركة ضمن الشركات.",
    },
  },
};

export default data;
