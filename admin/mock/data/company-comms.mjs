/**
 * Messages of Al Bayan Security Services on the practice server (batch C6): support tickets the
 * company raised to Admin and those its employees, sites and site supervisors raised to it, SOS
 * alerts, bell notifications, news and announcements the company sent, sent notifications and
 * emails, and the company's own app pages. Fictional Kuwaiti people; password Maham@12345.
 *
 * Kept in `companyComms`, apart from the Admin practice lists (their tests count those). Ids start
 * with 67c6 and are made in order, so they stay the same between runs.
 *
 * - Dana (Front desk role): support list + read conversations, notification history, news list;
 *   no SOS, no replies, no sending.
 * - Sharq Pearl Residence: its own tickets, employee tickets given to it, none from site
 *   supervisors (the empty list), SOS alerts at the site.
 */
const PASSWORD = "Maham@12345";
const MINUTE = 60_000;
const now = Date.now();
const ago = (minutes) => new Date(now - minutes * MINUTE).toISOString();
const oid = (prefix, n) => `${prefix}${n.toString(16).padStart(24 - prefix.length, "0")}`;

const BAYAN = oid("67b0", 1);
const HAYA = oid("67b1", 1);
const SITES = [1, 2, 3, 4].map((n) => oid("67b3", n));
const SHARQ = SITES[0];
const GUARDS = Array.from({ length: 12 }, (_, index) => oid("67b4", index + 1));
const SUPERVISORS = [oid("67b5", 1), oid("67b5", 2)];
/** company-shell.mjs: which site each employee works at (null: none). */
const GUARD_SITE = [0, 0, 1, 1, 2, 2, 0, null, 1, 0, null, 2];
const SITE_NAMES = ["Sharq Pearl Residence", "Salmiya Gate Offices", "Jabriya Clinic Block C", "Fintas Marina Walk"];
const GUARD_NAMES = [
  "Dil Bahadur Gurung",
  "Khaled Fahad Al Kandari",
  "Joseph Thomas Kurian",
  "Mohammed Rafiq Ansari",
  "Yaqoub Jassim Al Failakawi",
  "Prakash Kumar Shrestha",
  "Anil Varghese Mathew",
  "Bader Saleh Al Mutawa",
  "Santosh Rai Limbu",
  "Imran Khalid Siddiqui",
  "Faisal Ahmad Behbehani",
  "Ramkumar Pillai Nair",
];
const SUPERVISOR_NAMES = ["Sunil Mathew Varghese", "Talib Hassan Al Shemmari"];

export const FRONT_DESK_ROLE = oid("67c68", 1);
const OPERATIONS_ROLE = oid("67c68", 2);
export const DANA_STAFF = oid("67c69", 1);
const JARRAH_STAFF = oid("67c69", 2);

const staff = (fields) => ({
  userType: 4,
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
  createdAt: ago(60 * 24 * 40),
  ...fields,
});

const users = [
  staff({ _id: DANA_STAFF, name: "Dana Faisal Al Roumi", email: "dana.frontdesk@albayan-security.example", mobile: "+965 55120095", roleId: FRONT_DESK_ROLE }),
  staff({ _id: JARRAH_STAFF, name: "جراح عبدالعزيز يوسف المطيري", email: "jarrah.operations@albayan-security.example", mobile: "+965 55120096", roleId: OPERATIONS_ROLE }),
];

const roles = [
  {
    _id: FRONT_DESK_ROLE,
    name: "Front desk",
    // The role template it was made from: news and notifications "for Supervisor" reach it.
    roleCode: "SUPERVISOR",
    status: 1,
    companyId: BAYAN,
    permissions: [
      "company_dashboard",
      "supervisor_support_ticket_list",
      "supervisor_support_ticket_view_chat",
      "company_send_notification_list",
      "news_create_list",
      "company_profile_view",
    ],
  },
  {
    _id: OPERATIONS_ROLE,
    name: "Operations desk",
    roleCode: "OPERATIONS_MANAGER",
    status: 1,
    companyId: BAYAN,
    permissions: ["company_dashboard", "supervisor_support_ticket_list", "supervisor_support_ticket_view_chat", "supervisor_support_ticket_send_message", "supervisor_support_ticket_close", "sos_list"],
  },
];

