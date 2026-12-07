package solutions.maham.core.profile

import java.time.LocalDate
import java.time.ZoneOffset
import kotlin.time.Instant
import solutions.maham.core.country.Countries
import solutions.maham.core.country.Country
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.User
import solutions.maham.core.time.toJavaInstant
import solutions.maham.core.validation.MobileError
import solutions.maham.core.validation.Validators

/*
 * The "User Profile" screen. A company, a company role and a site supervisor change their name
 * and picture at once, and their email address and mobile number through a one-time code. An
 * employee changes every field of the profile, but only by asking: the changes go to the site
 * supervisor and the company for approval.
 */

/** Who fills in which form. */
enum class ProfileFormKind {
    /** Name, email and mobile; saved at once. */
    ACCOUNT,

    /** Every field of an employee's profile; saved as a request for approval. */
    EMPLOYEE;

    companion object {
        fun of(type: AccountType?): ProfileFormKind = when (type) {
            AccountType.COMPANY, AccountType.COMPANY_ROLE, AccountType.SITE_SUPERVISOR -> ACCOUNT
            else -> EMPLOYEE
        }
    }
}

/** The genders the form offers; [value] is what the server stores. */
enum class Gender(val value: String) {
    MALE("male"),
    FEMALE("female"),
    OTHER("other");

    companion object {
        fun of(value: String?): Gender? = entries.firstOrNull { it.value.equals(value?.trim(), ignoreCase = true) }
    }
}

/** A field of the form that can be refused. */
enum class ProfileField {
    NAME, EMAIL, MOBILE, DATE_OF_BIRTH, HEIGHT, WEIGHT, QUALIFICATION, EXPERIENCE,
    CIVIL_ID, CIVIL_ID_EXPIRY, PASSPORT_NUMBER, PASSPORT_EXPIRY, DRIVING_LICENCE, DRIVING_LICENCE_EXPIRY,
}

/** Why a field is refused; each is one message of the Flutter form. */
enum class ProfileFieldError {
    NAME_TOO_SHORT, NAME_TOO_LONG, NAME_LETTERS_ONLY,
    EMAIL_TOO_LONG, EMAIL_INVALID,
    MOBILE_INVALID,
    DATE_OF_BIRTH_IN_FUTURE,
    HEIGHT_FORMAT, WEIGHT_FORMAT,
    QUALIFICATION_LENGTH, EXPERIENCE_RANGE,
    CIVIL_ID_FORMAT, CIVIL_ID_EXPIRY_REQUIRED,
    PASSPORT_TOO_SHORT, PASSPORT_TOO_LONG, PASSPORT_FORMAT, PASSPORT_EXPIRY_REQUIRED,
    DRIVING_LICENCE_FORMAT, DRIVING_LICENCE_EXPIRY_REQUIRED,
    DATE_IN_PAST,
}

/**
 * A mobile number of the form: the country of its calling code and the national number.
 * A stored number is `+<code> <number>`; one without the space is read by trying the longest
 * calling code first, as the Flutter screen does.
 */
data class ProfilePhone(val country: Country = Countries.default, val number: String = "") {

    /** The number as the server stores it; empty when no number is typed. */
    val formatted: String
        get() = if (number.isBlank()) "" else "+${country.dialCode} ${number.trim()}"

    companion object {
        fun parse(stored: String?): ProfilePhone {
            val text = stored?.trim().orEmpty()
            if (text.isEmpty()) return ProfilePhone()
            val space = text.indexOf(' ')
            if (space != -1) {
                val code = text.substring(0, space).removePrefix("+")
                return ProfilePhone(Countries.byDialCode(code) ?: Countries.default, text.substring(space + 1).trim())
            }
            val digits = text.removePrefix("+")
            for (length in MAX_DIAL_CODE_LENGTH downTo 1) {
                if (digits.length <= length) continue
                val country = Countries.byDialCode(digits.substring(0, length)) ?: continue
                return ProfilePhone(country, digits.substring(length))
            }
            return ProfilePhone(number = digits)
        }

        private const val MAX_DIAL_CODE_LENGTH = 4
    }
}

/**
 * What the form holds. Dates are calendar days; a stored date is read on the UTC calendar, as
 * the server writes a day as its UTC midnight.
 *
 * @property nationalityId the country of the nationality, as the server stores it.
 */
