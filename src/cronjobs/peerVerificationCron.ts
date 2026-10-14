import cron from "node-cron";
import { markExpiredPeerVerifications } from "../utils/helper/peerVerificationHelper";

let isPeerVerificationCronRunning = false;

const processPeerVerifications = async () => {
  if (isPeerVerificationCronRunning) return;
  isPeerVerificationCronRunning = true;
  try {
    await markExpiredPeerVerifications();
  } catch (error) {
    console.error("Error in peer verification cron:", error);
  } finally {
    isPeerVerificationCronRunning = false;
  }
};

export const initializePeerVerificationCron = () => {
  cron.schedule("*/10 * * * *", () => {
    void processPeerVerifications();
  });
  console.log("Peer verification cron initialized (every 10 minutes)");
};
