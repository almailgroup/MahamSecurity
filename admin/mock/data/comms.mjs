/**
 * Support tickets, SOS alerts, notes, feedback, notifications and chat for the practice server
 * (batch W5), on the fictional companies of companies.mjs. Times are relative to the server's
 * start so "today" and "an hour ago" read naturally. Ids are 24 hex characters.
 */
import companies from "./companies.mjs";

const MINUTE = 60_000;
const now = Date.now();
const ago = (minutes) => new Date(now - minutes * MINUTE).toISOString();
const oid = (prefix, n) => `${prefix}${n.toString(16).padStart(24 - prefix.length, "0")}`;

const OWNER = { _id: "65f0a1b2c3d4e5f607182901", name: "Fahad Al-Mutairi", userType: 1 };
const OWNER_2FA = { _id: "65f0a1b2c3d4e5f607182903", name: "Yousef Al-Rashidi", userType: 1 };
const NOURA = { _id: "65f0a1b2c3d4e5f607182902", name: "Noura Al-Sabah", userType: 2 };
const SALEM = { _id: "65f1c0de0000000000000001", name: "Salem Al Ajmi", userType: 2 };
const LULWA = { _id: "65f1c0de0000000000000005", name: "Lulwa Al Hajeri", userType: 2 };
const JAWAHER = { _id: "65f1c0de0000000000000018", name: "Jawaher Al Sabti", userType: 2 };
const NADA = { _id: "65f1c0de000000000000000e", name: "Nada Al Qattan", userType: 2 };
const SUPPORT_DESK = { _id: "66a1b2c3d4e5f60718293b05", name: "Support desk" };
const OPERATIONS_DESK = { _id: "66a1b2c3d4e5f60718293a01", name: "Operations desk" };

const owners = companies.users.filter((user) => user.userType === 3);
const companyName = (id) => companies.companyDetails[id]?.companyName ?? "";
const guards = companies.guards;
const sites = companies.sites;

/** Company staff with a company role (userType 4): they write to admins, admins cannot write back. */
const staffNames = [
  ["Hussain Ali Al Baghli", 0],
  ["منيرة عبدالله الصباح", 1],
  ["Jassim Al Kharafi", 2],
  ["Anwar Al Sharhan", 4],
];
const staff = staffNames.map(([name, companyIndex], index) => ({
  _id: oid("66d4", index + 1),
  name,
  email: `staff${index + 1}@company${companyIndex + 1}.example`,
  mobile: `+965 9${index + 1}55${String(1000 + index * 37).padStart(4, "0")}`,
  password: "Secret@123",
  profileImage: "",
  userType: 4,
  companyId: owners[companyIndex]._id,
  roleId: null,
  isActive: 1,
  isDeleted: 0,
  google2faStatus: 2,
  google2faSecret: "",
  language: "en",
  notificationCount: 0,
  createdAt: ago(60 * 24 * 90),
}));

const who = (user) => ({ _id: user._id, name: user.name, profileImage: user.profileImage ?? "", userType: user.userType, isActive: user.isActive ?? 1, isDeleted: 0 });

// ---------------------------------------------------------------- support tickets

const subjects = [
  ["Guard attendance not syncing since this morning", "The attendance screen shows no check-ins for the Salmiya site since 6:00 AM. Guards say they scanned the QR code."],
  ["لا يمكن إضافة موقع جديد بعد تجديد الباقة", "جددنا الباقة الذهبية أمس لكن زر إضافة موقع ما زال يقول إن الحد الأقصى قد تم الوصول إليه."],
  ["Payroll export shows the wrong month", "When we export payroll for November the file contains October's hours."],
  ["Request to change the company email address", "Our domain changed. Please update the login email for the owner account."],
  ["Selfie reminders arrive twice", "Several guards at Hawally Business Centre get the same selfie reminder two times."],
  ["طلب تفعيل حساب مشرف الموقع الجديد في منطقة الفحيحيل الصناعية بعد انتقاله من فرع الجهراء", "انتقل المشرف من فرع الجهراء ولم يعد يستطيع تسجيل الدخول إلى التطبيق."],
  ["SOS button not working on one phone", "One guard's SOS button shows a spinner and never sends. Android 14, latest app."],
  ["Invoice for the platinum package is missing", "We paid on 1 December but no invoice appears in the billing section."],
  ["Leave requests stuck as pending", "Leave requests approved by the site manager still show as pending for the guards."],
  ["مشكلة في تقارير الحوادث المرفقة بالصور", "الصور المرفقة بتقارير الحوادث لا تظهر في لوحة الشركة."],
];

