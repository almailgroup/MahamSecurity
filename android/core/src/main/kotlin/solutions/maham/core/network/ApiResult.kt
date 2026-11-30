package solutions.maham.core.network

import java.lang.reflect.ParameterizedType
import java.lang.reflect.Type
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.serializer
import okhttp3.ResponseBody
import retrofit2.Converter
import retrofit2.Retrofit

/**
 * A successful response after decryption and unwrapping.
 *
 * Declare it as the return type of a Retrofit function, for example
 * `suspend fun list(@QueryMap query: Map<String, String>): ApiResult<List<Shift>>`.
 * Use `ApiResult<Unit>` when only [message] matters.
 *
 * @property data decoded from the `data` member when it is present and not null, otherwise
 *   from the whole body. The second case covers the endpoints that answer without a wrapper
 *   and lets top-level members such as `message` reach a model.
 * @property message the translated top-level `message`. Never compare it, except with the
 *   machine code `2fa_enable`.
 * @property total `meta.total` of a paged list.
 */
data class ApiResult<T>(
    val data: T,
    val message: String? = null,
    val total: Int? = null,
)

/** Reads the response envelope for every Retrofit function that returns [ApiResult]. */
internal class EnvelopeConverterFactory(private val json: Json) : Converter.Factory() {

    override fun responseBodyConverter(
        type: Type,
        annotations: Array<out Annotation>,
        retrofit: Retrofit,
    ): Converter<ResponseBody, *>? {
        if (getRawType(type) != ApiResult::class.java) return null
        require(type is ParameterizedType) { "ApiResult must name its data type, for example ApiResult<Unit>" }
        return EnvelopeConverter(json, getParameterUpperBound(0, type))
    }

    private class EnvelopeConverter(
        private val json: Json,
        dataType: Type,
    ) : Converter<ResponseBody, ApiResult<Any?>> {

        private val decode: (JsonElement) -> Any? = decoderFor(dataType)

        override fun convert(value: ResponseBody): ApiResult<Any?> {
            val text = value.use { it.string() }
            // `{}` is a legal success body, and an empty payload is treated the same way.
            val body = if (text.isBlank()) JsonObject(emptyMap()) else Json.parseToJsonElement(text)
            val envelope = body as? JsonObject
            val data = envelope?.get("data")?.takeUnless { it is JsonNull }
            return ApiResult(
                data = decode(data ?: body),
                message = (envelope?.get("message") as? JsonPrimitive)?.takeIf { it.isString }?.content,
                total = (envelope?.get("meta") as? JsonObject)?.get("total").toCount(),
            )
        }

        private fun decoderFor(type: Type): (JsonElement) -> Any? {
            if (type == Unit::class.java) return { }
            if (type is ParameterizedType && type.rawType == List::class.java) {
                val element = json.serializersModule.serializer(getParameterUpperBound(0, type))
                return { source -> decodeList(element, source) }
            }
            val serializer = json.serializersModule.serializer(type)
            return { source -> json.decodeFromJsonElement(serializer, source) }
        }

        /**
         * The Flutter list parsers accept an array, or a string holding the JSON of an array,
         * give an empty list for anything else and skip an element that does not parse. Screens
         * rely on that when a list endpoint answers with only a `message`.
         */
        private fun decodeList(element: KSerializer<Any>, source: JsonElement): List<Any> {
            val array = when {
                source is JsonArray -> source
                source is JsonPrimitive && source.isString -> source.content.parseArrayOrNull()
                else -> null
            } ?: return emptyList()
            return array.mapNotNull { item ->
                try {
                    json.decodeFromJsonElement(element, item)
                } catch (_: SerializationException) {
                    null
                }
            }
        }

        private fun String.parseArrayOrNull(): JsonArray? = try {
            Json.parseToJsonElement(this) as? JsonArray
        } catch (_: SerializationException) {
            null
        }

        private fun JsonElement?.toCount(): Int? {
            val primitive = this as? JsonPrimitive ?: return null
            return primitive.intOrNull ?: primitive.content.toDoubleOrNull()?.toInt()
        }
    }
}
