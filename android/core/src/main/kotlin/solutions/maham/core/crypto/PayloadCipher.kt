package solutions.maham.core.crypto

import java.nio.ByteBuffer
import java.nio.charset.CharacterCodingException
import java.nio.charset.CodingErrorAction
import java.security.GeneralSecurityException
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.IvParameterSpec
import javax.crypto.spec.SecretKeySpec
import kotlin.io.encoding.Base64

/** The `{"mac": ..., "value": ...}` wrapper used for every encrypted API body. */
data class CipherEnvelope(val mac: String, val value: String)

class PayloadCipherException(val reason: Reason, cause: Throwable? = null) :
    Exception("Payload cipher failure: $reason", cause) {

    enum class Reason {
        /** The key must be 32 UTF-8 bytes and the IV 16 UTF-8 bytes. */
        INVALID_KEY_LENGTH,
        INVALID_BASE64,
        MAC_MISMATCH,
        NOT_UTF8,
        CRYPTO_FAILURE,
    }
}

/**
 * AES-256-CBC with PKCS#7 padding plus an HMAC-SHA256 tag, exactly as the MAHAM API does it.
 *
 * The key and IV are the UTF-8 bytes of the configured strings. The IV is fixed per direction.
 * `mac` is the lowercase hex HMAC-SHA256, keyed with the same key, of `base64(iv) + value`,
 * where `value` is the base64 ciphertext.
 *
 * The app encrypts requests with one key pair and decrypts responses with another. The server
 * does not check `mac` on requests; the app checks it on responses.
 */
class PayloadCipher(key: String, iv: String) {
    private val keyBytes: ByteArray = key.encodeToByteArray()
    private val ivBytes: ByteArray = iv.encodeToByteArray()
    private val ivBase64: String

    init {
        if (keyBytes.size != KEY_LENGTH || ivBytes.size != IV_LENGTH) {
            throw PayloadCipherException(PayloadCipherException.Reason.INVALID_KEY_LENGTH)
        }
        ivBase64 = Base64.encode(ivBytes)
    }

    fun encrypt(plaintext: String): CipherEnvelope {
        val value = Base64.encode(crypt(Cipher.ENCRYPT_MODE, plaintext.encodeToByteArray()))
        return CipherEnvelope(mac = mac(value), value = value)
    }

    fun decrypt(envelope: CipherEnvelope): String {
        val expected = mac(envelope.value).encodeToByteArray()
        // Constant-time comparison, so the check does not reveal how many characters matched.
        if (!MessageDigest.isEqual(expected, envelope.mac.encodeToByteArray())) {
            throw PayloadCipherException(PayloadCipherException.Reason.MAC_MISMATCH)
        }
        val cipherText = try {
            Base64.decode(envelope.value)
        } catch (error: IllegalArgumentException) {
            throw PayloadCipherException(PayloadCipherException.Reason.INVALID_BASE64, error)
        }
        val plain = crypt(Cipher.DECRYPT_MODE, cipherText)
        return try {
            Charsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(plain))
                .toString()
        } catch (error: CharacterCodingException) {
            throw PayloadCipherException(PayloadCipherException.Reason.NOT_UTF8, error)
        }
    }

    /** Lowercase hex HMAC-SHA256 of `base64(iv) + value`. */
    fun mac(value: String): String {
        val hmac = Mac.getInstance(MAC_ALGORITHM)
        hmac.init(SecretKeySpec(keyBytes, MAC_ALGORITHM))
        return hmac.doFinal((ivBase64 + value).encodeToByteArray()).toLowercaseHex()
    }

    private fun crypt(mode: Int, input: ByteArray): ByteArray = try {
        // For AES the JCA name PKCS5Padding is PKCS#7. A Cipher is not thread-safe, so each call
        // gets its own.
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(mode, SecretKeySpec(keyBytes, "AES"), IvParameterSpec(ivBytes))
        cipher.doFinal(input)
    } catch (error: GeneralSecurityException) {
        throw PayloadCipherException(PayloadCipherException.Reason.CRYPTO_FAILURE, error)
    }

    // String.format would follow the device locale, which must never reach the wire.
    private fun ByteArray.toLowercaseHex(): String {
        val chars = CharArray(size * 2)
        forEachIndexed { index, byte ->
            val unsigned = byte.toInt() and 0xFF
            chars[index * 2] = HEX_DIGITS[unsigned ushr 4]
            chars[index * 2 + 1] = HEX_DIGITS[unsigned and 0x0F]
        }
        return String(chars)
    }

    private companion object {
        const val KEY_LENGTH = 32
        const val IV_LENGTH = 16
        const val TRANSFORMATION = "AES/CBC/PKCS5Padding"
        const val MAC_ALGORITHM = "HmacSHA256"
        const val HEX_DIGITS = "0123456789abcdef"
    }
}
