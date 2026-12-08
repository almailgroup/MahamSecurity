package solutions.maham.core.session

import kotlinx.serialization.SerializationException
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.Json
import solutions.maham.core.model.User
import solutions.maham.core.network.ApiJson
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.core.storage.PreferenceStore

/**
 * What is kept of a session besides its tokens: the user and the permission keys of the
 * user's role, so that a cold start can show the right screens before the network answers.
 */
class SessionStorage(
    private val store: PreferenceStore,
    private val json: Json = ApiJson,
) {
    /** The stored user, or null when there is none or it can no longer be read. */
    suspend fun user(): User? = decode(PreferenceKeys.USER) { json.decodeFromString(User.serializer(), it) }

    suspend fun saveUser(user: User) {
        store.putString(PreferenceKeys.USER, json.encodeToString(User.serializer(), user))
    }

    suspend fun permissions(): Set<String> =
        decode(PreferenceKeys.ROLE_PERMISSION_LIST) { json.decodeFromString(KEY_LIST, it) }.orEmpty().toSet()

    suspend fun savePermissions(keys: Collection<String>) {
        store.putString(PreferenceKeys.ROLE_PERMISSION_LIST, json.encodeToString(KEY_LIST, keys.toList()))
    }

    /** The last reasons typed to reject a request, newest first; none when nothing can be read. */
    suspend fun recentReasons(): List<String> =
        decode(PreferenceKeys.RECENT_REJECT_REASONS) { json.decodeFromString(KEY_LIST, it) }.orEmpty()

    suspend fun saveRecentReasons(reasons: List<String>) {
        store.putString(PreferenceKeys.RECENT_REJECT_REASONS, json.encodeToString(KEY_LIST, reasons))
    }

    /**
     * Removes everything that belongs to the signed-in user, also what later features store
     * under their own keys. The device settings in [PreferenceKeys.KEPT_AT_SIGN_OUT] stay.
     */
    suspend fun clear() {
        store.removeAllExcept(PreferenceKeys.KEPT_AT_SIGN_OUT)
    }

    private suspend fun <T> decode(key: String, read: (String) -> T): T? {
        val text = store.string(key) ?: return null
        return try {
            read(text)
        } catch (_: SerializationException) {
            null
        } catch (_: IllegalArgumentException) {
            null
        }
    }

    private companion object {
        val KEY_LIST = ListSerializer(String.serializer())
    }
}
