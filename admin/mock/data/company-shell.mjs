/**
 * Practice accounts for the Company and Site panels and the one sign-in (batch C1). Fictional
 * Kuwaiti people and companies; every password is the fake practice password Maham@12345, and the
 * two-step owner accepts the practice code 123456.
 *
 * - Al Bayan Security Services: owner Nawaf; staff Haya (role "Leave desk": dashboard and leave
 *   only) and Mishal (role "Night shift desk", switched off); site management "Sharq Pearl
 *   Residence"; employee Dil Bahadur (app only) and site supervisor Sunil (app only).
 * - Al Waha Guarding: owner Bashayer, with two-step sign-in on.
 * - Jahra Watch Security: owner Mutlaq, whose package has ended.
 * Created long ago, so the Admin lists (newest first) still start with their own practice data.
 */
import { packageIds } from "./packages.mjs";

const PASSWORD = "Maham@12345";
const DAY = 86_400_000;
const now = Date.now();
const longAgo = (days) => new Date(Date.UTC(2024, 0, 15) - days * DAY).toISOString();

const oid = (prefix, n) => `${prefix}${n.toString(16).padStart(24 - prefix.length, "0")}`;

/** Midnight in Kuwait `offset` days from today. */
function kuwaitDay(offset) {
  const kuwaitNow = new Date(now + 3 * 3_600_000);
  return new Date(Date.UTC(kuwaitNow.getUTCFullYear(), kuwaitNow.getUTCMonth(), kuwaitNow.getUTCDate()) + offset * DAY - 3 * 3_600_000).toISOString();
}

export const BAYAN = oid("67b0", 1);
export const WAHA = oid("67b0", 2);
export const JAHRA = oid("67b0", 3);
export const LEAVE_DESK_ROLE = oid("67b2", 1);
const NIGHT_DESK_ROLE = oid("67b2", 2);
export const HAYA = oid("67b1", 1);
export const SHARQ_SITE = oid("67b3", 1);
export const DIL_GUARD = oid("67b4", 1);
export const SUNIL_SUPERVISOR = oid("67b5", 1);

const account = (fields) => ({
  password: PASSWORD,
  profileImage: "",
  roleId: null,
  isActive: 1,
  isDeleted: 0,
  google2faStatus: 2,
  google2faSecret: "",
  language: "en",
  notificationCount: 0,
  attendanceTimezone: "Asia/Kuwait",
  createdAt: longAgo(30),
  ...fields,
});

const owner = (fields) =>
  account({ userType: 3, packageId: packageIds.gold, guardLimit: 150, siteLimit: 15, expiryDate: kuwaitDay(120), ...fields });

const companies = [
  owner({
    _id: BAYAN,
    name: "Nawaf Nasser Al Suwaidan",
    email: "nawaf.owner@albayan-security.example",
    mobile: "+965 55120001",
    notificationCount: 4,
  }),
  owner({
    _id: WAHA,
    name: "Bashayer Saad Al Otaibi",
    email: "bashayer.2fa@alwaha-guarding.example",
    mobile: "+965 55120002",
    google2faStatus: 1,
    google2faSecret: "FAKEMOCKTOTPKEY2FA7Q",
    packageId: packageIds.silver,
  }),
  owner({
    _id: JAHRA,
    name: "Mutlaq Hadi Al Rashidi",
    email: "mutlaq.expired@jahra-watch.example",
    mobile: "+965 55120003",
    packageId: packageIds.basic,
    expiryDate: kuwaitDay(-5),
  }),
];

const companyNames = {
  [BAYAN]: "Al Bayan Security Services",
  [WAHA]: "Al Waha Guarding Co.",
  [JAHRA]: "Jahra Watch Security",
};

const staff = [
  account({
    _id: HAYA,
    name: "Haya Adel Al Mansour",
    email: "haya.staff@albayan-security.example",
    mobile: "+965 55120011",
    userType: 4,
    roleId: LEAVE_DESK_ROLE,
    companyId: BAYAN,
    createdBy: BAYAN,
  }),
  account({
    _id: oid("67b1", 2),
    name: "Mishal Mubarak Al Dosari",
    email: "mishal.roleoff@albayan-security.example",
    mobile: "+965 55120012",
    userType: 4,
    roleId: NIGHT_DESK_ROLE,
    companyId: BAYAN,
    createdBy: BAYAN,
  }),
];

