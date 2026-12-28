/**
 * Practice data for leave, leave policies, payroll, payslips and penalties at Al Bayan Security
 * Services (batch C4). Fictional Kuwaiti data. Dates are counted from today in the company's zone
 * (Kuwait, UTC+3), so the lists look the same whatever day the tests run.
 *
 * People are the employees and site supervisors of batches C1 and C2 (`67b4…`, `67c23…`, `67b5…`,
 * `67c25…`); everything here is `67d…`. Penalty types and leave policies added here sit next to
 * batch C3's and C2's: the extra policies are "for both" (usableFor 3), so the employee and
 * supervisor forms of C2 offer the same choices as before.
 */
const DAY = 86_400_000;
const HOUR = 3_600_000;
const ZONE = 3 * HOUR;
const now = Date.now();
const oid = (prefix, n) => `${prefix}${n.toString(16).padStart(24 - prefix.length, "0")}`;

export const BAYAN = oid("67b0", 1);
const OWNER = BAYAN;
const SHARQ = oid("67b3", 1);
const SALMIYA = oid("67b3", 2);
const JABRIYA = oid("67b3", 3);

const c1Guard = (n) => oid("67b4", n);
const c2Guard = (n) => oid("67c23", n);
const c1Supervisor = (n) => oid("67b5", n);
const c2Supervisor = (n) => oid("67c25", n);
const c2Policy = (n) => oid("67c26", n);

/** Every Al Bayan employee and site supervisor of the practice data (ids only; names come from their lists). */
export const GUARDS = [...Array.from({ length: 12 }, (_, i) => c1Guard(i + 1)), ...Array.from({ length: 18 }, (_, i) => c2Guard(i + 1))];
export const SUPERVISORS = [c1Supervisor(1), c1Supervisor(2), ...Array.from({ length: 24 }, (_, i) => c2Supervisor(i + 1))];

/** Leave policies of people who have none in their own record (batch C1's people). */
export const DEFAULT_POLICY = { guard: c2Policy(1), supervisor: c2Policy(4) };

/**
 * The id of a leave type of a policy. Batch C2's policies keep leave types without ids, so the
 * id is made from the policy and the code (hex, 24 characters, the same on every run).
 */
export const leaveTypeId = (policyId, code) => `${policyId.slice(0, 12)}${policyId.slice(-4)}${Buffer.from(code.padEnd(4, "_").slice(0, 4)).toString("hex")}`;

/* Company days --------------------------------------------------------------------------------- */

const companyDay = (offset = 0) => new Date(now + ZONE + offset * DAY).toISOString().slice(0, 10);
const TODAY = companyDay();
/** Midnight of a company day, as the server stores a date. */
const midnight = (day) => new Date(Date.parse(`${day}T00:00:00Z`) - ZONE).toISOString();
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
/** The month `back` months before this one: { month, year }. */
const monthBack = (back) => {
  const [year, month] = TODAY.split("-").map(Number);
  const index = year * 12 + (month - 1) - back;
  return { month: (index % 12) + 1, year: Math.floor(index / 12) };
};
const dayInMonth = (back, day) => {
  const { month, year } = monthBack(back);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
};
const at = (day, hhmm) => new Date(Date.parse(`${day}T${hhmm}:00Z`) - ZONE).toISOString();

/* Leave policies (added to batch C2's) --------------------------------------------------------- */

const leaveType = (policyId, [leaveCode, leaveName, days, extra = {}]) => ({
  _id: leaveTypeId(policyId, leaveCode),
  leaveCode,
  leaveName,
  days,
  numberOfDaysPerYear: days,
  leaveType: extra.unpaid ? 0 : 1,
  eligibleAfterDays: extra.eligible ?? 0,
  carryForwardDays: extra.carry ?? 0,
  medicalDocumentRequired: Boolean(extra.medical),
  advanceNoticeRequired: Boolean(extra.notice),
  advanceNoticeDays: extra.notice ?? [],
  status: 1,
});
const policy = (n, policyName, leaveYearType, created, types, financialYearStart = null) => {
  const _id = oid("67d7", n);
  return {
    _id,
    companyId: BAYAN,
    policyName,
    usableFor: 3,
    applicableFor: 3,
    leaveYearType,
    financialYearStart,
    isActive: 1,
    isDeleted: 0,
    createdAt: new Date(now - created * DAY).toISOString(),
    leaveTypes: types.map((type) => leaveType(_id, type)),
  };
};
const leavePolicies = [
  policy(1, "Ramadan flexible leave", 2, 40, [
    ["AL", "Annual leave", 25, { carry: 5, notice: [{ leaveDays: 3, applyBeforeDays: 7 }, { leaveDays: 10, applyBeforeDays: 30 }] }],
    ["RL", "Ramadan leave", 5, { eligible: 90 }],
    ["SL", "Sick leave", 15, { medical: true }],
  ], `${TODAY.slice(0, 4)}-04-01`),
  policy(2, "Contract staff leave", 3, 120, [
    ["AL", "Annual leave", 21],
    ["UL", "Unpaid leave", 10, { unpaid: true }],
  ]),
  policy(3, "سياسة إجازات الموظفين الجدد في الفروع", 1, 200, [
    ["AL", "إجازة سنوية", 14, { eligible: 180 }],
    ["SL", "إجازة مرضية", 10, { medical: true }],
  ]),
];

