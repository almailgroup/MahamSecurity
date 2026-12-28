package solutions.maham.designsystem.text

import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import solutions.maham.R
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.task.TaskTextRule

/** The message of a refused text, in the words of the Flutter forms. */
@Composable
fun TaskTextError.message(rule: TaskTextRule): String = when (this) {
    TaskTextError.REQUIRED -> stringResource(R.string.error_extra_input_required)
    TaskTextError.TOO_SHORT -> stringResource(R.string.minimum_minlength_characters_required, rule.minLength)
    TaskTextError.TOO_LONG -> stringResource(R.string.maximum_maxlength_characters_only_allowed, rule.maxLength)
    TaskTextError.NO_LETTER -> stringResource(R.string.please_enter_a_valid_input)
    TaskTextError.NOT_A_NAME -> stringResource(R.string.name_only_letters)
}
