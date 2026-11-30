package solutions.maham.data

import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.util.concurrent.Executor
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.TokenStore

/**
 * The session tokens, sealed with a [TokenCipher] and kept in one private file.
 *
 * The HTTP layer reads on every request and from its own threads, so the pair is held in
 * memory: the file is read once, on the first call, and that call should come from a
 * background thread at start-up. Writing and clearing change the memory copy at once and hand
 * the file work to [writer], because sealing with a Keystore key is too slow for the main
 * thread, which is where a sign-in ends.
 *
 * @param writer must run its tasks one at a time and in order, so that the file always ends
 *   up with the last change.
 */
class EncryptedTokenStore(
    private val file: File,
    private val cipher: TokenCipher,
    private val writer: Executor,
) : TokenStore {

    private val lock = Any()
    private var loaded = false
    private var tokens: AuthTokens? = null

    override fun read(): AuthTokens? = synchronized(lock) {
        if (!loaded) {
            tokens = load()
            loaded = true
        }
        tokens
    }

    override fun write(tokens: AuthTokens) {
        synchronized(lock) {
            this.tokens = tokens
            loaded = true
            // Queued under the lock so that the file work keeps the order of the calls.
            writer.execute { persist(tokens) }
        }
    }

    override fun clear() {
        synchronized(lock) {
            tokens = null
            loaded = true
            writer.execute { erase() }
        }
    }

    private fun load(): AuthTokens? {
        if (!file.exists()) return null
        return try {
            val stored = Json.decodeFromString(StoredTokens.serializer(), cipher.open(file.readBytes()).decodeToString())
            AuthTokens(stored.accessToken, stored.refreshToken).takeIf { stored.accessToken.isNotEmpty() }
        } catch (_: Exception) {
            // The Keystore reports trouble through several unrelated exception types. Whatever
            // the cause (a damaged file, a key lost with a device transfer), the file cannot
            // be opened any more; starting signed out with a fresh key is the way forward.
            erase()
            resetKey()
            null
        }
    }

    private fun persist(tokens: AuthTokens) {
        try {
            val plain = Json.encodeToString(StoredTokens.serializer(), StoredTokens(tokens.accessToken, tokens.refreshToken))
            writeReplacing(cipher.seal(plain.encodeToByteArray()))
        } catch (_: Exception) {
            // The session stays usable from memory. An older file must not outlive it, or the
            // next start would bring back tokens the server has replaced.
            erase()
        }
    }

    /** Writes beside the file and renames, so that a crash leaves the old or the new content. */
    private fun writeReplacing(content: ByteArray) {
        val pending = File(file.path + PENDING_SUFFIX)
        file.parentFile?.mkdirs()
        FileOutputStream(pending).use { output ->
            output.write(content)
            output.fd.sync()
        }
        if (!pending.renameTo(file)) {
            pending.delete()
            throw IOException("Could not replace the session file")
        }
    }

    private fun erase() {
        file.delete()
        File(file.path + PENDING_SUFFIX).delete()
    }

    private fun resetKey() {
        try {
            cipher.reset()
        } catch (_: Exception) {
            // A key that cannot be deleted is replaced or reused on the next write.
        }
    }

    @Serializable
    private class StoredTokens(val accessToken: String, val refreshToken: String)

    private companion object {
        const val PENDING_SUFFIX = ".pending"
    }
}