const siteRows = [
  ["Sharq Pearl Residence", "sharq.site@albayan-security.example", "+965 55120021", "Sharq", 1],
  ["Salmiya Gate Offices", "salmiya.gate@albayan-security.example", "+965 55120022", "Salmiya", 1],
  ["Jabriya Clinic Block C", "jabriya.clinic@albayan-security.example", "+965 55120023", "Jabriya", 1],
  ["Fintas Marina Walk", "fintas.marina@albayan-security.example", "+965 55120024", "Fintas", 2],
];

const sites = siteRows.map(([name, email, mobile, area, isActive], index) =>
  account({
    _id: oid("67b3", index + 1),
    name,
    email,
    mobile,
    userType: 6,
    companyId: BAYAN,
    isActive,
    address: { fullAddress: `Block ${index + 3}, Street ${20 + index}, ${area}, Kuwait`, country: "Kuwait", state: "Capital Governorate", city: area },
    location: { type: "Point", coordinates: [47.98 + index * 0.01, 29.34 + index * 0.01] },
    allowedRadius: 0.3,
    selfieReminderCount: null,
    selfieActionTimeoutMinutes: null,
    qrKey: "practice-qr-secret-not-for-browsers",
    // Only the first site signs in here.
    password: index === 0 ? PASSWORD : undefined,
    createdAt: longAgo(200 - index * 10),
  }),
);

const employeeRows = [
  ["Dil Bahadur Gurung", "dil.guard@albayan-security.example", "+965 55120031", 0],
  ["Khaled Fahad Al Kandari", "khaled.k@albayan-security.example", "+965 55120032", 0],
  ["Joseph Thomas Kurian", "joseph.kurian@albayan-security.example", "+965 55120033", 1],
  ["Mohammed Rafiq Ansari", "rafiq.ansari@albayan-security.example", "+965 55120034", 1],
  ["Yaqoub Jassim Al Failakawi", "yaqoub.f@albayan-security.example", "+965 55120035", 2],
  ["Prakash Kumar Shrestha", "prakash.s@albayan-security.example", "+965 55120036", 2],
  ["Anil Varghese Mathew", "anil.mathew@albayan-security.example", "+965 55120037", 0],
  ["Bader Saleh Al Mutawa", "bader.mutawa@albayan-security.example", "+965 55120038", null],
  ["Santosh Rai Limbu", "santosh.limbu@albayan-security.example", "+965 55120039", 1],
  ["Imran Khalid Siddiqui", "imran.s@albayan-security.example", "+965 55120040", 0],
  ["Faisal Ahmad Behbehani", "faisal.b@albayan-security.example", "+965 55120041", null],
  ["Ramkumar Pillai Nair", "ramkumar.nair@albayan-security.example", "+965 55120042", 2],
];

const guards = employeeRows.map(([name, email, mobile, siteIndex], index) => {
  const site = siteIndex === null ? null : sites[siteIndex];
  return account({
    _id: oid("67b4", index + 1),
    name,
    email,
    mobile,
    userType: 5,
    companyId: BAYAN,
    isActive: index === 9 ? 2 : 1,
    // Only the first employee has a practice password: the web refuses them (use the app).
    password: index === 0 ? PASSWORD : undefined,
    address: { fullAddress: `Building ${index + 4}, Kuwait`, country: "Kuwait", state: "Hawalli", city: "Hawalli" },
    isDocumentExpired: false,
    guard: {
      guardNumber: `ABS-${2001 + index}`,
      gender: "male",
      dateOfBirth: new Date(Date.UTC(1980 + (index % 15), index % 12, 3)).toISOString(),
      joinDate: longAgo(100 + index * 9),
      civilIdExpiryDate: new Date(now + 300 * DAY).toISOString(),
      passportExpiryDate: new Date(now + 700 * DAY).toISOString(),
      drivingLicenceExpiryDate: null,
    },
    guardType: null,
    siteDetails: site ? { _id: site._id, name: site.name, email: site.email } : null,
    createdAt: longAgo(150 - index * 5),
  });
});

const siteSupervisors = [
  account({
    _id: SUNIL_SUPERVISOR,
    name: "Sunil Mathew Varghese",
    email: "sunil.supervisor@albayan-security.example",
    mobile: "+965 55120051",
    userType: 8,
    companyId: BAYAN,
    createdAt: longAgo(120),
  }),
  account({
    _id: oid("67b5", 2),
    name: "Talib Hassan Al Shemmari",
    email: "talib.supervisor@albayan-security.example",
    mobile: "+965 55120052",
    userType: 8,
    companyId: BAYAN,
    password: undefined,
    createdAt: longAgo(110),
  }),
];

