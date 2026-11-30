import cron from "node-cron";
import moment from "moment-timezone";
import mongoose from "mongoose";
import { Guard } from "../models/guardModel";
import { SiteSupervisor } from "../models/siteSupervisorModel";
import { HolidaySetting } from "../models/holidaySettingModel";
import { Scheduling } from "../models/schedulingModel";
import { DailyAttendanceType, DailyAttendanceStatus, UserType, LeaveDurationType, LeaveType } from "../utils/enum";
import {
  buildDailyAttendanceLeaveFields,
  findApprovedLeaveForGuardDate,
  getLeaveDayEntryForDate,
  syncApprovedLeaveOnDailyAttendance,
} from "../utils/helper/dailyAttendanceHelper";
import { DailyAttendance } from "../models/dailyAttendanceModel";
import { User } from "../models/userModel";
import { Company } from "../models/companyModel";
import { Salary } from "../models/salaryModel";
import {
  isGuardProfileWeekoffOnDate,
  isSiteSupervisorProfileWeekoffOnDate,
} from "../utils/helper/weekoffPlanHelper";
import { isLocalAttendanceDayOnOrAfterJoinUtcDay } from "../utils/helper/attendanceDateHelper";
import { markElapsedScheduledNoShowsAbsent } from "../utils/helper/scheduledNoShowHelper";

const calculateBackfillDaysAfterSalaryMonth = async (
  guardId: string,
  companyTz: string,
  toDate?: Date
): Promise<number> => {
  const endDate = toDate
    ? moment.tz(moment(toDate).valueOf(), companyTz).startOf("day")
    : moment.tz(companyTz).startOf("day");

  const salary = await Salary.findOne({ assigneeId: guardId, isSalaryGiven: true }).sort({
    createdAt: -1,
  });
  if (!salary) return 30;

  const { month, year } = salary;
  const paddedMonth = String(month).padStart(2, "0");
  const nextMonthDate = moment(`${year}-${paddedMonth}-01`).add(1, "month").startOf("month");
  const days = endDate.diff(nextMonthDate, "days");
  return days > 0 ? days : 0;
};

const resolveZone = (tz?: string | null) =>
  tz && String(tz).trim() && moment.tz.zone(String(tz).trim()) ? String(tz).trim() : "UTC";

const loadActiveCompanyUsersWithTimezoneMap = async () => {
  const companies = await User.find({
    isActive: 1,
    isDeleted: 0,
    userType: UserType.COMPANY,
  }).select("_id");

  const companyIds = companies.map((c) => c._id);
  const profiles = await Company.find({
    company: { $in: companyIds },
    isDeleted: 0,
  })
    .select("company attendanceTimezone")
    .lean();

  const tzByCompanyUserId = new Map<string, string | null | undefined>();
  for (const p of profiles) {
    tzByCompanyUserId.set(String(p.company), p.attendanceTimezone);
  }

  return { companies, tzByCompanyUserId };
};

/**
 * Ensures daily attendance rows exist for all Guards and Site Supervisors in a company
 * for every local calendar day from join/backfill window through `targetLocalDayStart` (inclusive).
 * `targetLocalDayStart` must be the UTC instant of start-of-day in `zone`.
 */