/* Leave requests -------------------------------------------------------------------------------- */

const LONG_ARABIC_REASON =
  "أحتاج إلى إجازة لمرافقة والدتي إلى موعد العملية في مستشفى مبارك الكبير، والمتابعة بعدها لمدة أسبوع حسب تعليمات الطبيب المعالج، وسأكون متاحًا على الهاتف عند الحاجة.";

/**
 * [person, kind, code, first day (days from today, or "YYYY-MM-DD"), days, duration, site status,
 *  company status, extra]. Site status 1 = waiting for the site (the company does not see it yet).
 */
const LEAVE_ROWS = [
  [c1Guard(1), "guard", "AL", 5, 3, 3, 2, 1, { reason: "Family visit to Pokhara for my sister's wedding." }],
  [c1Guard(2), "guard", "SL", 1, 1, 1, 4, 1, { reason: "Dental appointment in the morning.", siteReason: "Sent to the company: two people are already off that day." }],
  [c2Guard(1), "guard", "AL", 10, 5, 3, 2, 1, { reason: LONG_ARABIC_REASON }],
  [c2Guard(2), "guard", "EL", 2, 2, 3, 2, 1, { reason: "Urgent family matter at home." }],
  [c2Guard(3), "guard", "AL", 14, 4, 3, 3, 1, { reason: "Trip home to renew my passport.", siteReason: "The site is short of staff that week." }],
  [c2Supervisor(1), "supervisor", "AL", 7, 2, 3, 1, 1, { reason: "Attending a training course in Dubai." }],
  [c2Supervisor(4), "supervisor", "SL", 3, 1, 3, 1, 1, { reason: "مراجعة طبية في مستوصف الجابرية." }],
  [c1Guard(3), "guard", "AL", 20, 6, 3, 2, 1, { reason: "Annual leave to visit family in Kerala." }],
  [c1Guard(5), "guard", "SL", -2, 1, 3, 2, 1, { reason: "Fever, resting at home." }],
  [c2Guard(10), "guard", "AL", 30, 7, 3, 4, 1, { reason: "Going home for the Dashain festival.", siteReason: "Long leave: the company decides." }],
  [c2Guard(8), "guard", "AL", -33, 2, 3, 2, 1, { reason: "Moving to a new flat in Mangaf." }],
  [c1Guard(4), "guard", "AL", -5, 3, 3, 2, 2, { reason: "Short break after night shifts." }],
  [c1Guard(6), "guard", "SL", -12, 2, 3, 2, 2, { reason: "Back pain, doctor's note given to the site." }],
  [c2Guard(4), "guard", "AL", 40, 10, 3, 2, 2, { reason: "Christmas and New Year with family in Manila." }],
  [c2Guard(5), "guard", "EL", -20, 1, 3, 2, 2, { reason: "Bank appointment for my family visa." }],
  [c2Supervisor(2), "supervisor", "AL", -8, 4, 3, 1, 2, { reason: "Umrah trip." }],
  [c2Guard(6), "guard", "AL", dayInMonth(2, 10), 3, 3, 2, 2, { reason: "Visit to Alexandria." }],
  [c2Guard(7), "guard", "SL", -3, 1, 2, 2, 2, { reason: "Afternoon clinic visit." }],
  [c1Guard(7), "guard", "AL", -1, 2, 3, 2, 2, { reason: "Family event.", policyChanged: true }],
  [c2Guard(11), "guard", "AL", 60, 5, 3, 2, 2, { reason: "Trip to Cebu." }],
  [c1Guard(9), "guard", "AL", -30, 3, 3, 2, 2, { reason: "Rest days after a long project." }],
  [c1Guard(8), "guard", "AL", 4, 2, 3, 2, 3, { reason: "Personal errands.", companyReason: "The site has an inspection that week." }],
  [c2Guard(12), "guard", "SL", -6, 1, 3, 3, 3, { reason: "Not feeling well.", siteReason: "No doctor's note.", companyReason: "Please bring a doctor's note and ask again." }],
  [c2Supervisor(3), "supervisor", "EL", 9, 1, 3, 1, 3, { reason: "Personal matter.", companyReason: "Two supervisors are already off that day." }],
  [c2Guard(13), "guard", "AL", 15, 3, 3, 2, 3, { reason: "Short holiday.", companyReason: "Leave is closed during the year-end audit." }],
  [c2Guard(14), "guard", "CL", -10, 2, 3, 2, 2, { reason: "Compensation for the holiday shift.", cancelled: true }],
  [c1Guard(11), "guard", "AL", 12, 2, 3, 2, 2, { reason: "Wedding of a friend.", cancelled: true }],
  [c2Guard(15), "guard", "AL", 45, 5, 3, 2, 2, { reason: "Visit to Cairo." }],
  [c2Guard(17), "guard", "SL", -4, 1, 3, 2, 2, { reason: "Eye check-up." }],
  [c2Supervisor(5), "supervisor", "AL", 50, 3, 3, 1, 2, { reason: "Family visit to Kathmandu." }],
  [c1Guard(12), "guard", "AL", -15, 2, 3, 2, 2, { reason: "Rest after Ramadan shifts." }],
  // Waiting for the site: only site management sees these.
  [c1Guard(1), "guard", "SL", 25, 1, 3, 1, 1, { reason: "Check-up at the health centre." }],
  [c2Guard(2), "guard", "AL", 35, 3, 3, 1, 1, { reason: "Trip with my family." }],
  [c1Guard(7), "guard", "EL", 8, 1, 3, 1, 1, { reason: "Car registration renewal." }],
  [c2Guard(16), "guard", "AL", 18, 2, 3, 1, 1, { reason: "Visa renewal for my children." }],
];

