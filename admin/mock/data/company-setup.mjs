/**
 * Company setup on the practice server (batch C7): profile change and account delete requests,
 * the company profile, common settings, selfie reminders, holidays, attendance grace and employee
 * groups of Al Bayan Security Services. Fictional Kuwaiti data with long Arabic and English names,
 * enough rows for paging, and a limited staff member ("Records desk") for permission tests.
 * People and sites are those of company-shell.mjs and company-people.mjs, by id.
 */
const DAY = 86_400_000;
const HOUR = 3_600_000;
const now = Date.now();
const PASSWORD = "Maham@12345";

const oid = (prefix, n) => `${prefix}${n.toString(16).padStart(24 - prefix.length, "0")}`;

export const BAYAN = oid("67b0", 1);
const site = (n) => oid("67b3", n);
const guard = (n) => oid("67b4", n);
const c2Guard = (n) => oid("67c23", n);
const supervisor = (n) => oid("67b5", n);
const c2Supervisor = (n) => oid("67c25", n);
const ago = (days, hours = 0) => new Date(now - days * DAY - hours * HOUR).toISOString();

/** Midnight in Kuwait (UTC+3) of a `YYYY-MM-DD` day: how the backend stores a holiday. */
const kuwaitMidnight = (ymd) => new Date(Date.parse(`${ymd}T00:00:00Z`) - 3 * HOUR).toISOString();
const kuwaitToday = () => new Date(now + 3 * HOUR).toISOString().slice(0, 10);
const shiftDay = (ymd, days) => new Date(Date.parse(`${ymd}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

export const RECORDS_ROLE = oid("67c7a", 1);
export const MARYAM_STAFF = oid("67c7b", 1);
const HAYA_STAFF = "67b100000000000000000001";

/* Account delete requests (AccountDeleteRequestStatus: 1 pending, 2 approved, 3 rejected, 4 escalated) */

const actor = (id, name, userType) => ({ _id: id, name, userType });
const SITE_ACTOR = actor(site(1), "Sharq Pearl Residence", 6);
const SUPERVISOR_ACTOR = actor(supervisor(1), "Sunil Mathew Varghese", 8);
const OWNER_ACTOR = actor(BAYAN, "Nawaf Nasser Al Suwaidan", 3);

const deleteRow = (n, fields) => ({
  _id: oid("67c70", n),
  companyId: BAYAN,
  status: 1,
  companyStatus: 1,
  companyActionBy: null,
  companyRejectReason: null,
  siteStatus: 2,
  siteActionBy: SITE_ACTOR,
  siteRejectReason: null,
  adminStatus: null,
  adminActionBy: null,
  adminRejectReason: null,
  escalatedAt: null,
  isDeleted: 0,
  ...fields,
});

const deleteRequests = [
  deleteRow(1, { userId: guard(2), requesterUserType: 5, siteId: site(1), accountDeleteReason: "I am leaving Kuwait at the end of the month and will not come back.", createdAt: ago(2, 3) }),
  deleteRow(2, { userId: c2Guard(1), requesterUserType: 5, siteId: site(1), siteStatus: 4, siteActionBy: null, escalatedAt: ago(1), accountDeleteReason: "أرغب في حذف حسابي لأنني انتقلت للعمل في شركة أخرى خارج قطاع الأمن.", createdAt: ago(4) }),
  deleteRow(3, { userId: guard(4), requesterUserType: 5, siteId: site(2), siteActionBy: SUPERVISOR_ACTOR, accountDeleteReason: "Personal reasons.", createdAt: ago(5) }),
  deleteRow(4, { userId: guard(6), requesterUserType: 5, siteId: site(3), status: 3, companyStatus: 3, companyActionBy: OWNER_ACTOR, companyRejectReason: "Please finish your contract and return the radio first.", accountDeleteReason: "I want a new account with my new mobile number.", createdAt: ago(12) }),
  deleteRow(5, { userId: guard(5), requesterUserType: 5, siteId: site(3), status: 2, companyStatus: 2, companyActionBy: OWNER_ACTOR, accountDeleteReason: "Contract finished.", createdAt: ago(20) }),
  deleteRow(6, { userId: c2Guard(4), requesterUserType: 5, siteId: site(1), accountDeleteReason: "", createdAt: ago(1, 5) }),
  deleteRow(7, { userId: site(4), requesterUserType: 6, siteId: site(4), siteStatus: 2, siteActionBy: null, accountDeleteReason: "This site closed after the marina contract ended.", createdAt: ago(3) }),
  deleteRow(8, { userId: c2Supervisor(2), requesterUserType: 8, siteId: site(1), siteStatus: 2, siteActionBy: null, accountDeleteReason: "I am moving to a role without the app.", createdAt: ago(6) }),
  deleteRow(9, { userId: c2Supervisor(3), requesterUserType: 8, siteId: site(2), siteStatus: 2, siteActionBy: null, status: 3, companyStatus: 3, companyActionBy: OWNER_ACTOR, companyRejectReason: "You still supervise two sites.", accountDeleteReason: "Not needed any more.", createdAt: ago(15) }),
  deleteRow(10, { userId: HAYA_STAFF, requesterUserType: 4, siteId: null, siteStatus: 2, siteActionBy: null, accountDeleteReason: "I will use my personal email for the new desk.", createdAt: ago(2) }),
  ...Array.from({ length: 12 }, (_, index) =>
    deleteRow(20 + index, {
      userId: c2Guard(5 + index),
      requesterUserType: 5,
      siteId: site(1 + (index % 3)),
      status: index % 3 === 0 ? 1 : index % 3 === 1 ? 2 : 3,
      companyStatus: index % 3 === 0 ? 1 : index % 3 === 1 ? 2 : 3,
      companyActionBy: index % 3 === 0 ? null : OWNER_ACTOR,
      companyRejectReason: index % 3 === 2 ? "Return your uniform first." : null,
      siteStatus: index % 4 === 0 ? 4 : 2,
      accountDeleteReason: index % 2 ? "Going back home." : "العودة إلى بلدي بعد انتهاء العقد.",
      createdAt: ago(25 + index * 2),
    }),
  ),
];

/* Profile change requests (ProfileUpdateStatus: 0 pending, 1 approved, 2 rejected, 3 escalated) */

const change = (currentValue, requestedValue) => ({ currentValue, requestedValue });
const profileRow = (n, fields) => ({
  _id: oid("67c71", n),
  companyId: BAYAN,
  status: 0,
  siteStatus: 1,
  companyStatus: 0,
  siteActionBy: SITE_ACTOR,
  companyApprovedBy: null,
  rejectionReason: "",
  isDeleted: 0,
  ...fields,
});

const profileRequests = [
  profileRow(1, {
    guardId: guard(1),
    siteManagementId: site(1),
    mobile: change("+965 55120031", "+965 55129931"),
    presentAddress: change({ fullAddress: "Building 4, Kuwait", city: "Hawalli", country: "Kuwait" }, { fullAddress: "Block 2, Street 14, House 9", city: "Salmiya", country: "Kuwait" }),
    createdAt: ago(1, 4),
  }),
  profileRow(2, {
    guardId: c2Guard(1),
    siteManagementId: site(1),
    siteStatus: 3,
    siteActionBy: null,
    name: change("عبدالرحمن محمد عبدالله الفهد العتيبي", "عبدالرحمن محمد عبدالله الفهد العتيبي الحربي"),
    passportNumber: change("K1234567", "K7654321"),
    passportExpiryDate: change(new Date(now + 200 * DAY).toISOString(), new Date(now + 3000 * DAY).toISOString()),
    gender: change("male", "male"),
    createdAt: ago(3),
  }),
  profileRow(3, {
    guardId: guard(3),
    siteManagementId: site(2),
    siteActionBy: SUPERVISOR_ACTOR,
    email: change("joseph.kurian@albayan-security.example", "joseph.t.kurian@albayan-security.example"),
    profileImage: change("", "profile/company_3.png"),
    qualification: change("High school", "Diploma in security management"),
    experience: change("2 years", "4 years in residential security"),
    weight: change("78", "74"),
    createdAt: ago(2),
  }),
  profileRow(4, {
    guardId: guard(5),
    siteManagementId: site(3),
    status: 1,
    companyStatus: 1,
    companyApprovedBy: OWNER_ACTOR,
    civilId: change("280010100123", "280010100124"),
    createdAt: ago(9),
  }),
  profileRow(5, {
    guardId: guard(6),
    siteManagementId: site(3),
    status: 2,
    companyStatus: 2,
    companyApprovedBy: OWNER_ACTOR,
    rejectionReason: "The civil ID copy you sent is not readable.",
    civilIdExpiryDate: change(new Date(now + 300 * DAY).toISOString(), new Date(now + 1500 * DAY).toISOString()),
    createdAt: ago(11),
  }),
  ...Array.from({ length: 20 }, (_, index) =>
    profileRow(10 + index, {
      guardId: index < 18 ? c2Guard(2 + index) : guard(7 + index - 18),
      siteManagementId: site(1 + (index % 3)),
      status: index % 4 === 1 ? 1 : index % 4 === 2 ? 2 : 0,
      companyStatus: index % 4 === 1 ? 1 : index % 4 === 2 ? 2 : 0,
      companyApprovedBy: index % 4 === 1 || index % 4 === 2 ? OWNER_ACTOR : null,
      rejectionReason: index % 4 === 2 ? "Please send the new document first." : "",
      siteStatus: index % 5 === 0 ? 3 : 1,
      mobile: change(`+965 6612${String(2001 + index).padStart(4, "0")}`, `+965 6699${String(2001 + index).padStart(4, "0")}`),
      ...(index % 3 === 0 ? { permanentAddress: change({ fullAddress: "House 7, Street 2", city: "Kochi", state: "Kerala", country: "India" }, { fullAddress: "شقة 12، عمارة 5، شارع الخليج العربي", city: "Salmiya", state: "Hawalli Governorate", country: "Kuwait" }) } : {}),
      ...(index % 2 === 0 ? { height: change("172", "173") } : {}),
      createdAt: ago(4 + index, index),
    }),
  ),
];

/* Company profile, common settings, selfie reminders -------------------------------------------- */

const companySettings = {
  [BAYAN]: {
    companyName: "Al Bayan Security Services",
    address: { fullAddress: "Al Hamra Tower, Floor 31, Abdullah Al Ahmad Street", street: "Abdullah Al Ahmad Street", city: "Sharq", state: "Capital Governorate", country: "Kuwait", zipCode: "15463" },
    countryId: oid("67c27", 1),
    stateId: oid("67c28", 1),
    cityId: oid("67c29", 1),
    clientNumberPrefix: "ABS",
    logo: "",
    attendanceTimezone: "Asia/Kuwait",
  },
};

const commonSettings = {
  [BAYAN]: {
    type: 1,
    earlyCheckInTime: 30,
    autoCheckoutAfterShiftMinutes: 120,
    profileUpdateThreshold: 2880,
    accountDeleteThreshold: 2880,
    leaveEscalationThreshold: 1440,
    attendanceApprovalEscalationThreshold: 2880,
    leavePendingReminderIntervalMinutes: 1440,
    supportTicketReminderInterval: 1440,
    supportTicketEscalationInterval: 2880,
    complaintReminderMinutes: 720,
    complaintEscalationMinutes: 2880,
    incidentReminderMinutes: 60,
    incidentAutoUnassignMinutes: 240,
    guardOneTimeTaskReminderMinutes: 60,
    guardDailyTaskReminderMinutes: 60,
    guardWeeklyTaskReminderMinutes: 1440,
    siteOneTimeTaskReminderMinutes: 360,
    siteDailyTaskReminderMinutes: 360,
    siteWeeklyTaskReminderMinutes: 360,
    guardAssetReturnEnabled: true,
    guardLeavePolicyVisible: false,
  },
};

const selfie = {
  [BAYAN]: {
    defaults: { selfieReminderEnabled: true, selfieReminderCount: 3, selfieActionTimeoutMinutes: 10, selfieWarningUploadMinutes: 15, selfieReminderResendCooldownMinutes: 30 },
    sites: {
      [site(2)]: { selfieReminderEnabled: false, selfieReminderCount: 0, selfieActionTimeoutMinutes: 15, selfieWarningUploadMinutes: 15, selfieReminderResendCooldownMinutes: 30 },
      [site(3)]: { selfieReminderEnabled: true, selfieReminderCount: 5, selfieActionTimeoutMinutes: 5, selfieWarningUploadMinutes: 20, selfieReminderResendCooldownMinutes: 60 },
    },
  },
};

/* Holidays (the date is the company's midnight) ------------------------------------------------- */

const year = Number(kuwaitToday().slice(0, 4));
const today = kuwaitToday();
const holidayRows = [
  [`${year}-01-01`, "New Year"],
  [`${year}-02-25`, "Kuwait National Day"],
  [`${year}-02-26`, "Liberation Day"],
  [shiftDay(today, -20), "عطلة نهاية العام الدراسي للموظفين الإداريين"],
  [shiftDay(today, 2), "Staff appreciation day"],
  [shiftDay(today, 6), "Isra and Miraj"],
  [shiftDay(today, 14), "Company anniversary day"],
  [`${year}-12-31`, "Year end stock count"],
  [`${year + 1}-01-01`, "New Year"],
  [`${year - 1}-02-25`, "Kuwait National Day"],
];
const holidays = [...new Map(holidayRows.map((row) => [row[0], row])).values()].map(([ymd, title], index) => ({
  _id: oid("67c72", index + 1),
  companyId: BAYAN,
  title,
  date: kuwaitMidnight(ymd),
  isDeleted: 0,
  createdAt: ago(60),
}));

/* Attendance grace and employee groups --------------------------------------------------------- */

const grace = (n, fields) => ({ _id: oid("67c73", n), companyId: BAYAN, isDeleted: 0, guardId: null, guardGroupId: null, siteManagmentId: null, createdAt: ago(30), ...fields });
const GROUP_NIGHT = oid("67c74", 1);
const GROUP_GATE = oid("67c74", 2);
const GROUP_SUPERVISORS = oid("67c74", 3);

const graceConfigs = [
  grace(1, { scopeType: "COMPANY", assigneeUserType: 5, lateCheckInTime: 10, earlyCheckOutTime: 10 }),
  grace(2, { scopeType: "SITE", assigneeUserType: 5, siteManagmentId: site(2), lateCheckInTime: 15, earlyCheckOutTime: 5 }),
  grace(3, { scopeType: "GROUP", assigneeUserType: 5, guardGroupId: GROUP_NIGHT, lateCheckInTime: 20, earlyCheckOutTime: 10 }),
  grace(4, { scopeType: "GUARD", assigneeUserType: 5, guardId: guard(1), lateCheckInTime: 5, earlyCheckOutTime: 0 }),
  grace(5, { scopeType: "GROUP", assigneeUserType: 8, guardGroupId: GROUP_SUPERVISORS, lateCheckInTime: 30, earlyCheckOutTime: 15 }),
];

const guardGroups = [
  { _id: GROUP_NIGHT, companyId: BAYAN, name: "Night shift patrol team", description: "Patrols between 10 PM and 6 AM at Sharq and Salmiya.", assigneeUserType: 5, guardIds: [guard(2), c2Guard(1), c2Guard(2)], isDeleted: false, createdAt: ago(40) },
  { _id: GROUP_GATE, companyId: BAYAN, name: "فريق البوابات الرئيسية في المجمعات السكنية", description: "", assigneeUserType: 5, guardIds: [], isDeleted: false, createdAt: ago(20) },
  { _id: GROUP_SUPERVISORS, companyId: BAYAN, name: "Weekend supervisors", description: "Site supervisors covering Friday and Saturday.", assigneeUserType: 8, guardIds: [supervisor(1)], isDeleted: false, createdAt: ago(35) },
];

/* People and roles -------------------------------------------------------------------------- */

const data = {
  users: [
    {
      _id: MARYAM_STAFF,
      name: "Maryam Yousef Al Rashidi",
      email: "maryam.records@albayan-security.example",
      mobile: "+965 55120093",
      userType: 4,
      companyId: BAYAN,
      createdBy: BAYAN,
      roleId: RECORDS_ROLE,
      password: PASSWORD,
      profileImage: "",
      isActive: 1,
      isDeleted: 0,
      google2faStatus: 2,
      google2faSecret: "",
      language: "en",
      notificationCount: 0,
      attendanceTimezone: "Asia/Kuwait",
      createdAt: new Date(now - 45 * DAY).toISOString(),
    },
  ],
  roles: [
    {
      _id: RECORDS_ROLE,
      name: "Records desk",
      status: 1,
      companyId: BAYAN,
      permissions: ["company_dashboard", "view_request_profile_list", "holiday_setting_view"],
    },
  ],
  companySetup: { deleteRequests, profileRequests, companySettings, commonSettings, selfie, holidays, graceConfigs, guardGroups },
  messages: {
    en: {
      "setup.list_found": "Records found.",
      "setup.details_found": "Details found.",
      "user.account_delete_request_updated_successfully": "Account delete request updated successfully.",
      "user.account_delete_request_pending_site_approval": "This request is still waiting for the site.",
      "guard.profile_request_updated": "Profile update request updated successfully.",
      "guard.profile_request_already_processed": "This request has already been processed.",
      "guard.profile_request_pending_site_approval": "This request is still waiting for the site.",
      "guard.profile_request_not_found": "Profile update request not found.",
      "validation.email_already_exist": "This email is already used by another account.",
      "validation.mobile_already_exist": "This mobile number is already used by another account.",
      "companySettings.Company_add_settings_updated": "Company settings added successfully.",
      "companySettings.Company_settings_updated": "Company settings updated successfully.",
      "setting.created_successfully": "Settings created successfully.",
      "setting.updated_successfully": "Settings updated successfully.",
      "holidaySetting.Holiday_setting_updated": "Holiday settings updated successfully.",
      "holidaySetting.date_in_past": "The date cannot be in the past.",
      "setting.grace_config_created": "Grace configuration created successfully.",
      "setting.grace_config_updated": "Grace configuration updated successfully.",
      "setting.grace_config_deleted": "Grace configuration deleted successfully.",
      "setting.grace_already_exists": "A grace configuration already exists for this target.",
      "setting.grace_company_cannot_delete": "The company default grace cannot be deleted.",
      "setting.grace_not_found": "Grace configuration not found.",
      "setting.grace_guard_not_in_company": "This person does not belong to your company.",
      "setting.grace_late_range": "Late check-in grace must be between 0 and 240 minutes.",
      "setting.grace_early_range": "Early check-out grace must be between 0 and 240 minutes.",
      "setting.grace_source_guard": "Individual override",
      "setting.grace_source_group": "Group override",
      "setting.grace_source_site": "Site override",
      "setting.grace_source_company": "Company default",
      "setting.grace_source_default": "System default",
      "guard_group.created": "Employee group created successfully.",
      "guard_group.updated": "Employee group updated successfully.",
      "guard_group.deleted": "Employee group deleted successfully.",
      "guard_group.member_added": "Member added to the group.",
      "guard_group.member_removed": "Member removed from the group.",
      "guard_group.not_found": "Employee group not found.",
      "guard_group.name_exists": "A group with this name already exists.",
      "guard_group.guards_already_in_group": "{{guard}} is already in the group {{groupName}}.",
    },
    ar: {
      "setup.list_found": "تم العثور على السجلات.",
      "setup.details_found": "تم العثور على التفاصيل.",
      "user.account_delete_request_updated_successfully": "تم تحديث طلب حذف الحساب بنجاح.",
      "user.account_delete_request_pending_site_approval": "ما زال هذا الطلب بانتظار الموقع.",
      "guard.profile_request_updated": "تم تحديث طلب تعديل الملف الشخصي بنجاح.",
      "guard.profile_request_already_processed": "تمت معالجة هذا الطلب بالفعل.",
      "guard.profile_request_pending_site_approval": "ما زال هذا الطلب بانتظار الموقع.",
      "guard.profile_request_not_found": "طلب تعديل الملف الشخصي غير موجود.",
      "validation.email_already_exist": "هذا البريد الإلكتروني مستخدم في حساب آخر.",
      "validation.mobile_already_exist": "رقم الجوال هذا مستخدم في حساب آخر.",
      "companySettings.Company_add_settings_updated": "تمت إضافة إعدادات الشركة بنجاح.",
      "companySettings.Company_settings_updated": "تم تحديث إعدادات الشركة بنجاح.",
      "setting.created_successfully": "تم إنشاء الإعدادات بنجاح.",
      "setting.updated_successfully": "تم تحديث الإعدادات بنجاح.",
      "holidaySetting.Holiday_setting_updated": "تم تحديث إعدادات العطلات بنجاح.",
      "holidaySetting.date_in_past": "لا يمكن أن يكون التاريخ في الماضي.",
      "setting.grace_config_created": "تم إنشاء إعداد المهلة بنجاح.",
      "setting.grace_config_updated": "تم تحديث إعداد المهلة بنجاح.",
      "setting.grace_config_deleted": "تم حذف إعداد المهلة بنجاح.",
      "setting.grace_already_exists": "يوجد إعداد مهلة لهذا الهدف بالفعل.",
      "setting.grace_company_cannot_delete": "لا يمكن حذف المهلة الافتراضية للشركة.",
      "setting.grace_not_found": "إعداد المهلة غير موجود.",
      "setting.grace_guard_not_in_company": "هذا الشخص لا ينتمي إلى شركتكم.",
      "setting.grace_late_range": "يجب أن تكون مهلة التأخر في الحضور بين 0 و240 دقيقة.",
      "setting.grace_early_range": "يجب أن تكون مهلة الانصراف المبكر بين 0 و240 دقيقة.",
      "setting.grace_source_guard": "قاعدة فردية",
      "setting.grace_source_group": "قاعدة المجموعة",
      "setting.grace_source_site": "قاعدة الموقع",
      "setting.grace_source_company": "الإعداد الافتراضي للشركة",
      "setting.grace_source_default": "الإعداد الافتراضي للنظام",
      "guard_group.created": "تم إنشاء مجموعة الموظفين بنجاح.",
      "guard_group.updated": "تم تحديث مجموعة الموظفين بنجاح.",
      "guard_group.deleted": "تم حذف مجموعة الموظفين بنجاح.",
      "guard_group.member_added": "تمت إضافة العضو إلى المجموعة.",
      "guard_group.member_removed": "تمت إزالة العضو من المجموعة.",
      "guard_group.not_found": "مجموعة الموظفين غير موجودة.",
      "guard_group.name_exists": "توجد مجموعة بهذا الاسم بالفعل.",
      "guard_group.guards_already_in_group": "{{guard}} موجود بالفعل في مجموعة {{groupName}}.",
    },
  },
};

export default data;
