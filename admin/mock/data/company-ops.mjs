/**
 * Operations at a company on the practice server (batch C5): incident reports and their types,
 * visitors, tasks and their days, complaints, notes, deliveries and their kinds, assets and their
 * categories. Fictional Kuwaiti data for Al Bayan Security Services, with long Arabic and English
 * names, enough rows for paging, and a limited staff member ("Incident desk") for permission tests.
 */
const DAY = 86_400_000;
const HOUR = 3_600_000;
const now = Date.now();
const PASSWORD = "Maham@12345";

const oid = (prefix, n) => `${prefix}${n.toString(16).padStart(24 - prefix.length, "0")}`;

/** Midnight in Kuwait `offset` days from today, and a Kuwait time on that day. */
const kuwaitDay = (offset) => {
  const kuwaitNow = new Date(now + 3 * HOUR);
  return new Date(Date.UTC(kuwaitNow.getUTCFullYear(), kuwaitNow.getUTCMonth(), kuwaitNow.getUTCDate()) + offset * DAY - 3 * HOUR).toISOString();
};
const kuwaitAt = (offset, hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(Date.parse(kuwaitDay(offset)) + h * HOUR + m * 60_000).toISOString();
};

export const BAYAN = oid("67b0", 1);
const site = (n) => oid("67b3", n);
const guard = (n) => oid("67b4", n);
const c2Guard = (n) => oid("67c23", n);
const supervisor = (n) => oid("67b5", n);
const c2Supervisor = (n) => oid("67c25", n);
export const SHARQ = site(1);
const SITES = [site(1), site(2), site(3), site(4)];
/** Employees of each site (company-shell: 1–2 Sharq, 3 Salmiya…; company-people C2 guards at Sharq). */
const GUARDS_AT = { [site(1)]: [guard(1), guard(2), c2Guard(1), c2Guard(2), c2Guard(3)], [site(2)]: [guard(3), guard(4)], [site(3)]: [guard(5), guard(6)], [site(4)]: [guard(7), guard(8)] };
const SUPERVISORS = [supervisor(1), supervisor(2), c2Supervisor(1), c2Supervisor(2)];

export const INCIDENT_DESK_ROLE = oid("67c5b", 1);
export const GHANIM_STAFF = oid("67c5c", 1);
const NIGHT_ROLE = oid("67c5b", 2);
const NOURA_STAFF = oid("67c5c", 2);

/* Incident types and reports --------------------------------------------------------------- */

const incidentTypes = [
  ["Theft or missing property", "سرقة أو فقدان ممتلكات", 1],
  ["Trespassing", "تعدٍّ على الموقع", 1],
  ["Fire alarm", "إنذار حريق", 1],
  ["Injury on site", "إصابة في الموقع", 1],
  ["Damage to company equipment during the night shift patrol", "تلف معدات الشركة أثناء جولة المناوبة الليلية", 1],
  ["Suspicious vehicle (old type)", "مركبة مشبوهة (نوع قديم)", 2],
].map(([en, ar, isActive], index) => ({ _id: oid("67c50", index + 1), companyId: BAYAN, title: { en, ar, hi: en, ur: ar }, isActive }));

const incidentSubjects = [
  ["Broken window at the north entrance", "Glass panel near the turnstile was cracked during the night."],
  ["Visitor refused to sign the register", "A visitor entered without signing and left after ten minutes."],
  ["Fire alarm went off in block C", "The alarm sounded at 02:10; no smoke was found and the panel was reset."],
  ["سقوط عامل النظافة عند المدخل الرئيسي للمجمع", "انزلق عامل النظافة على الأرضية المبللة وأُسعف في الموقع دون إصابات خطيرة."],
  ["Car parked across the emergency exit", "A white pickup blocked the exit for forty minutes; the owner was found."],
  ["Lost radio handset", "Radio 14 was not returned at the end of the shift."],
  ["Water leak in the car park", "A pipe leaked near bay 23; facilities were called."],
  ["Unknown person filming the gate", "A man filmed the guard post and left when asked."],
  ["Delivery van hit the barrier", "The barrier arm bent; the driver gave his civil ID."],
  ["Power cut in the lobby", "Lights were off for fifteen minutes; the generator started."],
];

