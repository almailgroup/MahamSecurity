package solutions.maham.core.profile

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import solutions.maham.core.model.LenientStringSerializer
import solutions.maham.core.model.User

/** A country as the nationality picker lists it (`GET countries/list-countries`). */
@Serializable
data class Nationality(
    @SerialName("_id")
    @Serializable(with = LenientStringSerializer::class)
    val id: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val name: String? = null,
    @Serializable(with = LenientStringSerializer::class)
    val nationality: String? = null,
)

/** The nationality names the picker offers: each once, in alphabetical order. */
fun List<Nationality>.pickerNames(): List<String> =
    mapNotNull { it.nationality?.takeIf(String::isNotBlank) }.distinct().sorted()

/** The country of the nationality [name], as the Flutter form finds it: the first with that name. */
fun List<Nationality>.idOf(name: String): String? = firstOrNull { it.nationality.equals(name, ignoreCase = true) }?.id

/** The nationality name of the country [id]; null when it is not in the list. */
fun List<Nationality>.nameOf(id: String?): String? = id?.let { wanted -> firstOrNull { it.id == wanted }?.nationality }

/**
 * Kuwait in the server's country list, which a new address starts with because the companies
 * work there. It is found by its English name; a list without it presets nothing.
 */
fun List<Nationality>.homeCountry(): Nationality? = named(HOME_COUNTRY_NAME)

/** The country called [name], in any letter case; null for an empty name or one the list lacks. */
fun List<Nationality>.named(name: String): Nationality? =
    name.trim().takeIf { it.isNotEmpty() }?.let { wanted ->
        firstOrNull { it.name?.trim().equals(wanted, ignoreCase = true) && !it.id.isNullOrBlank() }
    }

private const val HOME_COUNTRY_NAME = "Kuwait"

/**
 * The body of `PUT user/update-personal-profile` for a company, a company role and a site
 * supervisor: the members the server changes for them. Null members are left out.
 *
 * @property emailToken the token of the verified new email address, sent with it in [email];
 *   [mobileToken] likewise.
 */
@Serializable
data class AccountProfileBody(
    val profileImage: String? = null,
    val name: String? = null,
    val email: String? = null,
    val mobile: String? = null,
    val emailToken: String? = null,
    val mobileToken: String? = null,
)

/**
 * The body of `POST profile-update-requests`: only the fields an employee changed. Null
 * members are left out.
 */
@Serializable
data class ProfileChangeRequestBody(
    val profileImage: String? = null,
    val name: String? = null,
    val email: String? = null,
    val mobile: String? = null,
    val gender: String? = null,
    val dateOfBirth: String? = null,
    val height: String? = null,
    val weight: String? = null,
    val nationalityId: String? = null,
    val experience: Int? = null,
    val qualification: String? = null,
    val civilId: String? = null,
    val civilIdExpiryDate: String? = null,
    val passportNumber: String? = null,
    val passportExpiryDate: String? = null,
    val drivingLicence: String? = null,
    val drivingLicenceExpiryDate: String? = null,
) {
    val isEmpty: Boolean
        get() = this == ProfileChangeRequestBody()
}

/**
 * A verified new email address or mobile number, waiting to be saved with the profile.
 *
 * @property token the token of the last one-time code, which proves the new value.
 * @property value the new email address, or the new number as `+<code> <number>`.
 */
@Serializable
data class VerifiedCredential(val kind: CredentialKind, val token: String, val value: String)

/** What a one-time code is sent to; [value] is the `type` of the credential calls. */
@Serializable
enum class CredentialKind(val value: Int) {
    MOBILE(1),
    EMAIL(2);

    /**
     * Whether [typed] may be sent as the new value, as the Flutter screen checks it: a number
     * of at least seven digits, or an address with an at sign.
     */
    fun accepts(typed: String): Boolean {
        val value = typed.trim()
        return value.isNotEmpty() && if (this == MOBILE) value.length >= MIN_MOBILE_LENGTH else '@' in value
    }

    private companion object {
        const val MIN_MOBILE_LENGTH = 7
    }
}

/** What saving the profile sends, by form. */
object ProfileRequests {

    /**
     * The changes of an employee's form against the stored [user], as the Flutter form finds them.
     * An expiry date goes along with a changed document number whenever one is set.
     *
     * @param picturePath the stored path of a new picture, when one was just uploaded.
     */
    fun employeeChanges(fields: ProfileFields, user: User, picturePath: String?): ProfileChangeRequestBody {
        val stored = user.guardDetails
        val mobile = fields.mobile.formatted
        val civilIdChanged = fields.civilId.isNotEmpty() && fields.civilId != stored?.civilId
        val civilExpiryChanged = fields.civilIdExpiry != null && fields.civilIdExpiry != stored?.civilIdExpiryDate?.utcDay()
        val passportChanged = fields.passportNumber.isNotEmpty() && fields.passportNumber != stored?.passportNumber
        val passportExpiryChanged = fields.passportExpiry != null && fields.passportExpiry != stored?.passportExpiryDate?.utcDay()
        val licenceChanged = fields.drivingLicence.isNotEmpty() && fields.drivingLicence != stored?.drivingLicence
        val licenceExpiryChanged =
            fields.drivingLicenceExpiry != null && fields.drivingLicenceExpiry != stored?.drivingLicenceExpiryDate?.utcDay()
        return ProfileChangeRequestBody(
            profileImage = picturePath?.takeIf { it.isNotEmpty() },
            name = fields.name.takeIf { it.isNotEmpty() && it != user.name },
            email = fields.email.takeIf { it.isNotEmpty() && it != user.email },
            mobile = mobile.takeIf { it.isNotEmpty() && it != user.mobile },
            gender = fields.gender.value.takeIf { it != stored?.gender?.lowercase() },
            dateOfBirth = fields.dateOfBirth?.takeIf { it != stored?.dateOfBirth?.utcDay() }?.toString(),
            height = fields.height.takeIf { it.isNotEmpty() && it != stored?.height },
            weight = fields.weight.takeIf { it.isNotEmpty() && it != stored?.weight },
            nationalityId = fields.nationalityId?.takeIf { it != stored?.nationality },
            experience = fields.experience.takeIf { it.isNotEmpty() && it != stored?.experience?.toString() }?.toIntOrNull(),
            qualification = fields.qualification.takeIf { it.isNotEmpty() && it != stored?.qualification },
            civilId = fields.civilId.takeIf { civilIdChanged },
            civilIdExpiryDate = fields.civilIdExpiry?.takeIf { civilExpiryChanged || civilIdChanged }?.toString(),
            passportNumber = fields.passportNumber.takeIf { passportChanged },
            passportExpiryDate = fields.passportExpiry?.takeIf { passportExpiryChanged || passportChanged }?.toString(),
            drivingLicence = fields.drivingLicence.takeIf { licenceChanged },
            drivingLicenceExpiryDate = fields.drivingLicenceExpiry?.takeIf { licenceExpiryChanged || licenceChanged }?.toString(),
        )
    }

    /**
     * The profile of a company, a company role or a site supervisor. The email address and the
     * mobile number go only with the token that proves them.
     */
    fun accountProfile(
        fields: ProfileFields,
        picturePath: String?,
        email: VerifiedCredential?,
        mobile: VerifiedCredential?,
    ): AccountProfileBody = AccountProfileBody(
        profileImage = picturePath?.takeIf { it.isNotEmpty() },
        name = fields.name.takeIf { it.isNotEmpty() },
        email = email?.value,
        mobile = mobile?.value,
        emailToken = email?.token,
        mobileToken = mobile?.token,
    )
}
