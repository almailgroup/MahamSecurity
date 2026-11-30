package solutions.maham.core.session

import java.util.UUID
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.core.storage.PreferenceStore

/**
 * Where push tokens come from. The push integration implements it; until one is bound the app
 * signs in without a push token, which the server accepts.
 */
interface PushTokenSource {

    /** The current token, or null when none could be obtained. Retries belong in here. */
    suspend fun token(): String?

    /** Deletes the token on the device so that the next sign-in registers a fresh one. */
    suspend fun delete()
}

/**
 * The device as the server sees it: a random id made on first use and kept for the life of
 * the installation, and the push token when a [PushTokenSource] exists.
 *
 * The Flutter app sends the firmware build label as the device id, which many phones share;
 * the server keys push tokens by user and device id, so two such phones of one user overwrite
 * each other. A per-installation id fixes that.
 */
class InstallationDeviceIdentity(
    private val store: PreferenceStore,
    private val pushTokens: PushTokenSource? = null,
) : DeviceIdentity {

    private val mutex = Mutex()

    // Sign-out must send the id that sign-in sent, even if the store could not write it.
    private var id: String? = null

    override suspend fun deviceId(): String = mutex.withLock {
        id ?: (store.string(PreferenceKeys.DEVICE_ID)?.takeIf { it.isNotBlank() } ?: newId()).also { id = it }
    }

    private suspend fun newId(): String =
        UUID.randomUUID().toString().also { store.putString(PreferenceKeys.DEVICE_ID, it) }

    override suspend fun pushToken(): String? = pushTokens?.token()

    override suspend fun deletePushToken() {
        pushTokens?.delete()
    }
}
