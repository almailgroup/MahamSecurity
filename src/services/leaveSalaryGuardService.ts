import moment from "moment-timezone";
import { ClientSession, Types } from "mongoose";
import { User } from "../models/userModel";
import { Salary } from "../models/salaryModel";
import { leaveModelDoc } from "../models/leaveModel";
import { SalaryStatus } from "../utils/enum";
import { calendarDateKeyInZone, resolveAttendanceZone } from "../utils/helper/attendanceDateHelper";
import { getCompanyAttendanceTimezone } from "../utils/helper/userHelper";

export const getLeaveStartDate = (
    leave: leaveModelDoc,
    zone: string
): moment.Moment => {
    const dates = (leave.leaveDate ?? []).map((entry) =>
        moment.tz(entry.date, zone).startOf("day")
    );
    if (!dates.length) {
        return moment.tz(zone).startOf("day");
    }
    return moment.min(dates);
};

export const isBeforeLeaveStartDate = (leave: leaveModelDoc, zone: string): boolean => {
    const today = moment.tz(zone).startOf("day");
    const startDate = getLeaveStartDate(leave, zone);
    return today.isBefore(startDate, "day");
};

export const getLeaveMonthYearPairs = (
    leave: leaveModelDoc,
    zone: string
): Array<{ month: number; year: number }> => {
    const monthYearKeys = [
        ...new Set(
            (leave.leaveDate ?? []).map((entry) =>
                moment.tz(entry.date, zone).format("YYYY-MM")
            )
        ),
    ];

    return monthYearKeys.map((key) => {
        const [y, m] = key.split("-").map(Number);
        return { year: y, month: m };
    });
};

export const isSalaryReleasedForLeaveDates = async (
    guardId: string | Types.ObjectId,
    companyId: string | Types.ObjectId,
    leave: leaveModelDoc,
    zone: string
): Promise<boolean> => {
    const monthYearPairs = getLeaveMonthYearPairs(leave, zone);
    if (!monthYearPairs.length) return false;

    const releasedCount = await Salary.countDocuments({
        guard: new Types.ObjectId(String(guardId)),
        company: new Types.ObjectId(String(companyId)),
        isDeleted: 0,
        isSalaryGiven: true,
        status: SalaryStatus.RELEASED,
        $or: monthYearPairs,
    });

    return releasedCount > 0;
};

/** Mark pending salary rows for each leave month so payroll can recalculate leave deductions. */
export const markSalaryLeaveUpdateForLeave = async (
    guardId: string | Types.ObjectId,
    companyId: string | Types.ObjectId,
    leave: leaveModelDoc,
    zone: string,
    session?: ClientSession
) => {
    const monthYearPairs = getLeaveMonthYearPairs(leave, zone);
    if (!monthYearPairs.length) return;

    const guardObjectId = new Types.ObjectId(String(guardId));
    const companyObjectId = new Types.ObjectId(String(companyId));

    for (const { month, year } of monthYearPairs) {
        const salary = await Salary.findOne({
            guard: guardObjectId,
            company: companyObjectId,
            month,
            year,
            isDeleted: 0,
            isSalaryGiven: { $ne: true },
            status: { $ne: SalaryStatus.RELEASED },
        }).session(session ?? null);

        if (salary) {
            salary.isLeaveUpdate = true;
            await salary.save(session ? { session } : undefined);
            continue;
        }

        await Salary.create(
            [
                {
                    guard: guardObjectId,
                    company: companyObjectId,
                    month,
                    year,
                    isSalaryGiven: false,
                    isLeaveUpdate: true,
                    status: SalaryStatus.PENDING,
                },
            ],
            session ? { session } : undefined
        );
    }
};

export const resolveGuardAttendanceZone = async (guardId: string | Types.ObjectId) => {
    const guardUser = await User.findById(guardId).select("companyId").lean<{ companyId?: Types.ObjectId }>();
    const tz = guardUser?.companyId
        ? await getCompanyAttendanceTimezone(String(guardUser.companyId))
        : "UTC";
    return resolveAttendanceZone(tz);
};

export const getLeaveDateKeys = (leave: leaveModelDoc, zone: string) =>
    (leave.leaveDate ?? []).map((entry) => calendarDateKeyInZone(entry.date, zone));

const buildGuardMonthYearKey = (guardId: string, year: number, month: number) =>
    `${guardId}:${year}:${month}`;

const resolveLeaveGuardIdFromRow = (leave: {
    userId?: { _id?: string | Types.ObjectId } | string | Types.ObjectId;
}): string => {
    const userRef = leave.userId;
    if (!userRef) return "";
    if (typeof userRef === "object" && userRef !== null && "_id" in userRef) {
        return String(userRef._id);
    }
    return String(userRef);
};

export async function attachSalaryReleasedFlagsToLeaves<
    T extends {
        userId?: { _id?: string | Types.ObjectId } | string | Types.ObjectId;
        leaveDate?: Array<{ date: Date | string }>;
    },
>(leaves: T[], companyId: string | Types.ObjectId, zone: string): Promise<Array<T & { isSalaryReleased: boolean }>> {
    if (!leaves.length) return [];

    const leaveMonthKeys = leaves.map((leave) => {
        const guardId = resolveLeaveGuardIdFromRow(leave);
        const keys = new Set<string>();
        for (const entry of leave.leaveDate ?? []) {
            const [yearStr, monthStr] = moment.tz(entry.date, zone).format("YYYY-MM").split("-");
            keys.add(buildGuardMonthYearKey(guardId, Number(yearStr), Number(monthStr)));
        }
        return keys;
    });

    const uniquePairMap = new Map<string, { guardId: string; month: number; year: number }>();
    leaveMonthKeys.forEach((keys) => {
        keys.forEach((key) => {
            if (uniquePairMap.has(key)) return;
            const [guardId, yearStr, monthStr] = key.split(":");
            uniquePairMap.set(key, {
                guardId,
                year: Number(yearStr),
                month: Number(monthStr),
            });
        });
    });

    if (!uniquePairMap.size) {
        return leaves.map((leave) => ({ ...leave, isSalaryReleased: false }));
    }

    const uniquePairs = [...uniquePairMap.values()];
    const releasedSalaries = await Salary.find({
        company: new Types.ObjectId(String(companyId)),
        isDeleted: 0,
        isSalaryGiven: true,
        status: SalaryStatus.RELEASED,
        $or: uniquePairs.map((pair) => ({
            guard: new Types.ObjectId(pair.guardId),
            month: pair.month,
            year: pair.year,
        })),
    })
        .select("guard month year")
        .lean();

    const releasedKeySet = new Set(
        releasedSalaries.map((salary) =>
            buildGuardMonthYearKey(String(salary.guard), salary.year, salary.month)
        )
    );

    return leaves.map((leave, index) => {
        const keys = leaveMonthKeys[index];
        const isSalaryReleased = [...keys].some((key) => releasedKeySet.has(key));
        return { ...leave, isSalaryReleased };
    });
}
