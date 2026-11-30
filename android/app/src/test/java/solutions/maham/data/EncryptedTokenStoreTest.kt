package solutions.maham.data

import java.io.File
import java.security.GeneralSecurityException
import java.util.concurrent.Executor
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import solutions.maham.core.session.AuthTokens

/** Stands in for the Android Keystore, which a JVM test does not have. */
private class TestKeySource : SecretKeySource {
    private var key: SecretKey? = null
    var discards = 0
        private set

    override fun key(): SecretKey =
        key ?: KeyGenerator.getInstance("AES").apply { init(256) }.generateKey().also { key = it }

    override fun discard() {
        key = null
        discards++
    }
}

private val DIRECT = Executor { it.run() }

class EncryptedTokenStoreTest {

    @get:Rule
    val folder = TemporaryFolder()

    private val file: File by lazy { File(folder.root, "session.bin") }
    private val keys = TestKeySource()
    private val tokens = AuthTokens("dummy-access-token", "dummy-refresh-token")

    private fun store(cipher: TokenCipher = AesGcmTokenCipher(keys), writer: Executor = DIRECT) =
        EncryptedTokenStore(file, cipher, writer)

    @Test
    fun `nothing stored reads as null`() {
        assertNull(store().read())
        assertFalse(file.exists())
    }

    @Test
    fun `tokens are still there after a restart`() {
        store().write(tokens)

        assertEquals(tokens, store().read())
    }

    @Test
    fun `the file holds neither token in readable form`() {
        store().write(tokens)

        val content = String(file.readBytes(), Charsets.ISO_8859_1)
        assertTrue(file.length() > 0)
        assertFalse(content.contains(tokens.accessToken))
        assertFalse(content.contains(tokens.refreshToken))
        assertFalse(content.contains("accessToken"))
    }

    @Test
    fun `a new pair replaces the old one`() {
        val store = store()
        store.write(tokens)
        val renewed = AuthTokens("dummy-access-token-2", "dummy-refresh-token-2")

        store.write(renewed)

        assertEquals(renewed, store.read())
        assertEquals(renewed, store().read())
    }

    @Test
    fun `clear removes the tokens and the file`() {
        val store = store()
        store.write(tokens)

        store.clear()

        assertNull(store.read())
        assertFalse(file.exists())
        assertNull(store().read())
    }

    @Test
    fun `reads are answered from memory after the first one`() {
        store().write(tokens)
        val store = store()
        assertEquals(tokens, store.read())

        file.delete()

        assertEquals(tokens, store.read())
    }

    @Test
    fun `a write before any read does not load the old file over it`() {
        store().write(tokens)
        val renewed = AuthTokens("dummy-access-token-2", "dummy-refresh-token-2")
        val store = store()

        store.write(renewed)

        assertEquals(renewed, store.read())
    }

    @Test
    fun `a file sealed with a lost key reads as signed out and is removed`() {
        store().write(tokens)
        val otherKeys = TestKeySource()

        val restored = store(cipher = AesGcmTokenCipher(otherKeys))

        assertNull(restored.read())
        assertFalse(file.exists())
        assertEquals("the useless key is dropped so that a fresh one is made", 1, otherKeys.discards)
    }

    @Test
    fun `a damaged file reads as signed out and is removed`() {
        store().write(tokens)
        val bytes = file.readBytes()
        bytes[bytes.size - 1] = (bytes[bytes.size - 1].toInt() xor 0x01).toByte()
        file.writeBytes(bytes)

        assertNull(store().read())
        assertFalse(file.exists())
    }

    @Test
    fun `a file that is not a sealed session reads as signed out`() {
        for (content in listOf(byteArrayOf(), byteArrayOf(1), byteArrayOf(9, 12, 0, 0), ByteArray(64) { 1 })) {
            file.writeBytes(content)

            assertNull(store().read())
            assertFalse(file.exists())
        }
    }

    @Test
    fun `the store works again after a lost key`() {
        store().write(tokens)
        keys.discard()
        val store = store()
        assertNull(store.read())

        store.write(tokens)

        assertEquals(tokens, store().read())
    }

    @Test
    fun `when sealing fails the session stays in memory and no older file is left behind`() {
        store().write(tokens)
        val renewed = AuthTokens("dummy-access-token-2", "dummy-refresh-token-2")
        val failing = object : TokenCipher by AesGcmTokenCipher(keys) {
            override fun seal(plain: ByteArray): ByteArray = throw GeneralSecurityException("no keystore")
        }
        val store = store(cipher = failing)

        store.write(renewed)

        assertEquals(renewed, store.read())
        assertFalse("the old pair must not come back at the next start", file.exists())
    }

    @Test
    fun `file work is handed to the writer and keeps the order of the calls`() {
        val queued = mutableListOf<Runnable>()
        val store = store(writer = { queued += it })

        store.write(tokens)
        store.clear()
        store.write(tokens)
        store.clear()

        assertNull("memory changes at once", store.read())
        assertFalse("nothing touches the file on the calling thread", file.exists())
        assertEquals(4, queued.size)

        queued.take(3).forEach(Runnable::run)
        assertTrue(file.exists())
        queued.last().run()
        assertFalse(file.exists())
    }

    @Test
    fun `tokens do not show in the rendered store value`() {
        assertFalse(tokens.toString().contains("dummy"))
    }

    @Test
    fun `the cipher opens what it sealed and uses a new nonce every time`() {
        val cipher = AesGcmTokenCipher(keys)
        val plain = "dummy session".encodeToByteArray()

        val first = cipher.seal(plain)
        val second = cipher.seal(plain)

        assertArrayEquals(plain, cipher.open(first))
        assertArrayEquals(plain, cipher.open(second))
        assertFalse(first.contentEquals(second))
    }

    @Test
    fun `the cipher refuses changed, truncated and foreign input`() {
        val cipher = AesGcmTokenCipher(keys)
        val sealed = cipher.seal("dummy session".encodeToByteArray())
        val changed = sealed.copyOf().also { it[it.size - 1] = (it[it.size - 1].toInt() xor 0x01).toByte() }
        val wrongVersion = sealed.copyOf().also { it[0] = 2 }

        for (input in listOf(changed, wrongVersion, sealed.copyOf(8), byteArrayOf())) {
            try {
                cipher.open(input)
                fail("Expected the input to be refused")
            } catch (_: GeneralSecurityException) {
            }
        }
    }
}
