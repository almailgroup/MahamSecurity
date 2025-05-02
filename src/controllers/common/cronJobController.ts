import cron from "node-cron";

const testingCronjob = () => {
  cron.schedule("* * * * *", async () => {
    try {
      console.log("Testing cron job");
    } catch (error) {
      console.error("Error in deleting pending appointments:", error);
    }
  });
};

const initializeCronjobs = () => {
  testingCronjob();
}

export default initializeCronjobs