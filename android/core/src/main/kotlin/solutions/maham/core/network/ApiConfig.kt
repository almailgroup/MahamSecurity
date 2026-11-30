package solutions.maham.core.network

import java.util.Date
import java.util.Locale
import java.util.TimeZone
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl

/**
 * Server settings of one environment. The values come from `BuildConfig`
 * (`API_BASE_URL`, `API_ENCRYPTION_KEY`, `API_ENCRYPTION_IV`, `API_DECRYPTION_KEY`,
 * `API_DECRYPTION_IV`).
 *
 * The encryption pair protects request bodies, the decryption pair opens response bodies.
 */
class ApiConfig(
    baseUrl: String,
    val encryptionKey: String,
    val encryptionIv: String,
    val decryptionKey: String,
    val decryptionIv: String,
) {
    /**
     * Always ends with `/`, so that relative paths such as `user/auth/login` resolve under it.
     * A path with a leading slash would replace the `/api` prefix.
     */
    val baseUrl: HttpUrl = (if (baseUrl.endsWith("/")) baseUrl else "$baseUrl/").toHttpUrl()

    // The keys must never reach a log.
    override fun toString(): String = "ApiConfig(baseUrl=$baseUrl)"
}

/** The language the user chose in the app, or null when none is stored yet. */
fun interface LanguageProvider {
    fun languageCode(): String?
}

/** The value of the `timezone` header. The server does not read it. */
fun interface TimeZoneProvider {
    fun timeZoneName(): String
}

/** The short English name of the device time zone at this moment, for example `GMT+03:00`. */
object SystemTimeZoneProvider : TimeZoneProvider {
    override fun timeZoneName(): String {
        val zone = TimeZone.getDefault()
        return zone.getDisplayName(zone.inDaylightTime(Date()), TimeZone.SHORT, Locale.ENGLISH)
    }
}

internal object ApiHeaders {
    const val AUTHORIZATION = "Authorization"
    const val ACCEPT = "Accept"
    const val CONTENT_TYPE = "Content-Type"
    const val LANGUAGE = "lang"
    const val CLIENT_TYPE = "type"
    const val TIME_ZONE = "timezone"
    const val ENVIRONMENT = "env"

    const val JSON = "application/json"
    const val CLIENT_TYPE_VALUE = "1"
    const val ENVIRONMENT_TEST = "test"
    const val BEARER_PREFIX = "Bearer "

    const val DEFAULT_LANGUAGE = "en"
    val SUPPORTED_LANGUAGES = setOf("en", "ar", "hi", "ur")
}

internal const val REFRESH_TOKEN_PATH = "user/auth/refresh-token"

/**
 * OkHttp throws on a header value outside printable ASCII, and an exception of that kind
 * inside an interceptor takes the app down instead of failing the request.
 */
internal fun String.isHeaderSafe(): Boolean = all { it in ' '..'~' }

/**
 * True for requests to the MAHAM API. The same client may later carry other calls (presigned
 * S3 uploads, downloads by absolute URL); those must get neither the token nor the cipher.
 */
internal fun HttpUrl.isUnder(base: HttpUrl): Boolean =
    scheme == base.scheme && host == base.host && port == base.port &&
        encodedPath.startsWith(base.encodedPath)