export const generateAttendanceForCompanyUpToLocalDate = async (
  company: { _id: mongoose.Types.ObjectId },
  zone: string,
  targetLocalDayStart: Date
) => {
        const employees = await User.find({
          companyId: company._id,
          isActive: 1,
          isDeleted: 0,
          userType: { $in: [UserType.GUARD, UserType.SITE_SUPERVISOR] },
        });

  const targetLocal = moment.tz(moment(targetLocalDayStart).valueOf(), zone).startOf("day");

  const batchSize = 100;
  for (let i = 0; i < employees.length; i += batchSize) {
    const employeeBatch = employees.slice(i, i + batchSize);
    const attendanceRecords: any[] = [];

    for (const employee of employeeBatch) {
      const isSiteSupervisor = employee.userType === UserType.SITE_SUPERVISOR;
      const profileDetails = isSiteSupervisor
        ? await SiteSupervisor.findOne({ user: employee._id })
        : await Guard.findOne({ user: employee._id });
      if (!profileDetails || !profileDetails.joinDate) continue;

      const joinStoredInstant = new Date(profileDetails.joinDate);
      if (isNaN(joinStoredInstant.getTime())) continue;

      const joinLocal = moment.tz(moment(joinStoredInstant).valueOf(), zone).startOf("day");
      if (joinLocal.isAfter(targetLocal, "day")) continue;

      const daysToBackfill = await calculateBackfillDaysAfterSalaryMonth(
        employee._id.toString(),
        zone,
        targetLocal.toDate()
      );

      const earliestBackfill = targetLocal.clone().subtract(daysToBackfill, "days").startOf("day");
      const rangeStart = moment.max(joinLocal, earliestBackfill);

            const existingAttendances = await DailyAttendance.find({
              assigneeId: employee._id,
              date: { $gte: rangeStart.toDate(), $lte: targetLocal.toDate() },
              isDeleted: 0,
            }).select("date");

            const existingDateSet = new Set(
              existingAttendances.map((a) => moment.tz(moment(a.date).valueOf(), zone).format("YYYY-MM-DD"))
            );

            const missingDates: Date[] = [];
            const cursor = rangeStart.clone();
            while (cursor.isSameOrBefore(targetLocal, "day")) {
              const dateStr = cursor.format("YYYY-MM-DD");
              const localDayStart = moment.tz(dateStr, "YYYY-MM-DD", zone).startOf("day").toDate();
              if (
                !existingDateSet.has(dateStr) &&
                isLocalAttendanceDayOnOrAfterJoinUtcDay(joinStoredInstant, localDayStart)
              ) {
                missingDates.push(localDayStart);
              } else if (existingDateSet.has(dateStr)) {
                console.log(`  ✓ Exists: ${dateStr}`);
              }
              cursor.add(1, "day");
            }

            for (const date of missingDates) {
              const endOfDay = moment.tz(moment(date).valueOf(), zone).endOf("day").toDate();

              const existingAttendance = await DailyAttendance.findOne({
                assigneeId: employee._id,
                date,
                isDeleted: 0,
              });

              if (existingAttendance) continue;

              const holiday = await HolidaySetting.findOne({
                user: company._id,
                date: { $gte: date, $lte: endOfDay },
                isDeleted: 0,
              });

              const leave = await findApprovedLeaveForGuardDate(employee._id, date, endOfDay);

              const leaveDayEntry = leave ? getLeaveDayEntryForDate(leave, date, zone) : null;
              const leaveFields = leave
                ? buildDailyAttendanceLeaveFields(leave, leaveDayEntry)
                : {
                    hasLeaveApplied: false as const,
                    leaveDurationType: null as LeaveDurationType | null,
                    leaveType: null as LeaveType | null,
                    leaveId: null,
                    notes: undefined as string | undefined,
                  };
              // Check for schedules (assigneeId matches Guard or Site Supervisor user)
              const schedule = await Scheduling.findOne({
                assigneeId: employee._id,
                fromDate: { $lte: date },
                toDate: { $gte: date },
                isCancel: 1,
                isDeleted: 0,
              });

              const onWeekoff = isSiteSupervisor
                ? await isSiteSupervisorProfileWeekoffOnDate(profileDetails._id, date, zone)
                : await isGuardProfileWeekoffOnDate(profileDetails._id, date, zone);
              const isCompanyAvailable = !onWeekoff;

              // Determine attendance status
              const status = determineAttendanceStatus(
                leave,
                holiday,
                isCompanyAvailable,
                schedule
              );

              // Create attendance record
              attendanceRecords.push({
                assigneeId: employee._id,
                companyId: company._id,
                date,
                status: +status,
                autoAttendanceStatus: +status,
                type: +DailyAttendanceType.AUTO,
                leaveId: leave?._id ?? null,
                hasLeaveApplied: leaveFields.hasLeaveApplied,
                leaveDurationType: leaveFields.leaveDurationType,
                leaveType: leaveFields.leaveType,
                notes: leave ? leaveFields.notes : undefined,
                holidayId: holiday?._id,
                scheduleId: schedule?._id,
              });
            }
          }

          // Bulk insert attendance records if any exist
          if (attendanceRecords.length > 0) {
            for (const record of attendanceRecords) {
              const attendance = new DailyAttendance(record);
              await attendance.save();
            }
          }
        }
};

