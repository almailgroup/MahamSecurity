package solutions.maham.core.storage

import java.util.concurrent.ConcurrentHashMap

/**
 * The app's simple key-value preferences. Nothing secret goes in here; the session tokens live
 * in [solutions.maham.core.session.TokenStore].
 *
 * Writes are best effort: an implementation that cannot reach its file keeps the old value and
 * does not throw, so that a full disk never breaks a sign-in or a sign-out.
 */
interface PreferenceStore {

    suspend fun string(key: String): String?

    suspend fun boolean(key: String): Boolean?

    /** Stores [value], or removes the entry when it is null. */
    suspend fun putString(key: String, value: String?)

    /** Stores [value], or removes the entry when it is null. */
    suspend fun putBoolean(key: String, value: Boolean?)

    /** Removes every entry whose key is not in [keys], including entries of unknown features. */
    suspend fun removeAllExcept(keys: Set<String>)
}

/**
 * The preference keys this layer reads and writes. The names are the ones the Flutter app
 * uses, except [DEVICE_ID] and [PENDING_PUSH_TOKEN], which the Flutter app does not have.
 */
object PreferenceKeys {
    const val SHOW_INTRO = "show_intro"
    const val LANGUAGE_CODE = "language_code"
    const val NOTIFICATION_STATUS = "notification_status"
    const val THEME_MODE = "theme_mode"
    const val THEME_ACCENT = "primary_color_key"
    const val USER = "user"
    const val ROLE_PERMISSION_LIST = "rolePermissionList"
    const val DEVICE_ID = "device_id"

    /** A push token issued during the session that the server has not confirmed yet. */
    const val PENDING_PUSH_TOKEN = "pending_push_token"

    /** The last reasons the signed-in person typed to reject a request; the Flutter app has none. */
    const val RECENT_REJECT_REASONS = "recent_reject_reasons"

    /**
     * What a sign-out leaves in place. The Flutter app keeps the first three and loses the
     * theme, which its specification marks as unintended; the theme is a setting of the device,
     * not of the account, so it stays here. The device id must outlive the session because
     * the server keys the push token by it.
     */
    val KEPT_AT_SIGN_OUT: Set<String> =
        setOf(SHOW_INTRO, LANGUAGE_CODE, NOTIFICATION_STATUS, THEME_MODE, THEME_ACCENT, DEVICE_ID)
}

class InMemoryPreferenceStore : PreferenceStore {
    private val values = ConcurrentHashMap<String, Any>()

    override suspend fun string(key: String): String? = values[key] as? String

    override suspend fun boolean(key: String): Boolean? = values[key] as? Boolean

    override suspend fun putString(key: String, value: String?) = put(key, value)

    override suspend fun putBoolean(key: String, value: Boolean?) = put(key, value)

    override suspend fun removeAllExcept(keys: Set<String>) {
        values.keys.retainAll(keys)
    }

    private fun put(key: String, value: Any?) {
        if (value == null) values.remove(key) else values[key] = value
    }
}