const incidents = Array.from({ length: 30 }, (_, index) => {
  const n = index + 1;
  const siteId = SITES[index % 4];
  const filed = index % 3 === 0 ? 6 : index % 3 === 1 ? 5 : 8;
  const guardId = filed === 5 ? GUARDS_AT[siteId][index % GUARDS_AT[siteId].length] : null;
  const supervisorId = filed === 8 ? SUPERVISORS[index % SUPERVISORS.length] : null;
  const [subject, description] = incidentSubjects[index % incidentSubjects.length];
  const status = index % 5 === 4 ? "close" : index % 5 === 2 || index % 5 === 3 ? "underInvestigation" : "pending";
  const created = kuwaitAt(-Math.floor(index / 2), `${String(6 + (index % 14)).padStart(2, "0")}:15`);
  const companyResponse =
    status === "pending"
      ? []
      : [
          { action: "underInvestigation", response: "We are checking the camera footage and will reply today.", document: [], createdAt: new Date(Date.parse(created) + 2 * HOUR).toISOString() },
          ...(status === "close" ? [{ action: "close", response: "Resolved with the site. No further action needed.", document: [], createdAt: new Date(Date.parse(created) + 5 * HOUR).toISOString() }] : []),
        ];
  return {
    _id: oid("67c51", n),
    companyId: BAYAN,
    subject: n === 1 ? "Broken window at the north entrance" : `${subject}${n > 10 ? ` (${n})` : ""}`,
    description,
    incidentTypeId: incidentTypes[index % 5]._id,
    createdByType: filed,
    reportType: filed,
    createdById: filed === 6 ? siteId : (guardId ?? supervisorId),
    siteManagementId: siteId,
    guardId,
    siteSupervisorId: supervisorId,
    incidentDate: new Date(Date.parse(created) - HOUR).toISOString(),
    createdAt: created,
    updatedAt: created,
    status,
    siteStatus: status === "pending" ? "pending" : "underInvestigation",
    companyResponse,
    siteResponse: [],
    assignType: index === 6 ? 4 : null,
    assignedTo: [],
    assignedToRoleId: index === 6 ? INCIDENT_DESK_ROLE : null,
    document: index % 4 === 0 ? [{ _id: oid("67c5f", n), name: "gate-photo.jpg", fileUrl: "practice/gate_photo_2.png", fileType: "image/jpeg", fileSize: 120_400 }] : [],
    address: index % 3 === 0 ? { fullAddress: "Block 4, Street 12, Sharq, Kuwait City" } : null,
    location: index % 3 === 0 ? { type: "Point", coordinates: [47.9874, 29.3794] } : null,
    assignments: index === 6 ? [{ action: "ASSIGNED", createdAt: new Date(Date.parse(created) + HOUR).toISOString(), assignedBy: BAYAN, assignedTo: [], assignedToRoleName: "Incident desk", assignmentNotes: "Please follow up with the site." }] : [],
    isDeleted: 0,
  };
});

/* Visitors ---------------------------------------------------------------------------------- */

const visitorNames = [
  "Abdullah Khalid Al-Sabah",
  "عبدالعزيز فهد سالم العجمي",
  "Maria Theresa Santos",
  "Omar Yousef Al-Hajri",
  "Priya Lakshmi Narayanan",
  "فاطمة محمد عبدالله الرشيدي",
  "Hassan Ali Al-Enezi",
  "Jean-Pierre Dubois",
];
const visitors = Array.from({ length: 30 }, (_, index) => {
  const n = index + 1;
  const offset = index < 8 ? 0 : -Math.floor(index / 3);
  const checkIn = kuwaitAt(offset, `${String(8 + (index % 10)).padStart(2, "0")}:${index % 2 ? "30" : "05"}`);
  const left = index % 3 !== 0 || offset < 0;
  const siteId = SITES[index % 4];
  return {
    _id: oid("67c54", n),
    companyId: BAYAN,
    siteManagementId: siteId,
    guardId: GUARDS_AT[siteId][0],
    visitorPassId: `VP-${String(2400 + n)}`,
    name: n === 4 ? "Jean-Pierre Al-Mutawa Dubois" : `${visitorNames[index % visitorNames.length]}${n > 8 ? ` ${n}` : ""}`,
    mobile: `+965 6${String(5000000 + n * 137).slice(0, 7)}`,
    email: index % 2 ? `visitor${n}@example.com` : "",
    purpose: (index % 6) + 1,
    reason: index % 6 === 5 ? "Inspection of the fire extinguishers" : "",
    notes: index % 4 === 0 ? "Escort to the third floor." : "",
    civilId: `28${String(1000000000 + n * 7919).slice(0, 10)}`,
    passportNumber: index % 5 === 0 ? `P${String(4400000 + n)}` : "",
    civilIdImages: [],
    passportImages: [],
    hasVehicle: index % 3 === 0,
    vehicles: index % 3 === 0 ? [{ vehicleNo: `${10 + n}/${43210 + n}`, vehicleImage: null }] : [],
    checkIn,
    checkOut: left ? new Date(Date.parse(checkIn) + 2 * HOUR).toISOString() : null,
    movementHistory: [{ scannedBy: GUARDS_AT[siteId][0], location: "Main gate", createdAt: checkIn }],
    createdAt: checkIn,
    isDeleted: 0,
  };
});