data class ProfileFields(
    val name: String = "",
    val email: String = "",
    val mobile: ProfilePhone = ProfilePhone(),
    val gender: Gender = Gender.MALE,
    val dateOfBirth: LocalDate? = null,
    val height: String = "",
    val weight: String = "",
    val nationalityId: String? = null,
    val experience: String = "",
    val qualification: String = "",
    val civilId: String = "",
    val civilIdExpiry: LocalDate? = null,
    val passportNumber: String = "",
    val passportExpiry: LocalDate? = null,
    val drivingLicence: String = "",
    val drivingLicenceExpiry: LocalDate? = null,
) {
    companion object {
        /** The form filled in from the signed-in [user]; a missing gender reads as male, as in the Flutter form. */
        fun of(user: User): ProfileFields {
            val details = user.guardDetails
            return ProfileFields(
                name = user.name,
                email = user.email,
                mobile = ProfilePhone.parse(user.mobile),
                gender = Gender.of(details?.gender) ?: Gender.MALE,
                dateOfBirth = details?.dateOfBirth?.utcDay(),
                height = details?.height.orEmpty(),
                weight = details?.weight.orEmpty(),
                nationalityId = details?.nationality?.takeIf { it.isNotBlank() },
                experience = details?.experience?.toString().orEmpty(),
                qualification = details?.qualification.orEmpty(),
                civilId = details?.civilId.orEmpty(),
                civilIdExpiry = details?.civilIdExpiryDate?.utcDay(),
                passportNumber = details?.passportNumber.orEmpty(),
                passportExpiry = details?.passportExpiryDate?.utcDay(),
                drivingLicence = details?.drivingLicence.orEmpty(),
                drivingLicenceExpiry = details?.drivingLicenceExpiryDate?.utcDay(),
            )
        }
    }
}

internal fun Instant.utcDay(): LocalDate = toJavaInstant().atZone(ZoneOffset.UTC).toLocalDate()

/** The checks of the Flutter form (`validateEditProfileFields` and the checks behind its save button). */
object ProfileRules {

    // Letters of any script with their marks and spaces, and at least one letter.
    private fun isPersonName(value: String): Boolean =
        value.codePoints().anyMatch(Character::isLetter) &&
            value.codePoints().allMatch { Character.isLetter(it) || isMark(it) || Character.isWhitespace(it) }

    private val EMAIL = Regex("^(?!\\.)(?!.*\\.\\.)([A-Za-z0-9_'+\\-.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}$")
    private val MEASURE = Regex("^\\d{1,3}(\\.\\d{1,2})?$")
    private val DIGITS = Regex("^\\d+$")
    private val CIVIL_ID = Regex("^\\d{12}$")
    private val PASSPORT = Regex("^[A-Za-z0-9]+$")
    private val DRIVING_LICENCE = Regex("^[A-Za-z0-9-]{5,30}$")

    private const val MAX_HEIGHT = 300.0
    private const val MAX_WEIGHT = 500.0
    private const val MAX_EXPERIENCE = 60
    private const val MAX_EMAIL_LENGTH = 100

    /** Optional; when given, 2 to 50 letters and spaces. */
    fun nameError(raw: String): ProfileFieldError? {
        val value = raw.trim()
        return when {
            value.isEmpty() -> null
            value.length < 2 -> ProfileFieldError.NAME_TOO_SHORT
            value.length > 50 -> ProfileFieldError.NAME_TOO_LONG
            !isPersonName(value) -> ProfileFieldError.NAME_LETTERS_ONLY
            else -> null
        }
    }

    /** Optional; when given, an email address of at most 100 characters. */
    fun emailError(raw: String): ProfileFieldError? {
        val value = raw.trim()
        return when {
            value.isEmpty() -> null
            value.length > MAX_EMAIL_LENGTH -> ProfileFieldError.EMAIL_TOO_LONG
            !EMAIL.matches(value) -> ProfileFieldError.EMAIL_INVALID
            else -> null
        }
    }

    /** A typed number that does not fit the country's length; an empty one is fine. */
    fun mobileError(phone: ProfilePhone): ProfileFieldError? {
        if (phone.number.isBlank()) return null
        return if (Validators.mobile(phone.number, phone.country.phoneRule) == MobileError.INVALID_FORMAT) ProfileFieldError.MOBILE_INVALID else null
    }

    fun civilIdError(raw: String): ProfileFieldError? {
        val value = raw.trim()
        return if (value.isNotEmpty() && !CIVIL_ID.matches(value)) ProfileFieldError.CIVIL_ID_FORMAT else null
    }

    /** Required once a civil ID is entered, and not before [today]. */
    fun civilIdExpiryError(civilId: String, expiry: LocalDate?, today: LocalDate): ProfileFieldError? = when {
        civilId.isBlank() -> null
        expiry == null -> ProfileFieldError.CIVIL_ID_EXPIRY_REQUIRED
        expiry.isBefore(today) -> ProfileFieldError.DATE_IN_PAST
        else -> null
    }

    /** Optional; when given, 5 to 20 letters or digits. */
    fun passportError(raw: String): ProfileFieldError? {
        val value = raw.trim()
        return when {
            value.isEmpty() -> null
            value.length < 5 -> ProfileFieldError.PASSPORT_TOO_SHORT
            value.length > 20 -> ProfileFieldError.PASSPORT_TOO_LONG
            !PASSPORT.matches(value) -> ProfileFieldError.PASSPORT_FORMAT
            else -> null
        }
    }

    fun passportExpiryError(number: String, expiry: LocalDate?, today: LocalDate): ProfileFieldError? = when {
        number.isNotBlank() && expiry == null -> ProfileFieldError.PASSPORT_EXPIRY_REQUIRED
        expiry != null && expiry.isBefore(today) -> ProfileFieldError.DATE_IN_PAST
        else -> null
    }

