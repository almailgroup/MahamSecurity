package solutions.maham.core.network

import java.net.InetAddress
import java.net.UnknownHostException
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import kotlin.time.Duration.Companion.milliseconds
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.Dns
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.session.SessionEvents

class ApiClientTest {

    private val server = MockWebServer()
    private val tokenStore = InMemoryTokenStore()

    @Before
    fun setUp() {
        server.start()
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun service(language: String? = null): TestService =
        testClient(server, tokenStore, language = language).create()

    private inline fun <reified E : ApiException> failureOf(crossinline call: suspend () -> Any?): E {
        val error = runBlocking { runCatching { apiCall { call() } }.exceptionOrNull() }
        if (error !is E) fail("Expected ${E::class.simpleName} but got $error")
        return error as E
    }

    @Test
    fun post_sendsHeadersAndAnEncryptedBody() = runBlocking {
        server.enqueue(
            encryptedResponse("""{"message":"login successfully.","data":{"accessToken":"a1","refreshToken":"r1"}}"""),
        )

        apiCall { service().login(LoginBody(email = "guard@example.com", password = "Passw0rd!")) }

        val request = server.takeRequest()
        assertEquals("POST", request.method)
        assertEquals("/api/user/auth/login", request.target)
        assertEquals("application/json", request.headers["Accept"])
        assertEquals("application/json", request.headers["Content-Type"])
        assertEquals("en", request.headers["lang"])
        assertEquals("1", request.headers["type"])
        assertEquals("+03", request.headers["timezone"])
        assertNull("no token is stored before login", request.headers["Authorization"])
        assertNull(request.headers["env"])
        val userAgent = request.headers["User-Agent"].orEmpty()
        assertTrue(userAgent.isNotEmpty())
        assertFalse(listOf("Mozilla", "Chrome", "Safari").any { it in userAgent })

        // Null members are left out; members with defaults are sent.
        val expected = buildJsonObject {
            put("email", "guard@example.com")
            put("password", "Passw0rd!")
            put("type", 2)
        }
        assertEquals(expected, Json.parseToJsonElement(request.decryptedBody()))
    }

    @Test
    fun get_isNotEncryptedAndCarriesQueryTokenAndLanguage() = runBlocking {
        tokenStore.write(AuthTokens(accessToken = "access-1", refreshToken = "refresh-1"))
        server.enqueue(encryptedResponse("""{"data":[],"meta":{"total":0,"page":2,"limit":10}}"""))

        val query = queryParams {
            page(page = 2, limit = 10)
            put("search", "main gate")
            put("isActive", true)
            put("siteId", null as String?)
            putIds("guardIds", listOf("g1", "g2"))
        }
        apiCall { service(language = "ar").list(query) }

        val request = server.takeRequest()
        assertEquals("GET", request.method)
        assertEquals("/api/attendance/daily-attendance/list", request.url.encodedPath)
        assertEquals("2", request.url.queryParameter("page"))
        assertEquals("10", request.url.queryParameter("limit"))
        assertEquals("main gate", request.url.queryParameter("search"))
        assertEquals("true", request.url.queryParameter("isActive"))
        assertEquals("g1,g2", request.url.queryParameter("guardIds"))
        assertFalse("siteId" in request.url.queryParameterNames)
        assertEquals(0L, request.bodySize)
        assertEquals("Bearer access-1", request.headers["Authorization"])
        assertEquals("ar", request.headers["lang"])
        assertEquals("application/json", request.headers["Content-Type"])
        assertEquals("application/json", request.headers["Accept"])
        assertEquals("1", request.headers["type"])
        assertEquals("+03", request.headers["timezone"])
    }

    @Test
    fun queryParams_leavesOutPagingWhenEverythingIsWanted() {
        val query = queryParams {
            page(page = 0, limit = 0)
            put("companyId", "c1")
        }
        assertEquals(mapOf("companyId" to "c1"), query)
    }

    @Test
    fun unsupportedLanguage_fallsBackToEnglish() = runBlocking {
        server.enqueue(encryptedResponse("{}"))
        apiCall { service(language = "fr").profile() }
        assertEquals("en", server.takeRequest().headers["lang"])
    }

    @Test
    fun localisedTimeZoneName_isReducedToWhatAHeaderCanCarry() = runBlocking {
        server.enqueue(encryptedResponse("{}"))
        val service: TestService = testClient(server, tokenStore, timeZone = "غرينتش +03").create()

        apiCall { service.profile() }

        assertEquals("+03", server.takeRequest().headers["timezone"])
    }

    @Test
    fun systemTimeZoneName_fitsInAHeader() {
        val name = SystemTimeZoneProvider.timeZoneName()
        assertTrue(name.isNotBlank())
        assertTrue(name.isHeaderSafe())
    }

    @Test
    fun tokenThatCannotTravelInAHeader_isNotAttached() = runBlocking {
        tokenStore.write(AuthTokens(accessToken = "broken\ntoken", refreshToken = "refresh-1"))
        server.enqueue(encryptedResponse("{}"))

        apiCall { service().profile() }

        assertNull(server.takeRequest().headers["Authorization"])
    }

    @Test
    fun emptyObjectBody_isSentPlain() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"ok"}"""))

        val result = apiCall { service().deleteRequest(JsonObject(emptyMap())) }

        assertEquals("{}", server.takeRequest().body?.utf8())
        assertEquals("ok", result.message)
    }

    @Test
    fun writeWithoutBody_sendsNoBody() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"logout successfully."}"""))

        apiCall { service().logOut(deviceId = "device-1") }

        val request = server.takeRequest()
        assertEquals("PATCH", request.method)
        assertEquals("/api/user/auth/log-out?deviceId=device-1", request.target)
        assertEquals(0L, request.bodySize)
        assertEquals("application/json", request.headers["Content-Type"])
    }

    @Test
    fun multipartBody_isNotEncrypted() = runBlocking {
        server.enqueue(encryptedResponse("{}"))
        val form = MultipartForm()
            .field("folder", "profile")
            .file("file", "selfie.jpg", "image/jpeg", byteArrayOf(1, 2, 3))
            .build()

        apiCall { service().upload(form) }

        val request = server.takeRequest()
        assertTrue(request.headers["Content-Type"].orEmpty().startsWith("multipart/form-data; boundary="))
        val body = requireNotNull(request.body).utf8()
        assertTrue("name=\"folder\"" in body)
        assertTrue("filename=\"selfie.jpg\"" in body)
        assertFalse("\"mac\"" in body)
    }

    @Test
    fun requestOutsideTheApi_getsNeitherTokenNorCipher() {
        tokenStore.write(AuthTokens(accessToken = "access-1", refreshToken = "refresh-1"))
        server.enqueue(MockResponse.Builder().code(200).build())
        val client = testClient(server, tokenStore).okHttpClient
        val json = """{"s3Key":"profile/a.jpg"}"""

        val request = Request.Builder()
            .url(server.url("/bucket/profile/a.json"))
            .put(json.encodeToByteArray().toRequestBody(null))
            .header("Content-Type", "application/json")
            .build()
        client.newCall(request).execute().close()

        val recorded = server.takeRequest()
        assertNull(recorded.headers["Authorization"])
        assertNull(recorded.headers["lang"])
        assertEquals(json, recorded.body?.utf8())
    }

    @Test
    fun encryptedResponse_isDecoded() = runBlocking {
        server.enqueue(
            encryptedResponse("""{"message":"تم بنجاح","data":{"_id":"665f1c2e9b1d4a0012ab34cd","name":"Guard One","extra":1}}"""),
        )

        val result = apiCall { service().profile() }

        assertEquals(Item(id = "665f1c2e9b1d4a0012ab34cd", name = "Guard One"), result.data)
        assertEquals("تم بنجاح", result.message)
        assertNull(result.total)
    }

    @Test
    fun plainSuccessWithoutWrapper_isDecodedFromTheWholeBody() = runBlocking {
        server.enqueue(jsonResponse(200, """{"_id":"s1","name":"Settings"}"""))

        val result = apiCall { service().profile() }

        assertEquals(Item(id = "s1", name = "Settings"), result.data)
    }

    @Test
    fun successWithoutData_keepsTheMessage() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"2fa_enable"}"""))

        val result = apiCall { service().login(LoginBody(email = "guard@example.com", password = "Passw0rd!")) }

        assertEquals("2fa_enable", result.message)
        assertEquals(TokenPair(), result.data)
    }

    @Test
    fun pagedList_readsTotalAndSkipsBrokenElements() = runBlocking {
        server.enqueue(
            encryptedResponse(
                """{"data":[{"_id":"a","name":"A"},7,{"_id":"b"}],"meta":{"total":37,"page":1,"limit":10}}""",
            ),
        )

        val result = apiCall { service().list(queryParams { page(1, 10) }) }

        assertEquals(listOf(Item("a", "A"), Item("b", "")), result.data)
        assertEquals(37, result.total)
        assertNull(result.message)
    }

    @Test
    fun listWithoutData_isEmpty() = runBlocking {
        server.enqueue(encryptedResponse("""{"message":"Data not found."}"""))

        val result = apiCall { service().list(emptyMap()) }

        assertEquals(emptyList<Item>(), result.data)
        assertNull(result.total)
    }

    @Test
    fun tamperedResponseMac_failsTheRequest() {
        val envelope = TestKeys.serverEncrypt.encrypt("""{"data":{"_id":"a"}}""")
        val tampered = envelope.copy(mac = envelope.mac.reversed())
        server.enqueue(jsonResponse(200, wrapperJson(tampered)))

        val error = failureOf<ApiException.InvalidResponse> { service().profile() }

        assertTrue(error.cause is PayloadDecryptionException)
    }

    @Test
    fun responseEncryptedWithTheWrongPair_failsTheRequest() {
        val envelope = TestKeys.serverDecrypt.encrypt("""{"data":{"_id":"a"}}""")
        server.enqueue(jsonResponse(200, wrapperJson(envelope)))

        failureOf<ApiException.InvalidResponse> { service().profile() }
    }

    @Test
    fun successThatIsNotJson_isAnInvalidResponse() {
        server.enqueue(jsonResponse(200, "<html>proxy</html>"))

        failureOf<ApiException.InvalidResponse> { service().profile() }
    }

    @Test
    fun plainError_becomesHttpErrorWithTheServerMessage() {
        server.enqueue(jsonResponse(404, """{"error":"User not found."}"""))

        val error = failureOf<ApiException.Http> {
            service().login(LoginBody(email = "nobody@example.com", password = "Passw0rd!"))
        }

        assertEquals(404, error.status)
        assertEquals("User not found.", error.serverMessage)
        assertEquals("User not found.", error.message)
        assertTrue(error.fieldErrors.isEmpty())
        assertNull(error.code)
    }

    @Test
    fun validationError_exposesTheFieldMap() {
        server.enqueue(jsonResponse(422, """{"error":{"mobile":"Mobile number is required.","documents.0.name":"Required"}}"""))

        val error = failureOf<ApiException.Http> { service().profile() }

        assertEquals(422, error.status)
        assertNull(error.serverMessage)
        assertEquals(
            mapOf("mobile" to "Mobile number is required.", "documents.0.name" to "Required"),
            error.fieldErrors,
        )
    }

    @Test
    fun errorWithMessageMemberCodeAndExtras_isRead() {
        server.enqueue(
            jsonResponse(400, """{"message":"Schedule overlaps.","code":"OVERLAP","existingId":"abc"}"""),
        )

        val error = failureOf<ApiException.Http> { service().profile() }

        assertEquals(400, error.status)
        assertEquals("Schedule overlaps.", error.serverMessage)
        assertEquals("OVERLAP", error.code)
        assertEquals("abc", (error.body?.get("existingId") as? kotlinx.serialization.json.JsonPrimitive)?.content)
    }

    @Test
    fun errorThatIsNotJson_keepsOnlyTheStatus() {
        server.enqueue(
            MockResponse.Builder().code(404).setHeader("Content-Type", "text/html").body("<html>Cannot GET</html>").build(),
        )

        val error = failureOf<ApiException.Http> { service().profile() }

        assertEquals(404, error.status)
        assertNull(error.serverMessage)
        assertNull(error.body)
    }

    @Test
    fun serverError_isNotRepeated() {
        server.enqueue(jsonResponse(500, """{"error":"Something went wrong."}"""))

        val error = failureOf<ApiException.Http> { service().profile() }

        assertEquals(500, error.status)
        assertEquals(1, server.requestCount)
    }

    @Test
    fun slowResponse_isATimeout() {
        server.enqueue(
            MockResponse.Builder().code(200).body("{}").headersDelay(3, TimeUnit.SECONDS).build(),
        )
        val service: TestService = testClient(server, tokenStore, timeout = 300.milliseconds).create()

        failureOf<ApiException.Timeout> { service.profile() }
        assertEquals("a timeout is not repeated", 1, server.requestCount)
    }

    @Test
    fun unreachableServer_isNoConnection() {
        val service = service()
        server.close()

        failureOf<ApiException.NoConnection> {
            service.login(LoginBody(email = "guard@example.com", password = "Passw0rd!"))
        }
    }

    @Test
    fun get_isRepeatedTwiceWhenNoConnectionCanBeMade() = runBlocking {
        val lookups = AtomicInteger()
        val service = serviceBehindFlakyDns(lookups, failures = 2)
        server.enqueue(encryptedResponse("""{"data":{"_id":"a"}}"""))

        val result = apiCall { service.profile() }

        assertEquals("a", result.data.id)
        assertEquals(3, lookups.get())
        assertEquals(1, server.requestCount)
    }

    @Test
    fun get_givesUpAfterThreeAttempts() {
        val lookups = AtomicInteger()
        val service = serviceBehindFlakyDns(lookups, failures = Int.MAX_VALUE)

        failureOf<ApiException.NoConnection> { service.profile() }

        assertEquals(3, lookups.get())
    }

    @Test
    fun write_isNotRepeatedWhenNoConnectionCanBeMade() {
        val lookups = AtomicInteger()
        val service = serviceBehindFlakyDns(lookups, failures = 1)

        failureOf<ApiException.NoConnection> {
            service.login(LoginBody(email = "guard@example.com", password = "Passw0rd!"))
        }

        assertEquals(1, lookups.get())
        assertEquals(0, server.requestCount)
    }

    /** A client whose first [failures] name lookups fail, the way a phone without signal does. */
    private fun serviceBehindFlakyDns(lookups: AtomicInteger, failures: Int): TestService {
        val dns = Dns { hostname ->
            if (lookups.incrementAndGet() <= failures) throw UnknownHostException(hostname)
            listOf<InetAddress>(server.socketAddress.address)
        }
        return ApiClient(
            config = testConfig("http://api.maham.test:${server.port}/api"),
            tokenStore = tokenStore,
            sessionEvents = SessionEvents(),
            languageProvider = { null },
            baseClient = OkHttpClient.Builder().dns(dns).build(),
        ).create()
    }
}
