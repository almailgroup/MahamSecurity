/**
 * Practice data for time and attendance at Al Bayan Security (batch C3): shifts, site instructions,
 * schedules, attendance days with selfies and places, attendance approvals, manual entries, selfie
 * requests, peer checks and penalty options. Fictional Kuwaiti data. Everything sits under
 * `companyTime`, except one limited staff account and its role (for the permission tests).
 *
 * The people and sites are batch C1's (company-shell.mjs): 12 employees `67b4…`, 4 sites `67b3…`,
 * 2 site supervisors `67b5…`.
 */
const PASSWORD = "Maham@12345";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const now = Date.now();
const oid = (prefix, n) => `${prefix}${n.toString(16).padStart(24 - prefix.length, "0")}`;

/** Midnight in Kuwait `offset` days from today, as the server stores a day. */
function kuwaitDay(offset) {
  const kuwaitNow = new Date(now + 3 * HOUR);
  return new Date(Date.UTC(kuwaitNow.getUTCFullYear(), kuwaitNow.getUTCMonth(), kuwaitNow.getUTCDate()) + offset * DAY - 3 * HOUR).toISOString();
}
/** `hh:mm` Kuwait time on the day `offset` from today. */
const kuwaitAt = (offset, hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(Date.parse(kuwaitDay(offset)) + h * HOUR + m * 60_000).toISOString();
};

export const BAYAN = oid("67b0", 1);
const site = (n) => oid("67b3", n);
const guard = (n) => oid("67b4", n);
const supervisor = (n) => oid("67b5", n);
export const SHARQ = site(1);
export const SALMIYA = site(2);
export const JABRIYA = site(3);
export const FINTAS = site(4);

export const SCHEDULE_DESK_ROLE = oid("67c3b", 1);
export const FAHAD_STAFF = oid("67c3b", 2);

/* Shifts -------------------------------------------------------------------------------------- */

const shiftRows = [
  [SHARQ, "Morning", "06:00", "14:00", "Main gate and lobby.", 1],
  [SHARQ, "Afternoon", "14:00", "22:00", "", 1],
  [SHARQ, "Night shift", "22:00", "06:00", "Patrol the car park every two hours.", 1],
  [SHARQ, "مناوبة الحراسة الليلية الممتدة لبوابة المجمع الشمالية", "20:00", "08:00", "مناوبة طويلة للبوابة الشمالية خلال أشهر الصيف.", 1],
  [SALMIYA, "Morning", "07:00", "15:00", "Reception desk and visitor badges.", 1],
  [SALMIYA, "Evening", "15:00", "23:00", "", 1],
  [SALMIYA, "Weekend cover (Friday and Saturday)", "09:00", "21:00", "Only on weekends.", 2],
  [JABRIYA, "Clinic hours", "08:00", "16:00", "Emergency entrance stays open.", 1],
  [JABRIYA, "Night shift", "23:00", "07:00", "", 1],
  [FINTAS, "Marina patrol", "16:00", "00:00", "Walk the boardwalk twice per hour.", 2],
];

// More shifts, so the list has pages (relief, event and Ramadan cover).
const extraShiftNames = [
  ["Relief cover", "Ramadan evening cover", "National Day event", "Weekend relief", "Lobby desk early", "Lobby desk late"],
  ["Visitor desk early", "Visitor desk late", "Parking gate", "مناوبة استقبال الزوار المسائية خلال المعارض"],
  ["Pharmacy entrance", "Ambulance bay", "Clinic relief", "Outpatient lobby"],
  ["Boardwalk morning", "Boardwalk evening", "Marina gate"],
];
extraShiftNames.forEach((names, siteIndex) => {
  names.forEach((name, index) => {
    const start = (5 + index * 3 + siteIndex) % 24;
    const end = (start + 8) % 24;
    shiftRows.push([[SHARQ, SALMIYA, JABRIYA, FINTAS][siteIndex], name, `${String(start).padStart(2, "0")}:00`, `${String(end).padStart(2, "0")}:30`, index % 2 ? "" : "Cover when the regular team is on leave.", index === 2 ? 2 : 1]);
  });
});

