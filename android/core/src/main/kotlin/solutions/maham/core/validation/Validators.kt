package solutions.maham.core.validation

import solutions.maham.core.repository.SignInIdentifier

/**
 * A failed field check. It carries no text: the screen picks the string.
 *
 * @property messageKey the key of the message the Flutter app shows for this failure, as it is
 *   named in the ARB files. The Android string resource has the same name in snake_case
 *   (`errorPasswordRequired` is `R.string.error_password_required`). Null where Flutter shows
 *   no message and only keeps the submit button disabled.
 */
sealed interface ValidationError {
    val messageKey: String?
}

/** The length limits of a national mobile number for one country, from the country picker data. */
data class PhoneRule(
    /** The country calling code without the plus sign. */
    val dialCode: String,
    val minLength: Int,
    val maxLength: Int,
)

enum class EmailError(override val messageKey: String) : ValidationError {
    REQUIRED("errorEmailAddressRequired"),
    INVALID_FORMAT("errorEmailAddressInvalidFormat"),
}

enum class EmailOrMobileError(override val messageKey: String) : ValidationError {
    REQUIRED("errorEmailMobileRequired"),
    INVALID_MOBILE_FORMAT("errorMobileInvalidFormat"),
    INVALID_EMAIL_FORMAT("errorEmailAddressInvalidFormat"),
}

enum class MobileError(override val messageKey: String) : ValidationError {
    REQUIRED("pleaseEnterMobileNumber"),
    INVALID_FORMAT("errorMobileInvalidFormat"),
}

/** The password of an existing account: sign-in and the "current password" field. */
enum class CurrentPasswordError(override val messageKey: String) : ValidationError {
    REQUIRED("errorPasswordRequired"),
}

/** A password being chosen: reset password and the "new password" field. */
enum class NewPasswordError(override val messageKey: String) : ValidationError {
    REQUIRED("errorPasswordRequired"),
    INVALID_PATTERN("errorPasswordInvalidPattern"),

    /** Change password only. */
    SAME_AS_CURRENT("errorNewPasswordSameAsCurrent"),
}

enum class ConfirmPasswordError(override val messageKey: String) : ValidationError {
    REQUIRED("errorConfirmPasswordRequired"),
    NOT_MATCH("errorConfirmPasswordNotMatch"),
}

/** The four-digit code sent by email or SMS. */
enum class OtpCodeError : ValidationError {
    REQUIRED,
    INVALID_LENGTH;

    override val messageKey: String? get() = null
}

/** The six-digit code of the authenticator app. */
enum class AuthenticatorCodeError : ValidationError {
    INVALID_LENGTH;

    override val messageKey: String? get() = null
}

enum class NameError(override val messageKey: String) : ValidationError {
    REQUIRED("errorExtraInputRequired"),
    INVALID_FORMAT("errorInvalidFullName"),
}

/** A required free-text field such as a role name or a title. */
enum class RequiredTextError(override val messageKey: String) : ValidationError {
    REQUIRED("errorExtraInputRequired"),
    TOO_SHORT("minimum2CharacterRequired"),
    NO_LETTER("pleaseEnterAValidInput"),
}

/**
 * The field rules of the Flutter app (`utils/form_inputs`, `AppConstants`), result for result.
 *
 * Each function returns null for a valid value. The rules are written out by hand instead of
 * reusing the Dart patterns: the regular-expression engines of Dart, the JVM and Android
 * disagree on `\s`, on `.` and on case-insensitive matching, and these rules must give the
 * same answer in the tests and on a device.
 *
 * The server is stricter in places (a password is at most 20 characters and any non-alphanumeric
 * character counts as special; a mobile number is 8 to 20 characters with its prefix). What it
 * refuses comes back as an HTTP 422 with field messages.
 */
object Validators {

    const val OTP_CODE_LENGTH = 4
    const val AUTHENTICATOR_CODE_LENGTH = 6

    /** The limit the password fields enforce while typing. Longer text cannot be entered. */
    const val PASSWORD_FIELD_MAX_LENGTH = 20

    private const val PASSWORD_MIN_LENGTH = 8
    private const val REQUIRED_TEXT_MIN_LENGTH = 2

    // The escaped character is the typographic apostrophe U+2019, as in the Dart pattern. The
    // plain apostrophe is not in the set.
    private const val PASSWORD_SPECIAL_CHARACTERS = "!@#\$%^&*_,.?\u2019:;\""

    private val EMAIL_TOP_LEVEL_DOMAINS = listOf("com", "co", "in")

    /** `EmailAddressInput`: a field that takes an email address only. The value is not trimmed. */
    fun email(value: String): EmailError? = when {
        value.isEmpty() -> EmailError.REQUIRED
        !isEmail(value) -> EmailError.INVALID_FORMAT
        else -> null
    }