const ticketPlan = [
  // [status, reviewStatus, assigned role, assigned users, raiser index (staff when negative)]
  [1, 0], [1, 0], [2, 0], [1, 0, null, null, -1], [1, 1, SUPPORT_DESK, [LULWA]], [1, 1, OPERATIONS_DESK, [NOURA]],
  [2, 0], [1, 2], [0, 0], [2, 1, SUPPORT_DESK, [LULWA, JAWAHER]], [1, 0, null, null, -2], [2, 1, OPERATIONS_DESK, [NOURA]],
  [0, 0], [1, 2, SUPPORT_DESK, [JAWAHER]], [2, 0], [0, 0], [1, 0], [2, 0, null, null, -3], [0, 1, SUPPORT_DESK, [LULWA]],
  [1, 0], [2, 0], [0, 0], [1, 0], [0, 0, null, null, -4], [2, 0], [1, 0], [0, 0], [2, 0], [1, 0], [0, 0],
];

const supportTickets = ticketPlan.map(([status, reviewStatus, role, users, raiser = 0], index) => {
  const person = raiser < 0 ? staff[-raiser - 1] : owners[index % 18];
  const [subject, message] = subjects[index % subjects.length];
  const createdAt = ago(index === 0 ? 35 : 60 * (3 + index * 17));
  return {
    _id: oid("67a1", index + 1),
    ticketNo: `TKT-${String(1001 + index)}`,
    userId: person._id,
    subject: index >= subjects.length ? `${subject} (${index + 1})` : subject,
    message,
    mediaMessage: index === 0 ? ["practice/attendance_screen_1.png"] : [],
    msgType: index === 0 ? 2 : 1,
    status,
    reviewStatus,
    userType: person.userType,
    assignType: role ? 2 : null,
    assignToRoleId: role?._id ?? null,
    assignToRoleName: role?.name ?? null,
    assignToUserIds: users ? users.map((user) => user._id) : [],
    assignmentNotes: role ? "Please follow up with the company owner today." : "",
    approvedAt: reviewStatus === 1 ? ago(60 * (2 + index * 17)) : null,
    escalatedAt: reviewStatus === 2 ? ago(60 * (1 + index * 17)) : null,
    createdAt,
    isDeleted: 0,
  };
});

let messageNo = 0;
const ticketMessage = (ticket, sender, minutesAfter, message, media = []) => {
  messageNo += 1;
  return {
    _id: oid("67a2", messageNo),
    ticketId: ticket._id,
    senderId: sender._id,
    message,
    mediaMessage: media,
    msgType: media.length ? (media[0].endsWith(".pdf") ? 8 : 2) : 1,
    createdAt: new Date(Date.parse(ticket.createdAt) + minutesAfter * MINUTE).toISOString(),
  };
};

const supportMessages = supportTickets.flatMap((ticket, index) => {
  const raiser = [...owners, ...staff].find((user) => user._id === ticket.userId);
  const list = [ticketMessage(ticket, raiser, 0, ticket.message, ticket.mediaMessage)];
  if (index === 0) {
    list.push(ticketMessage(ticket, raiser, 4, "Here is the report from the site manager as well.", ["practice/site_report_1.pdf"]));
    list.push(ticketMessage(ticket, raiser, 9, "Any update? The morning shift ends at 2 PM."));
  }
  if (ticket.status === 2 || ticket.status === 0) {
    list.push(ticketMessage(ticket, OWNER, 25, "Thank you. We are checking this with the technical team and will reply today."));
    list.push(ticketMessage(ticket, raiser, 40, "شكرًا لكم، بانتظار ردكم."));
  }
  return list;
});

