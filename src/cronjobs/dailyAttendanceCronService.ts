import cron from "node-cron";
import { Guard } from "../models/guardModel";
import { HolidaySetting } from "../models/holidaySettingModel";
import { AvailabilitySetting } from "../models/availabilitySettingModel";
import { Leave } from "../models/leaveModel";
import { Scheduling } from "../models/schedulingModel";
import { DailyAttendanceType, DailyAttendanceStatus, UserType, LeaveStatus } from "../utils/enum";
import { DailyAttendance } from "../models/dailyAttendanceModel";
import { User } from "../models/userModel";
import moment from "moment";
import { Salary } from "../models/salaryModel";
import { isGuardProfileWeekoffOnDate } from "../utils/helper/weekoffPlanHelper";

const calculateBackfillDaysAfterSalaryMonth = async (
  guardId: string,
  toDate?: Date
): Promise<number> => {
  const endDate = moment(toDate || new Date()).startOf("day");

  const salary = await Salary.findOne({ guard: guardId, isSalaryGiven: true }).sort({
    createdAt: -1,
  });
  if (!salary) return 30;

  const { month, year } = salary;
  const paddedMonth = String(month).padStart(2, "0");
  const nextMonthDate = moment(`${year}-${paddedMonth}-01`).add(1, "month").startOf("month");
  const days = endDate.diff(nextMonthDate, "days");
  return days > 0 ? days : 0;
};

export const generateDailyAttendanceRecords = async (fromDate?: Date, toDate?: Date) => {
  try {
    const start = moment(fromDate || moment().startOf("day"))
      .startOf("day")
      .utc();
    const end = moment(toDate || start)
      .endOf("day")
      .utc();
    console.log("end", end);
    const dateList: moment.Moment[] = [];
    const current = start.clone();

    while (current.isSameOrBefore(end, "day")) {
      dateList.push(current.clone());
      current.add(1, "day");
    }

    // Get all active companies
    const companies = await User.find({
      isActive: 1,
      isDeleted: 0,
      userType: UserType.COMPANY,
    });

    for (const date of dateList) {
      const today = moment(date).toDate();
      const endOfDay = moment(today).endOf("day").toDate();
      console.log("Generating attendance for UTC date:", today, endOfDay);

      for (const company of companies) {
        // Get all active guards for the company
        const guards = await User.find({
          companyId: company._id,
          isActive: 1,
          isDeleted: 0,
          userType: UserType.GUARD,
        });

        // Get holidays for the company
        const holiday = await HolidaySetting.findOne({
          user: company._id,
          date: today,
        });

        // Get availability settings for the company
        // const availabilitySetting = await AvailabilitySetting.findOne({
        //   user: company._id,
        // });

        // const todayDayNumber = moment(today).day(); // 0-6
        // const isCompanyAvailable = availabilitySetting?.days.includes(todayDayNumber) || false;

        // Process guards in batches of 100
        const batchSize = 100;
        for (let i = 0; i < guards.length; i += batchSize) {
          const guardBatch = guards.slice(i, i + batchSize);
          const attendanceRecords = [];

          for (const guard of guardBatch) {
            // Get guard details to check join date
            const guardDetails = await Guard.findOne({ user: guard._id });

            // Skip if guard details not found or join date is after today
            if (!guardDetails || guardDetails.joinDate > today) continue;

            // Limit the check to recent N days only
            const daysToBackfill = await calculateBackfillDaysAfterSalaryMonth(
              guard._id.toString()
            );
            const joinDate = moment(guardDetails.joinDate).startOf("day").utc();
            const startDate = moment.max(
              joinDate,
              moment().startOf("day").utc().clone().subtract(daysToBackfill, "days")
            );

            // Get all existing attendance dates for this guard
            const existingAttendances = await DailyAttendance.find({
              guardId: guard._id,
              date: { $gte: startDate.toDate(), $lte: today },
              isDeleted: 0,
            }).select("date");

            const existingDateSet = new Set(
              existingAttendances.map((a) => moment.utc(a.date).format("YYYY-MM-DD"))
            );

            // Create list of expected dates
            const missingDates: Date[] = [];
            const current = startDate.clone();

            while (current.isSameOrBefore(today)) {
              const dateAt1830UTC = current
                .clone()
                .utc()
                .set({ hour: 18, minute: 30, second: 0, millisecond: 0 });
              const dateStr = dateAt1830UTC.format("YYYY-MM-DD");

              if (!existingDateSet.has(dateStr)) {
                missingDates.push(dateAt1830UTC.toDate());
              }
              current.add(1, "day");
            }

            for (const date of missingDates) {
              const endOfDay = moment(date).endOf("day").toDate();

              const existingAttendance = await DailyAttendance.findOne({
                guardId: guard._id,
                date: date,
                isDeleted: 0,
              });

              if (existingAttendance) {
                console.log(`Attendance record already exists for guard ${guard._id} on `, today);
                continue;
              }

              // Check for leaves
              const leave = await Leave.findOne({
                userId: guard._id,
                leaveDate: {
                  $elemMatch: {
                    date: {
                      $gte: date,
                      $lte: endOfDay,
                    },
                  },
                },
                status: { $eq: LeaveStatus.APPROVED },
                isDeleted: 0,
              });
              // Check for schedules
              const schedule = await Scheduling.findOne({
                guardId: guard._id,
                fromDate: { $lte: date },
                toDate: { $gte: date },
                isCancel: 1,
                isDeleted: 0,
              });

              const onWeekoff = await isGuardProfileWeekoffOnDate(guardDetails._id, date);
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
                guardId: guard._id,
                companyId: company._id,
                date,
                status: +status,
                autoAttendanceStatus: +status,
                type: +DailyAttendanceType.AUTO,
                leaveId: leave?._id,
                holidayId: holiday?._id,
                scheduleId: schedule?._id,
              });
            }
          }

          // Bulk insert attendance records if any exist
          if (attendanceRecords.length > 0) {
            console.log(
              `Attendance record create for company ${company._id} on`,
              today,
              attendanceRecords
            );
            for (const record of attendanceRecords) {
              const attendance = new DailyAttendance(record);
              await attendance.save();
            }
          }
        }
      }
    }

    console.log(`✅ Attendance generated from`, start.toDate(), "to", end.toDate());
  } catch (error) {
    console.log("❌ Error generating daily attendance records:", error);
  }
};