const SITE_OF = {
  [c1Guard(1)]: SHARQ,
  [c1Guard(2)]: SHARQ,
  [c1Guard(3)]: SALMIYA,
  [c1Guard(4)]: SALMIYA,
  [c1Guard(5)]: JABRIYA,
  [c1Guard(6)]: JABRIYA,
  [c1Guard(7)]: SHARQ,
  [c1Guard(9)]: SALMIYA,
  [c1Guard(12)]: JABRIYA,
  [c2Guard(1)]: SHARQ,
  [c2Guard(2)]: SHARQ,
  [c2Guard(3)]: SHARQ,
  [c2Guard(17)]: JABRIYA,
};

const leaves = LEAVE_ROWS.map(([assigneeId, kind, leaveCode, first, length, durationType, siteStatus, companyStatus, extra], index) => {
  const start = typeof first === "string" ? first : companyDay(first);
  const dates = Array.from({ length }, (_, i) => addDays(start, i));
  const created = addDays(start, -(4 + (index % 6)));
  const createdAt = at(created < TODAY ? created : addDays(TODAY, -1), `0${8 + (index % 2)}:1${index % 6}`);
  const decided = companyStatus !== 1 || siteStatus !== 1;
  return {
    _id: oid("67d1", index + 1),
    companyId: BAYAN,
    assigneeId,
    assigneeUserType: kind === "supervisor" ? 8 : 5,
    siteId: SITE_OF[assigneeId] ?? null,
    leaveCode,
    leaveDate: dates.map((date) => ({ date: midnight(date), durationType })),
    reason: extra.reason,
    siteStatus,
    companyStatus: extra.cancelled ? 2 : companyStatus,
    isCancelled: Boolean(extra.cancelled),
    isPolicyChanged: Boolean(extra.policyChanged),
    appliedById: assigneeId,
    siteActionById: kind === "guard" && siteStatus !== 1 ? (SITE_OF[assigneeId] ?? SHARQ) : null,
    siteActionAt: kind === "guard" && siteStatus !== 1 ? new Date(Date.parse(createdAt) + 6 * HOUR).toISOString() : null,
    siteRejectionReason: extra.siteReason ?? "",
    companyActionById: companyStatus !== 1 && decided ? OWNER : null,
    companyActionAt: companyStatus !== 1 ? new Date(Date.parse(createdAt) + 30 * HOUR).toISOString() : null,
    companyRejectionReason: extra.companyReason ?? "",
    cancelledAt: extra.cancelled ? new Date(Date.parse(createdAt) + 50 * HOUR).toISOString() : null,
    cancelledById: extra.cancelled ? OWNER : null,
    documents: leaveCode === "SL" && index % 2 === 0 ? [{ _id: oid("67d1a", index + 1), name: "Medical certificate.pdf", fileUrl: `document/medical_${index + 1}.pdf` }] : [],
    editHistory: [],
    isDeleted: 0,
    createdAt,
  };
});