/* Tasks and their days ---------------------------------------------------------------------- */

const taskTitles = [
  ["Check the fire extinguishers", "Walk every floor and check the pressure gauge of each extinguisher."],
  ["Patrol the car park", "Walk all three levels of the car park and report anything unusual."],
  ["Test the emergency lights", "Switch off the main lights in the stairwells and check the emergency lights."],
  ["تفقد كاميرات المراقبة في جميع الطوابق والمواقف", "تأكد من أن جميع الكاميرات تعمل وأن التسجيل مستمر دون انقطاع."],
  ["Count the visitor badges", "Count the badges at the reception desk and report missing ones."],
  ["Lock the back gate", "Lock the back gate at 22:00 and send a photo of the lock."],
  ["Clean the guard room", "Tidy the guard room and empty the bins before the shift change."],
];
const tasks = [];
const taskDays = [];
Array.from({ length: 28 }, (_, index) => {
  const n = index + 1;
  const toSupervisor = index % 5 === 4;
  const siteId = SITES[index % 4];
  const assignee = toSupervisor ? SUPERVISORS[index % SUPERVISORS.length] : GUARDS_AT[siteId][index % GUARDS_AT[siteId].length];
  const type = index % 3 === 0 ? 3 : index % 3 === 1 ? 1 : 2;
  const [title, description] = taskTitles[index % taskTitles.length];
  const start = type === 3 ? -index % 6 : -6;
  const task = {
    _id: oid("67c52", n),
    companyId: BAYAN,
    siteManagementId: siteId,
    title: n === 1 ? "Check the fire extinguishers" : `${title}${n > 7 ? ` – round ${n}` : ""}`,
    description,
    type,
    priority: (index % 4) + 1,
    userType: toSupervisor ? 8 : 5,
    guardId: toSupervisor ? null : assignee,
    siteSupervisorId: toSupervisor ? assignee : null,
    scheduleId: oid("67c33", (index % 10) + 1),
    startDate: kuwaitDay(start),
    endDate: type === 3 ? kuwaitDay(start) : kuwaitDay(20),
    daysOfWeek: type === 2 ? [0, 2, 4] : [],
    status: index === 9 ? 2 : 1,
    createdBy: index % 7 === 3 ? siteId : BAYAN,
    createdAt: kuwaitAt(start - 1, "09:00"),
    taskDocument: [],
    isDeleted: 0,
  };
  tasks.push(task);
  const count = type === 3 ? 1 : 4;
  for (let d = 0; d < count; d += 1) {
    const offset = start + d * (type === 2 ? 2 : 1);
    const status = offset < 0 ? (d % 3 === 0 ? 3 : d % 3 === 1 ? 4 : 3) : offset === 0 ? 2 : 1;
    taskDays.push({
      _id: oid("67c53", taskDays.length + 1),
      taskId: task._id,
      startDate: kuwaitAt(offset, "06:00"),
      endDate: kuwaitAt(offset, "14:00"),
      status,
      isApproved: status === 3 && d % 2 === 0 ? 1 : 0,
      approvedAt: status === 3 && d % 2 === 0 ? kuwaitAt(offset, "15:00") : null,
      skipReason: status === 4 ? "The employee was on leave." : "",
      attempts:
        status === 1
          ? []
          : [
              {
                attemptNumber: 1,
                status,
                startedAt: kuwaitAt(offset, "06:30"),
                completedAt: status === 3 ? kuwaitAt(offset, "07:10") : null,
                statusHistory: [
                  { status: 2, note: "Started.", changedAt: kuwaitAt(offset, "06:30"), documents: [] },
                  ...(status === 3 ? [{ status: 3, note: "All done, no problems.", changedAt: kuwaitAt(offset, "07:10"), documents: [] }] : []),
                ],
              },
            ],
      isDeleted: 0,
    });
  }
});

