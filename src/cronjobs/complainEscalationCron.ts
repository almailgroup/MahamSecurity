import cron from "node-cron";
import moment from "moment";
import { complain } from "../models/complainModel";
import { User } from "../models/userModel";
import { UserType } from "../utils/enum";
import { sendComplainEscalatedNotification } from "../utils/helper/notificationHelper";

const escalateSupervisorAssignedComplaintsToCompany = async () => {
  try {
    const cutoffTime = moment.utc().subtract(1, "hour").toDate();

    const pendingComplaints = await complain.find({
      isDeleted: 0,
      status: 1,
      assignTo: { $ne: null },
      assignType: 2,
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
        complaintDoc.assignTo = assignedSupervisor.companyId;
        complaintDoc.assignType = 1; // company
        complaintDoc.escalatedAt = new Date();
        await complaintDoc.save();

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
    "*/2 * * * *",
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