const shifts = shiftRows.map(([siteId, shiftName, startTime, endTime, description, isActive], index) => ({
  _id: oid("67c31", index + 1),
  companyId: BAYAN,
  siteManagementId: siteId,
  shiftName,
  startTime,
  endTime,
  description,
  isActive,
  isDeleted: 0,
  createdAt: new Date(now - (60 - index) * DAY).toISOString(),
}));
const shiftOf = (n) => shifts[n - 1];

/* Site instructions --------------------------------------------------------------------------- */

const instructionRows = [
  [SHARQ, "Visitor entry", "<p>Ask every visitor for a <strong>civil ID</strong> and write it in the visitor book.</p><ul><li>Call the resident first.</li><li>Give a visitor badge.</li></ul>"],
  [SHARQ, "Car park patrol", "<p>Walk all three levels every two hours. Report broken lights to the site office.</p>"],
  [SHARQ, "تعليمات الطوارئ والإخلاء للمبنى السكني", "<p>عند سماع جرس الإنذار، افتح <strong>جميع</strong> أبواب الطوارئ ووجّه السكان إلى نقطة التجمع أمام البوابة الرئيسية.</p>"],
  [SALMIYA, "Reception desk", "<p>Keep the desk staffed at all times. Visitors sign in on the tablet.</p><script>alert('not shown')</script><p onclick=\"steal()\">Badges are returned at the gate.</p>"],
  [SALMIYA, "Deliveries", "<p>Deliveries go to the loading bay only, between 8 AM and 12 PM.</p>"],
  [JABRIYA, "Clinic emergency entrance", "<p>Keep the emergency lane clear. Ambulances have priority.</p>"],
  [JABRIYA, "Night lock-up", "<p>Lock the side doors at 11 PM and check every floor.</p>"],
  [FINTAS, "Boardwalk rules", "<p>No bicycles on the boardwalk after 6 PM. Be polite and firm.</p>"],
];

const extraInstructions = [
  "Lost and found", "Fire alarm test on Thursdays", "Key cabinet", "Night patrol route", "Water tank room", "Roof access",
  "Contractor passes", "Lift breakdown", "Wheelchair access", "Taxi waiting area", "CCTV room log", "Power cut",
  "Courier parcels", "Pool area after 10 PM", "Prayer room", "Generator check", "Smoking area", "تعليمات استلام الطرود وتسليمها للسكان",
];
extraInstructions.forEach((title, index) => {
  instructionRows.push([[SHARQ, SALMIYA, JABRIYA, FINTAS][index % 4], title, `<p>${title}: follow the site office's checklist and write every step in the log book.</p>`]);
});

const instructions = instructionRows.map(([siteId, title, description], index) => ({
  _id: oid("67c32", index + 1),
  companyId: BAYAN,
  site: siteId,
  title,
  description,
  createdBy: BAYAN,
  isDeleted: 0,
  createdAt: new Date(now - (50 - index) * DAY).toISOString(),
}));

/* Schedules ----------------------------------------------------------------------------------- */

/** [person, userType, site, shift number, from offset, to offset, cancelled, instruction numbers] */
const scheduleRows = [
  [guard(1), 5, SHARQ, 1, -20, 10, false, [1, 2]],
  [guard(2), 5, SHARQ, 2, -25, 2, false, [1]],
  [guard(3), 5, SALMIYA, 5, -10, 20, false, [4]],
  [guard(4), 5, SALMIYA, 5, -20, 6, false, [4]],
  [guard(5), 5, JABRIYA, 8, -5, 25, false, [6]],
  [guard(6), 5, JABRIYA, 8, -15, 15, false, [6]],
  [guard(7), 5, SHARQ, 3, -30, -2, false, []],
  [guard(7), 5, SHARQ, 3, 3, 30, false, [2]],
  [guard(8), 5, SHARQ, 1, -70, -40, false, [1]],
  [guard(9), 5, SALMIYA, 5, -40, -10, false, []],
  [guard(9), 5, SALMIYA, 6, -9, 21, false, [4, 5]],
  [guard(10), 5, SHARQ, 2, -60, -31, false, []],
  [guard(11), 5, JABRIYA, 8, -45, -35, false, [6]],
  [guard(12), 5, JABRIYA, 9, -8, 22, false, [7]],
  [guard(12), 5, JABRIYA, 8, -50, -20, true, []],
  [guard(2), 5, SHARQ, 2, 3, 33, false, []],
  [guard(3), 5, SALMIYA, 5, -45, -11, false, [4]],
  [guard(4), 5, SALMIYA, 6, 7, 37, false, []],
  [guard(5), 5, JABRIYA, 8, -40, -6, false, []],
  [guard(6), 5, JABRIYA, 9, 16, 46, false, []],
  [guard(1), 5, SHARQ, 4, 11, 40, false, [3]],
  [guard(1), 5, SHARQ, 2, -60, -21, false, []],
  [guard(11), 5, JABRIYA, 9, -30, -5, true, []],
  [guard(8), 5, SHARQ, 2, -20, 10, true, []],
  [guard(10), 5, SHARQ, 2, -90, -61, false, []],
  [guard(3), 5, SALMIYA, 6, 21, 51, false, []],
  [supervisor(1), 8, SHARQ, 1, -10, 20, false, [1]],
  [supervisor(2), 8, SALMIYA, 5, -3, 27, false, []],
  [supervisor(1), 8, JABRIYA, 8, 21, 40, false, []],
];