/* Support tickets ----------------------------------------------------------------------------- */

/** Site management accounts raise tickets in turn: Sharq, Salmiya, Sharq, Jabriya, … */
const SITE_TURN = [0, 1, 0, 2];
let siteTurn = 0;
const person = (type, n) => {
  if (type === 6) {
    const index = SITE_TURN[siteTurn++ % SITE_TURN.length];
    return { _id: SITES[index], name: SITE_NAMES[index], userType: 6 };
  }
  if (type === 3) return { _id: BAYAN, name: "Nawaf Nasser Al Suwaidan", userType: 3 };
  if (type === 4) return n % 2 === 0 ? { _id: DANA_STAFF, name: "Dana Faisal Al Roumi", userType: 4 } : { _id: HAYA, name: "Haya Adel Al Mansour", userType: 4 };
  if (type === 8) return { _id: SUPERVISORS[n % 2], name: SUPERVISOR_NAMES[n % 2], userType: 8 };
  const index = n % GUARDS.length;
  return { _id: GUARDS[index], name: GUARD_NAMES[index], userType: 5, siteIndex: GUARD_SITE[index] };
};

const toAdmin = [
  ["Payslips for November show the wrong overtime rate", "The payroll export uses 1.25 instead of 1.5 for Friday overtime at all four sites."],
  ["لا يمكن رفع شهادات تدريب الحراس الجدد بصيغة PDF في صفحة المستندات", "تظهر رسالة خطأ عند رفع أي ملف أكبر من 2 ميغابايت."],
  ["Please add two more sites to our gold package", "We signed new contracts in Fintas and Mangaf and need room for two sites."],
  ["Selfie checks arrive at 3 AM for the day shift", "Day shift guards at Salmiya Gate get selfie requests during the night."],
  ["The app logs out every few minutes on iPhone", "Several guards report being signed out while on patrol."],
  ["طلب تغيير اسم الشركة في الفاتورة", "نرجو كتابة الاسم الكامل للشركة كما في السجل التجاري."],
  ["Export of attendance to Excel has empty columns", "The check-out column is empty for night shifts that end after midnight."],
  ["Map does not show the site radius", "The circle around Jabriya Clinic is not drawn on the site page."],
];

const toCompany = [
  ["My salary for last month is missing one week", "I worked seven days at Sharq Pearl Residence but only six are paid."],
  ["طلب إجازة طارئة للسفر إلى الهند بسبب مرض الوالدة", "أحتاج إلى إجازة أسبوعين اعتبارًا من الأسبوع القادم."],
  ["The QR code at the main gate cannot be scanned", "The printed code is faded by the sun; the app does not read it."],
  ["Uniform jacket size is too small", "I received size M but I need XL for the winter jacket."],
  ["Night shift has no relief guard on Fridays", "From 2 AM there is only one guard for the whole building."],
  ["طلب نقل إلى موقع قريب من السكن في منطقة الفحيحيل", "السكن بعيد عن موقع الجابرية ويستغرق الطريق ساعتين."],
  ["Radio battery does not last the shift", "Radio 07 is empty after five hours."],
  ["Visitor parking signs are missing", "Visitors park at the emergency exit because the signs fell down."],
  ["Water cooler at the guard room is broken", "There is no drinking water at the post since Monday."],
  ["I cannot see my schedule for next week", "The app shows an empty week after the update."],
];

/**
 * [raised by type, status (0 closed, 1 open, 2 answered), review (0 waiting, 1 given, 2 back),
 *  given to: "role" | "operations" | "supervisor" | "site" | null]
 */
