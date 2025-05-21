import { startAutoCheckoutJob, stopAutoCheckoutJob } from './autoCheckout';

export const initializeCronJobs = () => {
    // Start the auto checkout job
    startAutoCheckoutJob();
    console.log('Auto checkout cronjob started');
};

export const stopCronJobs = () => {
    // Stop the auto checkout job
    stopAutoCheckoutJob();
    console.log('Auto checkout cronjob stopped');
}; 