const schedules = scheduleRows.map(([assigneeId, assigneeUserType, siteId, shiftNumber, from, to, cancelled, instructionNumbers], index) => ({
  _id: oid("67c33", index + 1),
  companyId: BAYAN,
  assigneeId,
  assigneeUserType,
  siteManagementId: siteId,
  shiftId: shiftOf(shiftNumber)._id,
  fromDate: kuwaitDay(from),
  toDate: kuwaitDay(to),
  isCancel: cancelled ? 2 : 1,
  instructions: instructionNumbers.map((n) => instructions[n - 1]._id),
  isDeleted: 0,
  createdAt: new Date(now - (100 - index) * DAY).toISOString(),
}));

/* Attendance days ----------------------------------------------------------------------------- */

const selfie = (name) => `c3-selfies/${name}.svg`;
const place = (lng, lat, fullAddress) => ({ location: { type: "Point", coordinates: [lng, lat] }, address: { fullAddress } });
const SHARQ_PLACE = place(47.9812, 29.3417, "Block 3, Street 20, Sharq, Kuwait City");
const SALMIYA_PLACE = place(48.0761, 29.3339, "Block 4, Salem Al Mubarak Street, Salmiya");
const JABRIYA_PLACE = place(48.0233, 29.3218, "Block 5, Street 22, Jabriya");

let sessionNumber = 0;
const session = (offset, inAt, outAt, where, extra = {}) => {
  sessionNumber += 1;
  return {
    _id: oid("67c35", sessionNumber),
    checkIn: inAt ? kuwaitAt(offset, inAt) : null,
    checkOut: outAt ? kuwaitAt(offset, outAt) : null,
    autoCheckedOut: false,
    manualCheckIn: false,
    manualCheckOut: false,
    checkInLocation: where,
    checkOutLocation: outAt ? where : null,
    selfieVerifications: { imageUrl: selfie(`in-${sessionNumber % 6}`) },
    checkOutSelfieVerifications: outAt ? { imageUrl: selfie(`out-${sessionNumber % 6}`) } : null,
    ...extra,
  };
};

/** [person, schedule number, offset, status, sessions] — status 1 present, 2 absent, 3 leave, 6 scheduled. */
const dayRows = [];
// Days of people with a running schedule (employees 1 to 6 and 12, and one site supervisor).
const placeOf = { [SHARQ]: SHARQ_PLACE, [SALMIYA]: SALMIYA_PLACE, [JABRIYA]: JABRIYA_PLACE };
for (const offset of [0, -1, -2, -3, -4]) {
  for (const n of [1, 2, 3, 4, 5, 6, 12]) {
    const scheduleIndex = scheduleRows.findIndex((row) => row[0] === guard(n) && row[4] <= offset && row[5] >= offset && !row[6]);
    if (scheduleIndex < 0) continue;
    dayRows.push([scheduleIndex, offset]);
  }
}
dayRows.push([26, 0], [26, -1], [26, -2]);

