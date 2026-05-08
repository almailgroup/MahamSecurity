import cron from "node-cron";
import moment from "moment";
import { complain } from "../models/complainModel";
import { User } from "../models/userModel";
import { ComplainHistoryAction, ComplainStatus, ComplainType, UserType } from "../utils/enum";
import { sendComplainEscalatedNotification } from "../utils/helper/notificationHelper";
import { addComplainAuditLog } from "../utils/helper/complainHistoryHelper";

const escalateSupervisorAssignedComplaintsToCompany = async () => {
  try {
    const cutoffTime = moment.utc().subtract(48, "hour").toDate();

    const pendingComplaints = await complain.find({
      isDeleted: 0,
      status: 1,
      assignTo: { $ne: null },
      assignType: UserType.SUPERVISOR,
      complainType: ComplainType.GUARD,
      createdAt: { $lte: cutoffTime },
    });

    for (const complaintDoc of pendingComplaints) {
      const assignedSupervisor = await User.findOne({
        _id: complaintDoc.assignTo,
        isDeleted: 0,
      }).select("_id userType companyId");

      if (
        assignedSupervisor &&
        assignedSupervisor.userType === UserType.SUPERVISOR &&
        assignedSupervisor.companyId
      ) {
        const previousAssigneeId = complaintDoc.assignTo?.toString();
        const previousStatus = complaintDoc.status ?? ComplainStatus.PENDING;
        complaintDoc.assignTo = assignedSupervisor.companyId as any;
        complaintDoc.assignType = UserType.COMPANY;
        complaintDoc.status = ComplainStatus.ESCALATE;
        complaintDoc.escalatedAt = new Date();
        await complaintDoc.save();

        await addComplainAuditLog({
          complainId: complaintDoc._id,
          actionBy: {
            user: assignedSupervisor._id,
            userType: UserType.SUPERVISOR,
          },
          actionAssign: {
            user: assignedSupervisor.companyId as any,
            userType: UserType.COMPANY,
          },
          fromStatus: previousStatus,
          toStatus: ComplainStatus.ESCALATE,
          action: ComplainHistoryAction.AUTO_ESCALATED_TO_COMPANY,
        });

        if (complaintDoc.userId && previousAssigneeId) {
          await sendComplainEscalatedNotification({
            senderId: previousAssigneeId,
            recipientId: complaintDoc.userId.toString(),
            recipientType: UserType.GUARD,
            senderType: UserType.SUPERVISOR,
            complainId: complaintDoc._id.toString(),
          });
        }
      }
    }
  } catch (error) {
    console.error("Error in complaint escalation cron:", error);
  }
};

export const initializeComplainEscalationCron = () => {
  cron.schedule(
    "*/30 * * * *",
    async () => {
      await escalateSupervisorAssignedComplaintsToCompany();
    },
    {
      scheduled: true,
      timezone: "UTC",
    }
  );

  console.log("Complaint escalation cron initialized to run every 2 minutes (UTC) for testing");
};
