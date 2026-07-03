import { startAutoCheckoutJob, stopAutoCheckoutJob } from "./autoCheckout";
import { initializeDailyAttendanceCron } from "./dailyAttendanceCronService";
import { initializeSelfieAbsentCron } from "./selfieAbsentCron";
import { initializeSalaryCalculationCron } from "./salaryCalculationCron";
import { initializeSelfieReminderCron } from "./selfieReminderCron";
import { initializeTaskSchedulerCron } from "./taskScheduler";
import { initializeComplainEscalationCron } from "./complainEscalationCron";
import { initializeUnsubscribeExpiredTokensCron } from "./unsubscribeExpiredTokens";
import { initializeProfileUpdateRequestCron } from "./profileUpdateRequestCron";
import { initializeSupportTicketRemiderCron } from "./supportTicketCron";
import { initializeLeavePendingReminderCron } from "./leavePendingReminderCron";
import { initializeLeaveYearResetCron } from "./leaveYearResetCron";
import { initializeTaskReminderCron } from "./taskReminderCron";

export const initializeCronJobs = () => {
    startAutoCheckoutJob();
    initializeDailyAttendanceCron();
    initializeTaskSchedulerCron();
    initializeUnsubscribeExpiredTokensCron();
    initializeSalaryCalculationCron();
    initializeComplainEscalationCron();
    initializeSelfieReminderCron();
    initializeSelfieAbsentCron();
    initializeProfileUpdateRequestCron();
    initializeSupportTicketRemiderCron();
    initializeLeavePendingReminderCron();
    initializeLeaveYearResetCron();
    initializeTaskReminderCron();
};

export const stopCronJobs = () => {
    // Stop the auto checkout job
    stopAutoCheckoutJob();
    // stopDailyAttendanceCron();
};