    /**
     * `EmailMobileInput`: the sign-in and forgotten-password field. Digits only means a mobile
     * number, checked against [phoneRule]; anything else must be an email address.
     *
     * @param phoneRule the selected country; without one, digits are judged as an email address.
     */
    fun emailOrMobile(value: String, phoneRule: PhoneRule?): EmailOrMobileError? {
        val trimmed = value.dartTrim()
        return when {
            trimmed.isEmpty() -> EmailOrMobileError.REQUIRED
            phoneRule != null && isOnlyDigits(trimmed) ->
                if (hasMobileLength(trimmed, phoneRule)) null else EmailOrMobileError.INVALID_MOBILE_FORMAT
            !isEmail(trimmed) -> EmailOrMobileError.INVALID_EMAIL_FORMAT
            else -> null
        }
    }

    /** `MobileInput`: a field that takes a mobile number only. */
    fun mobile(value: String, phoneRule: PhoneRule?): MobileError? {
        val trimmed = value.dartTrim()
        return when {
            trimmed.isEmpty() -> MobileError.REQUIRED
            phoneRule != null && isOnlyDigits(trimmed) && hasMobileLength(trimmed, phoneRule) -> null
            else -> MobileError.INVALID_FORMAT
        }
    }

    /**
     * Turns a value that passed [emailOrMobile] into what the sign-in calls take, with the
     * same test for "is a mobile number" as the validation.
     */
    fun signInIdentifier(value: String, dialCode: String): SignInIdentifier {
        val trimmed = value.dartTrim()
        return if (isOnlyDigits(trimmed)) {
            SignInIdentifier.Mobile(dialCode = dialCode, number = trimmed)
        } else {
            SignInIdentifier.Email(trimmed)
        }
    }

    /** `UserPasswordInput`: the password at sign-in and the current password. Only presence is checked. */
    fun currentPassword(value: String): CurrentPasswordError? =
        if (value.isEmpty()) CurrentPasswordError.REQUIRED else null

    /**
     * `PasswordInput`: at least 8 characters on one line with a lowercase letter a-z, an
     * uppercase letter A-Z, a digit 0-9 and one of `!@#$%^&*_,.?’:;"`.
     */
    fun newPassword(value: String): NewPasswordError? = when {
        value.isEmpty() -> NewPasswordError.REQUIRED
        !matchesPasswordPattern(value) -> NewPasswordError.INVALID_PATTERN
        else -> null
    }

    /**
     * The new password of the change-password form: [newPassword], then it must differ from a
     * non-empty [currentPassword].
     */
    fun changedPassword(value: String, currentPassword: String): NewPasswordError? =
        newPassword(value)
            ?: NewPasswordError.SAME_AS_CURRENT.takeIf { currentPassword.isNotEmpty() && value == currentPassword }

    /** `ConfirmPasswordInput`: present, and equal to [password]. */
    fun confirmPassword(value: String, password: String): ConfirmPasswordError? = when {
        value.isEmpty() -> ConfirmPasswordError.REQUIRED
        value != password -> ConfirmPasswordError.NOT_MATCH
        else -> null
    }

    /** `OtpCodeInput`: present and at least [OTP_CODE_LENGTH] characters. */
    fun otpCode(value: String): OtpCodeError? = when {
        value.isEmpty() -> OtpCodeError.REQUIRED
        value.length < OTP_CODE_LENGTH -> OtpCodeError.INVALID_LENGTH
        else -> null
    }

    /** `GoogleAuthFormController`: exactly [AUTHENTICATOR_CODE_LENGTH] characters after trimming. */
    fun authenticatorCode(value: String): AuthenticatorCodeError? =
        if (value.dartTrim().length == AUTHENTICATOR_CODE_LENGTH) null else AuthenticatorCodeError.INVALID_LENGTH

    /** The code as it is sent: trimmed. */
    fun normalizedAuthenticatorCode(value: String): String = value.dartTrim()

    /** A person's name, required, checked trimmed by [isPersonName]. */
    fun personName(value: String): NameError? = when {
        value.isEmpty() -> NameError.REQUIRED
        !isPersonName(value.dartTrim()) -> NameError.INVALID_FORMAT
        else -> null
    }

    /**
     * The server's rule for the name of a person (`PERSON_NAME_PATTERN`,
     * `^(?!\s*-)(?=.*\p{L})[\p{L}\p{M}\s-]+$` in Unicode mode): letters of any script with
     * their combining marks, spaces and hyphens; a letter on the first line, as the look-ahead
     * cannot pass a line break; and no hyphen before the first character that is not a space.
     * Apostrophes, dots, digits and other symbols are refused. Every form that names a person
     * checks with it: the company owner, staff, guards, site supervisors, visitors, profile
     * changes and bank account holders.
     */
    fun isPersonName(value: String): Boolean {
        if (value.isEmpty() || !value.codePoints().allMatch(::isPersonNameCharacter)) return false
        if (value.firstOrNull { !it.isEcmaWhitespace() } == '-') return false
        val firstLine = value.takeWhile { !it.isLineTerminator() }
        return firstLine.codePoints().anyMatch { Character.isLetter(it) }
    }

