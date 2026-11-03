import { startAutoCheckoutJob, stopAutoCheckoutJob } from "./autoCheckout";
import { initializeDailyAttendanceCron } from "./dailyAttendanceCronService";
import { initializeSalaryCalculationCron } from "./salaryCalculationCron";
import { initializeSelfieReminderCron } from "./selfieReminderCron";
import { initializePeerVerificationCron } from "./peerVerificationCron";
import { initializeTaskSchedulerCron } from "./taskScheduler";
import { initializeComplainEscalationCron } from "./complainEscalationCron";
import { initializeUnsubscribeExpiredTokensCron } from "./unsubscribeExpiredTokens";
import { initializeProfileUpdateRequestCron } from "./profileUpdateRequestCron";
import { initializeSupportTicketRemiderCron } from "./supportTicketCron";
import { initializeLeavePendingReminderCron } from "./leavePendingReminderCron";
import { initializeLeaveEscalationCron } from "./leaveEscalationCron";
import { initializeAttendanceApprovalEscalationCron } from "./attendanceApprovalEscalationCron";
import { initializeLeaveYearResetCron } from "./leaveYearResetCron";
import { initializeTaskReminderCron } from "./taskReminderCron";
import { initializeGuardDocumentExpiryCron } from "./guardDocumentExpiryCron";
import { initializeIncidentReminderCron } from "./incidentReminderCron";
import { initializeDeliveryReminderCron } from "./deliveryReminderCron";

export const initializeCronJobs = () => {
    startAutoCheckoutJob();
    initializeDailyAttendanceCron();
    initializeTaskSchedulerCron();
    initializeUnsubscribeExpiredTokensCron();
    initializeSalaryCalculationCron();
    initializeComplainEscalationCron();
    initializeSelfieReminderCron();
    initializePeerVerificationCron();
    initializeProfileUpdateRequestCron();
    initializeSupportTicketRemiderCron();
    initializeLeavePendingReminderCron();
    initializeLeaveEscalationCron();
    initializeAttendanceApprovalEscalationCron();
    initializeLeaveYearResetCron();
    initializeTaskReminderCron();
    initializeGuardDocumentExpiryCron();
    initializeIncidentReminderCron();
    initializeDeliveryReminderCron();
};

export const stopCronJobs = () => {
    // Stop the auto checkout job
    stopAutoCheckoutJob();
    // stopDailyAttendanceCron();
};