const supportHistory = supportTickets.flatMap((ticket, index) => {
  const raiser = [...owners, ...staff].find((user) => user._id === ticket.userId);
  const rows = [
    { _id: oid("67a3", index * 4 + 1), ticketId: ticket._id, action: "TICKET_CREATED", actionBy: who(raiser), actionAssign: null, notes: "", createdAt: ticket.createdAt },
  ];
  if (ticket.assignToRoleId) {
    rows.push({
      _id: oid("67a3", index * 4 + 2),
      ticketId: ticket._id,
      action: "ASSIGNED",
      actionBy: who(OWNER),
      actionAssign: {
        name: ticket.assignToRoleName,
        type: 2,
        specificUserName: [LULWA, JAWAHER, NOURA].filter((user) => ticket.assignToUserIds.includes(user._id)).map((user) => user.name).join(", "),
      },
      notes: ticket.assignmentNotes,
      createdAt: ticket.approvedAt ?? ticket.createdAt,
    });
  }
  if (ticket.reviewStatus === 2) {
    rows.push({ _id: oid("67a3", index * 4 + 3), ticketId: ticket._id, action: "ESCALATED", actionBy: who(raiser), actionAssign: null, notes: "No answer from the company team in time.", createdAt: ticket.escalatedAt });
  }
  if (ticket.status === 0) {
    rows.push({ _id: oid("67a3", index * 4 + 4), ticketId: ticket._id, action: "CLOSED", actionBy: who(OWNER), actionAssign: null, notes: "", createdAt: ago(60 * index) });
  }
  return rows;
});

// ---------------------------------------------------------------- SOS alerts

const sosWords = [
  "Suspicious person near the main gate, please send support.",
  "حريق صغير في غرفة الكهرباء، تم إبلاغ الدفاع المدني.",
  "Guard injured during patrol, ambulance called.",
  "Unauthorised vehicle refusing to leave the parking area.",
  "انقطاع الكهرباء الكامل عن المبنى وأبواب الطوارئ مغلقة.",
  "",
];

const guardsByCompany = [...new Set(guards.map((guard) => guard.companyId))].map((companyId) => guards.filter((guard) => guard.companyId === companyId));

const sosAlerts = Array.from({ length: 28 }, (_, index) => {
  // Every third alert comes from the second or third company; sites rotate within the company.
  const companyGuards = guardsByCompany[index % 3] ?? guards;
  const guard = companyGuards[(Math.floor(index / 3) + (index % 3) * 2) % companyGuards.length];
  const companySites = sites.filter((entry) => entry.companyId === guard.companyId);
  const site = companySites[index % Math.max(1, companySites.length)] ?? sites[index % sites.length];
  const createdAt = ago(index === 0 ? 70 : 60 * (2 + index * 9));
  const company = owners.find((user) => user._id === guard.companyId);
  return {
    _id: oid("67b1", index + 1),
    userId: guard._id,
    message: sosWords[index % sosWords.length],
    alertTime: createdAt,
    createdAt,
    address: site?.address ?? { fullAddress: "Kuwait City, Kuwait" },
    location: { type: "Point", coordinates: [47.97 + (index % 7) * 0.011, 29.33 + (index % 5) * 0.009] },
    sender: { _id: guard._id, name: guard.name, profileImage: "", userType: 5, roleName: "", guardTypeTitle: index % 3 === 0 ? "Supervisor guard" : "Static guard" },
    siteManagement: site ? { _id: site._id, name: site.name } : null,
    siteSupervisor: null,
    siteSupervisors: index % 4 === 0 ? [{ name: "Waleed Al Saleh" }, { name: "عبدالله فهد العتيبي" }] : [],
    company: { _id: company?._id ?? guard.companyId, name: companyName(guard.companyId) || company?.name || "" },
    responses:
      index % 3 === 1
        ? [
            { _id: oid("67b2", index * 2 + 1), userId: OWNER._id, message: "Police informed. Stay at a safe distance.", createdAt: new Date(Date.parse(createdAt) + 4 * MINUTE).toISOString(), user: { _id: OWNER._id, name: OWNER.name } },
            { _id: oid("67b2", index * 2 + 2), userId: company?._id ?? "", message: "تم إرسال مشرف إضافي إلى الموقع.", createdAt: new Date(Date.parse(createdAt) + 9 * MINUTE).toISOString(), user: { _id: company?._id ?? "", name: company?.name ?? "" } },
          ]
        : [],
    isDeleted: 0,
  };
});