const days = dayRows.map(([scheduleIndex, offset], index) => {
  const schedule = schedules[scheduleIndex];
  const shift = shifts.find((row) => row._id === schedule.shiftId);
  const where = placeOf[schedule.siteManagementId] ?? SHARQ_PLACE;
  const pattern = index % 9;
  const late = pattern === 2 || pattern === 7;
  const absent = pattern === 5 && offset !== 0;
  const leave = pattern === 8 && offset < -1;
  const start = late ? `${String((Number(shift.startTime.slice(0, 2)) + 1) % 24).padStart(2, "0")}:10` : shift.startTime;
  const today = offset === 0;
  const sessions = absent || leave ? [] : [session(offset, start, today ? null : shift.endTime, where, pattern === 4 ? { autoCheckedOut: true } : {})];
  if (pattern === 6 && !today) {
    // Two sessions: a break in the middle of the shift.
    sessions.push(session(offset, "12:30", "13:45", where));
  }
  if (late && sessions[0]) {
    sessions[0].checkInApprovalStatus = offset === -1 ? 1 : 2;
    sessions[0].checkInApprovalRequest = { siteStatus: 2, companyStatus: offset === -1 ? 1 : 2 };
  }
  return {
    _id: oid("67c34", index + 1),
    companyId: BAYAN,
    assigneeId: schedule.assigneeId,
    siteId: schedule.siteManagementId,
    scheduleId: schedule._id,
    shiftId: schedule.shiftId,
    date: kuwaitDay(offset),
    status: absent ? 2 : leave ? 3 : 1,
    checkInTiming: late ? "late" : "onTime",
    attendances: sessions,
    selfieReminders:
      pattern === 3 && !absent
        ? [{ _id: oid("67c38", 900 + index), sentAt: kuwaitAt(offset, "10:00"), selfieUploadedAt: kuwaitAt(offset, "10:04"), status: 3, source: 1, selfieImageUrl: selfie("reminder") }]
        : [],
    dayFinalActionType: pattern === 7 && offset < -1 ? 3 : null,
    dayFinalActionPenaltyAmount: pattern === 7 && offset < -1 ? 5.25 : null,
    effectiveMinutes: sessions.length ? 470 - (late ? 70 : 0) : 0,
    grossMinutes: sessions.length ? 480 : 0,
    leave: leave ? { reason: "Family visit to Kerala" } : null,
    isDeleted: 0,
  };
});

/* Attendance approvals ------------------------------------------------------------------------ */

const people = [guard(1), guard(2), guard(3), guard(4), guard(5), guard(6), guard(7), guard(8), guard(9), guard(11), guard(12), supervisor(1)];
const approvalSites = [SHARQ, SHARQ, SALMIYA, SALMIYA, JABRIYA, JABRIYA, SHARQ, SHARQ, SALMIYA, JABRIYA, JABRIYA, SHARQ];
const approvals = Array.from({ length: 28 }, (_, index) => {
  const who = index % people.length;
  const offset = -1 - Math.floor(index / 3);
  const type = index % 4 === 3 ? 2 : 1;
  // site / company steps: waiting at the company, waiting at the site, approved, refused, escalated.
  const steps = [
    [2, 1],
    [1, 1],
    [2, 2],
    [3, 3],
    [4, 1],
    [2, 1],
    [3, 1],
  ][index % 7];
  const refused = steps[1] === 3;
  const scheduled = kuwaitAt(offset, type === 1 ? "06:00" : "14:00");
  const minutes = 12 + (index % 5) * 9;
  return {
    _id: oid("67c36", index + 1),
    companyId: BAYAN,
    guardId: people[who],
    siteId: approvalSites[who],
    attendanceId: oid("67c35", 700 + index),
    type,
    siteStatus: steps[0],
    companyStatus: steps[1],
    scheduledTime: scheduled,
    actualTime: new Date(Date.parse(scheduled) + (type === 1 ? minutes : -minutes) * 60_000).toISOString(),
    minutesDeviation: minutes,
    graceMinutes: 10,
    rejectionReason: refused ? "Late without telling the site office first." : "",
    rejectionActionType: refused ? [1, 2, 3][index % 3] : null,
    penaltyAmount: refused && index % 3 === 2 ? 3.5 : null,
    penaltyRevoked: false,
    isDayFinalAttendanceAction: refused,
    hasPreviousDayFinalAction: refused && index % 2 === 0,
    previousDayFinalActionLabel: refused && index % 2 === 0 ? "Half day" : "",
    attendance: {
      checkIn: type === 1 ? new Date(Date.parse(scheduled) + minutes * 60_000).toISOString() : kuwaitAt(offset, "06:02"),
      checkOut: type === 2 ? new Date(Date.parse(scheduled) - minutes * 60_000).toISOString() : null,
      selfieVerifications: { imageUrl: selfie(`in-${index % 6}`) },
      checkOutSelfieVerifications: type === 2 ? { imageUrl: selfie(`out-${index % 6}`) } : null,
    },
    siteApprovedBy: steps[0] !== 1 ? site(1) : null,
    createdAt: new Date(Date.parse(scheduled) + 30 * 60_000).toISOString(),
  };
});

