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

async function initializeSuperAdmin() {
    const admin = await User.findOne({ userType: UserType.ADMIN });
    if (!admin) {
        const hasPwd = bcryptPassword("Admin@123");
        await User.create({
            name: "Super Admin",
            email: "saas@admin.com",
            mobile: "+91 8141362869",
            password: hasPwd,
            userType: UserType.ADMIN,
        });
    }
}

server.listen(ENV.PORT, () => {
    redisClient.on('connect', () => console.log(t("redis.connection_established")))
    redisClient.on('error', () => console.error(t("redis.failure_connection")))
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
