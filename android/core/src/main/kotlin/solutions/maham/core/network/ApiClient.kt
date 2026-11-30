package solutions.maham.core.network

import java.util.concurrent.TimeUnit
import kotlin.time.Duration
import kotlin.time.Duration.Companion.seconds
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import solutions.maham.core.crypto.PayloadCipher
import solutions.maham.core.session.SessionEvents
import solutions.maham.core.session.TokenStore

/**
 * The JSON rules for every model: unknown members are ignored, a null or an unknown enum name
 * falls back to the field's default, and null members are left out of request bodies.
 *
 * Defaults are written out. Request models carry constants as defaults (for example a device
 * type), and the server's validators need to receive them.
 */
val ApiJson: Json = Json {
    ignoreUnknownKeys = true
    coerceInputValues = true
    explicitNulls = false
    isLenient = true
    encodeDefaults = true
}

/**
 * The one HTTP entry point of the app.
 *
 * Declare endpoints as Retrofit interfaces with paths relative to the base URL and without a
 * leading slash (`@GET("user/get-profile")`), return [ApiResult] from them, and call them
 * inside [apiCall]:
 *
 * ```
 * val profile = apiCall { service.profile(queryParams { put("isPermission", true) }) }.data
 * ```
 *
 * @param baseClient a client to derive from, for example one with a debug logger. Its
 *   connection pool and dispatcher are shared.
 * @param timeout the connect, read and write limit. Read and write limit the gap between two
 *   chunks, not the whole transfer; there is no limit on the whole call.
 */
class ApiClient(
    val config: ApiConfig,
    tokenStore: TokenStore,
    val sessionEvents: SessionEvents,
    languageProvider: LanguageProvider,
    timeZoneProvider: TimeZoneProvider = SystemTimeZoneProvider,
    baseClient: OkHttpClient = OkHttpClient(),
    timeout: Duration = 60.seconds,
) {
    val json: Json = ApiJson

    /** Also usable for calls by absolute URL; only requests under the base URL get the API treatment. */
    val okHttpClient: OkHttpClient

    val retrofit: Retrofit

    init {
        // Millisecond overloads rather than java.time, which minSdk 24 has only through desugaring.
        val limit = timeout.inWholeMilliseconds
        val headers = HeadersInterceptor(config.baseUrl, tokenStore, languageProvider, timeZoneProvider)
        val encryption = EncryptionInterceptor(
            apiBase = config.baseUrl,
            requestCipher = PayloadCipher(config.encryptionKey, config.encryptionIv),
            responseCipher = PayloadCipher(config.decryptionKey, config.decryptionIv),
        )
        val plainClient = baseClient.newBuilder()
            .connectTimeout(limit, TimeUnit.MILLISECONDS)
            .readTimeout(limit, TimeUnit.MILLISECONDS)
            .writeTimeout(limit, TimeUnit.MILLISECONDS)
            .callTimeout(0, TimeUnit.MILLISECONDS)
            .addInterceptor(headers)
            .addInterceptor(encryption)
            .build()
        val refresher = TokenRefresher(
            client = plainClient,
            refreshUrl = requireNotNull(config.baseUrl.resolve(REFRESH_TOKEN_PATH)),
        )
        okHttpClient = plainClient.newBuilder()
            // First, so that each further attempt of a GET runs the whole pipeline again.
            .apply { interceptors().add(0, ConnectionRetryInterceptor()) }
            .authenticator(TokenAuthenticator(config.baseUrl, tokenStore, sessionEvents, refresher))
            .build()
        retrofit = Retrofit.Builder()
            .baseUrl(config.baseUrl)
            .client(okHttpClient)
            .addConverterFactory(EnvelopeConverterFactory(json))
            .addConverterFactory(json.asConverterFactory(ApiHeaders.JSON.toMediaType()))
            .build()
    }

    fun <T : Any> create(service: Class<T>): T = retrofit.create(service)

    inline fun <reified T : Any> create(): T = create(T::class.java)
}
