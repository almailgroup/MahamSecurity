package solutions.maham.core.network

import kotlin.time.Duration
import kotlin.time.Duration.Companion.seconds
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Query
import retrofit2.http.QueryMap
import solutions.maham.core.crypto.CipherEnvelope
import solutions.maham.core.crypto.PayloadCipher
import solutions.maham.core.session.SessionEvents
import solutions.maham.core.session.TokenStore

/** Dummy settings. Each direction has its own pair, so a test fails if the pairs are swapped. */
internal object TestKeys {
    const val REQUEST_KEY = "0123456789abcdef0123456789abcdef"
    const val REQUEST_IV = "abcdef9876543210"
    const val RESPONSE_KEY = "fedcba9876543210fedcba9876543210"
    const val RESPONSE_IV = "0123456789abcdef"

    /** What the server does with a request body. */
    val serverDecrypt = PayloadCipher(REQUEST_KEY, REQUEST_IV)

    /** What the server does with a success body. */
    val serverEncrypt = PayloadCipher(RESPONSE_KEY, RESPONSE_IV)
}

@Serializable
internal data class LoginBody(
    val email: String,
    val password: String,
    val type: Int = 2,
    val pushToken: String? = null,
)

@Serializable
internal data class TokenPair(
    val accessToken: String = "",
    val refreshToken: String = "",
)

@Serializable
internal data class Item(
    @SerialName("_id") val id: String = "",
    val name: String = "",
)

internal interface TestService {
    @POST("user/auth/login")
    suspend fun login(@Body body: LoginBody): ApiResult<TokenPair>

    @GET("attendance/daily-attendance/list")
    suspend fun list(@QueryMap query: Map<String, String>): ApiResult<List<Item>>

    @GET("user/get-profile")
    suspend fun profile(): ApiResult<Item>

    @POST("user/account-delete-request")
    suspend fun deleteRequest(@Body body: JsonObject): ApiResult<Unit>

    @PATCH("user/auth/log-out")
    suspend fun logOut(@Query("deviceId") deviceId: String): ApiResult<Unit>

    @POST("upload-file")
    suspend fun upload(@Body body: MultipartBody): ApiResult<Unit>
}

internal fun testConfig(baseUrl: String) = ApiConfig(
    baseUrl = baseUrl,
    encryptionKey = TestKeys.REQUEST_KEY,
    encryptionIv = TestKeys.REQUEST_IV,
    decryptionKey = TestKeys.RESPONSE_KEY,
    decryptionIv = TestKeys.RESPONSE_IV,
)

internal fun testClient(
    server: MockWebServer,
    tokenStore: TokenStore,
    sessionEvents: SessionEvents = SessionEvents(),
    language: String? = null,
    timeZone: String = "+03",
    baseClient: OkHttpClient = OkHttpClient(),
    timeout: Duration = 10.seconds,
) = ApiClient(
    // No trailing slash, like the configured production value.
    config = testConfig(server.url("/api").toString()),
    tokenStore = tokenStore,
    sessionEvents = sessionEvents,
    languageProvider = { language },
    timeZoneProvider = { timeZone },
    baseClient = baseClient,
    timeout = timeout,
)

internal fun jsonResponse(code: Int, body: String): MockResponse =
    MockResponse.Builder()
        .code(code)
        .setHeader("Content-Type", "application/json; charset=utf-8")
        .body(body)
        .build()

/** A success the way the server sends it: the payload inside the `mac` and `value` wrapper. */
internal fun encryptedResponse(plainJson: String, code: Int = 200): MockResponse =
    jsonResponse(code, wrapperJson(TestKeys.serverEncrypt.encrypt(plainJson)))

internal fun wrapperJson(envelope: CipherEnvelope): String =
    """{"mac":"${envelope.mac}","value":"${envelope.value}"}"""

/** Opens a recorded request body with the request pair, verifying its mac on the way. */
internal fun RecordedRequest.decryptedBody(): String {
    val wrapper = Json.parseToJsonElement(requireNotNull(body).utf8()).jsonObject
    check(wrapper.keys == setOf("mac", "value")) { "Unexpected wrapper members: ${wrapper.keys}" }
    return TestKeys.serverDecrypt.decrypt(
        CipherEnvelope(
            mac = wrapper.getValue("mac").jsonPrimitive.content,
            value = wrapper.getValue("value").jsonPrimitive.content,
        ),
    )
}