/* Wages and bank details ------------------------------------------------------------------------ */

const BANKS = ["National Bank of Kuwait", "Kuwait Finance House", "Gulf Bank", "Burgan Bank", "Boubyan Bank", "Commercial Bank of Kuwait"];
const SWIFT = ["NBOKKWKW", "KFHOKWKW", "GULBKWKW", "BRGNKWKW", "BBYNKWKW", "COMBKWKW"];
/** People without wages yet: the run shows them as "No wages". */
const NO_WAGES = new Set([c1Guard(11), c2Supervisor(24)]);
/** People without bank details. */
const NO_BANK = new Set([c1Guard(8), c2Guard(13), c2Guard(16), c2Supervisor(6)]);

const money = (value) => Math.round(value * 100) / 100;
const people = [...GUARDS.map((id) => ["guard", id]), ...SUPERVISORS.map((id) => ["supervisor", id])].filter(([, id]) => !NO_WAGES.has(id));
const payrollSettings = people.map(([kind, assigneeId], index) => {
  const basic = kind === "supervisor" ? 420 + (index % 7) * 22.5 : 185 + (index % 11) * 12.25;
  const gross = money(basic * 1.18);
  const net = money(gross - 12.5 - (index % 3) * 4.25);
  const effective = monthBack(6 + (index % 5));
  return {
    _id: oid("67d2", index + 1),
    companyId: BAYAN,
    assigneeId,
    assigneeUserType: kind === "supervisor" ? 8 : 5,
    basicWage: money(basic),
    grossWage: gross,
    netWage: net,
    effectedDate: `${effective.year}-${String(effective.month).padStart(2, "0")}`,
    bankDetails: NO_BANK.has(assigneeId)
      ? { accountNumber: "", accountHolderName: "", bankName: "", swiftCode: "" }
      : {
          accountNumber: String(1400000000000 + index * 7_654_321).slice(0, 12 + (index % 5)),
          accountHolderName: "",
          bankName: BANKS[index % BANKS.length],
          swiftCode: SWIFT[index % SWIFT.length],
        },
    revisions:
      index % 3 === 2
        ? []
        : [
            { basicWage: money(basic - 15), grossWage: money((basic - 15) * 1.18), netWage: money((basic - 15) * 1.18 - 12.5), effectedDate: `${monthBack(14).year}-${String(monthBack(14).month).padStart(2, "0")}` },
            ...(index % 3 === 0
              ? [{ basicWage: money(basic - 30), grossWage: money((basic - 30) * 1.18), netWage: money((basic - 30) * 1.18 - 12.5), effectedDate: `${monthBack(26).year}-${String(monthBack(26).month).padStart(2, "0")}` }]
              : []),
          ],
    createdAt: new Date(now - (300 + index) * DAY).toISOString(),
  };
});

/**
 * Salaries already worked out: two months ago everyone was paid and emailed; last month the first
 * employees were paid (some emailed), the rest wait for the run.
 */
const salaries = [];
for (const [index, setting] of payrollSettings.entries()) {
  const two = monthBack(2);
  salaries.push({ guardId: setting.assigneeId, ...two, isSalaryGiven: true, isEmailSent: true, bonus: index % 9 === 0 ? 10 : 0, bonusNote: index % 9 === 0 ? "Covered extra night shifts." : "", overTimeAmount: index % 4 === 0 ? 12.75 : 0, givenAt: at(dayInMonth(1, 3), "10:00") });
  if (setting.assigneeUserType === 5 && index < 6) {
    salaries.push({ guardId: setting.assigneeId, ...monthBack(1), isSalaryGiven: true, isEmailSent: index < 3, bonus: index === 1 ? 15 : 0, bonusNote: index === 1 ? "Best attendance of the month." : "", overTimeAmount: index % 2 === 0 ? 8.5 : 0, givenAt: at(TODAY, "07:00") });
  }
}

/** Unfinished tasks of last month that wait for a decision before the run. */
const openTasks = [
  { _id: oid("67d5", 1), guardId: c1Guard(7), taskTitle: "Check the fire exits on floor 3", startDate: at(dayInMonth(1, 12), "08:00"), deadlineAt: at(dayInMonth(1, 12), "16:00"), ...monthBack(1), decided: false },
  { _id: oid("67d5", 2), guardId: c1Guard(9), taskTitle: "Write the visitor log summary", startDate: at(dayInMonth(1, 18), "09:00"), deadlineAt: at(dayInMonth(1, 19), "09:00"), ...monthBack(1), decided: false },
];

/* Penalties ------------------------------------------------------------------------------------- */