/** Runs "today" in each company's `Company.attendanceTimezone` (default UTC). Safe to call hourly (idempotent). */
export const generateDailyAttendanceRecords = async () => {
  try {
    const { companies, tzByCompanyUserId } = await loadActiveCompanyUsersWithTimezoneMap();

    for (const company of companies) {
      const zone = resolveZone(tzByCompanyUserId.get(String(company._id)));
      const targetLocalDayStart = moment.tz(zone).startOf("day").toDate();
      await generateAttendanceForCompanyUpToLocalDate(company, zone, targetLocalDayStart);

      const monthStart = moment.tz(zone).startOf("month").toDate();
      await syncApprovedLeaveOnDailyAttendance(
        company._id,
        zone,
        monthStart,
        targetLocalDayStart
      );
    }

    console.log("✅ Attendance generation pass completed (per-company local day)");
  } catch (error) {
    console.log("❌ Error generating daily attendance records:", error);
  }
};

export const runDynamicBackfillIfMissed = async () => {
  try {
    const { companies, tzByCompanyUserId } = await loadActiveCompanyUsersWithTimezoneMap();

    for (const company of companies) {
      const zone = resolveZone(tzByCompanyUserId.get(String(company._id)));
      const todayLocalStart = moment.tz(zone).startOf("day");

      const latestAttendance = await DailyAttendance.findOne({
        companyId: company._id,
        isDeleted: 0,
      })
        .sort({ date: -1 })
        .limit(1);

      let fromLocal = latestAttendance?.date
        ? moment.tz(moment(latestAttendance.date).valueOf(), zone).startOf("day").add(1, "day")
        : todayLocalStart.clone();

      if (fromLocal.isAfter(todayLocalStart, "day")) {
        continue;
      }

      const daysMissed = todayLocalStart.diff(fromLocal, "days") + 1;
      if (daysMissed > 0) {
        console.log(
          `⚠️ Company ${company._id} (${zone}): backfill ${daysMissed} local day(s) from ${fromLocal.format(
            "YYYY-MM-DD"
          )} to ${todayLocalStart.format("YYYY-MM-DD")}`
        );
        await generateAttendanceForCompanyUpToLocalDate(company, zone, todayLocalStart.toDate());
      }
    }
  } catch (error) {
    console.log("❌ Error during dynamic backfill:", error);
  }
};

export const determineAttendanceStatus = (
  leave: any,
  holiday: any,
  isCompanyAvailable: boolean,
  schedule: any
): DailyAttendanceStatus => {
  // 1. Check if it's a holiday
  if (holiday) return DailyAttendanceStatus.HOLIDAY;

  // 2. Check if company is available on this day
  if (!isCompanyAvailable) return DailyAttendanceStatus.CMP_NOT_AVAILABLE;

  // 3. Check if guard is on leave
  if (leave) return DailyAttendanceStatus.LEAVE;

  // 4. Check if guard has a schedule
  if (schedule) return DailyAttendanceStatus.SCHEDULED;

  // 5. If none of the above conditions match, guard is absent
  return DailyAttendanceStatus.ABSENT;
};

/** Every 30 minutes UTC at exact half-hour marks for predictable scheduling. */
export const initializeDailyAttendanceCron = async () => {
  cron.schedule(
    "0,30 * * * *",
    async () => {
      try {
        console.log("🚀 Cron started");

        // 1️⃣ Run attendance generation
        await generateDailyAttendanceRecords();

        // 2️⃣ Then run backfill after completion
        await runDynamicBackfillIfMissed();

        // 3️⃣ Scheduled days with no check-in become ABSENT only after the shift end (overnight shifts end the next day)
        await markElapsedScheduledNoShowsForActiveCompanies();

        console.log("✅ Cron completed");
      } catch (error) {
        console.error("❌ Error in cron execution:", error);
      }
    },
    {
      scheduled: true,
      timezone: "UTC",
    }
  );

  console.log("✅ Daily attendance cron job initialized to run every 30 minutes (UTC)");

  void markElapsedScheduledNoShowsForActiveCompanies().catch((error) => {
    console.error("❌ Error marking scheduled no-shows absent:", error);
  });
};

