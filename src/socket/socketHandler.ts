import { Server, Socket } from 'socket.io'
import { verifyUserFromToken } from '../middlewares/jwtAuth';
import { throwError } from '../utils/handler/errorHandler';
import mongoose from 'mongoose';
import { socketProvider } from './socketProvider';

// Manage socket from here...
function socketConnectionHandler(io: Server) {
    io.use(async (socket: Socket, next: Function) => {
        try {
            const authToken = socket.handshake.auth.token || socket.handshake.headers.authorization;
            if (authToken) {
                console.log(authToken);
                const decodedToken = await verifyUserFromToken(authToken)
                if (decodedToken) {
                    console.log(decodedToken);
                    if (!mongoose.Types.ObjectId.isValid(decodedToken._id)) {
                        return throwError("AppString.token_miss_match")
                    } else {
                        socket.data.userId = decodedToken._id.toString(); // Attach userId to the socket instance
                        return next();
                    }
                } else {
                    return throwError("AppString.token_miss_match")
                }
            } else {
                next(new Error("AppString.token_not_found"));
            }
        } catch (err) {
            next(new Error("AppString.authentication_failed"));
        }
    })

    io.on('connection', async (socket: Socket) => {
        const userId = socket.data.userId || "0";
        socketProvider(io, socket, userId);
    });
}

export { socketConnectionHandler }