/* Manual entries ------------------------------------------------------------------------------ */

const manualEntries = Array.from({ length: 27 }, (_, index) => {
  const who = index % people.length;
  const offset = -2 - Math.floor(index / 2);
  const action = [1, 2, 3, 4, 5][index % 5];
  const status = [1, 1, 2, 3, 2, 4, 1, 5, 6][index % 9];
  const applied = status === 2 || status === 6;
  const schedule = schedules.find((row) => row.assigneeId === people[who]) ?? schedules[0];
  const shift = shifts.find((row) => row._id === schedule.shiftId);
  return {
    _id: oid("67c37", index + 1),
    companyId: BAYAN,
    guardId: people[who],
    siteManagementId: approvalSites[who],
    schedulingId: schedule._id,
    date: kuwaitDay(offset),
    actionType: action,
    checkInTime: action <= 2 || action === 5 ? shift.startTime : null,
    checkOutTime: action <= 2 || action === 5 ? shift.endTime : null,
    penaltyAmount: action === 1 ? 4.75 : null,
    appliedActionType: applied ? (action <= 3 ? action : null) : null,
    appliedCheckInTime: applied && action <= 2 ? shift.startTime : null,
    appliedCheckOutTime: applied && action <= 2 ? shift.endTime : null,
    appliedPenaltyAmount: applied && action === 1 ? 4.75 : null,
    reason:
      index % 4 === 0
        ? "نسي الموظف تسجيل الحضور بسبب تعطل الهاتف أثناء المناوبة الصباحية في البوابة الرئيسية."
        : "The phone battery died, so the check-in was not recorded. The site office confirms he was on duty.",
    status,
    source: 1,
    requestedBy: approvalSites[who],
    requestedByUserType: 6,
    appliedBy: applied ? BAYAN : null,
    rejectedBy: status === 3 ? BAYAN : null,
    rejectionReason: status === 3 ? "No proof from the site office." : "",
    attendanceId: action >= 4 ? oid("67c35", 1 + (index % 20)) : null,
    isDayFinalAttendanceAction: applied && action <= 3,
    hasPreviousDayFinalAction: false,
    createdAt: new Date(Date.parse(kuwaitDay(offset)) + 20 * HOUR).toISOString(),
  };
});

/* Selfie requests ----------------------------------------------------------------------------- */

