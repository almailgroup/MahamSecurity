import { startAutoCheckoutJob, stopAutoCheckoutJob } from "./autoCheckout";
import { initializeDailyAttendanceCron } from "./dailyAttendanceCronService";
import { initializeTaskSchedulerCron } from "./taskScheduler";

export const initializeCronJobs = () => {
    // Start the auto checkout job
    startAutoCheckoutJob();
    initializeDailyAttendanceCron();
    initializeTaskSchedulerCron();
};

export const stopCronJobs = () => {
    // Stop the auto checkout job
    stopAutoCheckoutJob();
    // stopDailyAttendanceCron();
};
