import cron from "node-cron";
import moment from "moment-timezone";
import { Company } from "../models/companyModel";
import { CompanyLeaveType } from "../models/companyLeaveTypeModel";
import { GuardLeavePolicyAssignment } from "../models/guardLeavePolicyAssignmentModel";
import { Guard } from "../models/guardModel";
import { CompanyLeaveTypeStatus } from "../utils/enum";
import { acquireLock, releaseLock } from "../utils/redisLock";
import {
    resetGuardLeaveYear,
    shouldResetAssignmentToday,
} from "../services/leaveYearResetService";
import mongoose from "mongoose";

const LEAVE_YEAR_RESET_CRON_LOCK_KEY = "lock:leave-year-reset:cron";
const LEAVE_YEAR_RESET_CRON_LOCK_TTL_MS = 55 * 60 * 1000; //

const resolveZone = (tz?: string | null) =>
    tz && String(tz).trim() && moment.tz.zone(String(tz).trim()) ? String(tz).trim() : "UTC";

export const processLeaveYearResets = async () => {
    const lock = await acquireLock(LEAVE_YEAR_RESET_CRON_LOCK_KEY, LEAVE_YEAR_RESET_CRON_LOCK_TTL_MS);
    if (!lock) {
        console.log("Leave year reset cron skipped: lock not acquired");
        return;
    }

    try {
        const companies = await Company.find({ isDeleted: 0 })
            .select("company attendanceTimezone")
            .lean();

        if (!companies.length) return;

        let resetCount = 0;

        for (const companyProfile of companies) {
            const companyUserId = companyProfile.company;
            if (!companyUserId) continue;

            const zone = resolveZone(companyProfile.attendanceTimezone);
            const localNow = moment.tz(zone);
            console.log(`Processing leave year reset for company ${companyUserId} at ${localNow.format()}`);

            // Process once per company-local day during the first hour
            if (localNow.hour() !== 0) {
                continue;
            }

            const activeAssignments = await GuardLeavePolicyAssignment.find({
                companyId: /* companyUserId */ new mongoose.Types.ObjectId('6a228896b45f697469accc83'),
                isActive: true,
            }).lean();

            if (!activeAssignments.length) continue;

            const guardUserIds = activeAssignments.map((assignment) => assignment.assigneeId);
            const guardProfiles = await Guard.find({ user: { $in: guardUserIds } })
                .select("user joinDate")
                .lean();

            const joinDateByGuardId = new Map(
                guardProfiles.map((profile) => [String(profile.user), profile.joinDate])
            );

            const policyIds = [...new Set(activeAssignments.map((a) => String(a.policyId)))];
            const leaveTypes = await CompanyLeaveType.find({
                policyId: { $in: policyIds },
                companyId: companyUserId,
                status: CompanyLeaveTypeStatus.ACTIVE,
            }).lean();

            const leaveTypesByPolicyId = new Map<string, typeof leaveTypes>();
            for (const leaveType of leaveTypes) {
                const key = String(leaveType.policyId);
                const existing = leaveTypesByPolicyId.get(key) ?? [];
                existing.push(leaveType);
                leaveTypesByPolicyId.set(key, existing);
            }

            for (const assignment of activeAssignments) {
                const joinDate = joinDateByGuardId.get(String(assignment.assigneeId));
                const { shouldReset, periodKey } = shouldResetAssignmentToday(
                    assignment,
                    localNow,
                    joinDate
                );

                if (!shouldReset || !periodKey) continue;

                const policyLeaveTypes =
                    leaveTypesByPolicyId.get(String(assignment.policyId)) ?? [];

                const result = await resetGuardLeaveYear(
                    assignment,
                    policyLeaveTypes,
                    periodKey
                );

                if (result) {
                    resetCount += 1;
                }
            }
        }

        if (resetCount > 0) {
            console.log(`Leave year reset cron completed: ${resetCount} guard(s) reset`);
        }
    } catch (error) {
        console.error("Error in leave year reset cron:", error);
    } finally {
        await releaseLock(lock);
    }
};

export const initializeLeaveYearResetCron = () => {
    cron.schedule(
        "0 0 * * *", // UTC midnight
        async () => {
            await processLeaveYearResets();
        },
        {
            scheduled: true,
            timezone: "UTC",
        }
    );

    console.log("Leave year reset cron initialized (hourly UTC, company-local midnight window)");
};
