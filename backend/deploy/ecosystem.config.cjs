// pm2 settings for the backend on the Hostinger server.
// remote-deploy.sh and update-server.sh start it with MAHAM_APP_DIR and MAHAM_PM2_NAME set;
// backend/HOSTINGER.md explains the folders. The server reads its settings from
// <MAHAM_APP_DIR>/current/.env.
//   MAHAM_NODE   optional: the Node program to run it with (update-server.sh gives Maham its own
//                Node 22, so the other sites on the server keep theirs). Default: "node".
//   MAHAM_PORT   optional: the port, when it is not in .env (the live server's is set by pm2).
//   RUN_SCHEDULED_JOBS  passed on when set (off for a trial start beside the live server).
//   MAHAM_RELEASE_DIR   optional: run this release folder instead of "current" (the trial start).
const appDir = process.env.MAHAM_APP_DIR;
if (!appDir) throw new Error("MAHAM_APP_DIR is not set.");

const env = { MAHAM_RELEASE_ID: process.env.MAHAM_RELEASE_ID || "" };
if (process.env.MAHAM_PORT) env.PORT = process.env.MAHAM_PORT;
if (process.env.RUN_SCHEDULED_JOBS) env.RUN_SCHEDULED_JOBS = process.env.RUN_SCHEDULED_JOBS;
const logs = process.env.MAHAM_LOG_PREFIX || "pm2";

module.exports = {
    apps: [
        {
            name: process.env.MAHAM_PM2_NAME || "maham-api",
            // "current" always points at the live release, so a restart picks up the new one.
            cwd: process.env.MAHAM_RELEASE_DIR || `${appDir}/current`,
            script: "src/server.ts",
            interpreter: process.env.MAHAM_NODE || "node",
            // Settings from .env first, as the old "serve" command did; then TypeScript through tsx.
            node_args: "-r dotenv/config --import tsx",
            exec_mode: "fork",
            instances: 1,
            autorestart: true,
            restart_delay: 3000,
            // The server stops cleanly on SIGINT: it finishes requests and closes its connections.
            kill_timeout: 15000,
            time: true,
            // MAHAM_RELEASE_ID is shown by /health, so the deploy knows which release is answering.
            env,
            // One file each, without pm2's process number in the name, so the scripts find them.
            merge_logs: true,
            out_file: `${appDir}/shared/logs/${logs}-out.log`,
            error_file: `${appDir}/shared/logs/${logs}-error.log`,
        },
    ],
};