// ---------------------------------------------------------------- notes

const noteTopics = [
  ["Night patrol checklist for Salmiya Corniche", "Check every fire exit twice per shift and write the time in the log book. Report broken lights to the site manager."],
  ["ملاحظات اجتماع مراجعة العقود السنوية مع شركات الحراسة في محافظة حولي", "تمت مراجعة العقود وتم الاتفاق على رفع عدد الحراس في المواقع التجارية خلال فترة الأعياد."],
  ["Training plan for new guards in January", "Two days of classroom training, one day on site with a supervisor, then the first aid course."],
  ["Visitor log rules", "Every visitor signs in with their civil ID number. Contractors need a work permit from the site manager."],
  ["تعليمات استخدام زر الطوارئ", "يجب على كل حارس تجربة زر الطوارئ مرة واحدة في بداية كل شهر بالتنسيق مع المشرف."],
];

const noteWriters = {
  1: [OWNER, OWNER_2FA],
  2: [NOURA, SALEM, NADA],
  3: [...owners.slice(0, 6), staff[0], staff[1]],
  6: sites.slice(0, 4).map((site) => ({ _id: site._id, name: site.name, userType: 6, companyId: site.companyId })),
  8: [
    { _id: oid("66a1", 1), name: "Waleed Al Saleh", userType: 8, companyId: owners[0]._id },
    { _id: oid("66a2", 1), name: "عبدالله فهد العتيبي", userType: 8, companyId: owners[1]._id },
  ],
  5: guards.slice(0, 5).map((guard) => ({ ...guard, userType: 5 })),
};
const noteCounts = { 1: 26, 2: 7, 3: 26, 6: 6, 8: 4, 5: 8 };

let noteNo = 0;
const notes = Object.entries(noteCounts).flatMap(([type, count]) =>
  Array.from({ length: count }, (_, index) => {
    noteNo += 1;
    const writer = noteWriters[type][index % noteWriters[type].length];
    const [title, description] = noteTopics[(noteNo + index) % noteTopics.length];
    const companyId = writer.companyId ?? (writer.userType === 3 ? writer._id : null);
    const site = writer.userType === 5 ? sites.find((entry) => entry.companyId === writer.companyId) : writer.userType === 6 ? writer : null;
    return {
      _id: oid("67d1", noteNo),
      title: index === 0 ? title : `${title} — ${index + 1}`,
      description,
      date: ago(60 * (index * 13 + Number(type))),
      createdBy: writer._id,
      createdByType: Number(type),
      document:
        index % 6 === 0
          ? [{ _id: oid("67d2", noteNo), name: "checklist.pdf", fileUrl: "practice/site_report_1.pdf", fileType: "application/pdf", fileSize: 48213, thumbnail: "" }]
          : index % 6 === 3
            ? [{ _id: oid("67d2", noteNo), name: "gate_photo.png", fileUrl: "practice/attendance_screen_2.png", fileType: "image/png", fileSize: 120034, thumbnail: "" }]
            : [],
      companyId,
      siteName: site?.name ?? "",
      companyName: companyId ? companyName(companyId) : "",
      createdAt: ago(60 * (index * 13 + Number(type))),
      isDeleted: 0,
    };
  }),
);

// ---------------------------------------------------------------- feedback