/** GET /dashboard/today-attendance-summary of each company (keys as the backend sends them). */
const bayanSummary = {
  onTime: 7,
  late: 2,
  notIn: 1,
  onLeave: 1,
  onTimeSiteSupervisors: 1,
  lateSiteSupervisors: 0,
  notInSiteSupervisors: 1,
  onLeaveSiteSupervisors: 0,
  pendingApprovals: 3,
  pendingLeaveRequests: 2,
  pendingManualEntries: 1,
  pendingPenalties: 0,
  pendingApprovalsSiteSupervisors: 0,
  pendingLeaveRequestsSiteSupervisors: 1,
  pendingEmployeeComplaints: 2,
  pendingSiteComplaints: 0,
  pendingSiteSupervisorComplaints: 0,
  pendingMissedSelfieActions: 4,
  pendingEmployeeSupportTickets: 1,
  pendingSiteSupportTickets: 0,
  pendingSiteSupervisorSupportTickets: 0,
  pendingProfileRequests: 2,
};

const data = {
  users: [...companies, ...staff],
  sites,
  guards,
  roles: [
    {
      _id: LEAVE_DESK_ROLE,
      name: "Leave desk",
      status: 1,
      companyId: BAYAN,
      permissions: ["company_dashboard", "leave_list", "company_profile_view", "company_changes_password"],
    },
    { _id: NIGHT_DESK_ROLE, name: "Night shift desk", status: 2, companyId: BAYAN, permissions: ["company_dashboard"] },
  ],
  companyDetails: Object.fromEntries(
    Object.entries(companyNames).map(([id, companyName]) => [id, { companyName, attendanceTimezone: "Asia/Kuwait" }]),
  ),
  companyShell: {
    /**
     * Site supervisors of Al Bayan. Kept outside `siteSupervisors`, so the Admin practice lists
     * (All accounts) keep their numbers; sign-in and the Company totals count them (helpers.mjs).
     */
    siteSupervisors,
    summaries: { [BAYAN]: bayanSummary },
    /** GET /dashboard/today-attendance-summary of site management, by site id. */
    siteSummaries: {
      [SHARQ_SITE]: { onTime: 2, late: 1, notIn: 0, onLeave: 0, onTimeSiteSupervisors: 1, lateSiteSupervisors: 0, notInSiteSupervisors: 0, onLeaveSiteSupervisors: 0 },
    },
    /** Visitors and tasks of site management, by site id. */
    siteTotals: { [SHARQ_SITE]: { visitor: { totalVisitors: 38, todayVisitors: 5 }, task: { totalTasks: 12, todayTasks: 2 } } },
    /** GET /scheduling/employee-availability rows (schedules ending soon, and free employees). */
    availability: { [BAYAN]: [
      { guardId: oid("67b4", 2), guardName: "Khaled Fahad Al Kandari", siteId: sites[0]._id, siteName: sites[0].name, scheduleFrom: kuwaitDay(-25), scheduleTo: kuwaitDay(2), daysLeft: 2, status: "expiring" },
      { guardId: oid("67b4", 4), guardName: "Mohammed Rafiq Ansari", siteId: sites[1]._id, siteName: sites[1].name, scheduleFrom: kuwaitDay(-20), scheduleTo: kuwaitDay(6), daysLeft: 6, status: "expiring" },
      { guardId: oid("67b4", 8), guardName: "Bader Saleh Al Mutawa", siteId: null, siteName: "", scheduleFrom: null, scheduleTo: null, daysLeft: null, status: "free" },
      { guardId: oid("67b4", 11), guardName: "Faisal Ahmad Behbehani", siteId: null, siteName: "", scheduleFrom: null, scheduleTo: null, daysLeft: null, status: "free" },
    ] },
    /** Site management with no site supervisor, and sites with no employee, by company. */
    withoutSupervisor: { [BAYAN]: [{ siteManagementId: sites[2]._id, siteName: sites[2].name, email: sites[2].email }] },
    withoutGuard: { [BAYAN]: [{ siteManagementId: sites[3]._id, siteName: sites[3].name, email: sites[3].email }] },
  },
  messages: {
    en: {
      "user.user_not_login_web": "This user has not logged in through the web",
      "error.expiry_date_in_past": "Company package has expired.",
      "error.Contact_company_expire_package": "Your company package has expired, please contact the company to renew it.",
      "company.Company_not_found": "Company not found.",
    },
    ar: {
      "user.user_not_login_web": "هذا المستخدم لم يسجل الدخول عبر الويب",
      "error.expiry_date_in_past": "انتهت صلاحية باقة الشركة.",
      "error.Contact_company_expire_package": "انتهت صلاحية باقة شركتك، يرجى التواصل مع الشركة للتجديد.",
      "company.Company_not_found": "الشركة غير موجودة.",
    },
  },
};

export default data;
