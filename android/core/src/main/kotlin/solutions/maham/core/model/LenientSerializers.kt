package solutions.maham.core.model

import kotlin.time.Instant
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerializationException
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.descriptors.PrimitiveKind
import kotlinx.serialization.descriptors.PrimitiveSerialDescriptor
import kotlinx.serialization.descriptors.SerialDescriptor
import kotlinx.serialization.descriptors.nullable
import kotlinx.serialization.encoding.Decoder
import kotlinx.serialization.encoding.Encoder
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonDecoder
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonEncoder
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.longOrNull

/*
 * The server is not strict about types: a count can arrive as "3", a flag as 1, an id field
 * as a populated object. The Flutter models read such members one by one and fall back to
 * null, so one odd member never loses the whole record. These serializers do the same.
 */

private fun Decoder.jsonElement(): JsonElement =
    (this as? JsonDecoder)?.decodeJsonElement()
        ?: throw SerializationException("This serializer reads JSON only")

private fun Encoder.jsonElement(element: JsonElement) {
    (this as? JsonEncoder)?.encodeJsonElement(element)
        ?: throw SerializationException("This serializer writes JSON only")
}

private fun descriptor(name: String, kind: PrimitiveKind): SerialDescriptor =
    PrimitiveSerialDescriptor("solutions.maham.core.model.$name", kind).nullable

/** A JSON number or a numeric string as a whole number, fractions cut off; anything else is null. */
internal fun JsonElement.lenientInt(): Int? {
    val primitive = this as? JsonPrimitive ?: return null
    if (primitive is JsonNull) return null
    primitive.longOrNull?.let { return it.toInt() }
    val number = primitive.doubleOrNull ?: primitive.content.trim().toDoubleOrNull() ?: return null
    return if (number.isFinite()) number.toInt() else null
}

/** An integer sent as a number, a decimal (`5.0`) or a string (`"5"`). */
internal object LenientIntSerializer : KSerializer<Int?> {
    override val descriptor = descriptor("LenientInt", PrimitiveKind.INT)

    override fun deserialize(decoder: Decoder): Int? = decoder.jsonElement().lenientInt()

    override fun serialize(encoder: Encoder, value: Int?) =
        encoder.jsonElement(value?.let(::JsonPrimitive) ?: JsonNull)
}

/** A decimal sent as a number or a string. */
internal object LenientDoubleSerializer : KSerializer<Double?> {
    override val descriptor = descriptor("LenientDouble", PrimitiveKind.DOUBLE)

    override fun deserialize(decoder: Decoder): Double? {
        val primitive = decoder.jsonElement() as? JsonPrimitive ?: return null
        if (primitive is JsonNull) return null
        val number = primitive.doubleOrNull ?: primitive.content.trim().toDoubleOrNull()
        return number?.takeIf { it.isFinite() }
    }

    override fun serialize(encoder: Encoder, value: Double?) =
        encoder.jsonElement(value?.let(::JsonPrimitive) ?: JsonNull)
}

/**
 * A flag sent as `true`, as a number (anything but 0 is true) or as one of the strings
 * `true`, `false`, `1`, `0`, the same readings as `_boolFromJson` in the Flutter user model.
 */
internal object LenientBooleanSerializer : KSerializer<Boolean?> {
    override val descriptor = descriptor("LenientBoolean", PrimitiveKind.BOOLEAN)

    override fun deserialize(decoder: Decoder): Boolean? {
        val primitive = decoder.jsonElement() as? JsonPrimitive ?: return null
        if (primitive is JsonNull) return null
        if (!primitive.isString) {
            return primitive.booleanOrNull ?: primitive.doubleOrNull?.let { it != 0.0 }
        }
        return when (primitive.content.trim().lowercase()) {
            "true", "1" -> true
            "false", "0" -> false
            else -> null
        }
    }

    override fun serialize(encoder: Encoder, value: Boolean?) =
        encoder.jsonElement(value?.let(::JsonPrimitive) ?: JsonNull)
}

/**
 * A text or an id. A number or a flag is taken as its text. A populated reference (an object
 * with `_id`) is reduced to that id, which is how the same field looks on other endpoints.
 */
