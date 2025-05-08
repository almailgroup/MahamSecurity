import { createServer } from "http";
import { config } from "dotenv";
// Summon Env variables
config()
import { verifyEnv } from "./utils/config/envValidator";
verifyEnv()
import { app } from "./app";
import { ENV } from "./utils/config/envConfig";
import { AppString } from "./utils/common/AppString";
import redisClient from "./utils/helper/redisHelper";
// import { Admin } from "./models/adminModel";
import initializeCronjobs from "./controllers/common/cronJobController";
import { Server } from "socket.io";
import { socketConnectionHandler } from "./socket/socketHandler";
import { insertTimezones } from "./models/timezoneModel";
import { insertTimeFormats } from "./models/timeFormatModel";
import { insertDateFormats } from "./models/dateFormatModel";

// Create main App server
const server = createServer(app)
const io = new Server(server);

// async function initializeSuperAdmin() {
//     const admin = await Admin.findOne({ hasSubAdmin: 0 })
//     if (!admin) {
//         const hasPwd = bcryptPassword("Saas@123")
//         await Admin.create({
//             name: "Super Admin",
//             email: "saas@admin.com",
//             password: hasPwd,
//         })
//     }
// }
(async () => {
    await insertTimezones();
    await insertTimeFormats();
    await insertDateFormats();
})();

server.listen(ENV.PORT, () => {
    redisClient.on('connect', () => console.log(AppString.redis_connection_established))
    redisClient.on('error', () => console.error(AppString.failure_redis_connection))
    // socketConnectionHandler(io)
    import('./db/mongoDbClient')
    console.log(AppString.server_connection_established)
    // initializeSuperAdmin()
    let env= ENV.NODE_ENV ?? '';
    if(env=='production') initializeCronjobs()

})

export { server, io }