const managedPlan = [
  [5, 1, 0, null], [5, 1, 0, null], [6, 1, 0, null], [5, 2, 1, "role"], [5, 1, 1, "site"], [8, 1, 0, null],
  [5, 1, 1, "supervisor"], [5, 2, 1, "site"], [6, 2, 1, "operations"], [5, 1, 2, null], [8, 2, 1, "role"], [5, 0, 1, "role"],
  [5, 1, 1, "site"], [5, 2, 0, null], [6, 1, 2, null], [5, 1, 1, "operations"], [8, 0, 1, "site"], [5, 1, 1, "supervisor"],
  [5, 2, 1, "site"], [5, 0, 0, null], [6, 1, 1, "role"], [5, 1, 2, null], [8, 1, 1, "operations"], [5, 1, 0, null],
  [5, 2, 1, "role"], [6, 0, 1, "operations"], [5, 1, 1, "supervisor"],
];

const adminPlan = [[3, 1, 0], [4, 2, 0], [3, 2, 1], [4, 1, 0], [3, 0, 1], [3, 1, 2], [4, 0, 0], [3, 2, 0]];
const ADMIN_DESK = { id: "66a1b2c3d4e5f60718293b05", name: "Support desk" };

let ticketNo = 0;
const tickets = [];
for (const [index, [type, status, review]] of adminPlan.entries()) {
  ticketNo += 1;
  const raiser = person(type, index);
  const [subject, message] = toAdmin[index % toAdmin.length];
  tickets.push({
    _id: oid("67c60", ticketNo),
    ticketNo: `ABS-${String(5000 + ticketNo)}`,
    companyId: BAYAN,
    userId: raiser._id,
    userType: type,
    subject,
    message,
    mediaMessage: index === 0 ? ["practice/attendance_screen_1.png"] : [],
    msgType: index === 0 ? 2 : 1,
    status,
    reviewStatus: review,
    assignType: review === 1 ? 2 : null,
    assignToRoleId: review === 1 ? ADMIN_DESK.id : null,
    assignToRoleName: review === 1 ? ADMIN_DESK.name : null,
    assignToUserIds: [],
    assignToSiteManagementId: null,
    assignToSiteSupervisorId: null,
    assignmentNotes: "",
    siteId: null,
    approvedAt: review === 1 ? ago(60 * (20 + index * 30)) : null,
    escalatedAt: review === 2 ? ago(60 * (10 + index * 30)) : null,
    createdAt: ago(60 * (24 + index * 31)),
    isDeleted: 0,
  });
}

for (const [index, [type, status, review, given]] of managedPlan.entries()) {
  ticketNo += 1;
  const raiser = person(type, index);
  const [subject, message] = toCompany[index % toCompany.length];
  // Employees and site supervisors raise tickets about a site: theirs, or Sharq for supervisors.
  const siteIndex = type === 6 ? SITES.indexOf(raiser._id) : type === 8 ? 0 : (raiser.siteIndex ?? 0);
  const siteId = SITES[siteIndex];
  // Sharq gets employee tickets only; site supervisor tickets go to Salmiya (Sharq's empty list).
  const toSite = given === "site" ? (type === 8 || index % 3 === 2 ? SITES[1] : SHARQ) : null;
  tickets.push({
    _id: oid("67c60", ticketNo),
    ticketNo: `ABS-${String(5000 + ticketNo)}`,
    companyId: BAYAN,
    userId: raiser._id,
    userType: type,
    subject: index >= toCompany.length ? `${subject} (${index + 1})` : subject,
    message,
    mediaMessage: index === 2 ? ["practice/gate_photo_2.png"] : [],
    msgType: index === 2 ? 2 : 1,
    status,
    reviewStatus: review,
    assignType: given === "role" || given === "operations" ? 4 : given === "supervisor" ? 8 : given === "site" ? 6 : null,
    assignToRoleId: given === "role" ? FRONT_DESK_ROLE : given === "operations" ? OPERATIONS_ROLE : null,
    assignToRoleName: given === "role" ? "Front desk" : given === "operations" ? "Operations desk" : null,
    assignToUserIds: [],
    assignToSiteManagementId: toSite,
    assignToSiteSupervisorId: given === "supervisor" ? SUPERVISORS[index % 2] : null,
    assignmentNotes: given ? "Please answer today and keep the employee informed." : "",
    siteId,
    approvedAt: review === 1 ? ago(60 * (5 + index * 13)) : null,
    escalatedAt: review === 2 ? ago(60 * (3 + index * 13)) : null,
    createdAt: index === 0 ? ago(40) : ago(60 * (8 + index * 13)),
    isDeleted: 0,
  });
}

