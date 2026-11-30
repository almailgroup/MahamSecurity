package solutions.maham.core.session

import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Duration
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.delay
import kotlinx.coroutines.withTimeoutOrNull

/** The push service of the platform, as little of it as sign-in and sign-out need. */
interface PushTokenClient {

    /** The token of this installation. Throws when the service cannot give one right now. */
    suspend fun fetchToken(): String

    /** Deletes the token; the service issues a new one at the next [fetchToken]. */
    suspend fun deleteToken()
}

/**
 * Asks the push service for the token up to [attempts] times, as the Flutter app is meant to,
 * and gives up without a token rather than hold up the sign-in.
 *
 * @param pause the wait before the second attempt; it doubles for each attempt after that.
 * @param limit the longest all attempts together may take. A phone without the push service
 *   can leave a request hanging, and signing in matters more than notifications.
 */
class RetryingPushTokenSource(
    private val client: PushTokenClient,
    private val attempts: Int = 3,
    private val pause: Duration = 400.milliseconds,
    private val limit: Duration = 10.seconds,
) : PushTokenSource {

    override suspend fun token(): String? = withTimeoutOrNull(limit) {
        var wait = pause
        repeat(attempts) { attempt ->
            if (attempt > 0) {
                delay(wait)
                wait *= 2
            }
            try {
                val token = client.fetchToken()
                if (token.isNotEmpty()) return@withTimeoutOrNull token
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (_: Exception) {
                // Tried again below; the last failure ends in "no token".
            }
        }
        null
    }

    override suspend fun delete() {
        try {
            client.deleteToken()
        } catch (cancellation: CancellationException) {
            throw cancellation
        } catch (_: Exception) {
            // The token then stays valid on the device. The server has already dropped it
            // for this session, and the next sign-in registers whatever token is current.
        }
    }
}
