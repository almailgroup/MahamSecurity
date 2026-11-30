import cron from "node-cron";
import moment from "moment-timezone";
import { Guard } from "../models/guardModel";
import { User } from "../models/userModel";
import { NotificationType, UserType } from "../utils/enum";
import { sendNotification } from "../controllers/notification/notificationController";

interface ExpiredDocument {
  guardId: string;
  guardName: string;
  companyId: string;
  documentType: string;
  expiryDate: Date;
  daysUntilExpiry: number; // negative = already expired, 0 = today, 1-7 = upcoming
}

const processGuardDocumentExpiry = async () => {
  try {
    const todayStart = moment().startOf("day");
    const sevenDaysFromToday = moment().startOf("day").add(7, "days").toDate();

    // Fetch guards whose documents are:
    //   - Already expired (any date <= today)
    //   - OR expiring within the next 7 days (today < date <= today+7)
    // Combined: date <= today+7  (expired guards are a subset of this)
    const guardsWithExpiringDocs = await Guard.find({
      isDeleted: 0,
      $or: [
        { civilIdExpiryDate: { $lte: sevenDaysFromToday } },
        { passportExpiryDate: { $lte: sevenDaysFromToday } },
        { drivingLicenceExpiryDate: { $lte: sevenDaysFromToday } },
      ],
    })
      .populate("user", "name companyId")
      .lean();

    console.log( `[GuardDocumentExpiry] Found ${guardsWithExpiringDocs.length} guards with documents expiring within 7 days or already expired` );

    const documentsToNotify: ExpiredDocument[] = [];

    for (const guard of guardsWithExpiringDocs) {
      const guardUser = guard.user as any;
      if (!guardUser || !guardUser.companyId) continue;

      const checkDoc = (expiryDate: Date | undefined | null, docType: string) => {
        if (!expiryDate) return;
        const expMoment = moment(expiryDate).startOf("day");

        // daysUntilExpiry: negative = expired N days ago, 0 = today, 1..7 = upcoming
        const daysUntilExpiry = expMoment.diff(todayStart, "days");

        // Only notify: expired (any past date) OR expiring within 1-7 days
        // Ignore documents expiring more than 7 days away
        if (daysUntilExpiry > 7) return;

        documentsToNotify.push({
          guardId: guardUser._id.toString(),
          guardName: guardUser.name,
          companyId: guardUser.companyId.toString(),
          documentType: docType,
          expiryDate,
          daysUntilExpiry,
        });
      };

      checkDoc(guard.civilIdExpiryDate, "Civil ID");
      checkDoc(guard.passportExpiryDate, "Passport");
      checkDoc(guard.drivingLicenceExpiryDate, "Driving Licence");
    }

    // Collect all unique companyIds from documentsToNotify in one pass
    const uniqueCompanyIds = [...new Set(documentsToNotify.map((d) => d.companyId))];
    const companyUsers = await User.find({
      _id: { $in: uniqueCompanyIds },
      userType: UserType.COMPANY,
      isDeleted: 0,
    }).select("_id").lean();
    const companyUserMap = new Map(companyUsers.map((u: any) => [u._id.toString(), u]));

    // Send notifications for each document
    for (const doc of documentsToNotify) {
      try {
        const companyUser = companyUserMap.get(doc.companyId);

        const formattedDate = moment(doc.expiryDate).format("DD/MM/YYYY");
        const isExpired = doc.daysUntilExpiry <= 0;
        const isToday = doc.daysUntilExpiry === 0;

        // ── Build messages ────────────────────────────────────────────────
        let companyTitle: string;
        let guardTitle: string;
        let companyMessage: string;
        let guardMessage: string;

        if (isExpired && !isToday) {
          // Already expired (before today)
          companyTitle = `${doc.documentType} Expired – Immediate Action Required`;
          guardTitle = `${doc.documentType} Expired – Immediate Action Required`;
          companyMessage = `${doc.guardName}'s ${doc.documentType} expired on ${formattedDate}. Please complete the renewal process immediately and submit the updated document once renewed.`;
          guardMessage = `Your ${doc.documentType} expired on ${formattedDate}. Please complete the renewal process immediately and submit the updated document once renewed.`;
        } else if (isToday) {
          // Expires today
          companyTitle = `${doc.documentType} Expires Today`;
          guardTitle = `${doc.documentType} Expires Today`;
          companyMessage = `${doc.guardName}'s ${doc.documentType} expires today (${formattedDate}). Please complete the renewal process immediately and submit the updated document.`;
          guardMessage = `Your ${doc.documentType} expires today (${formattedDate}). Please complete the renewal process immediately and submit the updated document.`;
        } else {
          // Expiring in 1–7 days
          const daysLabel = doc.daysUntilExpiry === 1 ? "tomorrow" : `in ${doc.daysUntilExpiry} days`;
          companyTitle = `${doc.documentType} Expiry Reminder`;
          guardTitle = `${doc.documentType} Expiry Reminder`;
          companyMessage = `${doc.guardName}'s ${doc.documentType} will expire ${daysLabel} on ${formattedDate}. Please complete the renewal process before the expiry date and submit the updated document once renewed.`;
          guardMessage = `Your ${doc.documentType} will expire ${daysLabel} on ${formattedDate}. Please complete the renewal process before the expiry date and submit the updated document once renewed.`;
        }

        // ── Notification type ─────────────────────────────────────────────
        const notificationType = isExpired
          ? NotificationType.DOCUMENT_EXPIRED_REMINDER
          : NotificationType.DOCUMENT_EXPIRY_REMINDER;

        // ── Send to Company ───────────────────────────────────────────────
        if (companyUser) {
          await sendNotification({
            senderId: doc.guardId,
            recipientId: companyUser._id.toString(),
            notificationType,
            title: companyTitle,
            message: companyMessage,
            guardId: doc.guardId,
            documentName: doc.documentType,
          });
          console.log(
            `[GuardDocumentExpiry] → Company notified: ${doc.guardName}'s ${doc.documentType} (day ${doc.daysUntilExpiry})`
          );
        }

        // ── Send to Guard ─────────────────────────────────────────────────
        await sendNotification({
          senderId: doc.companyId,
          recipientId: doc.guardId,
          notificationType,
          title: guardTitle,
          message: guardMessage,
          guardId: doc.guardId,
          documentName: doc.documentType,
        });
        console.log(
          `[GuardDocumentExpiry] → Guard notified: ${doc.guardName}'s ${doc.documentType} (day ${doc.daysUntilExpiry})`
        );
      } catch (error) {
        console.error(
          `[GuardDocumentExpiry] Failed to send notification for ${doc.guardName}'s ${doc.documentType}:`,
          error
        );
      }
    }

    console.log(`[GuardDocumentExpiry] Processed ${documentsToNotify.length} document notifications`);
  } catch (error) {
    console.error("[GuardDocumentExpiry] Error processing guard document expiry:", error);
  }
};

export const initializeGuardDocumentExpiryCron = () => {
  // Runs every day at midnight UTC
  cron.schedule(
    "0 0 * * *",
    async () => {
      await processGuardDocumentExpiry();
    },
    {
      scheduled: true,
      timezone: "UTC",
    }
  );
  console.log("✅ Guard document expiry cron initialized (runs daily at midnight UTC)");
};