let messageNo = 0;
const ticketMessages = tickets.flatMap((ticket, index) => {
  const rows = [];
  const add = (senderId, minutes, text) => {
    messageNo += 1;
    rows.push({ _id: oid("67c61", messageNo), ticketId: ticket._id, senderId, message: text, mediaMessage: [], msgType: 1, createdAt: new Date(Date.parse(ticket.createdAt) + minutes * MINUTE).toISOString() });
  };
  add(ticket.userId, 0, ticket.message);
  if (ticket.status !== 1 || index % 4 === 1) {
    const answer = [3, 4].includes(ticket.userType) ? "65f0a1b2c3d4e5f607182901" : ticket.assignToSiteManagementId ?? ticket.assignToSiteSupervisorId ?? BAYAN;
    add(answer, 35, index % 2 === 0 ? "Thank you, we are checking this now and will update you today." : "شكرًا، نعمل على ذلك وسنرد عليك اليوم.");
  }
  if (ticket.status === 2 && index % 3 === 0) add(ticket.userId, 70, "Thank you. Please tell me when it is fixed.");
  return rows;
});

let historyNo = 0;
const ticketHistory = tickets.flatMap((ticket) => {
  const rows = [];
  const add = (action, by, minutes, assign = null, notes = "") => {
    historyNo += 1;
    rows.push({ _id: oid("67c6a", historyNo), ticketId: ticket._id, action, actionBy: by, actionAssign: assign, notes, createdAt: new Date(Date.parse(ticket.createdAt) + minutes * MINUTE).toISOString() });
  };
  const raiser = { _id: ticket.userId, name: "", userType: ticket.userType };
  add("TICKET_CREATED", raiser, 0);
  if (ticket.assignToRoleName || ticket.assignToSiteManagementId || ticket.assignToSiteSupervisorId) {
    const name = ticket.assignToRoleName ?? (ticket.assignToSiteManagementId ? SITE_NAMES[SITES.indexOf(ticket.assignToSiteManagementId)] : SUPERVISOR_NAMES[SUPERVISORS.indexOf(ticket.assignToSiteSupervisorId)]);
    add("ASSIGNED", { _id: BAYAN, name: "Nawaf Nasser Al Suwaidan", userType: 3 }, 20, { name, type: ticket.assignType, specificUserName: "" }, ticket.assignmentNotes);
  }
  if (ticket.reviewStatus === 2) add("ESCALATED", raiser, 50, null, "No answer in time.");
  if (ticket.status === 0) add("CLOSED", { _id: BAYAN, name: "Nawaf Nasser Al Suwaidan", userType: 3 }, 90);
  return rows;
});

/* SOS alerts ---------------------------------------------------------------------------------- */

const sosWords = [
  "A man is trying to climb the back fence near the car park.",
  "حريق صغير في غرفة الكهرباء بالطابق الأرضي، تم إخلاء المبنى.",
  "Visitor collapsed in the lobby, ambulance called.",
  "Two cars blocked the main gate and the drivers are fighting.",
  "Water is coming in under the server room door.",
  "شخص مشبوه يصور البوابة الرئيسية منذ نصف ساعة.",
  "Lift stuck between floors 3 and 4 with two people inside.",
  "",
];

