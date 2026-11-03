import cron from "node-cron";
import moment from "moment";
import mongoose from "mongoose";

import { IncidentReport, incidentReportModelDoc } from "../models/incidentReportModel";
import { CompnaySetting } from "../models/SettingModel";
import { IncidentAssignmentHistory, incidentAssignmentHistoryEntry } from "../models/incidentAssignmentHistoryModel";
import { User } from "../models/userModel";
import { IncidentActionStatus, IncidentAssignmentAction, NotificationType, UserType } from "../utils/enum";
import { sendNotification } from "../controllers/notification/notificationController";

// ─── Constants ───────────────────────────────────────────────────────────────

const DEFAULT_REMINDER_MINUTES     = 1440; // 24 hours
const DEFAULT_AUTO_UNASSIGN_MINUTES = 2880; // 48 hours

// ─── Types ────────────────────────────────────────────────────────────────────

/** Lean projection of CompanySetting fields needed by this cron. */
interface CronCompanySetting {
    incidentReminderMinutes?: number;
    incidentAutoUnassignMinutes?: number;
}

/** Lean projection of IncidentAssignmentHistory fields needed by this cron. */
interface CronAssignmentHistory {
    incidentReportId: mongoose.Types.ObjectId;
    history: incidentAssignmentHistoryEntry[];
}

// ─── Core processor ──────────────────────────────────────────────────────────

/**
 * processIncidentRemindersAndAutoUnassign
 *
 * Runs every 30 minutes and evaluates every open, assigned incident report:
 *
 *   Priority 1 – Auto-Unassign (always checked first):
 *     If time since last assignment >= incidentAutoUnassignMinutes:
 *       • Clear assignedTo + incidentLastReminderAt on IncidentReport.
 *       • Push an AUTO-UNASSIGN entry into IncidentAssignmentHistory.
 *       • Notify the company to reassign.
 *       • Notify the previous assignee they were removed.
 *       • Skip the reminder check for this incident.
 *
 *   Priority 2 – Reminder (only if auto-unassign did NOT fire):
 *     If time since last reminder (or since assignment, if no reminder sent yet)
 *     >= incidentReminderMinutes:
 *       • Send INCIDENT_REMINDER notification to the assigned user only.
 *       • Update incidentLastReminderAt to now.
 *
 *   Company-response guard:
 *     Both actions are skipped completely when the company has already moved
 *     the incident beyond OPEN/PENDING (i.e. status is UNDER_INVESTIGATION or CLOSE).
 *
 * Performance:
 *   • All CompanySettings are loaded in ONE query before the loop.
 *   • All IncidentAssignmentHistory docs are loaded in ONE query before the loop.
 *   • Maps are used for O(1) lookups inside the loop.
 *   • The only per-incident DB write is the targeted updateOne / findOneAndUpdate.
 *   • User lookup for previousAssignee is done inside the loop (only for
 *     auto-unassign path) because we need a live name — this is acceptable
 *     given auto-unassign fires rarely.
 */
const processIncidentRemindersAndAutoUnassign = async (): Promise<void> => {
    try {
        const now = moment.utc();
        console.log(`[incidentReminderCron] ⏰ Cron fired at ${now.toISOString()}`);

        // ── Step 1: Fetch open, assigned incidents ──────────────────────────────
        // Only pull fields we actually need to keep the working set small.
        const openIncidents = await IncidentReport.find(
            {
                isDeleted: 0,
                status: { $ne: IncidentActionStatus.CLOSE },
                assignedTo: { $exists: true, $ne: [], $not: { $size: 0 } },
            },
            {
                _id: 1,
                companyId: 1,
                subject: 1,
                assignedTo: 1,
                status: 1,
                incidentLastReminderAt: 1,
            }
        ).lean<(incidentReportModelDoc & { _id: mongoose.Types.ObjectId })[]>();

        console.log(`[incidentReminderCron] 📋 Found ${openIncidents.length} open assigned incident(s)`);

        if (!openIncidents.length) return;

        // ── Step 2: Preload all relevant CompanySettings (one query) ────────────
        const uniqueCompanyIds = [
            ...new Set(
                openIncidents
                    .map((i) => i.companyId?.toString())
                    .filter(Boolean) as string[]
            ),
        ].map((id) => new mongoose.Types.ObjectId(id));

        const allSettings = await CompnaySetting.find(
            { companyId: { $in: uniqueCompanyIds }, isDeleted: 0 },
            { companyId: 1, incidentReminderMinutes: 1, incidentAutoUnassignMinutes: 1 }
        ).lean<(CronCompanySetting & { companyId: mongoose.Types.ObjectId })[]>();

        // Map<companyId (string), CronCompanySetting>
        const settingsMap = new Map<string, CronCompanySetting>(
            allSettings.map((s) => [s.companyId.toString(), s])
        );

        // ── Step 3: Preload all IncidentAssignmentHistory docs (one query) ──────
        const incidentIds = openIncidents.map((i) => i._id);

        const allHistories = await IncidentAssignmentHistory.find(
            { incidentReportId: { $in: incidentIds } },
            { incidentReportId: 1, history: 1 }
        ).lean<CronAssignmentHistory[]>();

        // Map<incidentReportId (string), CronAssignmentHistory>
        const historyMap = new Map<string, CronAssignmentHistory>(
            allHistories.map((h) => [h.incidentReportId.toString(), h])
        );

        // ── Step 4: Process each incident ───────────────────────────────────────
        for (const incident of openIncidents) {
            try {
                await processOneIncident(incident as any, now, settingsMap, historyMap);
            } catch (incidentError) {
                // Isolate per-incident failures so one bad record doesn't abort the loop
                console.error(
                    `[incidentReminderCron] Error processing incident ${incident._id}:`,
                    incidentError
                );
            }
        }
    } catch (error) {
        console.error("[incidentReminderCron] Fatal error in cron handler:", error);
    }
};

