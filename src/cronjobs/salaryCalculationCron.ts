import cron from "node-cron";
import { User } from "../models/userModel";
import { SalaryStatus, UserType } from "../utils/enum";
import moment from "moment-timezone";
import { PayrollSetting } from "../models/payrollSettingModel";
import { Salary } from "../models/salaryModel";
import { createSalaryRecord, getMonthlyAttendanceSummaryData } from "../utils/helper/payrollHelper";
import { Company } from "../models/companyModel";
import {
    findPayrollSubjectProfile,
    PAYROLL_SUBJECT_USER_TYPES,
} from "../utils/helper/payrollEmployeeHelper";
import {
    companyLocalMonthBounds,
    inclusiveCompanyLocalDays,
} from "../utils/helper/attendanceDateHelper";
import { getCompanyAttendanceTimezone } from "../utils/helper/userHelper";

const generateMonthlySalariesCron = async () => {
    try {
        const companies = await User.find({ userType: UserType.COMPANY });

        for (const company of companies) {
            const companyId = company._id;
            const timezone = await getCompanyAttendanceTimezone(companyId);
            const today = moment.tz(timezone);
            const month = today.month() + 1;
            const year = today.year();
            const monthBounds = companyLocalMonthBounds(year, month, timezone);
            const selectedMonthStart = monthBounds.start;
            const selectedMonthEnd = monthBounds.end;

            const guards = await User.find({
                companyId,
                userType: { $in: PAYROLL_SUBJECT_USER_TYPES },
                $or: [{ deletedAt: null }, { deletedAt: { $gt: selectedMonthStart } }],
            });

            for (const guard of guards) {
                try {
                    const guardModelDetails = await findPayrollSubjectProfile(
                        guard._id,
                        guard.userType
                    );
                    if (!guardModelDetails?.joinDate) continue;

                    const joinDate = new Date(guardModelDetails.joinDate);
                    const deletedAt = guard.deletedAt ? new Date(guard.deletedAt) : null;

                    if (joinDate > selectedMonthEnd) continue;
                    if (deletedAt && deletedAt < joinDate) continue;

                    const effectiveStartDate = joinDate > selectedMonthStart ? joinDate : selectedMonthStart;
                    const effectiveEndDate =
                        deletedAt && deletedAt < selectedMonthEnd ? deletedAt : selectedMonthEnd;

                    const workedDays = inclusiveCompanyLocalDays(
                        effectiveStartDate,
                        effectiveEndDate,
                        timezone
                    );

                    const payrollSetting = await PayrollSetting.findOne({
                        assigneeId: guard._id,
                        company: companyId,
                    });
                    if (!payrollSetting || !Number(payrollSetting.netWage)) continue;

                    const attendanceData = await getMonthlyAttendanceSummaryData(
                        companyId.toString(),
                        guard._id.toString(),
                        month,
                        year
                    );
                    if (!attendanceData) continue;

                    let salary = await Salary.findOne({
                        assigneeId: guard._id,
                        company: companyId,
                        month,
                        year,
                        isDeleted: 0,
                    });

                    if (salary && salary.status === SalaryStatus.RELEASED && salary.isSalaryGiven) continue;

                    const updatedSalary = await createSalaryRecord(
                        guard._id.toString(),
                        companyId.toString(),
                        month,
                        year,
                        attendanceData,
                        payrollSetting,
                        salary,
                        workedDays
                    );

                    if (salary) {
                        Object.assign(salary, updatedSalary);
                        await salary.save();
                    } else {
                        salary = new Salary(updatedSalary);
                        await salary.save();
                    }
                } catch (err) {
                    console.error(`❌ Failed to process salary for guard ${guard.name}:`, err);
                }
            }

            console.log(`✅ Salary records processed for company ${company.name} (${companyId})`);
            await Company.updateOne(
                { company: companyId },
                { salaryUpdateAt: new Date() },
                { upsert: true }
            );
        }
        console.log("✅ All salary records created/updated at end of month.");
    } catch (error) {
        console.error("❌ Monthly Salary Cron Error:", error);
    }
};

// Initialize cron job to run at UTC midnight
export const initializeSalaryCalculationCron = () => {
    // End of month cron: Runs on 28th–31st and checks if it's the last day
    cron.schedule(
        // "*/10 * * * * *",
        "0 0 28-31 * *", // Run on 28th–31st, filter below
        async () => {
            const today = moment.utc();
            const lastDay = today.clone().endOf("month").date();

            // Each company then uses its own attendance timezone for the month window.
            if (today.date() === lastDay) {
                await generateMonthlySalariesCron();
            }
        },
        {
            scheduled: true,
            timezone: "UTC",
        }
    );

    // Start of month cron: Runs at 00:00 UTC on the 1st
    cron.schedule(
        "0 0 1 * *", // 00:00 UTC on the 1st day of each month
        async () => {
            await generateMonthlySalariesCron();
        },
        {
            scheduled: true,
            timezone: "UTC",
        }
    );

    console.log("🕛 Salary Calculation Cron initialized for both start and end of each month.");
};