const sos = Array.from({ length: 27 }, (_, index) => {
  // Most from employees; every fifth from a site supervisor, every seventh from site management.
  const kind = index % 7 === 3 ? 6 : index % 5 === 4 ? 8 : 5;
  const guardIndex = [0, 1, 6, 9, 2, 3, 4, 5, 8, 11][index % 10];
  const siteIndex = kind === 6 ? index % 3 : kind === 8 ? index % 2 : (GUARD_SITE[guardIndex] ?? 0);
  const sender =
    kind === 6
      ? { _id: SITES[siteIndex], name: SITE_NAMES[siteIndex], profileImage: "", userType: 6, roleName: "", guardTypeTitle: "" }
      : kind === 8
        ? { _id: SUPERVISORS[index % 2], name: SUPERVISOR_NAMES[index % 2], profileImage: "", userType: 8, roleName: "", guardTypeTitle: "" }
        : { _id: GUARDS[guardIndex], name: GUARD_NAMES[guardIndex], profileImage: "", userType: 5, roleName: "", guardTypeTitle: index % 3 === 0 ? "Patrol guard" : "Static guard" };
  const createdAt = ago(index === 0 ? 25 : 60 * (2 + index * 11));
  return {
    _id: oid("67c62", index + 1),
    companyId: BAYAN,
    siteManagementId: SITES[siteIndex],
    userId: sender._id,
    message: sosWords[index % sosWords.length],
    alertTime: createdAt,
    createdAt,
    address: { fullAddress: `Block ${siteIndex + 3}, Street ${20 + siteIndex}, ${["Sharq", "Salmiya", "Jabriya", "Fintas"][siteIndex]}, Kuwait` },
    location: index % 6 === 5 ? { type: "Point", coordinates: [0, 0] } : { type: "Point", coordinates: [47.98 + siteIndex * 0.01 + (index % 4) * 0.001, 29.34 + siteIndex * 0.01] },
    sender,
    siteManagement: { _id: SITES[siteIndex], name: SITE_NAMES[siteIndex] },
    siteSupervisor: null,
    siteSupervisors: index % 4 === 0 ? [{ name: SUPERVISOR_NAMES[0] }] : [],
    company: { _id: BAYAN, name: "Al Bayan Security Services" },
    responses:
      index % 3 === 1
        ? [
            { _id: oid("67c6b", index * 2 + 1), userId: BAYAN, message: "Police informed. Stay at a safe distance and keep the gate closed.", createdAt: new Date(Date.parse(createdAt) + 3 * MINUTE).toISOString(), user: { _id: BAYAN, name: "Nawaf Nasser Al Suwaidan" } },
            { _id: oid("67c6b", index * 2 + 2), userId: SITES[siteIndex], message: "تم إرسال مشرف إضافي إلى الموقع.", createdAt: new Date(Date.parse(createdAt) + 8 * MINUTE).toISOString(), user: { _id: SITES[siteIndex], name: SITE_NAMES[siteIndex] } },
          ]
        : [],
    isDeleted: 0,
  };
});

/* Bell notifications -------------------------------------------------------------------------- */

let notificationNo = 0;
const bell = (receiverId, minutes, fields) => {
  notificationNo += 1;
  return { _id: oid("67c63", notificationNo), receiverId, ticketId: null, sosId: null, contents: null, isDeleted: 0, isRead: false, createdAt: ago(minutes), senderId: BAYAN, ...fields };
};
const managed = tickets.filter((ticket) => [5, 6, 8].includes(ticket.userType));
const notifications = [
  bell(BAYAN, 25, { notificationType: 1, sosId: sos[0]._id, senderId: sos[0].userId }),
  bell(BAYAN, 40, { notificationType: 10, ticketId: managed[0]._id, senderId: managed[0].userId }),
  bell(BAYAN, 90, { notificationType: 11, ticketId: tickets[1]._id, senderId: "65f0a1b2c3d4e5f607182901" }),
  bell(BAYAN, 160, { notificationType: 28, ticketId: managed[9]._id, senderId: managed[9].userId, isRead: true }),
  bell(BAYAN, 300, { notificationType: 48, senderId: "65f0a1b2c3d4e5f607182901", contents: { en: { title: "Platform maintenance on Friday night", description: "The apps are unavailable from 1:00 AM to 2:00 AM Kuwait time." }, ar: { title: "صيانة المنصة ليلة الجمعة", description: "التطبيقات غير متاحة من 1:00 حتى 2:00 صباحًا بتوقيت الكويت." } } }),
  bell(BAYAN, 600, { notificationType: 47, isRead: true }),
  bell(BAYAN, 900, { notificationType: 4, isRead: true }),
  bell(BAYAN, 1400, { notificationType: 2, isRead: true }),
  bell(DANA_STAFF, 60, { notificationType: 27, ticketId: managed[3]._id }),
  bell(DANA_STAFF, 200, { notificationType: 48, contents: { en: { title: "Front desk meeting at 9 AM", description: "Please be at the Sharq office ten minutes early." }, ar: { title: "اجتماع مكتب الاستقبال الساعة 9 صباحًا", description: "يرجى الحضور إلى مكتب شرق قبل عشر دقائق." } } }),
  bell(DANA_STAFF, 400, { notificationType: 1, sosId: sos[1]._id, isRead: true }),
  bell(SHARQ, 35, { notificationType: 27, ticketId: managed[4]._id }),
  bell(SHARQ, 120, { notificationType: 18, sosId: sos[1]._id, senderId: BAYAN }),
  bell(SHARQ, 500, { notificationType: 47, isRead: true }),
];

