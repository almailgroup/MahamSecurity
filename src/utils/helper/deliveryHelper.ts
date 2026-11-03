import moment from "moment-timezone";
import mongoose, { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Guard } from "../../models/guardModel";
import { User } from "../../models/userModel";
import { Scheduling } from "../../models/schedulingModel";
import { Delivery } from "../../models/deliveryModel";
import { DeliveryType } from "../../models/deliveryTypeModel";
import { throwError } from "../handler/errorHandler";
import { NotificationType, UserType } from "../enum";
import { sendNotification } from "../../controllers/notification/notificationController";
import {
    getCompanyAttendanceTimezone,
    getShiftEndTimeForDay,
    getShiftStartTimeForDay,
} from "./userHelper";

export const DELIVERY_REMINDER_INTERVAL_MS = 30 * 60 * 1000;

const uniqueIds = (ids: Array<string | mongoose.Types.ObjectId | null | undefined>) =>
    [...new Set(ids.map((id) => (id ? String(id) : "")).filter(Boolean))];

const asObjectId = (value: string) =>
    mongoose.Types.ObjectId.isValid(value) ? new mongoose.Types.ObjectId(value) : value;

const resolveId = (value: unknown): string => {
    if (!value) return "";
    if (typeof value === "object" && value !== null && "_id" in (value as object)) {
        return String((value as { _id: unknown })._id);
    }
    return String(value);
};

const schedulesForSiteNow = async (siteManagementId: string, companyId: string) => {
    const timezone = (await getCompanyAttendanceTimezone(companyId)) || "UTC";
    const now = moment.tz(timezone);
    const dayStart = now.clone().startOf("day").toDate();
    const dayEnd = now.clone().endOf("day").toDate();

    const schedules = await Scheduling.find({
        siteManagementId: asObjectId(siteManagementId),
        companyId: asObjectId(companyId),
        isDeleted: 0,
        isCancel: 1,
        fromDate: { $lte: dayEnd },
        toDate: { $gte: dayStart },
    })
        .populate("shiftId")
        .lean();

    return { timezone, now, schedules };
};

const parsedShiftWindow = (
    schedule: { shiftId?: unknown },
    now: moment.Moment,
    timezone: string
) => {
    const shift = schedule.shiftId as { startTime?: string; endTime?: string } | null;
    if (!shift?.startTime || !shift?.endTime) return null;
    const shiftStart = getShiftStartTimeForDay(shift.startTime, now, timezone);
    const shiftEnd = getShiftEndTimeForDay(shift.startTime, shift.endTime, now, timezone);
    if (!shiftStart?.isValid() || !shiftEnd?.isValid()) return null;
    return { shiftStart, shiftEnd };
};

/** Guards who should see a new or released expected delivery. */
export async function findDeliveryGuardRecipients(
    siteManagementId: string,
    companyId: string
): Promise<string[]> {
    const { timezone, now, schedules } = await schedulesForSiteNow(siteManagementId, companyId);
    const onDuty: string[] = [];
    const scheduledToday: string[] = [];

    for (const schedule of schedules) {
        const guardId = String(schedule.assigneeId);
        if (!guardId || !mongoose.Types.ObjectId.isValid(guardId)) continue;
        const window = parsedShiftWindow(schedule, now, timezone);
        if (!window) {
            // Still consider today's scheduled guards even if shift times are incomplete
            scheduledToday.push(guardId);
            continue;
        }
        scheduledToday.push(guardId);
        if (now.isSameOrAfter(window.shiftStart) && now.isSameOrBefore(window.shiftEnd)) onDuty.push(guardId);
    }

    if (onDuty.length) return uniqueIds(onDuty);
    if (scheduledToday.length) return uniqueIds(scheduledToday);

    const assigned = await Guard.find({
        siteManagementId: asObjectId(siteManagementId),
        ...(companyId ? { companyId: asObjectId(companyId) } : {}),
    })
        .select("user")
        .lean();

    return uniqueIds(assigned.map((guard) => resolveId(guard.user)).filter(Boolean));
}

/**
 * on: currently inside a scheduled shift.
 * off: scheduled today but outside the window, or the shift times cannot be read.
 * unknown: no schedule row, so reminders stay with the guard who accepted.
 */
export async function getGuardShiftState(
    guardId: string,
    siteManagementId: string,
    companyId: string
): Promise<"on" | "off" | "unknown"> {
    const { timezone, now, schedules } = await schedulesForSiteNow(siteManagementId, companyId);
    const mine = schedules.filter((schedule) => String(schedule.assigneeId) === String(guardId));
    if (!mine.length) return "unknown";
    const windows = mine
        .map((schedule) => parsedShiftWindow(schedule, now, timezone))
        .filter((window): window is NonNullable<typeof window> => Boolean(window));
    if (!windows.length) return "off";
    return windows.some(
        (window) => now.isSameOrAfter(window.shiftStart) && now.isSameOrBefore(window.shiftEnd)
    )
        ? "on"
        : "off";
}

/** Site-only events — never push these to a guard. */
const SITE_ONLY_DELIVERY_NOTIFICATIONS = new Set<number>([
    NotificationType.DELIVERY_ACCEPTED,
    NotificationType.DELIVERY_RECEIVED,
    NotificationType.DELIVERY_SUBMITTED,
]);

/** Guard-facing events — recipient is the guard. */
const GUARD_DELIVERY_NOTIFICATIONS = new Set<number>([
    NotificationType.DELIVERY_EXPECTED,
    NotificationType.DELIVERY_REMINDER,
    NotificationType.DELIVERY_ASSIGNED,
    NotificationType.DELIVERY_APPROVED,
    NotificationType.DELIVERY_COMPLETED,
]);

