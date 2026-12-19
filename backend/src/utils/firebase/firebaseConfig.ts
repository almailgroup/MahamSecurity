import fs from "fs";
import path from "path";
import notification from "firebase-admin";

// The Firebase admin key is a secret, so it is not stored in Git. Provide it either as
// FIREBASE_SERVICE_ACCOUNT (the key file as one line of JSON, or base64 of the file), or
// as firebaseToken.json saved next to this file on the server, or uploaded to the host as a
// secret file at /etc/secrets/firebaseToken.json.
function loadServiceAccount(): notification.ServiceAccount {
    const fromEnv = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
    if (fromEnv) {
        const json = fromEnv.startsWith("{") ? fromEnv : Buffer.from(fromEnv, "base64").toString("utf8");
        return JSON.parse(json);
    }

    const keyFiles = [
        path.join(__dirname, "firebaseToken.json"),
        // The compiled server runs from build/, so also look in the source folder.
        path.resolve(process.cwd(), "src/utils/firebase/firebaseToken.json"),
        // Render's "Secret Files" (backend/DEPLOY.md): uploaded files appear here.
        "/etc/secrets/firebaseToken.json",
    ];
    const keyFile = keyFiles.find((file) => fs.existsSync(file));
    if (keyFile) {
        return JSON.parse(fs.readFileSync(keyFile, "utf8"));
    }

    throw new Error(
        "Firebase admin key not found. Set FIREBASE_SERVICE_ACCOUNT or add src/utils/firebase/firebaseToken.json."
    );
}

notification.initializeApp({
    credential: notification.credential.cert(loadServiceAccount()),
});

export default notification;
