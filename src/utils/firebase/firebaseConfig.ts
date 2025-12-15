import notification from "firebase-admin";
import serviceAccount from "./firebaseToken.json";

notification.initializeApp({
    credential: notification.credential.cert(serviceAccount as notification.ServiceAccount),
});

export default notification;