const C3_OPTION = (n) => oid("67c3a", n);
const OPTION = (n) => oid("67d6", n);
const penaltyOptions = [
  { _id: OPTION(1), title: { en: "Others", ar: "أخرى" }, amount: null, isActive: 1 },
  { _id: OPTION(2), title: { en: "Uniform not worn", ar: "عدم ارتداء الزي الرسمي" }, amount: 3, isActive: 1 },
  { _id: OPTION(3), title: { en: "Phone use on duty", ar: "استخدام الهاتف أثناء العمل" }, amount: 2.5, isActive: 1 },
  { _id: OPTION(4), title: { en: "Sleeping on duty", ar: "النوم أثناء العمل" }, amount: 10, isActive: 1 },
  { _id: OPTION(5), title: { en: "Absent without leave", ar: "الغياب دون إجازة" }, amount: 15, isActive: 2 },
  { _id: OPTION(6), title: { en: "Late handover report", ar: "تأخر تقرير التسليم" }, amount: 1, isActive: 1 },
];

/**
 * [person, kind, option, amount, day (days from today), status, extra]. Status 1 = waiting for the
 * company (issued by site management), 2 approved, 3 refused, 4 revoked.
 */
const PENALTY_ROWS = [
  [c1Guard(1), "guard", C3_OPTION(1), 2, -1, 1, { bySite: true, comments: "Arrived 40 minutes late, no call." }],
  [c1Guard(2), "guard", OPTION(2), 3, -2, 1, { bySite: true, comments: "No uniform at the morning check." }],
  [c2Guard(1), "guard", OPTION(3), 2.5, -3, 1, { bySite: true, comments: "استخدام الهاتف لفترة طويلة أثناء المناوبة الليلية." }],
  [c2Guard(2), "guard", C3_OPTION(2), 5, -4, 1, { bySite: true, comments: "Left the gate 30 minutes early." }],
  [c2Guard(3), "guard", OPTION(1), 4, -5, 1, { bySite: true, comments: "Gate left open during the night round." }],
  [c1Guard(7), "guard", OPTION(6), 1, -6, 1, { bySite: true, comments: "Handover report came two hours late." }],
  [c1Guard(2), "guard", C3_OPTION(3), 1.5, -7, 1, { bySite: true, comments: "Did not answer the selfie request." }],
  [c2Guard(2), "guard", OPTION(4), 10, -9, 1, { bySite: true, comments: "Found asleep at 03:10 by the patrol." }],
  [c1Guard(3), "guard", C3_OPTION(1), 2, -2, 2, { comments: "Late twice this week." }],
  [c1Guard(4), "guard", OPTION(2), 3, -3, 2, { comments: "" }],
  [c1Guard(5), "guard", C3_OPTION(2), 5, -8, 2, { comments: "Left 20 minutes early." }],
  [c2Guard(4), "guard", OPTION(3), 2.5, -10, 2, { comments: "" }],
  [c2Guard(5), "guard", C3_OPTION(1), 2, -12, 2, { dayFinal: true, previous: { label: "Absent", type: 1 }, comments: "Late check-in; the day was marked as a penalty." }],
  [c2Guard(6), "guard", OPTION(4), 10, -14, 2, { comments: "Asleep on duty at the car park." }],
  [c2Supervisor(1), "supervisor", OPTION(6), 1, -5, 2, { comments: "Weekly report late." }],
  [c2Supervisor(2), "supervisor", OPTION(1), 6, -11, 2, { comments: "Missed the site meeting without notice." }],
  [c1Guard(6), "guard", C3_OPTION(3), 1.5, -16, 2, { dayFinal: true, previous: null, comments: "Missed selfie; decided from the attendance approval." }],
  [c2Guard(7), "guard", OPTION(2), 3, -33, 2, { comments: "No uniform at the inspection." }],
  [c2Guard(8), "guard", C3_OPTION(1), 2, -35, 2, { comments: "" }],
  [c2Guard(10), "guard", OPTION(3), 2.5, -38, 2, { comments: "" }],
  [c1Guard(9), "guard", C3_OPTION(2), 5, -6, 3, { bySite: true, comments: "Left early.", rejectReason: "He had permission from the supervisor." }],
  [c2Guard(11), "guard", OPTION(2), 3, -9, 3, { comments: "", rejectReason: "The uniform was being replaced by the store." }],
  [c2Guard(12), "guard", C3_OPTION(1), 2, -13, 3, { bySite: true, comments: "Late.", rejectReason: "The bus was late for everyone." }],
  [c2Supervisor(3), "supervisor", OPTION(6), 1, -17, 3, { comments: "", rejectReason: "Report was sent on time by email." }],
  [c2Guard(14), "guard", OPTION(3), 2.5, -20, 3, { comments: "", rejectReason: "Emergency call from home." }],
  [c1Guard(12), "guard", C3_OPTION(2), 5, -4, 4, { comments: "", revokeReason: "Issued to the wrong person." }],
  [c2Guard(15), "guard", OPTION(4), 10, -7, 4, { comments: "", revokeReason: "تبيّن أن الموظف كان في استراحة مسموح بها." }],
  [c2Guard(17), "guard", C3_OPTION(1), 2, -15, 4, { comments: "", revokeReason: "Attendance was corrected." }],
  [c2Supervisor(4), "supervisor", OPTION(2), 3, -18, 4, { comments: "", revokeReason: "Duplicate of another penalty." }],
  [c1Guard(1), "guard", OPTION(3), 2.5, -21, 4, { comments: "", revokeReason: "Video showed a work call." }],
];