/* Complaints -------------------------------------------------------------------------------- */

const complaintSubjects = [
  ["Late salary payment", "My salary for last month arrived five days late."],
  ["Broken air conditioner in the guard room", "The air conditioner has not worked for three days."],
  ["Uniform size is wrong", "The new uniform is two sizes too large."],
  ["تأخر وصول حافلة النقل إلى الموقع", "تصل حافلة النقل متأخرة نصف ساعة كل صباح منذ أسبوع."],
  ["Not enough staff on the night shift", "Only one employee covers the whole site at night."],
  ["Parking for staff", "Staff have nowhere to park near the site."],
];
const complaints = Array.from({ length: 30 }, (_, index) => {
  const n = index + 1;
  const kind = index % 3 === 0 ? 1 : index % 3 === 1 ? 2 : 3;
  const siteId = SITES[index % 4];
  const userId = kind === 1 ? GUARDS_AT[siteId][index % GUARDS_AT[siteId].length] : kind === 2 ? siteId : SUPERVISORS[index % SUPERVISORS.length];
  const review = index % 4 === 0 ? 0 : index % 4 === 3 ? 2 : 1;
  const status = review === 0 ? 0 : index % 5 === 1 ? 2 : index % 5 === 2 ? 1 : 0;
  const created = kuwaitAt(-index, "10:20");
  const [subject, description] = complaintSubjects[index % complaintSubjects.length];
  return {
    _id: oid("67c55", n),
    companyId: BAYAN,
    complainNumber: `CMP-${String(1100 + n)}`,
    subject: n === 2 ? "Broken air conditioner in the guard room" : `${subject}${n > 6 ? ` ${n}` : ""}`,
    description,
    priority: (index % 4) + 1,
    status,
    reviewStatus: review,
    complainType: kind,
    userId,
    siteManagementId: siteId,
    assignType: review === 0 ? null : index % 2 ? 6 : 4,
    assignToRoleId: review === 0 || index % 2 ? null : NIGHT_ROLE,
    assignToUserIds: [],
    assignToSiteManagementId: review !== 0 && index % 2 ? siteId : null,
    assignmentNotes: review === 0 ? "" : "Please look into this.",
    reply: status === 2 ? "Fixed. Thank you for telling us." : "",
    documents: [],
    replyDocuments: [],
    history: [{ action: "COMPLAINT_CREATED", actionBy: userId, createdAt: created, toStatus: 0 }],
    createdAt: created,
    isDeleted: 0,
  };
});

/* Notes ------------------------------------------------------------------------------------- */

const noteTitles = ["Gate code changed", "Handover for the night team", "ملاحظة حول مفاتيح غرفة التحكم الرئيسية", "Visitor parking full on Thursdays", "New contact at the clinic", "Generator test"];
const notes = Array.from({ length: 30 }, (_, index) => {
  const n = index + 1;
  const writerType = index < 22 ? (index % 4 === 3 ? 4 : 3) : index < 26 ? 6 : index < 28 ? 8 : 5;
  const writer = writerType === 3 ? BAYAN : writerType === 4 ? GHANIM_STAFF : writerType === 6 ? SHARQ : writerType === 8 ? SUPERVISORS[0] : guard(1);
  return {
    _id: oid("67c56", n),
    title: `${noteTitles[index % noteTitles.length]}${n > 6 ? ` ${n}` : ""}`,
    description: "Please read before your shift. Ask the site supervisor if anything is unclear.",
    createdBy: writer,
    createdByType: writerType,
    companyId: BAYAN,
    siteManagementId: writerType >= 5 ? SHARQ : null,
    document: [],
    createdAt: kuwaitAt(-index, "08:40"),
    isDeleted: 0,
  };
});

