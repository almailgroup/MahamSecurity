package solutions.maham.core.network

import java.io.IOException
import java.io.InterruptedIOException
import java.net.ConnectException
import java.net.NoRouteToHostException
import java.net.UnknownHostException
import kotlin.random.Random
import okhttp3.Interceptor
import okhttp3.Response

/**
 * Repeats a GET that failed because no connection could be made, at most twice more, after a
 * short pause. Writes are never repeated here: the server has no idempotency keys, so the user
 * decides whether to send again. Timeouts and HTTP error statuses are not repeated either.
 */
internal class ConnectionRetryInterceptor : Interceptor {

    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        if (request.method != "GET") return chain.proceed(request)

        var retries = 0
        while (true) {
            try {
                return chain.proceed(request)
            } catch (error: IOException) {
                if (!error.isConnectFailure() || retries == MAX_RETRIES || chain.call().isCanceled()) throw error
                retries++
                pause(Random.nextLong(MIN_PAUSE_MILLIS, MAX_PAUSE_MILLIS + 1))
            }
        }
    }

    private fun IOException.isConnectFailure(): Boolean =
        this is ConnectException || this is UnknownHostException || this is NoRouteToHostException

    private fun pause(millis: Long) {
        try {
            Thread.sleep(millis)
        } catch (_: InterruptedException) {
            Thread.currentThread().interrupt()
            throw InterruptedIOException("interrupted")
        }
    }

    private companion object {
        const val MAX_RETRIES = 2
        const val MIN_PAUSE_MILLIS = 150L
        const val MAX_PAUSE_MILLIS = 300L
    }
}
