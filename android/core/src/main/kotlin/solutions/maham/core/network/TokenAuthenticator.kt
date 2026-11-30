package solutions.maham.core.network

import java.io.IOException
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.withLock
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import okhttp3.Authenticator
import okhttp3.HttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.Route
import solutions.maham.core.session.AuthTokens
import solutions.maham.core.session.SessionEndReason
import solutions.maham.core.session.SessionEvents
import solutions.maham.core.session.TokenStore

/** The session could not be renewed; the tokens were cleared. Surfaces as [ApiException.SessionEnded]. */
class SessionEndedException : IOException("Session ended")

/**
 * The HTTP 401 flow.
 *
 * A request that carried the current access token triggers one refresh, then goes out once
 * more with the new token. The lock makes that refresh single-flight: the refresh token works
 * only once, so a second concurrent refresh would be refused and log the user out. Requests
 * that got their 401 while a refresh was running find a newer token in the store and go
 * straight to their repeat.
 *
 * A 401 on the repeated request is final. Some 401s are not about the token (inactive company,
 * missing role) and refreshing again would only rotate tokens in a loop.
 */
internal class TokenAuthenticator(
    private val apiBase: HttpUrl,
    private val tokenStore: TokenStore,
    private val sessionEvents: SessionEvents,
    private val refresher: TokenRefresher,
) : Authenticator {

    private val lock = ReentrantLock()

    override fun authenticate(route: Route?, response: Response): Request? {
        val request = response.request
        if (!request.url.isUnder(apiBase)) return null
        if (response.alreadyRepeated()) return null

        // A call that went out without a token (login, OTP, password reset) has no session to
        // renew. Its 401 carries a message for the user, for example an inactive company.
        val failedToken = request.header(ApiHeaders.AUTHORIZATION)
            ?.removePrefix(ApiHeaders.BEARER_PREFIX)
            ?.takeIf { it.isNotEmpty() }
            ?: return null

        val accessToken = lock.withLock { currentAccessToken(failedToken) }
            ?.takeIf { it.isHeaderSafe() }
            ?: return null
        return request.newBuilder()
            .header(ApiHeaders.AUTHORIZATION, ApiHeaders.BEARER_PREFIX + accessToken)
            .build()
    }

    /** The token to repeat with, or null when the original 401 should stand. */
    private fun currentAccessToken(failedToken: String): String? {
        // Empty store: an earlier waiter's refresh was refused, or the user logged out meanwhile.
        val stored = tokenStore.read() ?: throw SessionEndedException()
        if (stored.accessToken != failedToken) return stored.accessToken
        if (stored.refreshToken.isEmpty()) endSession(SessionEndReason.REFRESH_TOKEN_MISSING)

        return when (val outcome = refresher.refresh(stored.refreshToken)) {
            is TokenRefresher.Outcome.Refreshed -> {
                tokenStore.write(outcome.tokens)
                outcome.tokens.accessToken
            }
            TokenRefresher.Outcome.Refused -> endSession(SessionEndReason.REFRESH_REFUSED)
            // The server is in trouble, not the session: keep the tokens for the next attempt.
            TokenRefresher.Outcome.Unavailable -> null
        }
    }

    private fun endSession(reason: SessionEndReason): Nothing {
        tokenStore.clear()
        sessionEvents.notifyEnded(reason)
        throw SessionEndedException()
    }

    private fun Response.alreadyRepeated(): Boolean =
        generateSequence(priorResponse) { it.priorResponse }.any { it.code == HTTP_UNAUTHORIZED }

    private companion object {
        const val HTTP_UNAUTHORIZED = 401
    }
}

/**
 * Calls `GET user/auth/refresh-token` with the refresh token as the bearer. Its client has
 * the header and cipher interceptors but no authenticator, so a 401 here cannot recurse.
 */
internal class TokenRefresher(
    private val client: OkHttpClient,
    private val refreshUrl: HttpUrl,
) {
    sealed interface Outcome {
        class Refreshed(val tokens: AuthTokens) : Outcome

        /** HTTP 401, 404 or 409, or a success that does not hold both tokens. */
        data object Refused : Outcome

        /** Any other status, typically 5xx. */
        data object Unavailable : Outcome
    }

    /**
     * @throws IOException when the server could not be reached or timed out. The session
     *   stays as it is and the waiting request fails with that cause.
     */
    fun refresh(refreshToken: String): Outcome {
        if (!refreshToken.isHeaderSafe()) return Outcome.Refused
        val request = Request.Builder()
            .url(refreshUrl)
            .header(ApiHeaders.AUTHORIZATION, ApiHeaders.BEARER_PREFIX + refreshToken)
            .build()
        val response = try {
            client.newCall(request).execute()
        } catch (_: PayloadDecryptionException) {
            return Outcome.Refused
        }
        return response.use {
            when {
                it.isSuccessful -> parseTokens(it.body.string())?.let(Outcome::Refreshed) ?: Outcome.Refused
                it.code in REFUSED_STATUSES -> Outcome.Refused
                else -> Outcome.Unavailable
            }
        }
    }

    private fun parseTokens(text: String): AuthTokens? {
        val data = try {
            (Json.parseToJsonElement(text) as? JsonObject)?.get("data") as? JsonObject
        } catch (_: SerializationException) {
            null
        } ?: return null
        val accessToken = data.nonEmptyString("accessToken") ?: return null
        val refreshToken = data.nonEmptyString("refreshToken") ?: return null
        return AuthTokens(accessToken = accessToken, refreshToken = refreshToken)
    }

    private fun JsonObject.nonEmptyString(name: String): String? =
        (this[name] as? JsonPrimitive)?.takeIf { it.isString }?.content
            ?.takeIf { it.isNotEmpty() && it.isHeaderSafe() }

    private companion object {
        val REFUSED_STATUSES = setOf(401, 404, 409)
    }
}