// ─── Per-incident helper ──────────────────────────────────────────────────────

async function processOneIncident(
    incident: incidentReportModelDoc & { _id: mongoose.Types.ObjectId },
    now: moment.Moment,
    settingsMap: Map<string, CronCompanySetting>,
    historyMap: Map<string, CronAssignmentHistory>
): Promise<void> {
    const companyId = incident.companyId?.toString();
    if (!companyId) return;

    console.log(`[incidentReminderCron] 🔍 Processing incident ${incident._id} | status: ${incident.status} | assignedTo: ${JSON.stringify(incident.assignedTo)}`);

    // ── 4a: Company-response guard ─────────────────────────────────────────────
    // Only act when the company's status is OPEN (pending). If the company has
    // already moved to UNDER_INVESTIGATION or CLOSE, skip entirely.
    const companyStatus = incident.status;
    const isCompanyResponseActive =
        companyStatus === IncidentActionStatus.PENDING;

    if (!isCompanyResponseActive) {
        // Company has taken action — no reminder/unassign needed
        console.log(`[incidentReminderCron] ⏭️  Skipping incident ${incident._id} — status is "${companyStatus}", not PENDING`);
        return;
    }

    // ── 4b: Resolve company settings ──────────────────────────────────────────
    const setting = settingsMap.get(companyId);
    const reminderMinutes     = setting?.incidentReminderMinutes     ?? DEFAULT_REMINDER_MINUTES;
    const autoUnassignMinutes = setting?.incidentAutoUnassignMinutes ?? DEFAULT_AUTO_UNASSIGN_MINUTES;

    console.log(`[incidentReminderCron] ⚙️  Company ${companyId} | reminderMinutes: ${reminderMinutes} | autoUnassignMinutes: ${autoUnassignMinutes} | settingFound: ${!!setting}`);

    // ── 4c: Resolve assignedAt from preloaded history ─────────────────────────
    // Use the createdAt of the LATEST history entry (most recent assign/reassign).
    // If no history exists at all, we cannot determine when assignment happened — skip.
    const historyDoc = historyMap.get(incident._id.toString());
    if (!historyDoc || !historyDoc.history.length) {
        // No assignment history found — cannot determine assignedAt; skip
        console.log(`[incidentReminderCron] ⏭️  Skipping incident ${incident._id} — no assignment history found`);
        return;
    }

    // Sort descending by createdAt to find the latest entry
    const latestEntry = historyDoc.history.reduce<incidentAssignmentHistoryEntry>(
        (latest, entry) =>
            new Date(entry.createdAt) > new Date(latest.createdAt) ? entry : latest,
        historyDoc.history[0]
    );
    const assignedAt = new Date(latestEntry.createdAt);

    // ── 4d: Compute cutoff timestamps ─────────────────────────────────────────
    const autoUnassignCutoff = now.clone().subtract(autoUnassignMinutes, "minutes").toDate();
    const reminderCutoff     = now.clone().subtract(reminderMinutes, "minutes").toDate();

    // Reminder baseline: use incidentLastReminderAt if set, otherwise use assignedAt
    const lastReminderAt = (incident as any).incidentLastReminderAt
        ? new Date((incident as any).incidentLastReminderAt)
        : assignedAt;

    console.log(`[incidentReminderCron] 🕐 Incident ${incident._id}`
        + ` | assignedAt: ${assignedAt.toISOString()}`
        + ` | lastReminderAt: ${lastReminderAt.toISOString()}`
        + ` | now: ${now.toISOString()}`
        + ` | reminderCutoff: ${reminderCutoff.toISOString()}`
        + ` | autoUnassignCutoff: ${autoUnassignCutoff.toISOString()}`
        + ` | reminderDue: ${lastReminderAt <= reminderCutoff}`
        + ` | autoUnassignDue: ${assignedAt <= autoUnassignCutoff}`
    );

    // ── PRIORITY 1: Auto-Unassign ─────────────────────────────────────────────
    // Always evaluated before reminder. If both thresholds are breached, only
    // auto-unassign fires and the reminder is skipped for this cycle.
    if (assignedAt <= autoUnassignCutoff) {
        await handleAutoUnassign(incident, companyId, autoUnassignMinutes, now);
        return; // Reminder intentionally skipped
    }

    // ── PRIORITY 2: Reminder ──────────────────────────────────────────────────
    if (lastReminderAt <= reminderCutoff) {
        await handleReminder(incident, companyId, now);
    }
}

