package solutions.maham.core.session

/**
 * What the server needs to know about this device to deliver push notifications to a session.
 * The app implements it; the repositories only pass the values on.
 */
interface DeviceIdentity {

    /**
     * A stable id of this installation. It ties the push token to the session at sign-in and
     * must be the same value at sign-out, where the server uses it to drop that token.
     */
    suspend fun deviceId(): String

    /**
     * The current push token, or null (or empty) when none could be obtained. The Flutter app
     * tries three times and then signs in without one; an implementation should not throw.
     */
    suspend fun pushToken(): String?

    /** Deletes the push token on the device so that the next sign-in registers a fresh one. */
    suspend fun deletePushToken()
}