    /** A character [isPersonName] lets through anywhere: a letter, a mark, a space or a hyphen. */
    fun isPersonNameCharacter(codePoint: Int): Boolean =
        Character.isLetter(codePoint) || isMark(codePoint) || codePoint == '-'.code ||
            (Character.isBmpCodePoint(codePoint) && codePoint.toChar().isEcmaWhitespace())

    /** What a name field keeps of typed or pasted text: the characters of [isPersonNameCharacter]. */
    fun personNameCharacters(text: String): String = buildString {
        text.codePoints().filter(::isPersonNameCharacter).forEach(::appendCodePoint)
    }

    /** `ExtraTextInput`: present, at least two characters, at least one letter. Not trimmed. */
    fun requiredText(value: String): RequiredTextError? = when {
        value.isEmpty() -> RequiredTextError.REQUIRED
        value.length < REQUIRED_TEXT_MIN_LENGTH -> RequiredTextError.TOO_SHORT
        !value.codePoints().anyMatch { Character.isLetter(it) } -> RequiredTextError.NO_LETTER
        else -> null
    }

    /**
     * `isOnlyDigit`, pattern `^-?[0-9]+$`: ASCII digits with an optional leading minus sign.
     * The minus sign is a quirk of the Flutter rule, kept so both apps route the same input
     * the same way.
     */
    fun isOnlyDigits(value: String): Boolean {
        val digits = value.removePrefix("-")
        return digits.isNotEmpty() && digits.all { it in '0'..'9' }
    }

    // A leading zero is a trunk prefix, not part of the number, so it does not count.
    private fun hasMobileLength(trimmed: String, rule: PhoneRule): Boolean {
        val number = trimmed.replace(" ", "").removePrefix("0")
        return number.length in rule.minLength..rule.maxLength
    }

    /** Pattern `^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.(com|co|in)$`, ASCII case-insensitive. */
    private fun isEmail(value: String): Boolean {
        val at = value.indexOf('@')
        // The local part cannot hold an at sign, so the first one is the separator.
        if (at < 1) return false
        val local = value.substring(0, at)
        val domain = value.substring(at + 1)
        if (!local.all { it.isAsciiLetterOrDigit() || it in "._%+-" }) return false
        if (!domain.all { it.isAsciiLetterOrDigit() || it in ".-" }) return false
        val lastDot = domain.lastIndexOf('.')
        // At least one character before the dot that starts the top-level domain.
        if (lastDot < 1) return false
        return domain.substring(lastDot + 1).lowercase() in EMAIL_TOP_LEVEL_DOMAINS
    }

    /**
     * Pattern `^.*(?=.{8,255})((?=.*[!@#$%^&*_,.?’:;"]))(?=.*\d)((?=.*[A-Z]))((?=.*[a-z])).*$`.
     * The look-aheads may start at the first character, so each is a test on the whole value.
     * `{8,255}` therefore sets a minimum only, and `.` keeps the value on one line.
     */
    private fun matchesPasswordPattern(value: String): Boolean =
        value.none { it.isLineTerminator() } &&
            value.length >= PASSWORD_MIN_LENGTH &&
            value.any { it in PASSWORD_SPECIAL_CHARACTERS } &&
            value.any { it in '0'..'9' } &&
            value.any { it in 'A'..'Z' } &&
            value.any { it in 'a'..'z' }

    private fun isMark(codePoint: Int): Boolean = when (Character.getType(codePoint).toByte()) {
        Character.NON_SPACING_MARK, Character.ENCLOSING_MARK, Character.COMBINING_SPACING_MARK -> true
        else -> false
    }

    private fun Char.isAsciiLetterOrDigit(): Boolean = this in 'a'..'z' || this in 'A'..'Z' || this in '0'..'9'

    /** What `.` does not match in a Dart pattern. */
    private fun Char.isLineTerminator(): Boolean =
        this == '\n' || this == '\r' || this == '\u2028' || this == '\u2029'

    /** `\s` of a Dart pattern. */
    private fun Char.isEcmaWhitespace(): Boolean = when (this) {
        '\t', '\n', '\u000B', '\u000C', '\r', ' ', '\u00A0', '\u1680', '\u2028', '\u2029',
        '\u202F', '\u205F', '\u3000', '\uFEFF',
        -> true
        else -> this in '\u2000'..'\u200A'
    }

    /** What Dart's `String.trim` removes: everything `\s` matches, plus U+0085. */
    private fun Char.isDartTrimWhitespace(): Boolean = isEcmaWhitespace() || this == '\u0085'

    /**
     * Dart's `String.trim`. Kotlin's `trim` differs at the edges (it removes U+001C to U+001F
     * and keeps U+0085 and U+FEFF), which would change what counts as empty.
     */
    private fun String.dartTrim(): String {
        var start = 0
        var end = length
        while (start < end && this[start].isDartTrimWhitespace()) start++
        while (end > start && this[end - 1].isDartTrimWhitespace()) end--
        return substring(start, end)
    }
}