/* Deliveries -------------------------------------------------------------------------------- */

const deliveryTypes = [
  ["Parcel", "طرد", 1],
  ["Documents", "مستندات", 1],
  ["Food order", "طلب طعام", 1],
  ["Furniture or large equipment for the offices", "أثاث أو معدات كبيرة للمكاتب", 1],
  ["Flowers (old)", "زهور (قديم)", 2],
].map(([en, ar, isActive], index) => ({ _id: oid("67c58", index + 1), companyId: BAYAN, title: { en, ar, hi: en, ur: ar }, isActive, isDeleted: 0 }));
const deliveries = Array.from({ length: 28 }, (_, index) => {
  const n = index + 1;
  const siteId = index < 14 ? SHARQ : SITES[index % 4];
  const status = (index % 5) + 1;
  const created = kuwaitAt(-Math.floor(index / 2), "11:00");
  const activities = [{ action: "created", actorId: siteId, actorType: 6, comment: "", documents: [], createdAt: created }];
  if (status >= 2) activities.push({ action: "accepted", actorId: GUARDS_AT[siteId][0], actorType: 5, comment: "", documents: [], createdAt: new Date(Date.parse(created) + HOUR).toISOString() });
  if (status >= 3) activities.push({ action: "received", actorId: GUARDS_AT[siteId][0], actorType: 5, comment: "Left at the reception desk.", documents: [{ name: "parcel.jpg", fileUrl: "practice/parcel_3.png", type: "image/jpeg", size: "88000" }], createdAt: new Date(Date.parse(created) + 2 * HOUR).toISOString() });
  if (status >= 4) activities.push({ action: "approved", actorId: siteId, actorType: 6, comment: "Owner collected it.", documents: [], createdAt: new Date(Date.parse(created) + 3 * HOUR).toISOString() });
  if (status >= 5) activities.push({ action: "completed", actorId: siteId, actorType: 6, comment: "", documents: [], createdAt: new Date(Date.parse(created) + 4 * HOUR).toISOString() });
  return {
    _id: oid("67c57", n),
    companyId: BAYAN,
    siteManagementId: siteId,
    guardId: status >= 2 ? GUARDS_AT[siteId][0] : null,
    createdById: siteId,
    createdByType: 6,
    origin: index % 6 === 5 ? 1 : 2,
    deliveryType: deliveryTypes[index % 4]._id,
    status,
    comment: n === 1 ? "Printer cartridges for the second floor office" : `Parcel for flat ${100 + n}, ask for Mr. Al-Rashidi`,
    expectedAt: index % 6 === 5 ? null : new Date(Date.parse(created) + 5 * HOUR).toISOString(),
    documents: [{ name: "order.pdf", fileUrl: "practice/order_1.pdf", type: "application/pdf", size: "42000" }],
    activities,
    closedAt: status === 5 ? activities.at(-1).createdAt : null,
    createdAt: created,
    isDeleted: 0,
  };
});

/* Assets ------------------------------------------------------------------------------------ */

const assetCategories = [
  ["Radios", 1],
  ["Uniforms", 1],
  ["Torches", 1],
  ["Metal detectors", 1],
  ["Body cameras", 1],
  ["Old pagers", 2],
].map(([title, isActive], index) => ({ _id: oid("67c5a", index + 1), companyId: BAYAN, title, isActive, isDeleted: 0 }));
const assetNames = ["Motorola radio", "Winter jacket", "LED torch", "Hand-held metal detector", "Body camera", "جهاز لاسلكي محمول للمناوبة الليلية"];
const assets = Array.from({ length: 28 }, (_, index) => {
  const n = index + 1;
  const status = index % 3 === 0 ? 1 : index % 3 === 1 ? 3 : 4;
  const siteId = SITES[index % 4];
  return {
    _id: oid("67c59", n),
    companyId: BAYAN,
    name: n === 1 ? "Motorola radio 01" : `${assetNames[index % assetNames.length]} ${String(n).padStart(2, "0")}`,
    serialNumber: `MS-${String(5000 + n)}/${index % 2 ? "A" : "B"}`,
    category: assetCategories[index % 5]._id,
    condition: index % 7 === 6 ? 3 : index % 5 === 4 ? 2 : 1,
    description: index % 2 ? "" : "Charge every evening.",
    photos: [],
    status,
    isActive: index === 3 ? 2 : 1,
    currentSiteIds: status === 1 ? [] : [siteId],
    currentSupervisorId: status === 3 ? SUPERVISORS[index % SUPERVISORS.length] : null,
    currentGuardId: status === 4 ? GUARDS_AT[siteId][0] : null,
    level: status === 3 ? 1 : status === 4 ? 2 : null,
    addedBy: BAYAN,
    history: [{ action: "CREATED", actorId: BAYAN, notes: "", createdAt: kuwaitAt(-40 - index, "09:00") }],
    createdAt: kuwaitAt(-40 - index, "09:00"),
    isDeleted: 0,
  };
});

