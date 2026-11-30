package solutions.maham.core.network

import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.atomic.AtomicInteger
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.coroutines.yield
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import okhttp3.OkHttpClient
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.session.SessionEndReason
import solutions.maham.core.session.SessionEvents

class TokenRefreshTest {

    /**
     * Plays the server's session rules: only [validAccessToken] is accepted, everything else
     * gets the auth guard's 401, and the refresh route answers with [refreshAnswer].
     */
    private class SessionServer : Dispatcher() {
        @Volatile var validAccessToken: String? = "access-2"
        @Volatile var refreshAnswer: () -> MockResponse = {
            encryptedResponse(
                """{"message":"Generatre refresh token sucessfully.",""" +
                    """"data":{"accessToken":"access-2","refreshToken":"refresh-2"}}""",
            )
        }
        @Volatile var refreshDelayMillis = 0L

        val refreshRequests = CopyOnWriteArrayList<RecordedRequest>()
        val apiRequests = CopyOnWriteArrayList<RecordedRequest>()
        val unauthorized = AtomicInteger()

        override fun dispatch(request: RecordedRequest): MockResponse {
            if (request.url.encodedPath == "/api/user/auth/refresh-token") {
                refreshRequests += request
                if (refreshDelayMillis > 0) Thread.sleep(refreshDelayMillis)
                return refreshAnswer()
            }
            apiRequests += request
            val accepted = validAccessToken
            if (accepted != null && request.headers["Authorization"] == "Bearer $accepted") {
                return encryptedResponse("""{"data":{"_id":"u1","name":"Guard One"}}""")
            }
            unauthorized.incrementAndGet()
            return jsonResponse(401, """{"error":"Token expired or invalidated"}""")
        }
    }

    private val server = MockWebServer()
    private val session = SessionServer()
    private val tokenStore = InMemoryTokenStore(AuthTokens(accessToken = "access-1", refreshToken = "refresh-1"))
    private val events = SessionEvents()

