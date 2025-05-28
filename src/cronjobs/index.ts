import { startAutoCheckoutJob, stopAutoCheckoutJob } from './autoCheckout';
import { initializeDailyAttendanceCron } from './dailyAttendanceCronService';
export const initializeCronJobs = () => {
    // Start the auto checkout job
    startAutoCheckoutJob();
    initializeDailyAttendanceCron();
};

export const stopCronJobs = () => {
    // Stop the auto checkout job
    stopAutoCheckoutJob();
    // stopDailyAttendanceCron();
}; 