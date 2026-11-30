package solutions.maham.core.crypto

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class PayloadCipherTest {

    private class Vector(val name: String, val plain: String, val value: String, val mac: String)

    private val cipher = PayloadCipher(DUMMY_KEY, DUMMY_IV)

    private val vectors = listOf(
        Vector(
            name = "ascii json",
            plain = """{"email":"guard@example.com","password":"Passw0rd!"}""",
            value = "7bBPF/UaTvAABiips9JCJx7X9J+ykK1O61iCEgRfBEYoT1gyBYs3IyzSkGdu1MILwl9IIwKSzji2SKR9Gl1Upg==",
            mac = "530786309e3c9bf33ca640acbceb1a62cb53579a08c5647a1cebd7012e2a68f5",
        ),
        Vector(
            name = "arabic json",
            plain = """{"message":"تم بنجاح","data":{"count":3}}""",
            value = "BghrJ6oF9PNvVl6PsHfpKYTQ+TqOuJ0jm/w29KVhOAE/3EbVGn/Gx0XYWq3GIwd2V1ikC64WHU3NKYmLGQuvWQ==",
            mac = "d9584ab8e079e4dffe45abc4c116f3015d27a89b7f04d75a71dbd8bd4c8f3fb2",
        ),
        Vector(
            name = "exactly one block",
            plain = "0123456789abcdef",
            value = "iN5ZxNxlgtJGxUCUKllb6pGYBl5f4n0WvJWb1fJ8P7A=",
            mac = "abdce3cf6b381e94cbde23e6a38d05fb88a59878d0d90ea0f77248068a46a936",
        ),
        Vector(
            name = "empty string",
            plain = "",
            value = "eMLMKwWRGewiFRmnqG3ddw==",
            mac = "2332f956e845ef4ad0bdcc1efc1864150c864bfeca4d8002f33fa67de4c39252",
        ),
        // The three vectors of the networking specification, section 3.9.
        Vector(
            name = "spec 1, login request",
            plain = """{"pushToken":"","deviceId":"TEST-DEVICE-01","type":2,"email":"guard@example.com",""" +
                """"password":"Secret@123","deviceType":"M"}""",
            value = "YCJpLr98L2ZDougWE8W67G+cBIPm50F32QAVi9NGoV92psgC7DTvrlwxK3MxVJAxNUNAKPe3qMcBXnfoqHXJ1UWY33ZQ" +
                "UTS9/DfpuLvIkus8f44z7nGAh4ypATwS61Agfq69kB1tAK9C3/6FNr4x7oHSQHd9GCC0HJ7gwWk6Gjw=",
            mac = "534645e5c18a14709bba4ca059e71b126c6a525fae7a23231ee55f45d198c64f",
        ),
        Vector(
            name = "spec 2, arabic response",
            plain = """{"message":"تم تسجيل الدخول بنجاح","data":{"accessToken":"aaa.bbb.ccc",""" +
                """"refreshToken":"ddd.eee.fff"}}""",
            value = "BghrJ6oF9PNvVl6PsHfpKdeWQmjuGdYd9tTJjk75tpAlJb1JN/BrNm+PuX+4Myyw6iEm2gZtb6/qxQYMsFAk8ST9RbNr" +
                "XvSa/YAQHN2oK57VENKATp7SESfNhsc04WoqGsUiotJ6mYFyFBwjnv41xGhXCxno3kNfp62/GH76+t0=",
            mac = "ba069dd9822454327151af33f89124b9a6e4ccbe449129923824cc94c3071e58",
        ),
        Vector(
            name = "spec 3, one block",
            plain = """{"otp":"123456"}""",
            value = "eQp3Lg1npLk4JJKvM5O/nWOpM3oPFQV+Znvsdom7zvY=",
            mac = "ddd96681599367ba163b129461d11e130740572170f8942cb665a9b004aa2d66",
        ),
    )

    @Test
    fun encrypt_reproducesEveryVector() {
        for (vector in vectors) {
            val envelope = cipher.encrypt(vector.plain)
            assertEquals("value of ${vector.name}", vector.value, envelope.value)
            assertEquals("mac of ${vector.name}", vector.mac, envelope.mac)
        }
    }

    @Test
    fun decrypt_reproducesEveryVector() {
        for (vector in vectors) {
            val plain = cipher.decrypt(CipherEnvelope(mac = vector.mac, value = vector.value))
            assertEquals("plain of ${vector.name}", vector.plain, plain)
        }
    }

    @Test
    fun decrypt_rejectsTamperedMac() {
        for (vector in vectors) {
            val lastCharacter = vector.mac.last()
            val tampered = vector.mac.dropLast(1) + if (lastCharacter == '0') '1' else '0'
            val error = assertThrows(PayloadCipherException::class.java) {
                cipher.decrypt(CipherEnvelope(mac = tampered, value = vector.value))
            }
            assertEquals(vector.name, PayloadCipherException.Reason.MAC_MISMATCH, error.reason)
        }
    }

    @Test
    fun decrypt_rejectsUppercaseMac() {
        val vector = vectors.first()
        val error = assertThrows(PayloadCipherException::class.java) {
            cipher.decrypt(CipherEnvelope(mac = vector.mac.uppercase(), value = vector.value))
        }
        assertEquals(PayloadCipherException.Reason.MAC_MISMATCH, error.reason)
    }

    @Test
    fun decrypt_rejectsValueMadeWithAnotherKey() {
        val other = PayloadCipher("fedcba9876543210fedcba9876543210", DUMMY_IV)
        val vector = vectors.first()
        // The mac is recomputed for the other key, so the failure comes from the cipher itself.
        val error = assertThrows(PayloadCipherException::class.java) {
            other.decrypt(CipherEnvelope(mac = other.mac(vector.value), value = vector.value))
        }
        assertEquals(PayloadCipherException.Reason.CRYPTO_FAILURE, error.reason)
    }

    @Test
    fun decrypt_rejectsValueThatIsNotBase64() {
        val value = "not base64 at all!"
        val error = assertThrows(PayloadCipherException::class.java) {
            cipher.decrypt(CipherEnvelope(mac = cipher.mac(value), value = value))
        }
        assertEquals(PayloadCipherException.Reason.INVALID_BASE64, error.reason)
    }

    @Test
    fun constructor_rejectsWrongKeyOrIvLength() {
        val shortKey = assertThrows(PayloadCipherException::class.java) { PayloadCipher("too-short", DUMMY_IV) }
        assertEquals(PayloadCipherException.Reason.INVALID_KEY_LENGTH, shortKey.reason)
        val shortIv = assertThrows(PayloadCipherException::class.java) { PayloadCipher(DUMMY_KEY, "too-short") }
        assertEquals(PayloadCipherException.Reason.INVALID_KEY_LENGTH, shortIv.reason)
    }

    private companion object {
        const val DUMMY_KEY = "0123456789abcdef0123456789abcdef"
        const val DUMMY_IV = "abcdef9876543210"
    }
}