const markElapsedScheduledNoShowsForActiveCompanies = async () => {
  const { companies, tzByCompanyUserId } = await loadActiveCompanyUsersWithTimezoneMap();
  for (const company of companies) {
    const zone = resolveZone(tzByCompanyUserId.get(String(company._id)));
    const updated = await markElapsedScheduledNoShowsAbsent({
      companyId: company._id,
      zone,
    });
    if (updated > 0) {
      console.log(`Marked ${updated} scheduled no-show(s) absent for company ${company._id}`);
    }
  }
};

// const generateDailyAttendanceRecords = async () => {
//   try {
//     // Get current date in UTC
//     const today = moment().startOf("day").utc().toDate();
//     const endOfDay = moment(today).endOf("day").utc().toDate();
//     console.log("Generating attendance for UTC date:", today, endOfDay);

//     // Get all active companies
//     const companies = await User.find({
//       isActive: 1,
//       isDeleted: 0,
//       userType: UserType.COMPANY,
//     });

//     for (const company of companies) {
//       // Get all active guards for the company
//       const guards = await User.find({
//         companyId: company._id,
//         isActive: 1,
//         isDeleted: 0,
//         userType: UserType.GUARD,
//       });

//       // Get holidays for the company
//       const holiday = await HolidaySetting.findOne({
//         user: company._id,
//         date: today,
//       });

//       // Get availability settings for the company
//       const availabilitySetting = await AvailabilitySetting.findOne({
//         user: company._id,
//       });

//       // Check if company is available today
//       // const isCompanyAvailable =
//       //   availabilitySetting?.days.includes(today.getUTCDay()) || false;
//       const todayDayNumber = moment(today).day(); // 0-6 format
//       const isCompanyAvailable = availabilitySetting?.days.includes(todayDayNumber) || false;

//       // Process guards in batches of 100
//       const batchSize = 100;
//       for (let i = 0; i < guards.length; i += batchSize) {
//         const guardBatch = guards.slice(i, i + batchSize);
//         const attendanceRecords = [];

//         for (const guard of guardBatch) {
//           // Get guard details to check join date
//           const guardDetails = await Guard.findOne({ user: guard._id });

//           // Skip if guard details not found or join date is after today
//           if (!guardDetails || guardDetails.joinDate > today) {
//             continue;
//           }

//           // Check if attendance record already exists for this guard and date
//           const existingAttendance = await DailyAttendance.findOne({
//             assigneeId: guard._id,
//             date: today,
//             isDeleted: 0,
//           });

//           if (existingAttendance) {
//             console.log(
//               `Attendance record already exists for guard ${guard._id} on ${today}`
//             );
//             continue;
//           }

//           // Check for leaves
//           const leave = await Leave.findOne({
//             userId: guard._id,
//             leaveDate: {
//               $elemMatch: {
//                 date: {
//                   $gte: today,
//                   $lte: endOfDay,
//                 },
//               },
//             },
//             status: { $eq: LeaveStatus.APPROVED },
//             isDeleted: 0,
//           });

//           // Check for schedules
//           const schedule = await Scheduling.findOne({
//             assigneeId: guard._id,
//             fromDate: { $lte: today },
//             toDate: { $gte: today },
//             isCancel: 1,
//             isDeleted: 0,
//           });

//           // Determine attendance status
//           const status = determineAttendanceStatus(
//             leave,
//             holiday,
//             isCompanyAvailable,
//             schedule
//           );

//           // Create attendance record
//           attendanceRecords.push({
//             guardId: guard._id,
//             companyId: company._id,
//             date: today,
//             status: +status,
//             autoAttendanceStatus: +status,
//             type: +DailyAttendanceType.AUTO,
//             leaveId: leave?._id,
//             holidayId: holiday?._id,
//             scheduleId: schedule?._id,
//           });
//         }

//         // Bulk insert attendance records if any exist
//         if (attendanceRecords.length > 0) {
//           // await DailyAttendance.insertMany(attendanceRecords);
//           for (const record of attendanceRecords) {
//             const attendance = new DailyAttendance(record);
//             await attendance.save();
//           }
//         }
//       }
//     }

//     console.log("Daily attendance records generated successfully for UTC date:", today);
//   } catch (error) {
//     console.log("Error generating daily attendance records:", error);
//   }
// };
