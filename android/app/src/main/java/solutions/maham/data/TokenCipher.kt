package solutions.maham.data

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.GeneralSecurityException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Seals and opens the stored session tokens. */
interface TokenCipher {

    fun seal(plain: ByteArray): ByteArray

    /** @throws GeneralSecurityException when [sealed] was not made by [seal] with the current key. */
    fun open(sealed: ByteArray): ByteArray

    /** Forgets the key. Nothing sealed before can be opened afterwards. */
    fun reset()
}

/** Where the sealing key lives. On a device that is the Android Keystore. */
interface SecretKeySource {

    /** The key, created on first use. */
    fun key(): SecretKey

    fun discard()
}

/**
 * AES-256-GCM. The output is self-describing: one byte format version, one byte nonce length,
 * the nonce, then the ciphertext with its 128-bit tag.
 */
class AesGcmTokenCipher(private val keys: SecretKeySource) : TokenCipher {

    override fun seal(plain: ByteArray): ByteArray {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        // The Keystore refuses a nonce chosen by the caller, so the cipher makes one and it is
        // read back.
        cipher.init(Cipher.ENCRYPT_MODE, keys.key())
        val nonce = cipher.iv
        return byteArrayOf(FORMAT_VERSION, nonce.size.toByte()) + nonce + cipher.doFinal(plain)
    }

    override fun open(sealed: ByteArray): ByteArray {
        if (sealed.size < HEADER_SIZE || sealed[0] != FORMAT_VERSION) throw GeneralSecurityException("Unknown format")
        val nonceLength = sealed[1].toInt()
        val bodyStart = HEADER_SIZE + nonceLength
        if (nonceLength <= 0 || sealed.size < bodyStart) throw GeneralSecurityException("Truncated")
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.DECRYPT_MODE, keys.key(), GCMParameterSpec(TAG_BITS, sealed, HEADER_SIZE, nonceLength))
        return cipher.doFinal(sealed, bodyStart, sealed.size - bodyStart)
    }

    override fun reset() = keys.discard()

    private companion object {
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val FORMAT_VERSION: Byte = 1
        const val HEADER_SIZE = 2
        const val TAG_BITS = 128
    }
}

/**
 * A key that is generated inside the Android Keystore and never leaves it: the app can use it
 * but cannot read it, and it does not travel with a backup or a device transfer.
 */
class KeystoreKeySource(private val alias: String) : SecretKeySource {

    @Synchronized
    override fun key(): SecretKey = (keyStore().getKey(alias, null) as? SecretKey) ?: generate()

    @Synchronized
    override fun discard() {
        keyStore().deleteEntry(alias)
    }

    private fun generate(): SecretKey {
        val spec = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(KEY_BITS)
            .build()
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER).apply { init(spec) }.generateKey()
    }

    private fun keyStore(): KeyStore = KeyStore.getInstance(PROVIDER).apply { load(null) }

    private companion object {
        const val PROVIDER = "AndroidKeyStore"
        const val KEY_BITS = 256
    }
}