const penalties = PENALTY_ROWS.map(([guardId, kind, penaltyOptionId, amount, offset, status, extra], index) => {
  const day = companyDay(offset);
  const createdAt = at(day, `1${index % 10}:0${index % 6}`);
  const bySite = Boolean(extra.bySite);
  return {
    _id: oid("67d3", index + 1),
    companyId: BAYAN,
    guardId,
    assigneeUserType: kind === "supervisor" ? 8 : 5,
    siteManagementId: SITE_OF[guardId] ?? (bySite ? SHARQ : null),
    penaltyOptionId,
    sitePenaltyAmount: amount,
    companyPenaltyAmount: status === 1 || (status === 3 && bySite) ? null : amount,
    status,
    date: midnight(day),
    comments: extra.comments,
    rejectReason: extra.rejectReason ?? "",
    revokeReason: extra.revokeReason ?? "",
    createdById: bySite ? (SITE_OF[guardId] ?? SHARQ) : OWNER,
    actionById: status === 1 ? null : OWNER,
    actionAt: status === 1 ? null : new Date(Date.parse(createdAt) + 5 * HOUR).toISOString(),
    source: 1,
    attachments: index % 5 === 0 ? [{ path: `penalties/evidence_${index + 1}.jpg` }] : [],
    isDayFinalAttendanceAction: Boolean(extra.dayFinal),
    previous: extra.previous ?? null,
    isDeleted: 0,
    createdAt,
  };
});

/** Penalties for unfinished tasks, decided in earlier month runs. */
const TASK_TITLES = ["Patrol the north fence", "Check the CCTV room log", "Fire extinguisher round", "Visitor badge count", "Night key handover", "Car park barrier test", "تقرير جولة الحراسة الليلية"];
const taskPenalties = Array.from({ length: 26 }, (_, index) => {
  const guardId = index % 6 === 5 ? c2Supervisor((index % 4) + 1) : GUARDS[(index * 7) % GUARDS.length];
  const decision = index % 5 === 3 ? 2 : index % 7 === 4 ? 3 : 1;
  const day = companyDay(-(index * 2 + 3));
  const decidedAt = at(companyDay(-(index * 2 + 1)), "11:30");
  return {
    _id: oid("67d4", index + 1),
    companyId: BAYAN,
    guardId,
    assigneeUserType: index % 6 === 5 ? 8 : 5,
    taskId: oid("67d4a", (index % TASK_TITLES.length) + 1),
    taskTitle: TASK_TITLES[index % TASK_TITLES.length],
    startDate: at(day, "08:00"),
    endDate: at(day, "18:00"),
    status: 3,
    incompletePenaltyDecision: decision,
    incompletePenaltyAmount: decision === 2 ? null : 1 + (index % 4) * 0.75,
    incompletePenaltyComments: decision === 2 ? "Task was moved to another shift." : index === 0 ? "لم تُنجز المهمة رغم التذكير مرتين." : "Task not done by the end of the shift.",
    incompletePenaltyDecidedAt: decidedAt,
    decidedById: OWNER,
    revokeReason: decision === 3 ? "The task list was wrong that day." : "",
    createdAt: at(day, "07:00"),
  };
});

/* Messages -------------------------------------------------------------------------------------- */

