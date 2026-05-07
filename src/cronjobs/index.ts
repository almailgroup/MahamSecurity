import { startAutoCheckoutJob, stopAutoCheckoutJob } from "./autoCheckout";
import { initializeDailyAttendanceCron } from "./dailyAttendanceCronService";
import { initializeSalaryCalculationCron } from "./salaryCalculationCron";
import { initializeTaskSchedulerCron } from "./taskScheduler";
import { initializeComplainEscalationCron } from "./complainEscalationCron";
import { initializeUnsubscribeExpiredTokensCron } from "./unsubscribeExpiredTokens";

export const initializeCronJobs = () => {
    // Start the auto checkout job
    startAutoCheckoutJob();
    initializeDailyAttendanceCron();
    initializeTaskSchedulerCron();
    initializeUnsubscribeExpiredTokensCron();
    initializeSalaryCalculationCron();
    initializeComplainEscalationCron();
};

export const stopCronJobs = () => {
    // Stop the auto checkout job
    stopAutoCheckoutJob();
    // stopDailyAttendanceCron();
};
