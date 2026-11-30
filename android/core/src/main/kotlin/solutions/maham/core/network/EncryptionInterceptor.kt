package solutions.maham.core.network

import java.io.IOException
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.HttpUrl
import okhttp3.Interceptor
import okhttp3.MediaType
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.ResponseBody.Companion.toResponseBody
import okio.Buffer
import solutions.maham.core.crypto.CipherEnvelope
import solutions.maham.core.crypto.PayloadCipher
import solutions.maham.core.crypto.PayloadCipherException

/** A successful response carried a `mac` wrapper that could not be verified, opened or parsed. */
class PayloadDecryptionException(message: String, cause: Throwable? = null) : IOException(message, cause)

/**
 * Encrypts JSON request bodies into `{"mac", "value"}` and opens successful JSON responses
 * that carry `mac`.
 *
 * Left as they are, like the Flutter client and the server do: GET requests, missing or empty
 * bodies, the empty object and the empty array, bodies that are not JSON (multipart, raw
 * bytes), every error response and every response without `mac`.
 */
internal class EncryptionInterceptor(
    private val apiBase: HttpUrl,
    private val requestCipher: PayloadCipher,
    private val responseCipher: PayloadCipher,
) : Interceptor {

    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        if (!request.url.isUnder(apiBase)) return chain.proceed(request)
        return decrypted(chain.proceed(encrypted(request)))
    }

    private fun encrypted(request: Request): Request {
        val body = request.body ?: return request
        if (request.method == "GET" || request.method == "HEAD") return request
        if (!body.contentType().isJson()) return request
        // The app never sends this header. Should a caller add it, the server skips decryption
        // for that request, so the body has to stay plain.
        if (request.header(ApiHeaders.ENVIRONMENT) == ApiHeaders.ENVIRONMENT_TEST) return request

        val text = Buffer().also { body.writeTo(it) }.readUtf8()
        if (text.isBlank() || text.isEmptyJsonContainer()) return request

        val envelope = try {
            requestCipher.encrypt(text)
        } catch (error: PayloadCipherException) {
            // OkHttp only delivers IOExceptions to the caller; anything else would crash its thread.
            throw IOException("Request body could not be encrypted", error)
        }
        val wrapper = buildJsonObject {
            put("mac", envelope.mac)
            put("value", envelope.value)
        }
        val wrapped = wrapper.toString().encodeToByteArray().toRequestBody(JSON_MEDIA_TYPE)
        return request.newBuilder().method(request.method, wrapped).build()
    }

    private fun decrypted(response: Response): Response {
        if (!response.isSuccessful) return response
        val body = response.body
        val contentType = body.contentType()
        if (!contentType.isJson()) return response

        val plain = open(body.string())
        return response.newBuilder()
            .removeHeader("Content-Length")
            .body(plain.encodeToByteArray().toResponseBody(contentType))
            .build()
    }

    private fun open(text: String): String {
        val wrapper = text.parseJsonOrNull() as? JsonObject ?: return text
        if ("mac" !in wrapper) return text

        val mac = wrapper.stringMember("mac")
        val value = wrapper.stringMember("value")
        if (mac == null || value == null) {
            throw PayloadDecryptionException("Encrypted response is malformed")
        }
        val plain = try {
            responseCipher.decrypt(CipherEnvelope(mac = mac, value = value))
        } catch (error: PayloadCipherException) {
            throw PayloadDecryptionException("Encrypted response could not be opened: ${error.reason}", error)
        }
        // An empty plaintext is an empty payload; anything else has to be JSON.
        if (plain.isNotEmpty() && plain.parseJsonOrNull() == null) {
            throw PayloadDecryptionException("Decrypted response is not JSON")
        }
        return plain
    }

    private fun String.isEmptyJsonContainer(): Boolean = when (val element = parseJsonOrNull()) {
        is JsonObject -> element.isEmpty()
        is JsonArray -> element.isEmpty()
        else -> false
    }

    private fun String.parseJsonOrNull(): JsonElement? = try {
        Json.parseToJsonElement(this)
    } catch (_: SerializationException) {
        null
    }

    private fun JsonObject.stringMember(name: String): String? =
        (this[name] as? JsonPrimitive)?.takeIf { it.isString }?.content

    private fun MediaType?.isJson(): Boolean = this != null && type == "application" && subtype == "json"

    private companion object {
        val JSON_MEDIA_TYPE = ApiHeaders.JSON.toMediaType()
    }
}
