package solutions.maham.core.employee

import java.time.LocalDate
import java.time.Month
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Permission
import solutions.maham.core.profile.ProfileFieldError
import solutions.maham.core.profile.ProfilePhone
import solutions.maham.core.profile.ProfileRules
import solutions.maham.core.session.AccessRule
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.validation.NewPasswordError

/** Why an employee field is refused; the app turns each into the text of the Flutter form. */
sealed interface EmployeeFieldError {
    data object Required : EmployeeFieldError

    data class MinLength(val count: Int) : EmployeeFieldError

    data class MaxLength(val count: Int) : EmployeeFieldError

    /** An employee number with something other than letters, digits and hyphens. */
    data object EmployeeNumberFormat : EmployeeFieldError

    /** A value the server's pattern or range refuses, such as a site name or radius: "Please enter a valid input." */
    data object InvalidInput : EmployeeFieldError

    data class Profile(val error: ProfileFieldError) : EmployeeFieldError

    data class Password(val error: NewPasswordError) : EmployeeFieldError
}

/**
 * Who may do what with employees and employee types, and the server's rules for their fields
 * where the Flutter form was looser or stricter.
 */
object EmployeeRules {

    private val COMPANY_SIDE = setOf(AccountType.COMPANY, AccountType.COMPANY_ROLE)
    private val MANAGERS = COMPANY_SIDE + AccountType.SITE_SUPERVISOR

    val LIST = AccessRule(MANAGERS, listOf(Permission.EMPLOYEE_LIST))
    val VIEW = AccessRule(MANAGERS, listOf(Permission.EMPLOYEE_VIEW))

    /** The add button of the list. */
    val ADD = AccessRule(COMPANY_SIDE, listOf(Permission.EMPLOYEE_LIST, Permission.EMPLOYEE_ADD))

    /** The add form itself, which the home shortcut can open without the list. */
    val ADD_FORM = AccessRule(COMPANY_SIDE, listOf(Permission.EMPLOYEE_ADD))
    val UPDATE = AccessRule(COMPANY_SIDE, listOf(Permission.EMPLOYEE_UPDATE))
    val DELETE = AccessRule(COMPANY_SIDE, listOf(Permission.EMPLOYEE_DELETE))
    val CHANGE_PASSWORD = AccessRule(COMPANY_SIDE, listOf(Permission.SUPERVISOR_EMPLOYEE_CHANGES_PASSWORD))
    val PEER_VERIFICATION = AccessRule(COMPANY_SIDE, listOf(Permission.PEER_VERIFICATION_ADD))
    val DOCUMENT_NOTIFICATION = AccessRule(COMPANY_SIDE, listOf(Permission.EXPIRE_DOCUMENT_NOTIFICATION))
    val SELFIE_REMINDER = AccessRule(COMPANY_SIDE, listOf(Permission.MISSED_SELFIE_SEND))

    val TYPE_LIST = AccessRule(COMPANY_SIDE, listOf(Permission.EMPLOYEE_TYPE_LIST))
    val TYPE_ADD = AccessRule(COMPANY_SIDE, listOf(Permission.EMPLOYEE_TYPE_LIST, Permission.EMPLOYEE_TYPE_ADD))

    /** Renaming a type and switching it on or off; the Flutter list did not check the switch. */
    val TYPE_UPDATE = AccessRule(COMPANY_SIDE, listOf(Permission.EMPLOYEE_TYPE_UPDATE))
    val TYPE_DELETE = AccessRule(COMPANY_SIDE, listOf(Permission.EMPLOYEE_TYPE_DELETE))

    /** The files of an employee: pictures and PDFs, six of at most 30 MB. */
    val DOCUMENTS = AttachmentRules(setOf("pdf", "jpeg", "jpg", "png", "webp"), maxSizeMb = 30, maxCount = 6)

