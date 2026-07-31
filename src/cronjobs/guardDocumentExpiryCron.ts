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
  status: "expiring_soon" | "expired_today" | "expired";
}

const processGuardDocumentExpiry = async () => {
  try {
    const today = moment().startOf("day").toDate();
    const sevenDaysFromToday = moment().startOf("day").add(7, "days").toDate();

    // Find guards where civilIdExpiryDate, passportExpiryDate or drivingLicenceExpiryDate
    // is either already expired (<= today) OR will expire in exactly 7 days
    const guardsWithExpiredDocs = await Guard.find({
      isDeleted: 0,
      $or: [
        // Expired already
        { civilIdExpiryDate: { $lte: today } },
        { passportExpiryDate: { $lte: today } },
        { drivingLicenceExpiryDate: { $lte: today } },
        // Expiring in exactly 7 days
        { civilIdExpiryDate: { $eq: sevenDaysFromToday } },
        { passportExpiryDate: { $eq: sevenDaysFromToday } },
        { drivingLicenceExpiryDate: { $eq: sevenDaysFromToday } },
      ],
    })
      .populate("user", "name companyId")
      .lean();

    console.log(`[GuardDocumentExpiry] Found ${guardsWithExpiredDocs.length} guards with potential document expiry warnings`);

    const expiredDocuments: ExpiredDocument[] = [];

    for (const guard of guardsWithExpiredDocs) {
      const guardUser = guard.user as any;

      if (!guardUser || !guardUser.companyId) continue;

      // Helper function to check document expiry status
      const checkDocStatus = (expiryDate: Date | undefined | null, docType: string) => {
        if (!expiryDate) return;
        const expMoment = moment(expiryDate).startOf("day");

        if (expMoment.isBefore(today)) {
          expiredDocuments.push({
            guardId: guardUser._id.toString(),
            guardName: guardUser.name,
            companyId: guardUser.companyId.toString(),
            documentType: docType,
            expiryDate: expiryDate,
            status: "expired",
          });
        } else if (expMoment.isSame(today, "day")) {
          expiredDocuments.push({
            guardId: guardUser._id.toString(),
            guardName: guardUser.name,
            companyId: guardUser.companyId.toString(),
            documentType: docType,
            expiryDate: expiryDate,
            status: "expired_today",
          });
        } else if (expMoment.isSame(sevenDaysFromToday)) {
          expiredDocuments.push({
            guardId: guardUser._id.toString(),
            guardName: guardUser.name,
            companyId: guardUser.companyId.toString(),
            documentType: docType,
            expiryDate: expiryDate,
            status: "expiring_soon",
          });
        }
      };

      checkDocStatus(guard.civilIdExpiryDate, "Civil ID");
      checkDocStatus(guard.passportExpiryDate, "Passport");
      checkDocStatus(guard.drivingLicenceExpiryDate, "Driving Licence");
    }

    // Send notifications for each document
    for (const expiredDoc of expiredDocuments) {
      try {
        // Get company user
        const companyUser = await User.findOne({
          _id: expiredDoc.companyId,
          userType: UserType.COMPANY,
          isDeleted: 0,
        });

        const formattedDate = moment(expiredDoc.expiryDate).format("DD/MM/YYYY");
        const docName = expiredDoc.documentType;

        let companyTitle: string;
        let guardTitle: string;
        let companyMessage: string;
        let guardMessage: string;

        if (expiredDoc.status === "expiring_soon") {
          companyTitle = `${docName} Expiry Reminder`;
          guardTitle = `${docName} Expiry Reminder`;
          companyMessage = `${expiredDoc.guardName}'s ${docName} will expire on ${formattedDate}. Please complete the renewal process before the expiry date and submit the updated document once renewed.`;
          guardMessage = `Your ${docName} will expire on ${formattedDate}. Please complete the renewal process before the expiry date and submit the updated document once renewed.`;
        } else {
          companyTitle = `${docName} Expired – Immediate Action Required`;
          guardTitle = `${docName} Expired – Immediate Action Required`;
          companyMessage = `${expiredDoc.guardName}'s ${docName} expired on ${formattedDate}. Please complete the renewal process immediately and submit the updated document once renewed.`;
          guardMessage = `Your ${docName} expired on ${formattedDate}. Please complete the renewal process immediately and submit the updated document once renewed.`;
        }

        // Determine notification type
        const notificationType = (expiredDoc.status === "expired" || expiredDoc.status === "expired_today")
          ? NotificationType.DOCUMENT_EXPIRED_REMINDER
          : NotificationType.DOCUMENT_EXPIRY_REMINDER;

        // Send to Company
        if (companyUser) {
          await sendNotification({
            senderId: expiredDoc.guardId,
            recipientId: companyUser._id.toString(),
            notificationType,
            title: companyTitle,
            message: companyMessage,
            guardId: expiredDoc.guardId,
            documentName: expiredDoc.documentType,
          });
          console.log(`[GuardDocumentExpiry] Sent notification to Company (${expiredDoc.status}) for ${expiredDoc.guardName}'s ${expiredDoc.documentType}`);
        }

        // Send to Guard
        await sendNotification({
          senderId: expiredDoc.companyId,
          recipientId: expiredDoc.guardId,
          notificationType,
          title: guardTitle,
          message: guardMessage,
          guardId: expiredDoc.guardId,
          documentName: expiredDoc.documentType,
        });
        console.log(`[GuardDocumentExpiry] Sent notification to Guard (${expiredDoc.status}) for ${expiredDoc.guardName}'s ${expiredDoc.documentType}`);
      } catch (error) {
        console.error(`[GuardDocumentExpiry] Failed to send notification for ${expiredDoc.guardName}'s ${expiredDoc.documentType}:`, error);
      }
    }

    console.log(`[GuardDocumentExpiry] Processed ${expiredDocuments.length} document notifications`);

  } catch (error) {
    console.error("[GuardDocumentExpiry] Error processing guard document expiry:", error);
  }
};

export const initializeGuardDocumentExpiryCron = () => {
  // Run every 24 hours at midnight UTC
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
  console.log("✅ Guard document expiry cron initialized (runs every 24 hours at midnight UTC)");
};