const feedbackWords = [
  "The new attendance screen is much faster, thank you.",
  "نتمنى إضافة تقرير شهري للحضور يمكن تنزيله بصيغة إكسل.",
  "The app logs out guards too often during the night shift.",
  "",
  "Support answered within an hour. Very helpful team.",
  "واجهنا صعوبة في رفع الصور من الهواتف القديمة.",
];
const feedbackPlan = [
  [3, 22], [4, 4], [2, 6], [6, 5], [8, 3], [5, 12],
];
let feedbackNo = 0;
const feedbacks = feedbackPlan.flatMap(([type, count]) =>
  Array.from({ length: count }, (_, index) => {
    feedbackNo += 1;
    const writer =
      type === 3
        ? owners[index % 18]
        : type === 4
          ? staff[index % staff.length]
          : type === 2
            ? [NOURA, SALEM, NADA, LULWA][index % 4]
            : type === 6
              ? { _id: sites[index]._id, name: sites[index].name, userType: 6 }
              : type === 8
                ? noteWriters[8][index % 2]
                : { _id: guards[index]._id, name: guards[index].name, userType: 5 };
    return {
      _id: oid("67e1", feedbackNo),
      rating: ((feedbackNo * 7) % 5) + 1,
      topic: (feedbackNo % 4) + 1,
      description: feedbackWords[feedbackNo % feedbackWords.length],
      createdBy: writer._id,
      createdByType: type,
      createdAt: ago(60 * (feedbackNo * 11)),
      isDeleted: 0,
    };
  }),
);

// ---------------------------------------------------------------- notifications

const ticketNote = (type, ticket, minutes, isRead, receiver = OWNER._id) => ({
  receiverId: receiver,
  notificationType: type,
  ticketId: ticket._id,
  sosId: null,
  isRead,
  createdAt: ago(minutes),
  senderId: ticket.userId,
});
const notificationPlan = [
  { receiverId: OWNER._id, notificationType: 1, sosId: sosAlerts[0]._id, isRead: false, createdAt: ago(70), senderId: sosAlerts[0].userId },
  ticketNote(10, supportTickets[0], 35, false),
  ticketNote(11, supportTickets[0], 26, false),
  { receiverId: OWNER._id, notificationType: 37, isRead: false, createdAt: ago(120), senderId: owners[3]._id },
  { receiverId: OWNER._id, notificationType: 48, isRead: false, createdAt: ago(180), senderId: OWNER_2FA._id, contents: { en: { title: "System maintenance tonight", description: "The platform will be unavailable from 1:00 AM to 2:00 AM Kuwait time." }, ar: { title: "صيانة النظام الليلة", description: "ستكون المنصة غير متاحة من الساعة 1:00 حتى 2:00 صباحًا بتوقيت الكويت." } } },
  ticketNote(28, supportTickets[7], 300, true),
  { receiverId: OWNER._id, notificationType: 18, sosId: sosAlerts[1]._id, isRead: true, createdAt: ago(400), senderId: sosAlerts[1].userId },
  ticketNote(12, supportTickets[8], 500, true),
  { receiverId: OWNER._id, notificationType: 47, isRead: true, createdAt: ago(700), senderId: OWNER_2FA._id },
  { receiverId: OWNER._id, notificationType: 49, isRead: true, createdAt: ago(800), senderId: OWNER_2FA._id },
  { receiverId: OWNER._id, notificationType: 55, isRead: true, createdAt: ago(900), senderId: owners[2]._id },
  ...Array.from({ length: 20 }, (_, index) =>
    index % 2 === 0
      ? ticketNote([10, 11, 27, 29][index % 4], supportTickets[(index + 2) % supportTickets.length], 1000 + index * 90, true)
      : { receiverId: OWNER._id, notificationType: 1, sosId: sosAlerts[(index + 2) % sosAlerts.length]._id, isRead: true, createdAt: ago(1000 + index * 90), senderId: sosAlerts[(index + 2) % sosAlerts.length].userId },
  ),
  { receiverId: NOURA._id, notificationType: 1, sosId: sosAlerts[2]._id, isRead: false, createdAt: ago(90), senderId: sosAlerts[2].userId },
  ticketNote(27, supportTickets[5], 200, false, NOURA._id),
  ticketNote(11, supportTickets[11], 600, true, NOURA._id),
  { receiverId: NOURA._id, notificationType: 47, isRead: true, createdAt: ago(900), senderId: OWNER._id },
];
const notifications = notificationPlan.map((row, index) => ({
  _id: oid("67f1", index + 1),
  ticketId: null,
  sosId: null,
  contents: null,
  isDeleted: 0,
  ...row,
}));

// ---------------------------------------------------------------- chat

