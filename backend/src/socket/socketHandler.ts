import { Server, Socket } from 'socket.io'
import { verifyUserFromToken } from '../middlewares/jwtAuth';
import { throwError } from '../utils/handler/errorHandler';
import mongoose from 'mongoose';
import { socketProvider } from './socketProvider';
import { t } from '../i18n/i18n';

// Manage socket from here...
function socketConnectionHandler(io: Server) {
    io.use(async (socket: Socket, next: Function) => {
        try {
            const authToken = socket.handshake.auth.token || socket.handshake.headers.authorization;
            if (authToken) {
                const decodedToken = await verifyUserFromToken(authToken);
                if (decodedToken) {
                    if (!mongoose.Types.ObjectId.isValid(decodedToken._id)) {
                        return throwError(t("auth.token_miss_match"))
                    } else {
                        socket.data.userId = decodedToken._id.toString(); // Attach userId to the socket instance
                        socket.data.userType = decodedToken.userType; // Used to check who may join which room
                        return next();
                    }
                } else {
                    return throwError(t("auth.token_miss_match"))
                }
            } else {
                next(new Error(t("auth.token_not_found")))
            }
        } catch (err) {
            next(new Error(t("auth.authentication_failed")));
        }
    });

    io.on("connection", async (socket: Socket) => {
        const userId = socket.data.userId || "0";
        socketProvider(io, socket, userId);
    });
}

export { socketConnectionHandler };