    /** Optional; when given, 5 to 30 letters, digits or hyphens. */
    fun drivingLicenceError(raw: String): ProfileFieldError? {
        val value = raw.trim()
        return if (value.isNotEmpty() && !DRIVING_LICENCE.matches(value)) ProfileFieldError.DRIVING_LICENCE_FORMAT else null
    }

    fun drivingLicenceExpiryError(licence: String, expiry: LocalDate?, today: LocalDate): ProfileFieldError? = when {
        licence.isNotBlank() && expiry == null -> ProfileFieldError.DRIVING_LICENCE_EXPIRY_REQUIRED
        expiry != null && expiry.isBefore(today) -> ProfileFieldError.DATE_IN_PAST
        else -> null
    }

    /**
     * The errors that show while typing and keep the save button off: name, email, mobile and,
     * on the employee's form, the three identity documents.
     */
    fun liveErrors(fields: ProfileFields, kind: ProfileFormKind, today: LocalDate): Map<ProfileField, ProfileFieldError> = buildMap {
        nameError(fields.name)?.let { put(ProfileField.NAME, it) }
        emailError(fields.email)?.let { put(ProfileField.EMAIL, it) }
        mobileError(fields.mobile)?.let { put(ProfileField.MOBILE, it) }
        if (kind == ProfileFormKind.EMPLOYEE) {
            civilIdError(fields.civilId)?.let { put(ProfileField.CIVIL_ID, it) }
            civilIdExpiryError(fields.civilId, fields.civilIdExpiry, today)?.let { put(ProfileField.CIVIL_ID_EXPIRY, it) }
            passportError(fields.passportNumber)?.let { put(ProfileField.PASSPORT_NUMBER, it) }
            passportExpiryError(fields.passportNumber, fields.passportExpiry, today)?.let { put(ProfileField.PASSPORT_EXPIRY, it) }
            drivingLicenceError(fields.drivingLicence)?.let { put(ProfileField.DRIVING_LICENCE, it) }
            drivingLicenceExpiryError(fields.drivingLicence, fields.drivingLicenceExpiry, today)
                ?.let { put(ProfileField.DRIVING_LICENCE_EXPIRY, it) }
        }
    }

    /** Every error the form refuses a save for, as the Flutter form checks it when "Save" is pressed. */
    fun saveErrors(fields: ProfileFields, kind: ProfileFormKind, today: LocalDate): Map<ProfileField, ProfileFieldError> = buildMap {
        putAll(liveErrors(fields, kind, today))
        if (fields.dateOfBirth?.isAfter(today) == true) put(ProfileField.DATE_OF_BIRTH, ProfileFieldError.DATE_OF_BIRTH_IN_FUTURE)
        heightError(fields.height)?.let { put(ProfileField.HEIGHT, it) }
        weightError(fields.weight)?.let { put(ProfileField.WEIGHT, it) }
        qualificationError(fields.qualification)?.let { put(ProfileField.QUALIFICATION, it) }
        experienceError(fields.experience)?.let { put(ProfileField.EXPERIENCE, it) }
        // A civil ID expiry in the past is refused even without a civil ID.
        if (kind == ProfileFormKind.EMPLOYEE && ProfileField.CIVIL_ID_EXPIRY !in this && fields.civilIdExpiry?.isBefore(today) == true) {
            put(ProfileField.CIVIL_ID_EXPIRY, ProfileFieldError.DATE_IN_PAST)
        }
    }

    /** Optional; when given, centimetres up to 300 with at most two decimals. */
    fun heightError(raw: String): ProfileFieldError? = measureError(raw, MAX_HEIGHT)?.let { ProfileFieldError.HEIGHT_FORMAT }

    /** Optional; when given, kilograms up to 500 with at most two decimals. */
    fun weightError(raw: String): ProfileFieldError? = measureError(raw, MAX_WEIGHT)?.let { ProfileFieldError.WEIGHT_FORMAT }

    /** Optional; when given, 2 to 100 characters. */
    fun qualificationError(raw: String): ProfileFieldError? {
        val value = raw.trim()
        return if (value.isNotEmpty() && value.length !in 2..100) ProfileFieldError.QUALIFICATION_LENGTH else null
    }

    /** Optional; when given, whole years from 0 to 60. */
    fun experienceError(raw: String): ProfileFieldError? {
        val value = raw.trim()
        val outOfRange = value.isNotEmpty() && (!DIGITS.matches(value) || (value.toIntOrNull() ?: Int.MAX_VALUE) > MAX_EXPERIENCE)
        return if (outOfRange) ProfileFieldError.EXPERIENCE_RANGE else null
    }

    private fun measureError(raw: String, max: Double): Unit? {
        val value = raw.trim()
        if (value.isEmpty()) return null
        val number = value.toDoubleOrNull()
        return if (!MEASURE.matches(value) || number == null || number > max) Unit else null
    }

    private fun isMark(codePoint: Int): Boolean = when (Character.getType(codePoint).toByte()) {
        Character.NON_SPACING_MARK, Character.ENCLOSING_MARK, Character.COMBINING_SPACING_MARK -> true
        else -> false
    }
}