const pair = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
let chatNo = 0;
const chatMessages = [];
const say = (commonId, from, to, minutes, msg, extra = {}) => {
  chatNo += 1;
  const row = {
    _id: oid("6801", chatNo),
    commonId,
    from: from._id,
    to,
    conversationType: commonId.startsWith("group_") ? "group" : "direct",
    messageData: { msg, msgType: 1, media: [], ...extra.messageData },
    isDeleted: Boolean(extra.isDeleted),
    editAt: extra.editAt ?? null,
    replyMsgId: extra.replyMsgId ?? null,
    replyMsg: extra.replyMsg ?? null,
    createdAt: ago(minutes),
  };
  chatMessages.push(row);
  return row;
};
const reply = (row, fromName) => ({ replyMsgId: row._id, replyMsg: { _id: row._id, from: row.from, fromName, messageData: row.messageData } });

const chatInboxes = [];
const inbox = (from, to, commonId, unreadCount = 0, extra = {}) => {
  chatInboxes.push({
    _id: oid("6802", chatInboxes.length + 1),
    from,
    to,
    commonId,
    conversationType: commonId.startsWith("group_") ? "group" : "direct",
    unreadCount,
    isStopped: false,
    stopReason: null,
    deletedAt: null,
    cleanAt: null,
    readAt: null,
    ...extra,
  });
};
const direct = (a, b, unreadForA, unreadForB = 0, extra = {}) => {
  const commonId = pair(a._id, b._id);
  inbox(a._id, b._id, commonId, unreadForA, extra);
  inbox(b._id, a._id, commonId, unreadForB, extra);
  return commonId;
};

// 1. A company owner with two unread messages.
const c1 = direct(OWNER, owners[0], 2);
say(c1, OWNER, owners[0]._id, 60 * 26, "Good morning Abdullah, did the new guards start at Salmiya?");
const m1 = say(c1, owners[0], OWNER._id, 60 * 25, "Yes, all five started yesterday. Thank you for the quick approval.");
say(c1, OWNER, owners[0]._id, 60 * 24, "Great. Please send the attendance report at the end of the week.", reply(m1, owners[0].name));
say(c1, owners[0], OWNER._id, 42, "Here is the photo of the new gate post.", { messageData: { msgType: 2, media: [{ media: "practice/attendance_screen_3.png", name: "gate_post.png", caption: "" }] } });
say(c1, owners[0], OWNER._id, 40, "Can we add one more site this month?");

// 2. Arabic conversation with a reply, an edit, a deleted message and a recent own message.
const c2 = direct(OWNER, owners[1], 0, 1);
const m2 = say(c2, owners[1], OWNER._id, 60 * 5, "السلام عليكم، نحتاج إلى تمديد الباقة البلاتينية لمدة ثلاثة أشهر إضافية.");
say(c2, OWNER, owners[1]._id, 60 * 4, "وعليكم السلام، تم استلام الطلب وسنرد عليكم اليوم.", { ...reply(m2, owners[1].name), editAt: ago(60 * 4 - 2) });
say(c2, owners[1], OWNER._id, 60 * 3, "", { isDeleted: true });
say(c2, OWNER, owners[1]._id, 3, "Your extension is approved until the end of March.");

// 3. Sub admins.
const c3 = direct(OWNER, NOURA, 0, 1);
say(c3, NOURA, OWNER._id, 60 * 30, "The weekly SOS summary is ready for review.");
say(c3, OWNER, NOURA._id, 60 * 29, "Thank you Noura, I will read it this afternoon.");
const c4 = direct(OWNER, SALEM, 0);
say(c4, SALEM, OWNER._id, 60 * 50, "Can I get access to the roles page as well?");

// 4. Company staff (userType 4): wrote to the owner, who cannot reply.
const c5 = direct(OWNER, staff[0], 1);
say(c5, staff[0], OWNER._id, 15, "Hello, this is Hussain from Al Noor operations. Who should I contact about the payroll export?");

// 5. Voice note, PDF and a shared location.
const c6 = direct(OWNER, owners[2], 0);
say(c6, owners[2], OWNER._id, 60 * 72, "", { messageData: { msgType: 4, media: [{ media: "practice/voice_note_1.wav", name: "voice_note.wav", caption: "" }] } });
say(c6, owners[2], OWNER._id, 60 * 71, "The signed contract is attached.", { messageData: { msgType: 8, media: [{ media: "practice/site_report_1.pdf", name: "contract_2027.pdf", caption: "" }] } });
say(c6, owners[2], OWNER._id, 60 * 70, "", { messageData: { msgType: 6, latitude: 29.3375, longitude: 48.0258 } });