/* News and announcements the company sent ----------------------------------------------------- */

const postTopics = [
  ["New winter uniforms arrive at all Al Bayan sites next week", "وصول الزي الشتوي الجديد إلى جميع مواقع البيان الأسبوع القادم"],
  ["Fire drill at Salmiya Gate Offices on Thursday morning", "تمرين إخلاء في مكاتب بوابة السالمية صباح الخميس"],
  ["Ramadan working hours for day and night shifts", "ساعات العمل في رمضان للمناوبات النهارية والليلية"],
  ["Thank you to the Sharq Pearl team for a safe National Day", "شكرًا لفريق شرق بيرل على عيد وطني آمن"],
  ["New first aid kits in every guard room", "حقائب إسعافات أولية جديدة في كل غرفة حراسة"],
  ["Reminder: wear your ID card on duty at client sites at all times", "تذكير: ارتدِ بطاقتك التعريفية أثناء العمل في مواقع العملاء دائمًا"],
  ["Training day for new radios at the Jabriya office", "يوم تدريب على أجهزة اللاسلكي الجديدة في مكتب الجابرية"],
];
const AUDIENCES = [[3, ["SUPERVISOR", "OPERATIONS_MANAGER"]], [8, []], [5, []], [6, []], [3, ["SUPERVISOR"]]];

const companyPost = (prefix, index) => {
  const [en, ar] = postTopics[index % postTopics.length];
  const [targetType, roleCodes] = AUDIENCES[index % AUDIENCES.length];
  const suffix = index >= postTopics.length ? ` (${index + 1})` : "";
  const createdAt = ago(60 * (6 + index * 29));
  return {
    _id: oid(prefix, index + 1),
    companyId: BAYAN,
    title: { en: `${en}${suffix}`, ar: `${ar}${suffix}`, hi: "", ur: "" },
    description: {
      en: `<p>${en}. Please read this carefully and ask your site manager if anything is not clear.</p>`,
      ar: `<p>${ar}. يرجى القراءة بعناية وسؤال مدير الموقع عن أي شيء غير واضح.</p>`,
      hi: "",
      ur: "",
    },
    targetType,
    targetOwner: false,
    roleCodes,
    status: index % 6 === 5 ? 2 : 1,
    createdBy: index % 3 === 2 ? DANA_STAFF : BAYAN,
    createdByType: index % 3 === 2 ? 4 : 3,
    document: [],
    isDeleted: 0,
    createdAt,
    updatedAt: createdAt,
  };
};

const news = Array.from({ length: 26 }, (_, index) => companyPost("67c64", index));
const announcements = Array.from({ length: 25 }, (_, index) => {
  const row = companyPost("67c65", index + 2);
  // Announcements are written in all four languages.
  return { ...row, title: { ...row.title, hi: row.title.en, ur: row.title.ar }, description: { ...row.description, hi: row.description.en, ur: row.description.ar } };
});

/* Sent notifications and emails --------------------------------------------------------------- */