internal object LenientStringSerializer : KSerializer<String?> {
    override val descriptor = descriptor("LenientString", PrimitiveKind.STRING)

    override fun deserialize(decoder: Decoder): String? = when (val element = decoder.jsonElement()) {
        is JsonNull -> null
        is JsonPrimitive -> element.content
        is JsonObject -> (element["_id"] as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content
        is JsonArray -> null
    }

    override fun serialize(encoder: Encoder, value: String?) =
        encoder.jsonElement(value?.let(::JsonPrimitive) ?: JsonNull)
}

/** An ISO-8601 timestamp, as the server writes its dates. Unreadable text is null. */
internal object LenientInstantSerializer : KSerializer<Instant?> {
    override val descriptor = descriptor("LenientInstant", PrimitiveKind.STRING)

    override fun deserialize(decoder: Decoder): Instant? {
        val primitive = decoder.jsonElement() as? JsonPrimitive ?: return null
        if (primitive is JsonNull || !primitive.isString) return null
        return try {
            Instant.parse(primitive.content.trim())
        } catch (_: IllegalArgumentException) {
            null
        }
    }

    override fun serialize(encoder: Encoder, value: Instant?) =
        encoder.jsonElement(value?.let { JsonPrimitive(it.toString()) } ?: JsonNull)
}

/**
 * A timestamp of an attendance record. Like [LenientInstantSerializer], and a text without a
 * zone is taken as UTC, as the Flutter attendance timer reads it.
 */
internal object UtcInstantSerializer : KSerializer<Instant?> {
    override val descriptor = descriptor("UtcInstant", PrimitiveKind.STRING)

    override fun deserialize(decoder: Decoder): Instant? {
        val primitive = decoder.jsonElement() as? JsonPrimitive ?: return null
        if (primitive is JsonNull || !primitive.isString) return null
        val text = primitive.content.trim()
        return parseOrNull(text) ?: parseOrNull("${text}Z")
    }

    private fun parseOrNull(text: String): Instant? = try {
        Instant.parse(text)
    } catch (_: IllegalArgumentException) {
        null
    }

    override fun serialize(encoder: Encoder, value: Instant?) =
        encoder.jsonElement(value?.let { JsonPrimitive(it.toString()) } ?: JsonNull)
}

/** A list of whole numbers; an element that is not a number is skipped, a non-list is empty. */
internal object LenientIntListSerializer : KSerializer<List<Int>> {
    private val delegate = ListSerializer(Int.serializer())

    override val descriptor: SerialDescriptor = delegate.descriptor

    override fun deserialize(decoder: Decoder): List<Int> =
        (decoder.jsonElement() as? JsonArray)?.mapNotNull { it.lenientInt() }.orEmpty()

    override fun serialize(encoder: Encoder, value: List<Int>) = delegate.serialize(encoder, value)
}

/** A list of decimals with the same tolerance as [LenientIntListSerializer]. */
internal object LenientDoubleListSerializer : KSerializer<List<Double>> {
    private val delegate = ListSerializer(Double.serializer())

    override val descriptor: SerialDescriptor = delegate.descriptor

    override fun deserialize(decoder: Decoder): List<Double> =
        (decoder.jsonElement() as? JsonArray)?.mapNotNull { element ->
            val primitive = element as? JsonPrimitive ?: return@mapNotNull null
            (primitive.doubleOrNull ?: primitive.content.trim().toDoubleOrNull())?.takeIf { it.isFinite() }
        }.orEmpty()

    override fun serialize(encoder: Encoder, value: List<Double>) = delegate.serialize(encoder, value)
}

/**
 * A nested record that becomes null when the member is not an object or cannot be read,
 * instead of failing the record around it.
 */
internal abstract class LenientObjectSerializer<T : Any>(inner: () -> KSerializer<T>) : KSerializer<T?> {
    // Resolved on first use: a model and the serializer of its nested model refer to each other
    // during class initialisation.
    private val inner: KSerializer<T> by lazy(inner)

    override val descriptor: SerialDescriptor by lazy { this.inner.descriptor.nullable }