    @Before
    fun setUp() {
        server.dispatcher = session
        server.start()
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun service(baseClient: OkHttpClient = OkHttpClient()): TestService =
        testClient(server, tokenStore, events, language = "ar", baseClient = baseClient).create()

    private suspend fun failureOf(call: suspend () -> Any?): Throwable? =
        runCatching { apiCall { call() } }.exceptionOrNull()

    @Test
    fun unauthorized_refreshesOnceAndRepeatsWithTheNewToken() = runBlocking {
        val result = apiCall { service().profile() }

        assertEquals("u1", result.data.id)
        assertEquals(
            listOf("Bearer access-1", "Bearer access-2"),
            session.apiRequests.map { it.headers["Authorization"] },
        )
        val refresh = session.refreshRequests.single()
        assertEquals("GET", refresh.method)
        assertEquals("/api/user/auth/refresh-token", refresh.target)
        assertEquals("Bearer refresh-1", refresh.headers["Authorization"])
        assertEquals("ar", refresh.headers["lang"])
        assertEquals(0L, refresh.bodySize)
        assertEquals(AuthTokens(accessToken = "access-2", refreshToken = "refresh-2"), tokenStore.read())
    }

    @Test
    fun unauthorizedWrite_isRepeatedWithTheSameEncryptedBody() = runBlocking {
        apiCall { service().login(LoginBody(email = "guard@example.com", password = "Passw0rd!")) }

        assertEquals(2, session.apiRequests.size)
        val (first, second) = session.apiRequests
        assertEquals(first.decryptedBody(), second.decryptedBody())
        assertEquals("Bearer access-2", second.headers["Authorization"])
    }

    @Test
    fun simultaneousUnauthorized_shareASingleRefresh() = runBlocking {
        // Slow enough for every request to collect its 401 while the refresh is still running.
        session.refreshDelayMillis = 400
        val parallel = 10
        val dispatcher = okhttp3.Dispatcher().apply { maxRequestsPerHost = parallel * 2 }
        val service = service(OkHttpClient.Builder().dispatcher(dispatcher).build())

        val results = (1..parallel)
            .map { async(Dispatchers.IO) { apiCall { service.profile() } } }
            .awaitAll()

        assertEquals(parallel, results.count { it.data.id == "u1" })
        assertEquals(1, session.refreshRequests.size)
        assertTrue("more than one request waited for the refresh", session.unauthorized.get() > 1)
        assertEquals(AuthTokens(accessToken = "access-2", refreshToken = "refresh-2"), tokenStore.read())
    }

    @Test
    fun refusedRefresh_clearsTokensAndSignalsSessionEnd() = runBlocking {
        session.refreshAnswer = { jsonResponse(401, """{"error":"Refresh token has expired"}""") }
        val ended = nextSessionEnd()

        val failure = failureOf { service().profile() }

        assertTrue("got $failure", failure is ApiException.SessionEnded)
        assertEquals(SessionEndReason.REFRESH_REFUSED, ended.await())
        assertNull(tokenStore.read())
        assertEquals(1, session.refreshRequests.size)
        assertEquals("the request is not repeated", 1, session.apiRequests.size)
    }

    @Test
    fun refusedRefresh_endsTheSessionOnceForAllWaiters() = runBlocking {
        session.refreshDelayMillis = 400
        session.refreshAnswer = { jsonResponse(409, """{"error":"Conflict"}""") }
        val parallel = 6
        val dispatcher = okhttp3.Dispatcher().apply { maxRequestsPerHost = parallel * 2 }
        val service = service(OkHttpClient.Builder().dispatcher(dispatcher).build())
        val reasons = CopyOnWriteArrayList<SessionEndReason>()
        val collector = launch(start = CoroutineStart.UNDISPATCHED) { events.ended.toList(reasons) }

        val failures = (1..parallel)
            .map { async(Dispatchers.IO) { failureOf { service.profile() } } }
            .awaitAll()
        yield()
        collector.cancelAndJoin()

        assertTrue(failures.all { it is ApiException.SessionEnded })
        assertEquals(1, session.refreshRequests.size)
        assertEquals(listOf(SessionEndReason.REFRESH_REFUSED), reasons.toList())
        assertNull(tokenStore.read())
    }

    @Test
    fun undecodableRefreshAnswer_endsTheSession() = runBlocking {
        session.refreshAnswer = { encryptedResponse("""{"message":"ok","data":{"accessToken":"access-2"}}""") }
        val ended = nextSessionEnd()

        val failure = failureOf { service().profile() }

        assertTrue("got $failure", failure is ApiException.SessionEnded)
        assertEquals(SessionEndReason.REFRESH_REFUSED, ended.await())
        assertNull(tokenStore.read())
    }

    @Test
    fun missingRefreshToken_endsTheSessionWithoutCallingRefresh() = runBlocking {
        tokenStore.write(AuthTokens(accessToken = "access-1", refreshToken = ""))
        val ended = nextSessionEnd()

        val failure = failureOf { service().profile() }

        assertTrue("got $failure", failure is ApiException.SessionEnded)
        assertEquals(SessionEndReason.REFRESH_TOKEN_MISSING, ended.await())
        assertNull(tokenStore.read())
        assertTrue(session.refreshRequests.isEmpty())
    }

    @Test
    fun secondUnauthorizedAfterTheRepeat_isFinal() = runBlocking {
        // A 401 that is not about the token, such as an inactive company: the new token fails too.
        session.validAccessToken = null
        val reasons = CopyOnWriteArrayList<SessionEndReason>()
        val collector = launch(start = CoroutineStart.UNDISPATCHED) { events.ended.toList(reasons) }

        val failure = failureOf { service().profile() }
        yield()
        collector.cancelAndJoin()

        assertTrue("got $failure", failure is ApiException.Http)
        val http = failure as ApiException.Http
        assertEquals(401, http.status)
        assertEquals("Token expired or invalidated", http.serverMessage)
        assertEquals(1, session.refreshRequests.size)
        assertEquals(2, session.apiRequests.size)
        assertEquals("the session stays", AuthTokens("access-2", "refresh-2"), tokenStore.read())
        assertTrue(reasons.isEmpty())
    }

    @Test
    fun refreshServerError_keepsTheTokensAndFailsTheRequest() = runBlocking {
        session.refreshAnswer = { jsonResponse(500, """{"error":"Something went wrong."}""") }

        val failure = failureOf { service().profile() }

        assertTrue("got $failure", failure is ApiException.Http)
        assertEquals(401, (failure as ApiException.Http).status)
        assertEquals(AuthTokens(accessToken = "access-1", refreshToken = "refresh-1"), tokenStore.read())
        assertEquals(1, session.apiRequests.size)
    }

    @Test
    fun unauthorizedWithoutSession_showsTheServerMessageAndEndsNothing() = runBlocking {
        tokenStore.clear()
        val reasons = CopyOnWriteArrayList<SessionEndReason>()
        val collector = launch(start = CoroutineStart.UNDISPATCHED) { events.ended.toList(reasons) }

        val failure = failureOf { service().login(LoginBody(email = "guard@example.com", password = "Passw0rd!")) }
        yield()
        collector.cancelAndJoin()

        assertTrue("got $failure", failure is ApiException.Http)
        assertEquals("Token expired or invalidated", (failure as ApiException.Http).serverMessage)
        assertTrue(session.refreshRequests.isEmpty())
        assertTrue(reasons.isEmpty())
    }

    /** Subscribes before the request goes out, so the signal cannot be missed. */
    private fun kotlinx.coroutines.CoroutineScope.nextSessionEnd(): Deferred<SessionEndReason> =
        async(start = CoroutineStart.UNDISPATCHED) { withTimeout(5_000) { events.ended.first() } }
}