    // The server takes 255 characters of notes; the Flutter field stops at 250.
    const val NOTES_LIMIT = 250
    const val MAX_WEEK_OFF_DAYS = 5
    const val ADDRESS_LIMIT = 255
    const val EMPLOYEE_NUMBER_LIMIT = 30
    const val TYPE_TITLE_MIN = 5
    const val TYPE_TITLE_MAX = 50
    const val MOBILE_LIMIT = 15
    const val CIVIL_ID_LENGTH = 12
    const val PASSPORT_LIMIT = 20
    const val LICENCE_LIMIT = 30
    const val QUALIFICATION_LIMIT = 100
    const val EXPERIENCE_DIGITS = 2
    const val MEASURE_LIMIT = 6
    const val PASSWORD_MAX = 20
    const val MAX_ALLOCATED_DAYS = 365.0
    const val DAYS_INPUT_LIMIT = 6

    private const val PASSWORD_MIN = 8
    private const val ADDRESS_MIN = 2
    private const val NOTES_MIN = 2
    private const val EARLIEST_YEAR = 1950
    private const val ADULT_YEARS = 18L
    private const val JOIN_YEARS_AHEAD = 5
    private const val EXPIRY_YEARS_AHEAD = 20L

    /** Required; then 2 to 50 letters of any script, marks and spaces, without dots. */
    fun nameError(raw: String): EmployeeFieldError? =
        if (raw.isBlank()) EmployeeFieldError.Required else ProfileRules.nameError(raw)?.let(EmployeeFieldError::Profile)

    fun emailError(raw: String): EmployeeFieldError? = ProfileRules.emailError(raw)?.let(EmployeeFieldError::Profile)

    fun mobileError(phone: ProfilePhone): EmployeeFieldError? = ProfileRules.mobileError(phone)?.let(EmployeeFieldError::Profile)

    /** 8 to 20 characters with a lowercase and an uppercase letter, a digit and any other character. */
    fun passwordError(value: String): NewPasswordError? {
        if (value.isEmpty()) return NewPasswordError.REQUIRED
        val valid = value.length in PASSWORD_MIN..PASSWORD_MAX &&
            value.any { it in 'a'..'z' } &&
            value.any { it in 'A'..'Z' } &&
            value.any { it in '0'..'9' } &&
            value.any { !(it in 'a'..'z' || it in 'A'..'Z' || it in '0'..'9') }
        return if (valid) null else NewPasswordError.INVALID_PATTERN
    }

    /** Optional for a new employee, required for a change; letters, digits and hyphens. */
    fun employeeNumberError(raw: String, isRequired: Boolean): EmployeeFieldError? {
        val value = raw.trim()
        return when {
            value.isEmpty() -> if (isRequired) EmployeeFieldError.Required else null
            value.length > EMPLOYEE_NUMBER_LIMIT -> EmployeeFieldError.MaxLength(EMPLOYEE_NUMBER_LIMIT)
            !value.all { it in 'a'..'z' || it in 'A'..'Z' || it in '0'..'9' || it == '-' } -> EmployeeFieldError.EmployeeNumberFormat
            else -> null
        }
    }

    /** Required, 2 to 255 characters. */
    fun addressError(raw: String): EmployeeFieldError? {
        val value = raw.trim()
        return when {
            value.isEmpty() -> EmployeeFieldError.Required
            value.length < ADDRESS_MIN -> EmployeeFieldError.MinLength(ADDRESS_MIN)
            value.length > ADDRESS_LIMIT -> EmployeeFieldError.MaxLength(ADDRESS_LIMIT)
            else -> null
        }
    }

    /** Optional; at least two characters of anything. */
    fun notesError(raw: String): EmployeeFieldError? {
        val value = raw.trim()
        return if (value.isNotEmpty() && value.length < NOTES_MIN) EmployeeFieldError.MinLength(NOTES_MIN) else null
    }

    /** The expiry date is asked for once its number is filled in; a passed date may stay. */
    fun expiryRequired(number: String, expiry: LocalDate?, error: ProfileFieldError): EmployeeFieldError? =
        if (number.isNotBlank() && expiry == null) EmployeeFieldError.Profile(error) else null

    /** Nothing while empty; 5 to 50 characters. */
    fun typeTitleError(raw: String): EmployeeFieldError? {
        val value = raw.trim()
        return when {
            value.isEmpty() -> null
            value.length < TYPE_TITLE_MIN -> EmployeeFieldError.MinLength(TYPE_TITLE_MIN)
            value.length > TYPE_TITLE_MAX -> EmployeeFieldError.MaxLength(TYPE_TITLE_MAX)
            else -> null
        }
    }

