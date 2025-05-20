import { autoCheckoutJob } from './autoCheckout';

export const initializeCronJobs = () => {
    // Start the auto checkout job
    autoCheckoutJob.start();
    console.log('Auto checkout cronjob started');
};

export const stopCronJobs = () => {
    // Stop the auto checkout job
    autoCheckoutJob.stop();
    console.log('Auto checkout cronjob stopped');
}; 