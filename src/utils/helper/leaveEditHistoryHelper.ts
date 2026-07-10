import mongoose, { ClientSession, Types } from "mongoose";
import { LeaveEditHistory } from "../../models/leaveEditHistoryModel";
import { leaveModelDoc } from "../../models/leaveModel";
import { CompanyLeaveType } from "../../models/companyLeaveTypeModel";
import { User } from "../../models/userModel";
import { LeaveEditHistoryAction, UserType } from "../enum";
import { calendarDateKeyInZone } from "./attendanceDateHelper";
import type { leaveEditSnapshot } from "../../models/leaveEditHistoryModel";

const resolveActionByRef = async (actor: { _id: Types.ObjectId | string; userType: UserType }) => {
    const userId = new mongoose.Types.ObjectId(String(actor._id));
    const user = await User.findById(userId).select("name").lean();
    return {
        user: userId,
        userType: actor.userType,
        name: user?.name ?? null,
    };
};

export const buildLeaveEditSnapshot = async (
    leave: leaveModelDoc,
    zone: string
): Promise<leaveEditSnapshot> => {
    let leaveName: string | null = null;
    if (leave.companyLeaveTypeId) {
        const leaveTypeDoc = await CompanyLeaveType.findById(leave.companyLeaveTypeId)
            .select("leaveName leaveCode")
            .lean();
        leaveName = leaveTypeDoc?.leaveName ?? null;
    }

    return {
        leaveCode: leave.leaveCode ?? null,
        leaveName,
        companyLeaveTypeId: leave.companyLeaveTypeId?.toString() ?? null,
        leaveType: leave.leaveType ?? null,
        totalDays: leave.totalDays,
        leaveDate: (leave.leaveDate ?? []).map((entry) => ({
            date: calendarDateKeyInZone(entry.date, zone),
            durationType: entry.durationType,
        })),
        reason: leave.reason ?? null,
        siteStatus: leave.siteStatus ?? null,
        companyStatus: leave.companyStatus ?? null,
    };
};

export const recordLeaveEditHistory = async (params: {
    leaveId: Types.ObjectId | string;
    actionBy: { _id: Types.ObjectId | string; userType: UserType };
    before: leaveModelDoc;
    after: leaveModelDoc;
    zone: string;
    resetCompanyApproval?: boolean;
    session?: ClientSession;
}) => {
    const leaveObjectId = new mongoose.Types.ObjectId(String(params.leaveId));
    const [actionBy, before, after] = await Promise.all([
        resolveActionByRef(params.actionBy),
        buildLeaveEditSnapshot(params.before, params.zone),
        buildLeaveEditSnapshot(params.after, params.zone),
    ]);

    const entry = {
        actionBy,
        action: LeaveEditHistoryAction.LEAVE_EDITED,
        before,
        after,
        resetCompanyApproval: Boolean(params.resetCompanyApproval),
        createdAt: new Date(),
    };

    await LeaveEditHistory.findOneAndUpdate(
        { leaveId: leaveObjectId },
        {
            $setOnInsert: { leaveId: leaveObjectId },
            $push: { history: entry },
        },
        { upsert: true, new: true, session: params.session ?? null }
    );
};