// ─── Auto-Unassign handler ───────────────────────────────────────────────────

async function handleAutoUnassign(
    incident: incidentReportModelDoc & { _id: mongoose.Types.ObjectId },
    companyId: string,
    autoUnassignMinutes: number,
    now: moment.Moment
): Promise<void> {
    const assignedToIds = (Array.isArray(incident.assignedTo) ? incident.assignedTo : [incident.assignedTo])
        .filter(Boolean)
        .map((id) => (id as unknown as mongoose.Types.ObjectId).toString());

    const firstAssigneeId = assignedToIds[0];

    // Fetch previous assignee details for history record (required for accurate logging)
    const previousAssignee = firstAssigneeId
        ? await User.findById(firstAssigneeId).select("_id name userType").lean()
        : null;

    // 1. Clear assignedTo and reset reminder timestamp on IncidentReport
    await IncidentReport.updateOne(
        { _id: incident._id },
        { $set: { assignedTo: [], incidentLastReminderAt: null } }
    );

    // 2. Push auto-unassign history entry into IncidentAssignmentHistory
    const historyEntry: incidentAssignmentHistoryEntry = {
        assignedBy: {
            user: null,
        },
        assignedTo: [],
        previousAssignee: previousAssignee
            ? [{
                user: previousAssignee._id as mongoose.Types.ObjectId,
            }]
            : [],
        assignmentNotes: `Automatically unassigned after ${autoUnassignMinutes} minutes of inactivity.`,
        action: IncidentAssignmentAction.REASSIGNED,
        createdAt: now.toDate(),
    };

    await IncidentAssignmentHistory.findOneAndUpdate(
        { incidentReportId: incident._id },
        { $push: { history: historyEntry } },
        { upsert: true, new: true }
    );

    // 3. Notify company to reassign
    await sendNotification({
        senderId: companyId,
        recipientId: companyId,
        notificationType: NotificationType.INCIDENT_AUTO_UNASSIGNED,
        incidentReportId: incident._id.toString(),
        message: `Incident was automatically unassigned due to inactivity. Please reassign.`,
    });

    // 4. Notify previous assignees (skip Site Management)
    if (assignedToIds.length) {
        const assignees = await User.find({
            _id: { $in: assignedToIds },
            isDeleted: 0,
        })
            .select("_id userType")
            .lean();
        for (const assignee of assignees) {
            if (assignee.userType === UserType.SITE_MANAGEMENT) continue;
            await sendNotification({
                senderId: companyId,
                recipientId: assignee._id,
                notificationType: NotificationType.INCIDENT_AUTO_UNASSIGNED,
                incidentReportId: incident._id.toString(),
                message: `You have been automatically unassigned because no action was taken within configured time.`,
            });
        }
    }

    console.info(
        `[incidentReminderCron] Auto-unassigned incident ${incident._id} ` +
        `(previous assignees: ${assignedToIds.join(", ")}, company: ${companyId})`
    );
}

// ─── Reminder handler ─────────────────────────────────────────────────────────

async function handleReminder(
    incident: incidentReportModelDoc & { _id: mongoose.Types.ObjectId },
    companyId: string,
    now: moment.Moment
): Promise<void> {
    const assignedToIds = (Array.isArray(incident.assignedTo) ? incident.assignedTo : [incident.assignedTo])
        .filter(Boolean)
        .map((id) => (id as unknown as mongoose.Types.ObjectId).toString());

    // Send reminder to each assigned user
    for (const assignedToId of assignedToIds) {
        await sendNotification({
            senderId: companyId,
            recipientId: assignedToId,
            notificationType: NotificationType.INCIDENT_REMINDER,
            incidentReportId: incident._id.toString(),
            message: `Please respond to the incident report "${(incident as any).subject || "Details"}".`,
        });
    }

    // Update incidentLastReminderAt to prevent duplicate reminders before next interval
    await IncidentReport.updateOne(
        { _id: incident._id },
        { $set: { incidentLastReminderAt: now.toDate() } }
    );

    console.info(
        `[incidentReminderCron] Sent reminder for incident ${incident._id} ` +
        `to assignees [${assignedToIds.join(", ")}] (company: ${companyId})`
    );
}

// ─── Cron registration ────────────────────────────────────────────────────────

/**
 * initializeIncidentReminderCron
 *
 * Registers the cron to run every 30 minutes in UTC.
 * Called once from src/cronjobs/index.ts.
 */
export const initializeIncidentReminderCron = (): void => {
    cron.schedule(
        "*/30 * * * *",
        async () => {
            await processIncidentRemindersAndAutoUnassign();
        },
        {
            scheduled: true,
            timezone: "UTC",
        }
    );

    console.log(
        "[incidentReminderCron] Initialized — runs every 1 minute (UTC)"
    );
};
