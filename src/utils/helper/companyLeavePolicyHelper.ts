import mongoose, { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { CompanyLeaveType } from "../../models/companyLeaveTypeModel";
import { throwError } from "../handler/errorHandler";
import { CompanyLeavePaidType, CompanyLeaveTypeStatus } from "../enum";

export interface CompanyLeaveTypeInput {
    leaveName?: unknown;
    leaveCode?: unknown;
    leaveType?: unknown;
    eligibleAfterDays?: unknown;
    eligibleAfterMonths?: unknown;
    numberOfDaysPerYear?: unknown;
    daysPerYear?: unknown;
    carryForwardDays?: unknown;
    medicalDocumentRequired?: unknown;
    advanceNoticeRequired?: unknown;
    advanceNoticeDays?: unknown;
}

export interface NormalizedCompanyLeaveTypeFields {
    leaveName: string;
    leaveCode: string;
    leaveType: number;
    eligibleAfterDays: number;
    numberOfDaysPerYear: number;
    carryForwardDays: number;
    medicalDocumentRequired: boolean;
    advanceNoticeRequired: boolean;
    advanceNoticeDays: unknown[];
}

export const normalizeCompanyLeaveTypeInput = (
    leaveType: CompanyLeaveTypeInput
): NormalizedCompanyLeaveTypeFields => {
    const isAdvanceNoticeRequired =
        leaveType.advanceNoticeRequired === true ||
        leaveType.advanceNoticeRequired === "true";

    return {
        leaveName: String(leaveType.leaveName).trim(),
        leaveCode: String(leaveType.leaveCode).trim().toUpperCase(),
        leaveType: Number(leaveType.leaveType),
        eligibleAfterDays: Number(
            leaveType.eligibleAfterDays ?? leaveType.eligibleAfterMonths
        ),
        numberOfDaysPerYear: Number(
            leaveType.numberOfDaysPerYear ?? leaveType.daysPerYear
        ),
        carryForwardDays:
            leaveType.carryForwardDays !== undefined
                ? Number(leaveType.carryForwardDays)
                : 0,
        medicalDocumentRequired:
            leaveType.medicalDocumentRequired === true ||
            leaveType.medicalDocumentRequired === "true",
        advanceNoticeRequired: isAdvanceNoticeRequired,
        advanceNoticeDays: isAdvanceNoticeRequired
            ? (leaveType.advanceNoticeDays as unknown[]) || []
            : [],
    };
};

export const buildCompanyLeaveTypeCreatePayload = (
    companyObjectId: Types.ObjectId,
    policyObjectId: Types.ObjectId,
    leaveType: CompanyLeaveTypeInput
) => {
    const normalized = normalizeCompanyLeaveTypeInput(leaveType);

    return {
        companyId: companyObjectId,
        policyId: policyObjectId,
        leaveName: normalized.leaveName,
        leaveCode: normalized.leaveCode,
        leaveType: normalized.leaveType,
        status: CompanyLeaveTypeStatus.ACTIVE,
        eligibleAfterDays: normalized.eligibleAfterDays,
        numberOfDaysPerYear: normalized.numberOfDaysPerYear,
        carryForwardDays: normalized.carryForwardDays,
        medicalDocumentRequired: normalized.medicalDocumentRequired,
        advanceNoticeRequired: normalized.advanceNoticeRequired,
        advanceNoticeDays: normalized.advanceNoticeDays,
    };
};

export const createCompanyLeaveType = async (
    companyObjectId: Types.ObjectId,
    policyObjectId: Types.ObjectId,
    leaveTypeInput: CompanyLeaveTypeInput,
    options?: { session?: mongoose.ClientSession }
) => {
    const normalized = normalizeCompanyLeaveTypeInput(leaveTypeInput);
    const normalizedName = normalized.leaveName.toLowerCase();
    const normalizedCode = normalized.leaveCode;

    const duplicateQuery = CompanyLeaveType.findOne({
        policyId: policyObjectId,
        $or: [
            { leaveName: { $regex: `^${normalizedName}$`, $options: "i" } },
            { leaveCode: normalizedCode },
        ],
    });

    const duplicate = options?.session
        ? await duplicateQuery.session(options.session)
        : await duplicateQuery;

    if (duplicate) {
        const isDuplicateName =
            duplicate.leaveName.trim().toLowerCase() === normalizedName;
        throw throwError(
            isDuplicateName
                ? "leavePolicy1.leave_name_duplicate"
                : "leavePolicy1.leave_code_duplicate",
            StatusCodes.CONFLICT
        );
    }

    const createPayload = buildCompanyLeaveTypeCreatePayload(
        companyObjectId,
        policyObjectId,
        leaveTypeInput
    );

    if (options?.session) {
        const [leaveType] = await CompanyLeaveType.create([createPayload], {
            session: options.session,
        });
        return leaveType;
    }

    return await CompanyLeaveType.create({
        ...createPayload,
        leaveType: Number(createPayload.leaveType) as CompanyLeavePaidType,
    });
};
