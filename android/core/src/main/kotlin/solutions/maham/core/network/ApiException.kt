package solutions.maham.core.network

import java.io.IOException
import java.io.InterruptedIOException
import java.net.SocketTimeoutException
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import retrofit2.HttpException

/** Every failure of an API call, as repositories throw it. */
sealed class ApiException(message: String?, cause: Throwable? = null) : Exception(message, cause) {

    /**
     * The server answered with a status outside 2xx. Success and failure are told apart by the
     * status alone.
     *
     * @property serverMessage the translated `error` text, or `message` on the routes that use
     *   that member instead. Null when the body is a field map or not JSON. Show it; never
     *   compare it, except with the machine code `recalculation_required`.
     * @property fieldErrors field path to message, from a validation failure (HTTP 422).
     * @property code the top-level `code` member, when the server sends one.
     * @property body the whole error object, for the routes that add members such as
     *   `existingId` or `conflicts`.
     */
    class Http(
        val status: Int,
        val serverMessage: String?,
        val fieldErrors: Map<String, String> = emptyMap(),
        val code: String? = null,
        val body: JsonObject? = null,
        cause: Throwable? = null,
    ) : ApiException(serverMessage ?: "HTTP $status", cause)

    /** No connection could be made, or it broke before the response arrived. */
    class NoConnection(cause: Throwable? = null) : ApiException("No connection", cause)

    /** Connecting, sending or receiving took longer than the limit. */
    class Timeout(cause: Throwable? = null) : ApiException("Request timed out", cause)

    /** A 2xx response that could not be decrypted or decoded. */
    class InvalidResponse(cause: Throwable? = null) : ApiException("Invalid response", cause)

    /**
     * The session could not be renewed. The tokens are gone and
     * [solutions.maham.core.session.SessionEvents.ended] has fired; screens show nothing.
     */
    class SessionEnded(cause: Throwable? = null) : ApiException("Session ended", cause)
}

/**
 * Runs one or more Retrofit calls and turns whatever they throw into an [ApiException].
 * Repositories wrap every call in it. Cancellation passes through untouched.
 */
suspend fun <T> apiCall(block: suspend () -> T): T = try {
    block()
} catch (error: Throwable) {
    throw error.toApiFailure()
}

internal fun Throwable.toApiFailure(): Throwable = when (this) {
    is CancellationException, is ApiException -> this
    is HttpException -> httpError(code(), response()?.errorBody()?.string(), this)
    is SessionEndedException -> ApiException.SessionEnded(this)
    is PayloadDecryptionException -> ApiException.InvalidResponse(this)
    is SocketTimeoutException -> ApiException.Timeout(this)
    // OkHttp reports a call timeout as a plain InterruptedIOException with this message.
    is InterruptedIOException -> if (message == "timeout") ApiException.Timeout(this) else ApiException.NoConnection(this)
    is IOException -> ApiException.NoConnection(this)
    is SerializationException -> ApiException.InvalidResponse(this)
    else -> this
}

/**
 * Reads an error body: `error` as text, `error` as a field map, `message` when `error` is
 * absent. Unknown members are kept in [ApiException.Http.body]; a body that is not a JSON
 * object (the HTML page of an unknown path, a proxy error) leaves only the status.
 */
internal fun httpError(status: Int, bodyText: String?, cause: Throwable? = null): ApiException.Http {
    val body = bodyText?.takeIf { it.isNotBlank() }?.let { text ->
        try {
            Json.parseToJsonElement(text) as? JsonObject
        } catch (_: SerializationException) {
            null
        }
    }
    val error = body?.get("error")?.takeUnless { it is JsonNull }
    val serverMessage = when (error) {
        null -> body?.get("message").textOrNull()
        else -> error.textOrNull()
    }
    val fieldErrors = (error as? JsonObject)
        ?.mapValues { (_, value) -> value.textOrNull() ?: value.toString() }
        .orEmpty()
    return ApiException.Http(
        status = status,
        serverMessage = serverMessage,
        fieldErrors = fieldErrors,
        code = body?.get("code").textOrNull(),
        body = body,
        cause = cause,
    )
}

private fun JsonElement?.textOrNull(): String? =
    (this as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content
