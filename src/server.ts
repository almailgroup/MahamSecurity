import { createServer } from "http";
import { config } from "dotenv";
import { verifyEnv } from "./utils/config/envValidator";
verifyEnv()
import { app } from "./app";
import { ENV } from "./utils/config/envConfig";
import { AppString } from "./utils/common/AppString";
import redisClient from "./utils/helper/redisHelper";
// import { Admin } from "./models/adminModel";
import { Server } from "socket.io";
import { socketConnectionHandler } from "./socket/socketHandler";
import { insertTimezones } from "./models/timezoneModel";
import { insertTimeFormats } from "./models/timeFormatModel";
import { insertDateFormats } from "./models/dateFormatModel";
import { User } from "./models/userModel";
import { bcryptPassword } from "./utils/helper/passwordHelper";
import { UserType } from "./utils/enum";
import { initializeCronJobs } from "./cronjobs";
config()

// Create main App server
const server = createServer(app)
const io = new Server(server);

// async function initializeSuperAdmin() {
//     const admin = await User.findOne({ hasSubAdmin: 0 })
//     if (!admin) {
//         const hasPwd = bcryptPassword("Admin@123")
//         await User.create({
//             name: "Super Admin",
//             email: "saas@admin.com",
//             mobile:"+91 8141362869",
//             password: hasPwd,
//             userType:UserType.ADMIN
//         })
//     }
// }

server.listen(ENV.PORT, () => {
    redisClient.on('connect', () => console.log(AppString.redis_connection_established))
    redisClient.on('error', () => console.error(AppString.failure_redis_connection))
    // socketConnectionHandler(io)
    import('./db/mongoDbClient')
    console.log(AppString.server_connection_established)
    // initializeSuperAdmin()
    let env = ENV.NODE_ENV ?? '';
    console.log(env);
    // Summon Env variables
    if (env == 'production') initializeCronJobs()

})

export { server, io }