export const runDynamicBackfillIfMissed = async () => {
  try {
    const today = moment().startOf("day").utc();

    // Find latest attendance
    const latestAttendance = await DailyAttendance.findOne({}).sort({ date: -1 }).limit(1);

    const fromDate = latestAttendance?.date
      ? moment(latestAttendance?.date).add(1, "day").startOf("day")
      : today;

    let daysMissed = 0;
    if (fromDate.isSameOrBefore(today)) daysMissed = today.diff(fromDate, "days") + 1;

    if (daysMissed > 0) {
      console.log(
        `⚠️ Missed ${daysMissed} days. Backfilling from ${fromDate.format(
          "YYYY-MM-DD"
        )} to ${today.format("YYYY-MM-DD")}`
      );
      // Only pass the dates as Date objects (UTC start of day and end of day)
      await generateDailyAttendanceRecords(fromDate.toDate(), today.toDate());
    } else {
      console.log("✅ No missed dates found.");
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

// Initialize cron job to run at UTC midnight
export const initializeDailyAttendanceCron = async () => {
  cron.schedule(
    "0 0 * * *", // Uncomment for real midnight UTC
    // "*/10 * * * * *", // Every 10 seconds (for testing)
    async () => {
      try {
        console.log("🚀 Cron started");

        // 1️⃣ Run attendance generation
        await generateDailyAttendanceRecords();

        // 2️⃣ Then run backfill after completion
        await runDynamicBackfillIfMissed();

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

  console.log("✅ Daily attendance cron job initialized to run at UTC midnight");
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
//             guardId: guard._id,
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
//             guardId: guard._id,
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
