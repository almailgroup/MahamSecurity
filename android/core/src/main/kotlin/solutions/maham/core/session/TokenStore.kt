package solutions.maham.core.session

import java.util.concurrent.atomic.AtomicReference

/** The access and refresh token of one session. Both are opaque strings to the app. */
class AuthTokens(val accessToken: String, val refreshToken: String) {

    override fun equals(other: Any?): Boolean =
        other is AuthTokens && accessToken == other.accessToken && refreshToken == other.refreshToken

    override fun hashCode(): Int = 31 * accessToken.hashCode() + refreshToken.hashCode()

    // Tokens must never reach a log, so the default data-class rendering is not used.
    override fun toString(): String = "AuthTokens(redacted)"
}

/**
 * Where the session tokens live. The HTTP layer reads it on every request from OkHttp's
 * threads, so implementations must be thread-safe and must answer from memory.
 */
interface TokenStore {
    /** The stored pair, or null when nobody is logged in. */
    fun read(): AuthTokens?

    fun write(tokens: AuthTokens)

    fun clear()
}

class InMemoryTokenStore(initial: AuthTokens? = null) : TokenStore {
    private val tokens = AtomicReference(initial)

    override fun read(): AuthTokens? = tokens.get()

    override fun write(tokens: AuthTokens) {
        this.tokens.set(tokens)
    }

    override fun clear() {
        tokens.set(null)
    }
}