    override fun deserialize(decoder: Decoder): T? {
        val jsonDecoder = decoder as? JsonDecoder
            ?: throw SerializationException("This serializer reads JSON only")
        val element = jsonDecoder.decodeJsonElement() as? JsonObject ?: return null
        return try {
            jsonDecoder.json.decodeFromJsonElement(inner, element)
        } catch (_: SerializationException) {
            null
        }
    }

    override fun serialize(encoder: Encoder, value: T?) {
        val jsonEncoder = encoder as? JsonEncoder
            ?: throw SerializationException("This serializer writes JSON only")
        jsonEncoder.encodeJsonElement(
            if (value == null) JsonNull else jsonEncoder.json.encodeToJsonElement(inner, value),
        )
    }
}

/**
 * A list of nested records. An element that is not an object, or cannot be read, is skipped,
 * so one odd entry never loses the others; a member that is not a list is empty.
 */
internal abstract class LenientObjectListSerializer<T : Any>(inner: () -> KSerializer<T>) : KSerializer<List<T>> {
    private val inner: KSerializer<T> by lazy(inner)

    override val descriptor: SerialDescriptor by lazy { ListSerializer(this.inner).descriptor }

    override fun deserialize(decoder: Decoder): List<T> {
        val jsonDecoder = decoder as? JsonDecoder
            ?: throw SerializationException("This serializer reads JSON only")
        val array = jsonDecoder.decodeJsonElement() as? JsonArray ?: return emptyList()
        return array.mapNotNull { element ->
            if (element !is JsonObject) return@mapNotNull null
            try {
                jsonDecoder.json.decodeFromJsonElement(inner, element)
            } catch (_: SerializationException) {
                null
            }
        }
    }

    override fun serialize(encoder: Encoder, value: List<T>) {
        val jsonEncoder = encoder as? JsonEncoder
            ?: throw SerializationException("This serializer writes JSON only")
        jsonEncoder.encodeJsonElement(jsonEncoder.json.encodeToJsonElement(ListSerializer(inner), value))
    }
}

/**
 * A reference that the server sends populated (an object) on some endpoints and as its bare id
 * on others. The bare id becomes a record with only that id, through [fromId].
 */
internal abstract class LenientReferenceSerializer<T : Any>(
    inner: () -> KSerializer<T>,
    private val fromId: (String) -> T,
) : KSerializer<T?> {
    private val inner: KSerializer<T> by lazy(inner)

    override val descriptor: SerialDescriptor by lazy { this.inner.descriptor.nullable }

    override fun deserialize(decoder: Decoder): T? {
        val jsonDecoder = decoder as? JsonDecoder
            ?: throw SerializationException("This serializer reads JSON only")
        return when (val element = jsonDecoder.decodeJsonElement()) {
            is JsonObject -> try {
                jsonDecoder.json.decodeFromJsonElement(inner, element)
            } catch (_: SerializationException) {
                null
            }
            is JsonPrimitive -> element.takeUnless { it is JsonNull }?.content?.trim()?.takeIf { it.isNotEmpty() }?.let(fromId)
            is JsonArray -> null
        }
    }

    override fun serialize(encoder: Encoder, value: T?) {
        val jsonEncoder = encoder as? JsonEncoder
            ?: throw SerializationException("This serializer writes JSON only")
        jsonEncoder.encodeJsonElement(
            if (value == null) JsonNull else jsonEncoder.json.encodeToJsonElement(inner, value),
        )
    }
}

/** A list of ids, where a populated reference gives its `_id`; anything else is skipped. */
internal object LenientIdListSerializer : KSerializer<List<String>> {
    private val delegate = ListSerializer(String.serializer())

    override val descriptor: SerialDescriptor = delegate.descriptor

    override fun deserialize(decoder: Decoder): List<String> =
        (decoder.jsonElement() as? JsonArray)?.mapNotNull { element ->
            val id = when (element) {
                is JsonObject -> (element["_id"] as? JsonPrimitive)?.takeUnless { it is JsonNull }?.content
                is JsonPrimitive -> element.takeUnless { it is JsonNull }?.content
                is JsonArray -> null
            }
            id?.trim()?.takeIf { it.isNotEmpty() }
        }.orEmpty()

    override fun serialize(encoder: Encoder, value: List<String>) = delegate.serialize(encoder, value)
}