// 6. A company whose account was switched off: the conversation has stopped.
const inactive = owners.find((user) => user.isActive !== 1) ?? owners[3];
const c7 = direct(OWNER, inactive, 0, 0, { isStopped: true, stopReason: "USER_DEACTIVATED" });
say(c7, inactive, OWNER._id, 60 * 24 * 6, "We will renew the package next month.");

// 7. More companies so the list scrolls.
owners.slice(4, 12).forEach((owner, index) => {
  if (owner._id === inactive._id) return;
  const commonId = direct(OWNER, owner, index === 1 ? 1 : 0);
  say(commonId, owner, OWNER._id, 60 * (80 + index * 40), index % 2 ? "شكرًا على المتابعة." : "Thank you, received.");
});

// Groups: one the owner made, one a company made with the owner in it.
const groupA = { _id: "6803000000000000000000a1", name: "Ahmadi night shift coordination", description: "Night shift handover for the Ahmadi sites.", image: null, createdBy: OWNER._id, memberIds: [OWNER._id, NOURA._id, owners[0]._id, owners[1]._id], isDeleted: false, createdAt: ago(60 * 24 * 10) };
const groupB = { _id: "6803000000000000000000b2", name: "مجموعة متابعة البلاغات الأمنية لمحافظة الجهراء والمناطق الشمالية", description: "", image: null, createdBy: owners[0]._id, memberIds: [owners[0]._id, OWNER._id, owners[2]._id], isDeleted: false, createdAt: ago(60 * 24 * 4) };
const chatGroups = [groupA, groupB].map((group) => ({ ...group, commonId: `group_${group._id}` }));
for (const group of chatGroups) {
  for (const member of group.memberIds) inbox(member, group._id, group.commonId, member === OWNER._id && group === chatGroups[1] ? 3 : 0);
}
say(chatGroups[0].commonId, OWNER, groupA._id, 60 * 24 * 10, "", {
  messageData: { msgType: 7, systemEvent: { kind: "member_added", actorId: OWNER._id, actorName: OWNER.name, targetIds: [NOURA._id, owners[0]._id, owners[1]._id], targetNames: [NOURA.name, owners[0].name, owners[1].name] } },
});
say(chatGroups[0].commonId, OWNER, groupA._id, 60 * 24 * 9, "Welcome everyone. Please post the handover here before 6 AM.");
say(chatGroups[0].commonId, owners[0], groupA._id, 60 * 20, "Handover done for Fahaheel and Mangaf. All quiet.");
say(chatGroups[0].commonId, NOURA, groupA._id, 60 * 19, "Thanks, noted in the weekly report.");
say(chatGroups[1].commonId, owners[0], groupB._id, 60 * 24 * 4, "", {
  messageData: { msgType: 7, systemEvent: { kind: "member_added", actorId: owners[0]._id, actorName: owners[0].name, targetIds: [OWNER._id, owners[2]._id], targetNames: [OWNER.name, owners[2].name] } },
});
say(chatGroups[1].commonId, owners[0], groupB._id, 60 * 2, "تم رصد مركبة مشبوهة قرب بوابة المخازن، تم إبلاغ الشرطة.");
say(chatGroups[1].commonId, owners[2], groupB._id, 60, "شكرًا، تم رفع درجة الاستعداد في المواقع القريبة.");
say(chatGroups[1].commonId, owners[0], groupB._id, 20, "Update: the vehicle left. Patrols continue as normal.");

// The last message time orders the inbox.
for (const row of chatInboxes) {
  const last = chatMessages.filter((message) => message.commonId === row.commonId).at(-1);
  row.updatedAt = last?.createdAt ?? ago(60 * 24 * 30);
}

