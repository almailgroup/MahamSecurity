/**
 * Policies of Al Bayan Security Services on the practice server (batch C8b): what the company wrote
 * for its staff roles, sites, site supervisors and employees, and a staff member who manages them.
 * Fictional Kuwaiti people; password Maham@12345.
 *
 * Kept in `companyPolicies`, apart from the Admin practice policies (their tests count those). Ids
 * start with 67c8b and are made in order, so they stay the same between runs.
 *
 * - Reem (role "Policy desk", made from the HR template): sees, adds, edits and shows or hides the
 *   company's policies; she may not delete them.
 * - Haya (role "Leave desk", no policy key): only reads what was sent to her role or to every role.
 * - Sharq Pearl Residence (site management): reads what was sent to site management.
 * - Nothing is hidden for site supervisors: "Hidden" with "Our site supervisors" is the empty list.
 */
const PASSWORD = "Maham@12345";
const DAY = 86_400_000;
const now = Date.now();
const daysAgo = (days, hour = 9) => {
  const at = new Date(now - days * DAY);
  at.setUTCHours(hour - 3, 20, 0, 0);
  return at.toISOString();
};
const oid = (prefix, n) => `${prefix}${n.toString(16).padStart(24 - prefix.length, "0")}`;
/** mock/data/content.mjs: the Admin's policy templates. */
const template = (n) => `6b40${"0".repeat(16)}${n.toString(16).padStart(4, "0")}`;

const BAYAN = oid("67b0", 1);
const LEAVE_DESK_ROLE = oid("67b2", 1);
export const POLICY_DESK_ROLE = oid("67c8b0", 1);
export const REEM_STAFF = oid("67c8b1", 1);

const users = [
  {
    _id: REEM_STAFF,
    name: "Reem Khalid Al Sabah",
    email: "reem.policies@albayan-security.example",
    mobile: "+965 55120097",
    userType: 4,
    roleId: POLICY_DESK_ROLE,
    companyId: BAYAN,
    createdBy: BAYAN,
    password: PASSWORD,
    profileImage: "",
    isActive: 1,
    isDeleted: 0,
    google2faStatus: 2,
    google2faSecret: "",
    language: "en",
    notificationCount: 0,
    attendanceTimezone: "Asia/Kuwait",
    createdAt: daysAgo(90),
  },
];

const roles = [
  {
    _id: POLICY_DESK_ROLE,
    name: "Policy desk",
    // Made from the HR template: policies "for HR" reach it.
    roleCode: "HR",
    status: 1,
    companyId: BAYAN,
    permissions: ["company_dashboard", "company_profile_view", "policy_create_list", "policy_List", "add_policy", "edit_policy", "policy_status"],
  },
];

/* Policies ------------------------------------------------------------------------------------ */

const topics = [
  {
    en: "Uniform and appearance on duty at every residential and commercial site of Al Bayan Security Services",
    ar: "الزي الرسمي والمظهر أثناء العمل في جميع المواقع السكنية والتجارية لشركة البيان للخدمات الأمنية",
    template: 4,
  },
  { en: "Code of conduct for our staff", ar: "قواعد السلوك لموظفينا", template: 2 },
  { en: "Leave requests during Ramadan and Eid", ar: "طلبات الإجازة خلال رمضان والعيد" },
  { en: "Visitor handling at the main gate", ar: "التعامل مع الزوار عند البوابة الرئيسية" },
  { en: "Night patrol rounds and radio checks", ar: "جولات الدورية الليلية وفحص أجهزة الاتصال" },
  { en: "Overtime approval and payment", ar: "اعتماد العمل الإضافي ودفعه", template: 10 },
  { en: "Fire alarm and evacuation steps", ar: "خطوات إنذار الحريق والإخلاء" },
  { en: "Phone use on shift", ar: "استخدام الهاتف أثناء الوردية" },
  { en: "Keys and access cards", ar: "المفاتيح وبطاقات الدخول" },
  { en: "Reporting an incident within one hour", ar: "الإبلاغ عن الحوادث خلال ساعة واحدة" },
  { en: "Heat safety in summer months", ar: "السلامة من الحر في أشهر الصيف" },
  { en: "Parking rules for company vehicles", ar: "قواعد مواقف مركبات الشركة" },
  { en: "Handover between day and night shifts", ar: "التسليم بين الوردية النهارية والليلية" },
  { en: "Lost and found items", ar: "المفقودات والموجودات" },
];

