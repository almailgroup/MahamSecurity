import { Server, Socket } from 'socket.io'
// import { socketProvider } from './socketProvider';
// import { AppString } from '../utils/common/AppString';
// import { verifyJwtToken } from '../utils/commonUtils';
// import { throwError } from '../utils/common';
// import mongoose from 'mongoose';
// import { Patient } from '../models/patientModel';
// import { Doctor } from '../models/doctorModel';
// import { Admin } from '../models/adminModel';
// import { userLogoutSocketEvent } from '../socket/socket/commonHandler';
// import { checkAdminToeknInRedis, checkToeknInRedis } from '../middlewares/jwtAuth';


// Manage socket from here...
function socketConnectionHandler(io: Server) {
    // Making Io instance for socket
    io.use(async (socket: Socket, next: Function) => {
        try {
            const authToken = socket.handshake.auth.token || socket.handshake.headers.authorization;
            if (authToken) {
                //             const decodedToken = verifyJwtToken(authToken)
                //             if (decodedToken) {
                //                 if (!mongoose.Types.ObjectId.isValid(decodedToken.id)) {
                //                     return throwError(AppString.token_miss_match)
                //                 } else {
                //                     const adminData = await Admin.findOne({ _id: new mongoose.Types.ObjectId(decodedToken.id), status: 1, isDeleted: 0 })
                //                     if (adminData) {
                //                         const isValid = await checkAdminToeknInRedis(authToken, decodedToken.id);
                //                         if (!isValid) return throwError(AppString.token_miss_match)
                //                         socket.data.userId = decodedToken.id; // Attach userId to the socket instance
                //                         return next();
                //                     } else {
                //                         const isValid = await checkToeknInRedis(authToken, decodedToken.id);
                //                         if (!isValid) return throwError(AppString.token_miss_match)
                //                         socket.data.userId = decodedToken.id; // Attach userId to the socket instance
                //                         return next();
                //                     }
                //                     // io.on('connection', (socket: Socket) => socketProvider(io, socket, decodedToken.id))
                //                 }
                //                 // next();
                //             } else {
                //                 return throwError(AppString.token_miss_match)
                //             }
            } else {
                next(new Error("AppString.token_not_found"));
            }
        } catch (err) {
            next(new Error("AppString.authentication_failed"));
        }
    })

    // io.on('connection', async (socket: Socket) => {
    //     const userId = socket.data.userId || "0";

    //     const user = await Patient.findById(userId) || await Doctor.findById(userId) || await Admin.findById(userId);
    //     if (!user) {
    //         console.log(`User not found for userId: ${userId}, disconnecting socket.`);
    //         socket.disconnect();
    //         return;
    //     }
    //     await userLogoutSocketEvent(userId.toString(), socket.id)
    //     socketProvider(io, socket, userId);
    // });
}

export { socketConnectionHandler }