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
    const pairMap = new Map<string, { month: number; year: number }>();

    for (const entry of leave.leaveDate ?? []) {
        const day = moment.tz(entry.date, zone);
        if (!day.isValid()) continue;
        const year = day.year();
        const month = day.month() + 1;
        if (!Number.isFinite(year) || !Number.isFinite(month)) continue;
        pairMap.set(`${year}-${month}`, { year, month });
    }

    return [...pairMap.values()];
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
        assigneeId: new Types.ObjectId(String(guardId)),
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
            assigneeId: guardObjectId,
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
                    assigneeId: guardObjectId,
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
        if (!guardId || !Types.ObjectId.isValid(guardId)) return keys;

        for (const entry of leave.leaveDate ?? []) {
            const day = moment.tz(entry.date, zone);
            if (!day.isValid()) continue;
            const year = day.year();
            const month = day.month() + 1;
            if (!Number.isFinite(year) || !Number.isFinite(month)) continue;
            keys.add(buildGuardMonthYearKey(guardId, year, month));
        }
        return keys;
    });

    const uniquePairMap = new Map<string, { guardId: string; month: number; year: number }>();
    leaveMonthKeys.forEach((keys) => {
        keys.forEach((key) => {
            if (uniquePairMap.has(key)) return;
            const lastColon = key.lastIndexOf(":");
            const secondLastColon = key.lastIndexOf(":", lastColon - 1);
            if (secondLastColon < 0) return;
            const guardId = key.slice(0, secondLastColon);
            const year = Number(key.slice(secondLastColon + 1, lastColon));
            const month = Number(key.slice(lastColon + 1));
            if (!Types.ObjectId.isValid(guardId) || !Number.isFinite(year) || !Number.isFinite(month)) {
                return;
            }
            uniquePairMap.set(key, { guardId, year, month });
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
            assigneeId: new Types.ObjectId(pair.guardId),
            month: pair.month,
            year: pair.year,
        })),
    })
        .select("assigneeId month year")
        .lean();

    const releasedKeySet = new Set(
        releasedSalaries.map((salary) =>
            buildGuardMonthYearKey(String(salary.assigneeId), salary.year, salary.month)
        )
    );

    return leaves.map((leave, index) => {
        const keys = leaveMonthKeys[index];
        const isSalaryReleased = [...keys].some((key) => releasedKeySet.has(key));
        return { ...leave, isSalaryReleased };
    });
}