/** Who each policy is for, in turn: site management, every staff role, employees, two roles, site supervisors, one role. */
const TARGETS = [
  { targetType: 6, roleCodes: [] },
  { targetType: 3, roleCodes: ["all"] },
  { targetType: 5, roleCodes: [] },
  { targetType: 3, roleCodes: ["SUPERVISOR", "HR"] },
  { targetType: 8, roleCodes: [] },
  { targetType: 3, roleCodes: ["OPERATIONS_MANAGER"] },
];

/** Role ids the backend stores (resolveRoleIdsFromRoleCodes): the company's roles by template code or name. */
const ROLE_IDS = { SUPERVISOR: [oid("67c68", 1)], HR: [POLICY_DESK_ROLE], OPERATIONS_MANAGER: [oid("67c68", 2)], "Leave desk": [LEAVE_DESK_ROLE] };

const body = {
  en: (title) =>
    `<p>${title}: this applies to everyone at <strong>Al Bayan Security Services</strong> who received it, from their first shift after it is published.</p><ul><li>Read it fully before your next shift.</li><li>Ask your supervisor if anything is unclear.</li></ul>`,
  ar: (title) =>
    `<p>${title}: تنطبق على كل من استلمها في <strong>شركة البيان للخدمات الأمنية</strong> اعتبارًا من أول وردية بعد نشرها.</p><ul><li>اقرأها كاملة قبل ورديتك القادمة.</li><li>اسأل مشرفك إذا كان هناك ما هو غير واضح.</li></ul>`,
  hi: (title) => `<p>${title}: कृपया अगली शिफ्ट से पहले यह नीति पढ़ें।</p>`,
  ur: (title) => `<p>${title}: براہ کرم اگلی شفٹ سے پہلے یہ پالیسی پڑھیں۔</p>`,
};

/** Days ago each policy was written: the first three are this week's (the "New" ones). */
const AGE = [1, 2, 3, 6, 9, 12, 15, 18, 21, 24, 28, 33, 38, 44, 50, 57, 64, 71, 79, 87, 95, 104, 113, 122, 131, 140, 150];

const policies = AGE.map((age, index) => {
  const topic = topics[index % topics.length];
  const round = Math.floor(index / topics.length);
  const suffix = round ? ` (${round + 1})` : "";
  // The third one goes to the Leave desk role by name (a role made by hand has no template code).
  const target = index === 2 ? { targetType: 3, roleCodes: ["Leave desk"] } : TARGETS[index % TARGETS.length];
  const title = { en: `${topic.en}${suffix}`, ar: `${topic.ar}${suffix}`, hi: `${topic.en}${suffix} (हिंदी)`, ur: `${topic.en}${suffix} (اردو)` };
  const off = target.targetType !== 8 && (index % 4 === 3 || index === 12);
  const byReem = index % 5 === 4;
  const createdAt = daysAgo(age, 8 + (index % 8));
  return {
    _id: oid("67c8b2", index + 1),
    companyId: BAYAN,
    title,
    description: { en: body.en(title.en), ar: body.ar(title.ar), hi: body.hi(title.en), ur: body.ur(title.en) },
    targetType: target.targetType,
    targetOwner: false,
    roleCodes: target.roleCodes,
    roleIds: target.roleCodes.flatMap((code) => ROLE_IDS[code] ?? []),
    status: off ? 2 : 1,
    policyTemplate: round === 0 && topic.template ? template(topic.template) : null,
    createdBy: byReem ? REEM_STAFF : BAYAN,
    createdByType: byReem ? 4 : 3,
    document: [],
    isDeleted: 0,
    createdAt,
    // The fourth one was changed yesterday.
    updatedAt: index === 3 ? daysAgo(1, 14) : createdAt,
  };
});

const data = {
  users,
  roles,
  companyPolicies: { policies },
};

export default data;
