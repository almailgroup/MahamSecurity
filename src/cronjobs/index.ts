import { startAutoCheckoutJob, stopAutoCheckoutJob } from "./autoCheckout";
import { initializeDailyAttendanceCron } from "./dailyAttendanceCronService";
import { initializeSelfieAbsentCron } from "./selfieAbsentCron";
import { initializeSalaryCalculationCron } from "./salaryCalculationCron";
import { initializeSelfieReminderCron } from "./selfieReminderCron";
import { initializeTaskSchedulerCron } from "./taskScheduler";
import { initializeComplainEscalationCron } from "./complainEscalationCron";
import { initializeUnsubscribeExpiredTokensCron } from "./unsubscribeExpiredTokens";
import { initializeProfileUpdateRequestCron } from "./profileUpdateRequestCron";
import { initializeSupportTicketSlaCron } from "./supportTicketSlaCron";

export const initializeCronJobs = () => {
    // Start the auto checkout job
    startAutoCheckoutJob();
    initializeDailyAttendanceCron();
    initializeTaskSchedulerCron();
    initializeUnsubscribeExpiredTokensCron();
    initializeSalaryCalculationCron();
    initializeComplainEscalationCron();
    initializeSelfieReminderCron();
    initializeSelfieAbsentCron();
    initializeProfileUpdateRequestCron();
    initializeSupportTicketSlaCron();
};

export const stopCronJobs = () => {
    // Stop the auto checkout job
    stopAutoCheckoutJob();
    // stopDailyAttendanceCron();
};
