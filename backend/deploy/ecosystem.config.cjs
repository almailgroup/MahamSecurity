// pm2 settings for the backend on the Hostinger server.
// remote-deploy.sh starts it with MAHAM_APP_DIR and MAHAM_PM2_NAME set; backend/HOSTINGER.md
// explains the folders. The server reads its settings from <MAHAM_APP_DIR>/current/.env.
const appDir = process.env.MAHAM_APP_DIR;
if (!appDir) throw new Error("MAHAM_APP_DIR is not set.");

module.exports = {
    apps: [
        {
            name: process.env.MAHAM_PM2_NAME || "maham-api",
            // "current" always points at the live release, so a restart picks up the new one.
            cwd: `${appDir}/current`,
            script: "src/server.ts",
            interpreter: "node",
            node_args: "--import tsx",
            exec_mode: "fork",
            instances: 1,
            autorestart: true,
            restart_delay: 3000,
            // The server stops cleanly on SIGINT: it finishes requests and closes its connections.
            kill_timeout: 15000,
            time: true,
            // Shown by /health, so the deploy script knows which release is answering.
            env: { MAHAM_RELEASE_ID: process.env.MAHAM_RELEASE_ID || "" },
            out_file: `${appDir}/shared/logs/pm2-out.log`,
            error_file: `${appDir}/shared/logs/pm2-error.log`,
        },
    ],
};
