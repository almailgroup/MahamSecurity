import cron from "node-cron";
import {
  markMissedSelfieReminders,
  sendDueSelfieReminders,
} from "../utils/helper/selfieReminderHelper";

let isSelfieReminderCronRunning = false;

const processSelfieReminders = async () => {
  if (isSelfieReminderCronRunning) {
    console.log("Selfie reminder cron skipped: previous run still in progress");
    return;
  }

  isSelfieReminderCronRunning = true;
  try {
    await sendDueSelfieReminders();
    await markMissedSelfieReminders();
  } catch (error) {
    console.error("Error in selfie reminder cron:", error);
  } finally {
    isSelfieReminderCronRunning = false;
  }
};

export const initializeSelfieReminderCron = () => {
  cron.schedule("*/1 * * * *", () => {
    void processSelfieReminders();
  });
  console.log("Selfie reminder cron initialized (every 1 minute)");
};
