package solutions.maham.feature.employees

import androidx.annotation.StringRes
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldBuffer
import solutions.maham.R
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.profile.Gender
import solutions.maham.designsystem.text.UiText
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.messageRes
import solutions.maham.feature.editprofile.message as profileMessage

/** The message under an employee field, in the words of the Flutter form. */
internal fun EmployeeFieldError.message(): UiText = when (this) {
    EmployeeFieldError.Required -> uiText(R.string.error_extra_input_required)
    is EmployeeFieldError.MinLength -> uiText(R.string.minimum_minlength_characters_required, count.toString())
    is EmployeeFieldError.MaxLength -> uiText(R.string.maximum_maxlength_characters_only_allowed, count.toString())
    EmployeeFieldError.EmployeeNumberFormat -> uiText(R.string.supervisor_number_format)
    EmployeeFieldError.InvalidInput -> uiText(R.string.please_enter_a_valid_input)
    is EmployeeFieldError.Profile -> error.profileMessage()
    is EmployeeFieldError.Password -> uiText(error.messageRes)
}

/** The names of the days off; Sunday is 0, as the server counts them. */
internal val weekDayNames: List<Int> = listOf(
    R.string.sunday,
    R.string.monday,
    R.string.tuesday,
    R.string.wednesday,
    R.string.thursday,
    R.string.friday,
    R.string.saturday,
)

@get:StringRes
internal val Gender.titleRes: Int
    get() = when (this) {
        Gender.MALE -> R.string.male
        Gender.FEMALE -> R.string.female
        Gender.OTHER -> R.string.other
    }

/** Rewrites what is typed or pasted with [filter], as the input formatters of the Flutter form do. */
internal class FilteredInput(private val filter: (String) -> String) : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val typed = asCharSequence().toString()
        val wanted = filter(typed)
        if (wanted != typed) replace(0, length, wanted)
    }
}

/** Text that is not blank, trimmed; null otherwise. */
internal fun String?.filled(): String? = this?.trim()?.takeIf { it.isNotEmpty() }