const data = {
  users: staff,
  supportTickets,
  supportMessages,
  supportHistory,
  sosAlerts,
  notes,
  feedbacks,
  notifications,
  chatInboxes,
  chatMessages,
  chatGroups,
  messages: {
    en: {
      "support.Ticket_list_found": "Ticket list found.",
      "support.Ticket_details_found": "Ticket details found.",
      "support.Ticket_not_found": "Ticket not found.",
      "support.Message_sent": "Message sent successfully.",
      "support.Ticket_closed": "Ticket closed successfully.",
      "support.ticket_already_closed": "This ticket is already closed.",
      "support.admin_cannot_chat_while_assigned": "This ticket is assigned to a team. Only the assigned team can reply.",
      "support.Ticket_assigned": "Ticket assigned successfully.",
      "support.cannot_assign": "This ticket cannot be assigned now.",
      "support.message_required": "Message or media is required.",
      "sos.history_found": "SOS history found.",
      "sos.details_found": "SOS details found.",
      "sos.not_found": "SOS not found.",
      "sos.response_added": "Response added successfully.",
      "sos.cannot_reply_own": "You cannot reply to your own SOS.",
      "note.list_found": "Notes found.",
      "note.added": "Note added successfully.",
      "note.updated": "Note updated successfully.",
      "note.deleted": "Note deleted successfully.",
      "note.not_found": "Note not found.",
      "note.not_owner": "You can only change your own notes.",
      "feedback.list_found": "Feedback list found.",
      "feedback.added": "Feedback added successfully.",
      "notification.list_found": "Notifications found.",
      "notification.read": "Notification marked as read.",
      "notification.read_all": "All notifications marked as read.",
      "notification.deleted": "Notification deleted successfully.",
      "notification.deleted_all": "All notifications deleted successfully.",
      "notification.not_found": "Notification not found.",
      "common.roles_found": "Roles found.",
      "common.users_found": "Users found.",
    },
    ar: {
      "support.Ticket_list_found": "تم العثور على قائمة التذاكر.",
      "support.Ticket_details_found": "تم العثور على تفاصيل التذكرة.",
      "support.Ticket_not_found": "التذكرة غير موجودة.",
      "support.Message_sent": "تم إرسال الرسالة بنجاح.",
      "support.Ticket_closed": "تم إغلاق التذكرة بنجاح.",
      "support.ticket_already_closed": "هذه التذكرة مغلقة بالفعل.",
      "support.admin_cannot_chat_while_assigned": "هذه التذكرة مسندة إلى فريق. يمكن للفريق المسند إليه فقط الرد.",
      "support.Ticket_assigned": "تم إسناد التذكرة بنجاح.",
      "support.cannot_assign": "لا يمكن إسناد هذه التذكرة الآن.",
      "support.message_required": "الرسالة أو الملف مطلوب.",
      "sos.history_found": "تم العثور على سجل الطوارئ.",
      "sos.details_found": "تم العثور على تفاصيل الطوارئ.",
      "sos.not_found": "بلاغ الطوارئ غير موجود.",
      "sos.response_added": "تمت إضافة الرد بنجاح.",
      "sos.cannot_reply_own": "لا يمكنك الرد على بلاغك.",
      "note.list_found": "تم العثور على الملاحظات.",
      "note.added": "تمت إضافة الملاحظة بنجاح.",
      "note.updated": "تم تحديث الملاحظة بنجاح.",
      "note.deleted": "تم حذف الملاحظة بنجاح.",
      "note.not_found": "الملاحظة غير موجودة.",
      "note.not_owner": "يمكنك تعديل ملاحظاتك فقط.",
      "feedback.list_found": "تم العثور على الملاحظات.",
      "feedback.added": "تمت إضافة الملاحظات بنجاح.",
      "notification.list_found": "تم العثور على الإشعارات.",
      "notification.read": "تم تعليم الإشعار كمقروء.",
      "notification.read_all": "تم تعليم كل الإشعارات كمقروءة.",
      "notification.deleted": "تم حذف الإشعار بنجاح.",
      "notification.deleted_all": "تم حذف كل الإشعارات بنجاح.",
      "notification.not_found": "الإشعار غير موجود.",
      "common.roles_found": "تم العثور على الأدوار.",
      "common.users_found": "تم العثور على المستخدمين.",
    },
  },
};

export default data;
