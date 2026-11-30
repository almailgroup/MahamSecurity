package solutions.maham.core.session

import java.io.IOException
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.test.currentTime
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class RetryingPushTokenSourceTest {

    private class ScriptedClient(private val answers: MutableList<suspend () -> String>) : PushTokenClient {
        var fetches = 0
        var deletes = 0
        var deleteFailure: Exception? = null

        override suspend fun fetchToken(): String {
            fetches++
            return answers.removeAt(0)()
        }

        override suspend fun deleteToken() {
            deletes++
            deleteFailure?.let { throw it }
        }
    }

    private fun client(vararg answers: suspend () -> String) = ScriptedClient(answers.toMutableList())

    private fun source(client: PushTokenClient) =
        RetryingPushTokenSource(client, attempts = 3, pause = 400.milliseconds, limit = 10.seconds)

    @Test
    fun theFirstTokenIsReturnedWithoutWaiting() = runTest {
        val client = client({ "token-1" })

        assertEquals("token-1", source(client).token())
        assertEquals(1, client.fetches)
        assertEquals(0, currentTime)
    }

    @Test
    fun aFailedAttemptIsRepeatedAfterAPauseThatDoubles() = runTest {
        val client = client({ throw IOException("SERVICE_NOT_AVAILABLE") }, { "" }, { "token-3" })

        assertEquals("token-3", source(client).token())
        assertEquals(3, client.fetches)
        assertEquals(400 + 800, currentTime)
    }

    @Test
    fun afterThreeFailuresThereIsNoTokenAndNoException() = runTest {
        val failing: suspend () -> String = { throw IllegalStateException("no push service") }
        val client = client(failing, failing, failing)

        assertNull(source(client).token())
        assertEquals(3, client.fetches)
    }

    @Test
    fun aServiceThatNeverAnswersIsGivenUpOn() = runTest {
        val client = client({ awaitCancellation() })

        assertNull(source(client).token())
        assertEquals(1, client.fetches)
        assertEquals(10_000, currentTime)
    }

    @Test
    fun deletingForwardsToTheServiceAndSwallowsItsFailure() = runTest {
        val client = client()

        source(client).delete()
        client.deleteFailure = IOException("offline")
        source(client).delete()

        assertEquals(2, client.deletes)
    }
}