const messages = {
  en: {
    "pay.leave_list": "Leave list.",
    "pay.leave_found": "Leave details.",
    "pay.leave_not_found": "Leave not found.",
    "pay.leave_applied": "Leave applied successfully.",
    "pay.leave_updated": "Leave updated successfully.",
    "pay.leave_approved": "Approve successful",
    "pay.leave_rejected": "Reject successful",
    "pay.leave_already_approved": "Leave is already approved.",
    "pay.leave_already_rejected": "Leave is already rejected.",
    "pay.leave_not_actionable": "This leave cannot be approved or refused now.",
    "pay.employee_inactive": "Employee inactive or deleted",
    "pay.leave_cancelled": "Leave cancelled successfully.",
    "pay.leave_cannot_cancel": "This leave cannot be cancelled.",
    "pay.leave_cannot_edit": "This leave cannot be edited.",
    "pay.leave_overlap": "Leave already exists for one of these dates.",
    "pay.leave_window": "Leave can be applied from one month back to three months ahead.",
    "pay.leave_type_not_found": "Leave type not found for this person.",
    "pay.leave_balance_low": "Not enough leave balance for this leave type.",
    "pay.reason_required": "Rejection reason is required.",
    "pay.person_not_found": "Employee not found.",
    "pay.balances_found": "Leave balances.",
    "pay.policy_list": "Leave policies.",
    "pay.policy_found": "Leave policy details.",
    "pay.policy_not_found": "Leave policy not found.",
    "pay.policy_created": "Leave policy created successfully.",
    "pay.policy_name_taken": "A leave policy with this name already exists.",
    "pay.setting_list": "Payroll settings.",
    "pay.setting_found": "Payroll setting.",
    "pay.setting_not_found": "Payroll setting not found.",
    "pay.setting_updated": "Payroll setting updated successfully.",
    "pay.month_paid": "This month is already paid. Choose a later month.",
    "pay.history_found": "Salary history.",
    "pay.status_found": "Monthly status.",
    "pay.summary_found": "Payroll summary.",
    "pay.calculated": "Salary calculated successfully.",
    "pay.released": "Salary released successfully.",
    "pay.month_not_ended": "Salary cannot be released for the current or a future month.",
    "pay.already_released": "Already exists for month",
    "pay.leave_pending": "Leave pending approval for this month",
    "pay.net_wage_missing": "NET_WAGE_NOT_SET",
    "pay.tasks_found": "Incomplete tasks.",
    "pay.tasks_decided": "Decisions saved successfully.",
    "pay.emails_sent": "Payslip emails sent successfully.",
    "pay.bonus_saved": "Overtime and bonus updated successfully.",
    "pay.salary_released_locked": "Salary is already released for this month.",
    "pay.slip_found": "Monthly summary.",
    "pay.slip_not_released": "Salary is not released for this month.",
    "penalty.list": "Penalty list.",
    "penalty.found": "Penalty details.",
    "penalty.not_found": "Penalty not found.",
    "penalty.created": "Penalty created successfully.",
    "penalty.reviewed": "Penalty reviewed successfully.",
    "penalty.revoked": "Penalty revoked successfully.",
    "penalty.not_pending": "Only pending penalties can be reviewed.",
    "penalty.not_approved": "Only approved penalties can be revoked.",
    "penalty.salary_required": "This employee has no salary set for this month.",
    "penalty.amount_exceeds_monthly_salary": "Penalty amount cannot be more than the monthly salary.",
    "penalty.salary_released": "Salary is already released for this month.",
    "penalty.date_range": "Penalty date must be between the 1st of last month and today.",
    "penalty.comments_required": "Comments of at least 5 characters are required for Others.",
    "penalty.option_not_found": "Penalty option not found.",
    "penalty.limit_found": "Salary limit.",
    "penalty.options_list": "Penalty options.",
    "penalty.revoke_reason": "Revoke reason must contain letters.",
    "penalty.attendance_action": "Choose what the day becomes.",
    "task.penalties_list": "Incomplete task penalties.",
    "task.penalty_revoked": "Task penalty revoked successfully.",
    "task.penalty_not_applied": "Only applied penalties can be revoked.",
  },
  ar: {
    "pay.leave_list": "قائمة الإجازات.",
    "pay.leave_found": "تفاصيل الإجازة.",
    "pay.leave_not_found": "الإجازة غير موجودة.",
    "pay.leave_applied": "تم تقديم الإجازة بنجاح.",
    "pay.leave_updated": "تم تحديث الإجازة بنجاح.",
    "pay.leave_approved": "تمت الموافقة بنجاح",
    "pay.leave_rejected": "تم الرفض بنجاح",
    "pay.leave_already_approved": "الإجازة موافق عليها مسبقًا.",
    "pay.leave_already_rejected": "الإجازة مرفوضة مسبقًا.",
    "pay.leave_not_actionable": "لا يمكن الموافقة على هذه الإجازة أو رفضها الآن.",
    "pay.employee_inactive": "الموظف موقوف أو محذوف",
    "pay.leave_cancelled": "تم إلغاء الإجازة بنجاح.",
    "pay.leave_cannot_cancel": "لا يمكن إلغاء هذه الإجازة.",
    "pay.leave_cannot_edit": "لا يمكن تعديل هذه الإجازة.",
    "pay.leave_overlap": "توجد إجازة في أحد هذه الأيام.",
    "pay.leave_window": "يمكن تقديم الإجازة من قبل شهر حتى ثلاثة أشهر قادمة.",
    "pay.leave_type_not_found": "نوع الإجازة غير موجود لهذا الشخص.",
    "pay.leave_balance_low": "رصيد هذا النوع من الإجازات لا يكفي.",
    "pay.reason_required": "سبب الرفض مطلوب.",
    "pay.person_not_found": "الموظف غير موجود.",
    "pay.balances_found": "أرصدة الإجازات.",
    "pay.policy_list": "سياسات الإجازات.",
    "pay.policy_found": "تفاصيل سياسة الإجازات.",
    "pay.policy_not_found": "سياسة الإجازات غير موجودة.",
    "pay.policy_created": "تم إنشاء سياسة الإجازات بنجاح.",
    "pay.policy_name_taken": "توجد سياسة إجازات بهذا الاسم.",
    "pay.setting_list": "إعدادات الرواتب.",
    "pay.setting_found": "إعداد الراتب.",
    "pay.setting_not_found": "إعداد الراتب غير موجود.",
    "pay.setting_updated": "تم تحديث إعداد الراتب بنجاح.",
    "pay.month_paid": "هذا الشهر مصروف. اختر شهرًا لاحقًا.",
    "pay.history_found": "سجل الراتب.",
    "pay.status_found": "حالة الأشهر.",
    "pay.summary_found": "ملخص الرواتب.",
    "pay.calculated": "تم حساب الرواتب بنجاح.",
    "pay.released": "تم صرف الرواتب بنجاح.",
    "pay.month_not_ended": "لا يمكن صرف رواتب الشهر الحالي أو شهر قادم.",
    "pay.already_released": "صُرف راتب هذا الشهر مسبقًا",
    "pay.leave_pending": "توجد إجازة بانتظار الموافقة في هذا الشهر",
    "pay.net_wage_missing": "NET_WAGE_NOT_SET",
    "pay.tasks_found": "المهام غير المنجزة.",
    "pay.tasks_decided": "تم حفظ القرارات بنجاح.",
    "pay.emails_sent": "تم إرسال قسائم الرواتب بالبريد بنجاح.",
    "pay.bonus_saved": "تم تحديث العمل الإضافي والمكافأة بنجاح.",
    "pay.salary_released_locked": "صُرف راتب هذا الشهر مسبقًا.",
    "pay.slip_found": "الملخص الشهري.",
    "pay.slip_not_released": "لم يُصرف راتب هذا الشهر.",
    "penalty.list": "قائمة الجزاءات.",
    "penalty.found": "تفاصيل الجزاء.",
    "penalty.not_found": "الجزاء غير موجود.",
    "penalty.created": "تم إنشاء الجزاء بنجاح.",
    "penalty.reviewed": "تمت مراجعة الجزاء بنجاح.",
    "penalty.revoked": "تم سحب الجزاء بنجاح.",
    "penalty.not_pending": "تمكن مراجعة الجزاءات المنتظرة فقط.",
    "penalty.not_approved": "يمكن سحب الجزاءات الموافق عليها فقط.",
    "penalty.salary_required": "ليس لهذا الموظف راتب لهذا الشهر.",
    "penalty.amount_exceeds_monthly_salary": "لا يمكن أن يزيد مبلغ الجزاء على الراتب الشهري.",
    "penalty.salary_released": "صُرف راتب هذا الشهر مسبقًا.",
    "penalty.date_range": "يجب أن يكون تاريخ الجزاء بين أول الشهر الماضي واليوم.",
    "penalty.comments_required": "الملاحظات مطلوبة للنوع «أخرى» (5 أحرف على الأقل).",
    "penalty.option_not_found": "نوع الجزاء غير موجود.",
    "penalty.limit_found": "حد الراتب.",
    "penalty.options_list": "أنواع الجزاءات.",
    "penalty.revoke_reason": "يجب أن يحتوي سبب السحب على أحرف.",
    "penalty.attendance_action": "اختر ما يصبح عليه اليوم.",
    "task.penalties_list": "جزاءات المهام غير المنجزة.",
    "task.penalty_revoked": "تم سحب جزاء المهمة بنجاح.",
    "task.penalty_not_applied": "يمكن سحب الجزاءات المطبّقة فقط.",
  },
};

const data = {
  companyPeople: { leavePolicies },
  companyPay: { leaves, payrollSettings, salaries, openTasks, penalties, penaltyOptions, taskPenalties, stale: {} },
  messages,
};

export default data;