export async function notifyDeliveryUsers(
    recipientIds: string[],
    payload: {
        senderId?: string;
        notificationType: NotificationType;
        title: string;
        message: string;
        deliveryId: string;
        siteManagementId?: string;
        guardId?: string;
    }
) {
    const notificationType = Number(payload.notificationType);
    let recipients = uniqueIds(recipientIds).filter(
        (id) => id && mongoose.Types.ObjectId.isValid(id) && id !== String(payload.senderId || "")
    );

    // Accept / received / walk-in submitted are for site management — drop any guard recipients
    if (SITE_ONLY_DELIVERY_NOTIFICATIONS.has(notificationType) && recipients.length) {
        const users = await User.find({ _id: { $in: recipients } })
            .select("_id userType")
            .lean();
        const guardIds = new Set(
            users.filter((user) => Number(user.userType) === UserType.GUARD).map((user) => String(user._id))
        );
        recipients = recipients.filter((id) => !guardIds.has(id));
    }

    if (!recipients.length) {
        console.warn(
            `[Delivery] No recipients for notificationType=${notificationType} deliveryId=${payload.deliveryId}`
        );
        return;
    }

    await Promise.all(
        recipients.map((recipientId) =>
            sendNotification({
                recipientId,
                senderId: payload.senderId,
                notificationType,
                title: payload.title,
                message: payload.message,
                deliveryId: payload.deliveryId,
                siteManagementId: payload.siteManagementId,
                // Site-only: never attach acting guard. Guard events: default guardId to recipient.
                guardId: SITE_ONLY_DELIVERY_NOTIFICATIONS.has(notificationType)
                    ? undefined
                    : payload.guardId ||
                      (GUARD_DELIVERY_NOTIFICATIONS.has(notificationType) ? recipientId : undefined),
            }).catch((error) => {
                console.error("[Delivery] notification failed", recipientId, error);
            })
        )
    );
}

const DEFAULT_DELIVERY_TYPES = [
    { en: "Parcel", hi: "Parcel", ar: "Parcel", ur: "Parcel" },
    { en: "Food", hi: "Food", ar: "Food", ur: "Food" },
];

const migrateStringDeliveryTypeTitles = async () => {
    const rows = await DeliveryType.collection
        .find({ title: { $type: "string" } })
        .project({ title: 1 })
        .toArray();
    for (const row of rows) {
        const text = String(row.title || "").trim();
        await DeliveryType.collection.updateOne(
            { _id: row._id },
            { $set: { title: { en: text, hi: text, ar: text, ur: text } } }
        );
    }

    const indexes = await DeliveryType.collection.indexes();
    for (const index of indexes) {
        if (index.name === "companyId_1_titleNormalized_1" || index.name === "companyId_1_title_1") {
            await DeliveryType.collection.dropIndex(index.name);
        }
    }
    await DeliveryType.collection.updateMany(
        { titleNormalized: { $exists: true } },
        { $unset: { titleNormalized: "" } }
    );
};

const companyObjectId = (companyId: unknown) =>
    Types.ObjectId.isValid(String(companyId)) ? new Types.ObjectId(String(companyId)) : companyId;

export async function ensureDeliveryTypes(companyId: unknown) {
    await migrateStringDeliveryTypeTitles();
    const existing = await DeliveryType.countDocuments({ companyId, isDeleted: 0 });
    if (existing === 0) {
        await DeliveryType.insertMany(
            DEFAULT_DELIVERY_TYPES.map((title) => ({
                companyId,
                title,
                isActive: 1,
                isDeleted: 0,
            }))
        );
    }

    const storedCompanyId = companyObjectId(companyId);
    await Delivery.collection.updateMany(
        { companyId: storedCompanyId, kind: { $exists: true }, deliveryType: { $exists: false } },
        { $rename: { kind: "deliveryType" } }
    );

    const legacyCount = await Delivery.collection.countDocuments({
        companyId: storedCompanyId,
        deliveryType: { $in: [1, 2] },
    });
    if (!legacyCount) return;

    const [parcel, food] = await Promise.all([
        DeliveryType.findOne({ companyId, isDeleted: 0, "title.en": /^Parcel$/i }),
        DeliveryType.findOne({ companyId, isDeleted: 0, "title.en": /^Food$/i }),
    ]);
    if (parcel) {
        await Delivery.collection.updateMany(
            { companyId: storedCompanyId, deliveryType: 1 },
            { $set: { deliveryType: parcel._id } }
        );
    }
    if (food) {
        await Delivery.collection.updateMany(
            { companyId: storedCompanyId, deliveryType: 2 },
            { $set: { deliveryType: food._id } }
        );
    }
}

export async function resolveDeliveryTypeId(companyId: unknown, kindId?: string) {
    await ensureDeliveryTypes(companyId);
    if (!kindId || !Types.ObjectId.isValid(kindId)) {
        throwError("delivery.type_invalid", StatusCodes.BAD_REQUEST);
    }
    const type = await DeliveryType.findOne({
        _id: kindId,
        companyId,
        isDeleted: 0,
        isActive: 1,
    });
    if (!type) throwError("delivery.type_invalid", StatusCodes.BAD_REQUEST);
    return type._id;
}

export const deliveryPopulate = [
    { path: "guardId", select: "name" },
    { path: "siteManagementId", select: "name" },
    { path: "createdById", select: "name" },
    { path: "closedBy", select: "name" },
    { path: "deliveryType", select: "title" },
    { path: "activities.actorId", select: "name" },
];

export const isClientActor = (userType?: number) => userType === UserType.SITE_MANAGEMENT;

export const isReadOnlyActor = (userType?: number) =>
    userType === UserType.COMPANY ||
    userType === UserType.COMPANY_ROLE ||
    userType === UserType.SITE_SUPERVISOR;
