package solutions.maham.core.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/**
 * A user that a record names, as the server joins it in (`{_id, name, email, profileImage,
 * userType}`), or only by id where the record is not populated.
 *
 * @property userType the account type of the user, as [AccountType.value].
 */
@Serializable
data class PersonRef(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val email: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val profileImage: String? = null,
    @Serializable(with = LenientIntSerializer::class)
    val userType: Int? = null,
)

/** A populated user, or a bare id that becomes a user with only that id. */
internal object PersonRefSerializer : LenientReferenceSerializer<PersonRef>({ PersonRef.serializer() }, { PersonRef(id = it) })