const selfieRequests = Array.from({ length: 32 }, (_, index) => {
  const who = index % (people.length - 1);
  const offset = -Math.floor(index / 4);
  // 2 sent, 3 responded, 4 missed (site decided), 6 reason given, 5 warned, 7 resolved.
  const status = [2, 3, 4, 6, 4, 7, 7, 5][index % 8];
  const resolved = status === 7;
  const refused = resolved && index % 2 === 0;
  const sentAt = kuwaitAt(offset, `${String(9 + (index % 8)).padStart(2, "0")}:15`);
  return {
    _id: oid("67c38", index + 1),
    companyId: BAYAN,
    guardId: people[who],
    siteId: approvalSites[who],
    status,
    actionStatus: resolved ? 2 : 1,
    siteStatus: status === 4 ? 2 : status === 5 ? 4 : resolved ? 2 : 1,
    companyStatus: resolved ? (refused ? 3 : 2) : 1,
    source: index % 3 === 0 ? 2 : 1,
    requestedBy: index % 3 === 0 ? BAYAN : null,
    sentAt,
    deadlineAt: new Date(Date.parse(sentAt) + 10 * 60_000).toISOString(),
    selfieImageUrl: status === 3 || (resolved && !refused) ? selfie(`reminder-${index % 4}`) : "",
    guardReason: status === 6 ? "كنت في دورة المياه ولم أتمكن من الرد في الوقت المحدد." : resolved && refused ? "No signal in the basement car park." : "",
    reviewDecision: resolved ? (refused ? 2 : 1) : null,
    reviewAction: refused ? [1, 2, 3][index % 3] : null,
    reviewNotes: resolved ? "Checked with the site office before deciding." : "",
    siteReviewNotes: status === 4 || resolved ? "The site office could not reach him." : "",
    isDayFinalAttendanceAction: refused,
    dayFinalRevoked: false,
    isDeleted: 0,
    history: resolved
      ? [
          { _id: oid("67c38", 500 + index), eventType: 5, remark: "The site office could not reach him.", performedByName: "Sharq Pearl Residence", performedAt: new Date(Date.parse(sentAt) + HOUR).toISOString() },
          { _id: oid("67c38", 600 + index), eventType: refused ? 2 : 1, newReviewAction: refused ? [1, 2, 3][index % 3] : null, newPenaltyAmount: refused && index % 3 === 2 ? 2 : null, remark: "Checked with the site office before deciding.", performedByName: "Nawaf Khalid Al Bayan", performedAt: new Date(Date.parse(sentAt) + 3 * HOUR).toISOString() },
        ]
      : [],
  };
});

/* Peer checks --------------------------------------------------------------------------------- */

const peerChecks = Array.from({ length: 26 }, (_, index) => {
  const who = index % 9;
  // Colleagues at the same site.
  const colleagues = people.slice(0, 9).filter((id, index) => index !== who && approvalSites[index] === approvalSites[who]).slice(0, 2);
  const status = [0, 1, 2, 3, 1, 2, 0, 1][index % 8];
  const createdAt = new Date(now - (index * 7 + 1) * HOUR).toISOString();
  return {
    _id: oid("67c39", index + 1),
    companyId: BAYAN,
    siteId: approvalSites[who],
    guardId: guard(who + 1),
    colleagueId: status === 1 ? colleagues[0] : null,
    assignedColleagueIds: colleagues,
    status,
    failureReason: status === 2 ? [1, 2, 3][index % 3] : null,
    photoUrl: status === 1 ? selfie(`peer-${index % 3}`) : "",
    submitNote: status === 1 ? "He is at the main gate with the visitor book." : "",
    location: status === 1 ? { type: "Point", coordinates: [47.9812, 29.3417] } : null,
    capturedAt: status === 1 ? new Date(Date.parse(createdAt) + 12 * 60_000).toISOString() : null,
    deadlineAt: new Date(Date.parse(createdAt) + 30 * 60_000).toISOString(),
    reviewNote: status === 3 ? "Closed: the employee was moved to another site." : "",
    assignedBy: index % 5 === 4 ? { _id: SHARQ, name: "Sharq Pearl Residence", userType: 6 } : { _id: BAYAN, name: "Nawaf Khalid Al Bayan", userType: 3 },
    createdAt,
  };
});

/* Penalty options ----------------------------------------------------------------------------- */

const penaltyOptions = [
  { _id: oid("67c3a", 1), title: { en: "Late without notice", ar: "تأخر دون إشعار" }, amount: 2, isActive: 1 },
  { _id: oid("67c3a", 2), title: { en: "Left the post early", ar: "ترك الموقع مبكرًا" }, amount: 5, isActive: 1 },
  { _id: oid("67c3a", 3), title: { en: "Missed selfie request", ar: "عدم الرد على طلب الصورة الذاتية" }, amount: 1.5, isActive: 1 },
];

/* A limited staff member (the permission tests) ----------------------------------------------- */

const fahad = {
  _id: FAHAD_STAFF,
  name: "Fahad Nasser Al Ajmi",
  email: "fahad.schedules@albayan-security.example",
  mobile: "+965 55120031",
  userType: 4,
  roleId: SCHEDULE_DESK_ROLE,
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
  createdAt: new Date(now - 40 * DAY).toISOString(),
};

