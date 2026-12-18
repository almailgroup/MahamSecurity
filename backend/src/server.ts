import { createServer } from "http";
import { config } from "dotenv";
import { verifyEnv } from "./utils/config/envValidator";
verifyEnv();
import { app } from "./app";
import { ENV } from "./utils/config/envConfig";
import redisClient from "./utils/helper/redisHelper";
import { Server } from "socket.io";
import { socketConnectionHandler } from "./socket/socketHandler";
import { User } from "./models/userModel";
import { bcryptPassword } from "./utils/helper/passwordHelper";
import { UserType } from "./utils/enum";
import { initializeCronJobs } from "./cronjobs";
import { ensureSystemPermissions } from "./utils/helper/permissionSeeder";
import { t } from "i18next"

config()

// Create main App server
const server = createServer(app);
const io = new Server(server);

/*
 * First start only: create the platform admin when the database has none. The details come from
 * the server's settings, never from the code (a password written here was readable by anyone with
 * the code). Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD (optionally INITIAL_ADMIN_NAME and
 * INITIAL_ADMIN_MOBILE) for the first start, then remove them. Has no effect once an admin exists.
 */
async function initializeSuperAdmin() {
    const admin = await User.findOne({ userType: UserType.ADMIN });
    if (admin) return;

    const email = process.env.INITIAL_ADMIN_EMAIL?.trim();
    const password = process.env.INITIAL_ADMIN_PASSWORD;
    if (!email || !password || password.length < 12) {
        console.warn(
            "No admin account exists. Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD (12+ characters) and restart to create one."
        );
        return;
    }
    await User.create({
        name: process.env.INITIAL_ADMIN_NAME?.trim() || "Admin",
        email,
        ...(process.env.INITIAL_ADMIN_MOBILE?.trim() ? { mobile: process.env.INITIAL_ADMIN_MOBILE.trim() } : {}),
        password: bcryptPassword(password),
        userType: UserType.ADMIN,
    });
}

server.listen(ENV.PORT, () => {
    redisClient.on('connect', () => console.log(t("redis.connection_established")))
    socketConnectionHandler(io)
    import('./db/mongoDbClient')
    console.log(t("server.connection_established"));
    initializeSuperAdmin()
    ensureSystemPermissions().catch((error) => console.error("Permission seeding failed:", error?.message))
    let env = ENV.NODE_ENV ?? '';
    // Summon Env variables
    if (env == "production" || env == "staging") {
        initializeCronJobs();
    }
});

export { server, io };