/* People and roles -------------------------------------------------------------------------- */

const staff = (fields) => ({
  mobile: "+965 55120090",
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
  createdAt: new Date(now - 50 * DAY).toISOString(),
  ...fields,
});

const data = {
  users: [
    staff({ _id: GHANIM_STAFF, name: "Ghanim Fawaz Al Mutairi", email: "ghanim.incidents@albayan-security.example", roleId: INCIDENT_DESK_ROLE }),
    staff({ _id: NOURA_STAFF, name: "نورة سالم عبدالله الهاجري", email: "noura.nightdesk@albayan-security.example", mobile: "+965 55120091", roleId: NIGHT_ROLE }),
  ],
  roles: [
    {
      _id: INCIDENT_DESK_ROLE,
      name: "Incident desk",
      status: 1,
      companyId: BAYAN,
      permissions: ["company_dashboard", "incident_report_list", "incident_report_add_edit_responce", "visitor_list"],
    },
    {
      _id: NIGHT_ROLE,
      name: "Night desk",
      status: 1,
      companyId: BAYAN,
      permissions: ["company_dashboard", "complaint_list", "complaint_view_details", "complaint_reply", "incident_report_list", "incident_report_add_edit_responce"],
    },
  ],
  companyOps: { incidentTypes, incidents, visitors, tasks, taskDays, complaints, notes, deliveryTypes, deliveries, assetCategories, assets },
  messages: {
    en: {
      "ops.list_found": "Records found.",
      "ops.details_found": "Details found.",
      "ops.not_found": "Record not found.",
      "ops.saved": "Saved successfully.",
      "ops.added": "Added successfully.",
      "ops.deleted": "Deleted successfully.",
      "ops.status_changed": "Status changed successfully.",
      "ops.assigned": "Assigned successfully.",
      "ops.locked": "This record can no longer be changed.",
      "ops.not_owner": "Only the person who wrote it can change it.",
      "ops.wrong_state": "This action is not possible in the current status.",
      "ops.future_date": "The date cannot be in the future.",
      "ops.past_date": "The expected time must be in the future.",
      "ops.duplicate": "This name is already used.",
      "ops.permission_denied": "You do not have permission to access this module.",
    },
    ar: {
      "ops.list_found": "تم العثور على السجلات.",
      "ops.details_found": "تم العثور على التفاصيل.",
      "ops.not_found": "السجل غير موجود.",
      "ops.saved": "تم الحفظ بنجاح.",
      "ops.added": "تمت الإضافة بنجاح.",
      "ops.deleted": "تم الحذف بنجاح.",
      "ops.status_changed": "تم تغيير الحالة بنجاح.",
      "ops.assigned": "تم الإسناد بنجاح.",
      "ops.locked": "لا يمكن تغيير هذا السجل بعد الآن.",
      "ops.not_owner": "يمكن لكاتبه فقط تغييره.",
      "ops.wrong_state": "لا يمكن تنفيذ هذا الإجراء في الحالة الحالية.",
      "ops.future_date": "لا يمكن أن يكون التاريخ في المستقبل.",
      "ops.past_date": "يجب أن يكون الوقت المتوقع في المستقبل.",
      "ops.duplicate": "هذا الاسم مستخدم بالفعل.",
      "ops.permission_denied": "ليس لديك صلاحية للوصول إلى هذه الوحدة.",
    },
  },
};

export default data;