const data = {
  users: [fahad],
  roles: [
    {
      _id: SCHEDULE_DESK_ROLE,
      name: "Schedule desk (view only)",
      status: 1,
      companyId: BAYAN,
      permissions: [
        "company_dashboard",
        "shifting_list",
        "instruction_list",
        "instruction_update",
        "scheduling_list",
        "attendance_list",
        "manual_entry_list",
      ],
    },
  ],
  companyTime: { shifts, instructions, schedules, days, approvals, manualEntries, selfieRequests, peerChecks, penaltyOptions },
  messages: {
    en: {
      "shifting.Shift_added_successfully": "Shift added successfully.",
      "shifting.Shift_updated_successfully": "Shift updated successfully.",
      "shifting.Shift_deleted_successfully": "Shift deleted successfully.",
      "shifting.Shift_in_use": "This shift is used by schedules and cannot be deleted.",
      "shifting.Shift_not_found": "Shift not found.",
      "instruction.Title_already_exists": "An instruction with this title already exists for this site.",
      "instruction.Instruction_not_found": "Instruction not found.",
      "scheduling.Conflict_guard_shift": "This person already has a schedule on these days.",
      "scheduling.Scheduling_not_found": "Schedule not found.",
      "scheduling.Cannot_delete_started_scheduling": "A schedule that has started cannot be deleted.",
      "scheduling.Cannot_update_running_scheduling": "Only the last day and instructions of a running schedule can change.",
      "scheduling.change_period_done": "Change period finished.",
      "attendance.not_found": "Attendance not found.",
      "attendance.Cannot_change_today": "Today's attendance cannot be changed.",
      "approval.not_found": "Request not found.",
      "approval.Already_decided": "This request has already been decided.",
      "validation.revoke_reason_latin": "Revoke reason must contain English letters.",
      "manual.not_found": "Manual entry not found.",
      "selfie.not_found": "Selfie request not found.",
      "selfie.reminder_sent": "Selfie request sent to {{count}} employee(s).",
      "peer.not_found": "Peer check not found.",
      "peer.Cannot_close": "Only waiting or failed checks can be closed.",
    },
    ar: {
      "shifting.Shift_added_successfully": "تمت إضافة المناوبة بنجاح.",
      "shifting.Shift_updated_successfully": "تم تحديث المناوبة بنجاح.",
      "shifting.Shift_deleted_successfully": "تم حذف المناوبة بنجاح.",
      "shifting.Shift_in_use": "هذه المناوبة مستخدمة في جداول ولا يمكن حذفها.",
      "shifting.Shift_not_found": "المناوبة غير موجودة.",
      "instruction.Title_already_exists": "توجد تعليمات بهذا العنوان لهذا الموقع.",
      "instruction.Instruction_not_found": "التعليمات غير موجودة.",
      "scheduling.Conflict_guard_shift": "لدى هذا الشخص جدول في هذه الأيام.",
      "scheduling.Scheduling_not_found": "الجدول غير موجود.",
      "scheduling.Cannot_delete_started_scheduling": "لا يمكن حذف جدول بدأ.",
      "scheduling.Cannot_update_running_scheduling": "لا يمكن تغيير سوى اليوم الأخير والتعليمات لجدول جارٍ.",
      "scheduling.change_period_done": "انتهى تغيير الفترة.",
      "attendance.not_found": "الحضور غير موجود.",
      "attendance.Cannot_change_today": "لا يمكن تغيير حضور اليوم.",
      "approval.not_found": "الطلب غير موجود.",
      "approval.Already_decided": "تم البت في هذا الطلب.",
      "validation.revoke_reason_latin": "يجب أن يحتوي سبب التراجع على حروف إنجليزية.",
      "manual.not_found": "الإدخال اليدوي غير موجود.",
      "selfie.not_found": "طلب الصورة الذاتية غير موجود.",
      "selfie.reminder_sent": "أُرسل طلب الصورة الذاتية إلى {{count}} موظف.",
      "peer.not_found": "تحقق الزملاء غير موجود.",
      "peer.Cannot_close": "يمكن إغلاق التحقق المنتظر أو المخفق فقط.",
    },
  },
};

export default data;