const sendTopics = [
  ["Shift change at Sharq Pearl Residence", "From Sunday the night shift starts at 10 PM instead of 11 PM.", "تغيير المناوبة في شرق بيرل", "اعتبارًا من الأحد تبدأ المناوبة الليلية الساعة 10 مساءً بدلًا من 11."],
  ["Salary transfer today", "Salaries for this month are transferred today. Check your bank app.", "تحويل الرواتب اليوم", "تم تحويل رواتب هذا الشهر اليوم. تحقق من تطبيق البنك."],
  ["Heat warning this afternoon", "Drink water every hour and stay in the shade between 12 and 4 PM.", "تحذير من الحر بعد الظهر", "اشرب الماء كل ساعة وابقَ في الظل بين 12 و4 عصرًا."],
  ["New visitor rules at Jabriya Clinic Block C", "Every visitor must show a civil ID and get a paper pass at the gate.", "قواعد جديدة للزوار في عيادة الجابرية", "يجب على كل زائر إبراز البطاقة المدنية والحصول على تصريح ورقي عند البوابة."],
];
const sendTargets = [
  { targetType: "guard", selectedTargets: [{ id: GUARDS[0], name: "dil.guard@albayan-security.example" }, { id: GUARDS[1], name: "khaled.k@albayan-security.example" }], recipients: [GUARDS[0], GUARDS[1]] },
  { targetType: "company", selectedTargets: [{ id: "SUPERVISOR", name: "Supervisor" }], recipients: [DANA_STAFF] },
  { targetType: "site_management", selectedTargets: [{ id: SHARQ, name: "sharq.site@albayan-security.example" }, { id: SITES[1], name: "salmiya.gate@albayan-security.example" }], recipients: [SHARQ, SITES[1]] },
  { targetType: "site_supervisor", selectedTargets: [{ id: SUPERVISORS[0], name: "sunil.supervisor@albayan-security.example" }], recipients: [SUPERVISORS[0]] },
];
const contents = (topic, head) => {
  const [enTitle, enText, arTitle, arText] = topic;
  return {
    en: { [head]: enTitle, description: head === "subject" ? `<p>${enText}</p>` : enText },
    ar: { [head]: arTitle, description: head === "subject" ? `<p>${arText}</p>` : arText },
    hi: { [head]: enTitle, description: head === "subject" ? `<p>${enText}</p>` : enText },
    ur: { [head]: arTitle, description: head === "subject" ? `<p>${arText}</p>` : arText },
  };
};
const sentNotifications = Array.from({ length: 26 }, (_, index) => {
  const target = sendTargets[index % sendTargets.length];
  return {
    _id: oid("67c66", index + 1),
    companyId: BAYAN,
    senderId: index % 5 === 4 ? DANA_STAFF : BAYAN,
    contents: contents(sendTopics[index % sendTopics.length], "title"),
    targetType: target.targetType,
    targetOwner: false,
    selectedTargets: target.selectedTargets,
    recipientIds: target.recipients,
    createdAt: ago(60 * (3 + index * 23)),
  };
});
const sentEmails = Array.from({ length: 25 }, (_, index) => {
  const target = sendTargets[(index + 1) % sendTargets.length];
  return {
    _id: oid("67c67", index + 1),
    companyId: BAYAN,
    senderId: BAYAN,
    contents: contents(sendTopics[(index + 2) % sendTopics.length], "subject"),
    targetType: target.targetType,
    targetOwner: false,
    selectedTargets: target.selectedTargets,
    attachments: [],
    recipientIds: target.recipients,
    sentCount: target.recipients.length,
    skippedCount: index % 7 === 3 ? 1 : 0,
    failedCount: 0,
    createdAt: ago(60 * (5 + index * 27)),
  };
});

/* Chat: the owner with staff, a site supervisor and employees; Sharq with Dana ------------------ */