    fun isValidTypeTitle(raw: String): Boolean = raw.isNotBlank() && typeTitleError(raw) == null

    /** Letters of any script with their marks and spaces, at most 50; the server's title rule. */
    fun typeTitleInput(text: String): String {
        val kept = StringBuilder()
        var index = 0
        while (index < text.length) {
            val codePoint = text.codePointAt(index)
            if (Character.isLetter(codePoint) || isMark(codePoint) || codePoint == ' '.code) kept.appendCodePoint(codePoint)
            index += Character.charCount(codePoint)
        }
        return kept.toString().take(TYPE_TITLE_MAX)
    }

    /** A–Z and digits in upper case, at most 20. */
    fun passportInput(text: String): String = text.filter { it.isAsciiLetterOrDigit() }.uppercase().take(PASSPORT_LIMIT)

    /** A–Z, digits and hyphens in upper case, at most 30. */
    fun drivingLicenceInput(text: String): String =
        text.filter { it.isAsciiLetterOrDigit() || it == '-' }.uppercase().take(LICENCE_LIMIT)

    /** Letters, digits and hyphens as typed, at most 30. */
    fun employeeNumberInput(text: String): String =
        text.filter { it.isAsciiLetterOrDigit() || it == '-' }.take(EMPLOYEE_NUMBER_LIMIT)

    /** Digits and one point, at most six characters: a number of days. */
    fun daysInput(text: String): String {
        val kept = StringBuilder()
        var hasPoint = false
        text.forEach { character ->
            when {
                character in '0'..'9' -> kept.append(character)
                character == '.' && !hasPoint -> {
                    hasPoint = true
                    kept.append(character)
                }
            }
        }
        return kept.toString().take(DAYS_INPUT_LIMIT)
    }

    /** Digits and points for a height or a weight. */
    fun measureInput(text: String): String = text.filter { it in '0'..'9' || it == '.' }.take(MEASURE_LIMIT)

    /** Born in 1950 or later and eighteen by [today]; a stored date outside stays choosable. */
    fun birthRange(today: LocalDate, stored: LocalDate?): ClosedRange<LocalDate> =
        range(firstPickableDay, today.minusYears(ADULT_YEARS), stored)

    /** From 1950 to the last day of the fifth year from now: a join date may lie ahead. */
    fun joinRange(today: LocalDate, stored: LocalDate?): ClosedRange<LocalDate> =
        range(firstPickableDay, LocalDate.of(today.year + JOIN_YEARS_AHEAD, Month.DECEMBER, 31), stored)

    /** From today to twenty years ahead; a stored date that has passed stays choosable. */
    fun expiryRange(today: LocalDate, stored: LocalDate?): ClosedRange<LocalDate> =
        range(today, today.plusYears(EXPIRY_YEARS_AHEAD), stored)

    private val firstPickableDay: LocalDate = LocalDate.of(EARLIEST_YEAR, Month.JANUARY, 1)

    private fun range(first: LocalDate, last: LocalDate, stored: LocalDate?): ClosedRange<LocalDate> {
        var lower = minOf(first, last)
        var upper = maxOf(first, last)
        if (stored != null) {
            lower = minOf(lower, stored)
            upper = maxOf(upper, stored)
        }
        return lower..upper
    }

    private fun Char.isAsciiLetterOrDigit(): Boolean = this in 'a'..'z' || this in 'A'..'Z' || this in '0'..'9'

    private fun isMark(codePoint: Int): Boolean = when (Character.getType(codePoint).toByte()) {
        Character.NON_SPACING_MARK, Character.ENCLOSING_MARK, Character.COMBINING_SPACING_MARK -> true
        else -> false
    }
}

/**
 * Counts the changes made to employees on any screen, so that the list and the details behind
 * the form load again when they come back into view.
 */
class EmployeeChanges {

    private val changes = MutableStateFlow(0)

    val version: StateFlow<Int> = changes.asStateFlow()

    fun markChanged() = changes.update { it + 1 }
}