const pair = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
const chatMessages = [];
const chatInboxes = [];
const chat = (a, b, unreadForA, lines) => {
  const commonId = pair(a, b);
  for (const [from, to] of [
    [a, b],
    [b, a],
  ]) {
    chatInboxes.push({
      _id: oid("67c6d", chatInboxes.length + 1),
      from,
      to,
      commonId,
      conversationType: "direct",
      unreadCount: from === a ? unreadForA : 0,
      isStopped: false,
      stopReason: null,
      deletedAt: null,
      cleanAt: null,
      readAt: null,
      updatedAt: ago(lines.at(-1)[1]),
    });
  }
  for (const [sender, minutes, msg] of lines) {
    chatMessages.push({
      _id: oid("67c6c", chatMessages.length + 1),
      commonId,
      from: sender,
      to: sender === a ? b : a,
      conversationType: "direct",
      messageData: { msg, msgType: 1, media: [] },
      isDeleted: false,
      editAt: null,
      replyMsgId: null,
      replyMsg: null,
      createdAt: ago(minutes),
    });
  }
};
chat(BAYAN, DANA_STAFF, 1, [
  [BAYAN, 60 * 5, "Dana, please check the visitor log at Sharq before noon."],
  [DANA_STAFF, 60 * 4, "Done. Two visitors had no civil ID; I asked the gate to call you."],
  [DANA_STAFF, 30, "The client asked for a copy of this week's rota."],
]);
chat(BAYAN, HAYA, 0, [
  [HAYA, 60 * 26, "Leave requests for next week are all answered."],
  [BAYAN, 60 * 25, "Thank you Haya."],
]);
chat(BAYAN, SUPERVISORS[1], 1, [[SUPERVISORS[1], 90, "تم استلام أجهزة اللاسلكي الجديدة في موقع السالمية."]]);
GUARDS.slice(0, 6).forEach((guard, index) => {
  chat(BAYAN, guard, index === 0 ? 1 : 0, [[guard, 60 * (8 + index * 9), index % 2 ? "شكرًا، تم الاستلام." : "Thank you sir, I will be at the gate on time."]]);
});
chat(SHARQ, DANA_STAFF, 0, [
  [DANA_STAFF, 60 * 7, "Please send the night shift sheet when it is ready."],
  [SHARQ, 60 * 6, "Sent to your email just now."],
]);

/* The company's app pages --------------------------------------------------------------------- */

const page = (en, ar) => ({
  en: { description: `<h2>${en}</h2><p>Al Bayan Security Services keeps your personal data safe and uses it only to run your work schedule, attendance and pay.</p>` },
  ar: { description: `<h2>${ar}</h2><p>تحافظ شركة البيان للخدمات الأمنية على بياناتك الشخصية وتستخدمها فقط لإدارة جدول العمل والحضور والرواتب.</p>` },
  hi: { description: `<p>${en} (हिंदी)</p>` },
  ur: { description: `<p>${en} (اردو)</p>` },
});
const cms = {
  [BAYAN]: [
    { type: 1, descriptions: page("Privacy policy", "سياسة الخصوصية") },
    { type: 2, descriptions: { ...page("Terms and conditions", "الشروط والأحكام"), hi: { description: "" }, ur: { description: "" } } },
  ],
};

const messages = {
  en: {
    "support.Ticket_created": "Ticket created.",
    "support.Ticket_approved": "Ticket given.",
    "support.company_cannot_chat_while_assigned": "This ticket was given to someone else. They answer it now.",
    "support.not_allowed": "You cannot do this on this ticket.",
    "sos.alert_sent": "SOS alert sent.",
  },
  ar: {
    "support.Ticket_created": "تم إنشاء التذكرة.",
    "support.Ticket_approved": "تم إسناد التذكرة.",
    "support.company_cannot_chat_while_assigned": "أُسندت هذه التذكرة إلى جهة أخرى، وهي التي ترد عليها الآن.",
    "support.not_allowed": "لا يمكنك القيام بذلك على هذه التذكرة.",
    "sos.alert_sent": "تم إرسال تنبيه الطوارئ.",
  },
};

const data = {
  messages,
  users,
  chatInboxes,
  chatMessages,
  roles,
  notifications,
  companyComms: { tickets, ticketMessages, ticketHistory, sos, news, announcements, sentNotifications, sentEmails, cms },
};

export default data;
